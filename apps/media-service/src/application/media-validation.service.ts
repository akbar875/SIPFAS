import { randomUUID } from 'node:crypto';
import {
  access,
  mkdir,
  readFile,
  unlink,
  writeFile,
} from 'node:fs/promises';
import {
  dirname,
  relative,
  resolve,
} from 'node:path';
import { DomainError } from '@sipfas/shared-types';
import sharp from 'sharp';

export type MediaPurpose =
  | 'REPORT_INITIAL'
  | 'WORK_BEFORE'
  | 'WORK_PROGRESS'
  | 'WORK_AFTER'
  | 'REOPEN_EVIDENCE'
  | 'FEEDBACK_PHOTO';

export interface MediaUpload {
  purpose: MediaPurpose;
  mimeType: string;
  originalExtension: string;
  bytes: Uint8Array;
}

export interface PrivateObjectStorage {
  put(
    path: string,
    bytes: Uint8Array,
    mimeType: string,
  ): Promise<void>;
  get(path: string): Promise<Uint8Array | null>;
  delete(path: string): Promise<void>;
}

export interface MediaObjectRepository {
  findById(mediaId: string): Promise<MediaObject | null>;
  findUnattachedBefore(
    cutoff: string,
    limit: number,
  ): Promise<MediaObject[]>;
  save(object: MediaObject): Promise<void>;
  saveUpload?(object: MediaObject, bytes: Uint8Array): Promise<void>;
  readContent?(mediaId: string): Promise<Uint8Array | null>;
  deleteIfUnattached(mediaId: string): Promise<boolean>;
}

export interface SqlExecutor {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}

export interface MediaObject {
  mediaId: string;
  purpose: MediaPurpose;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  objectPath: string;
  sizeBytes: number;
  ownerId: string | null;
  attachedReportId: string | null;
  deletedAt?: string | null;
  quarantinedAt?: string | null;
  createdAt: string;
}

const defaultTemporaryUploadTtlHours = 24;

// Protect evidence saved before retention bindings existed, and committed
// work
// whose controller has not yet finished updating the media record.
const unreferencedWorkMediaSql =
  '\n' +
  '  NOT EXISTS (SELECT 1 FROM work_submission_media evidence ' +
  'WHERE evidence.media_object_id = media_objects.media_id)\n' +
  '  AND NOT EXISTS (\n' +
  '    SELECT 1 FROM dynamic_assignment_state state\n' +
  "    WHERE state.snapshot @> jsonb_build_object('workstreams', " +
  'jsonb_build_array(\n' +
  "      jsonb_build_object('crew', " +
  "jsonb_build_object('processSlots', jsonb_build_array(\n" +
  "        jsonb_build_object('mediaIds', " +
  'jsonb_build_array(media_objects.media_id::text))\n' +
  '      )))\n' +
  '    ))\n' +
  '  )';

/**
 * Validates temporary upload ttl ms from environment input used by media
 * validation.
 */
function temporaryUploadTtlMsFromEnvironment(): number {
  const value =
    process.env.TEMPORARY_MEDIA_RETENTION_HOURS ??
    String(defaultTemporaryUploadTtlHours);
  const hours = Number(value);
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    throw new Error(
      'TEMPORARY_MEDIA_RETENTION_HOURS harus berupa 1 sampai 168 jam.',
    );
  }
  return hours * 60 * 60 * 1000;
}

const acceptedMimeTypes = new Set<MediaObject['mimeType']>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const extensionsByMime: Record<
  MediaObject['mimeType'],
  readonly string[]
> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

/** Checks for signature. */
function hasSignature(
  mimeType: MediaObject['mimeType'],
  bytes: Uint8Array,
): boolean {
  if (mimeType === 'image/jpeg')
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png')
    return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  return (
    bytes.slice(0, 4).join(',') === '82,73,70,70' &&
    bytes.slice(8, 12).join(',') === '87,69,66,80'
  );
}

/** Validates sanitize metadata input used by media validation. */
async function sanitizeMetadata(
  mimeType: MediaObject['mimeType'],
  bytes: Uint8Array,
): Promise<Uint8Array> {
  try {
    const input = sharp(bytes, {
      failOn: 'warning',
      limitInputPixels: 25_000_000,
      pages: 1,
    });
    const metadata = await input.metadata();
    const expected = mimeType === 'image/jpeg'
      ? 'jpeg'
      : mimeType.slice(6);
    if (metadata.format !== expected || (metadata.pages ?? 1) > 1)
      throw new Error('Unsupported image');
    const oriented = input.autoOrient().timeout({
      seconds: 10,
    });
    const result = await (
      expected === 'jpeg'
        ? oriented.jpeg({ quality: 90 })
        : expected === 'png'
          ? oriented.png()
          : oriented.webp({ quality: 90 })
    ).toBuffer();
    if (result.length > 5 * 1024 * 1024)
      throw new DomainError(
        'MEDIA_SIZE_INVALID',
        'Gambar hasil pemrosesan melebihi 5 MB.',
      );
    return new Uint8Array(result);
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError(
      'MEDIA_FILE_INVALID',
      'Gambar rusak, terlalu besar, atau tidak dapat diproses.',
    );
  }
}
export class ValidateAndStoreMediaService {
  /**
   * Initializes the dependencies and starting state for validate and store
   * media.
   */
  constructor(
    private readonly storage: PrivateObjectStorage,
    private readonly objects: MediaObjectRepository =
      new InMemoryMediaObjectRepository(),
    private readonly now: () => number = () => Date.now(),
    private readonly temporaryUploadTtlMs =
      temporaryUploadTtlMsFromEnvironment(),
  ) {}

  /**
   * Memvalidasi MIME dan magic bytes sebelum menyimpan file pada object
   * path privat yang dibuat
   * server.
   */
  async execute(
    upload: MediaUpload,
    ownerId: string | null = null,
  ): Promise<MediaObject> {
    await this.cleanupExpiredTemporaryUploads();
    if (
      !acceptedMimeTypes.has(
        upload.mimeType as MediaObject['mimeType'],
      )
    ) {
      throw new DomainError(
        'MEDIA_TYPE_INVALID',
        'Format file tidak didukung.',
      );
    }
    if (
      upload.bytes.byteLength < 1 ||
        upload.bytes.byteLength > 5 * 1024 * 1024
    ) {
      throw new DomainError(
        'MEDIA_SIZE_INVALID',
        'Ukuran file harus lebih dari 0 dan maksimal 5 MB.',
      );
    }

    const mimeType = upload.mimeType as MediaObject['mimeType'];
    const extension = upload.originalExtension.trim().toLowerCase();
    if (!extensionsByMime[mimeType].includes(extension)) {
      throw new DomainError(
        'MEDIA_EXTENSION_INVALID',
        'Ekstensi file tidak sesuai dengan formatnya.',
      );
    }
    if (!hasSignature(mimeType, upload.bytes)) {
      throw new DomainError(
        'MEDIA_SIGNATURE_INVALID',
        'Isi file tidak sesuai dengan format gambarnya.',
      );
    }

    const sanitizedBytes = await sanitizeMetadata(
      mimeType,
      upload.bytes,
    );
    const mediaId = randomUUID();
    const objectPath = `temporary/${
      mediaId
    }/upload.${
      mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice(6)
    }`;
    const object = {
      mediaId,
      purpose: upload.purpose,
      mimeType,
      objectPath,
      sizeBytes: sanitizedBytes.byteLength,
      ownerId,
      attachedReportId: null,
      deletedAt: null,
      quarantinedAt: null,
      createdAt: new Date(this.now()).toISOString(),
    };
    if (this.objects.saveUpload) {
      await this.objects.saveUpload(object, sanitizedBytes);
    } else {
      await this.storage.put(objectPath, sanitizedBytes, mimeType);
      await this.objects.save(object);
    }
    return object;
  }

  /** Associates initial media to report. */
  async bindInitialMediaToReport(
    reportId: string,
    mediaIds: readonly string[],
  ): Promise<void> {
    const uniqueIds = [...new Set(mediaIds)];
    for (const mediaId of uniqueIds) {
      const object = await this.objects.findById(mediaId);
      if (
        !object ||
        object.purpose !== 'REPORT_INITIAL' ||
        object.deletedAt ||
        object.quarantinedAt ||
        (object.attachedReportId &&
          object.attachedReportId !== reportId)
      ) {
        throw new DomainError(
          'MEDIA_REPORT_RELATION_INVALID',
          'Media laporan tidak valid atau sudah terikat pada laporan lain.',
        );
      }
    }
    for (const mediaId of uniqueIds) {
      const object = await this.objects.findById(mediaId);
      if (!object)
        throw new DomainError(
          'MEDIA_REPORT_RELATION_INVALID',
          'Media laporan tidak ditemukan.',
        );
      await this.objects.save(
        { ...object, attachedReportId: reportId },
      );
    }
  }

  /** Validates initial media for report. */
  async validateInitialMediaForReport(
    mediaIds: readonly string[],
  ): Promise<void> {
    if (
      mediaIds.length < 1 ||
      mediaIds.length > 5 ||
      new Set(mediaIds).size !== mediaIds.length
    ) {
      throw new DomainError(
        'MEDIA_REPORT_RELATION_INVALID',
        'Media laporan tidak valid.',
      );
    }
    for (const mediaId of mediaIds) {
      const object = await this.objects.findById(mediaId);
      if (
        !object ||
        object.purpose !== 'REPORT_INITIAL' ||
        object.deletedAt ||
        object.quarantinedAt ||
        object.attachedReportId
      ) {
        throw new DomainError(
          'MEDIA_REPORT_RELATION_INVALID',
          'Media laporan tidak valid.',
        );
      }
    }
  }

  /** Validates feedback photo for report. */
  async validateFeedbackPhotoForReport(
    mediaId: string,
    ownerId: string,
    reportId: string,
  ): Promise<void> {
    const object = await this.objects.findById(mediaId);
    if (
      !object ||
      object.purpose !== 'FEEDBACK_PHOTO' ||
      object.ownerId !== ownerId ||
      object.deletedAt ||
      object.quarantinedAt ||
      (object.attachedReportId && object.attachedReportId !== reportId)
    ) {
      throw new DomainError(
        'MEDIA_REPORT_RELATION_INVALID',
        'Foto penilaian tidak valid atau bukan milik sesi pelapor ini.',
      );
    }
  }

  /** Associates feedback photo to report. */
  async bindFeedbackPhotoToReport(
    mediaId: string,
    ownerId: string,
    reportId: string,
  ): Promise<void> {
    await this.validateFeedbackPhotoForReport(
      mediaId,
      ownerId,
      reportId,
    );
    const object = await this.objects.findById(mediaId);
    if (!object)
      throw new DomainError(
        'MEDIA_REPORT_RELATION_INVALID',
        'Foto penilaian tidak ditemukan.',
      );
    if (object.attachedReportId === reportId) return;
    await this.objects.save(
      { ...object, attachedReportId: reportId },
    );
  }

  /**
   * Media privat hanya dapat dipakai oleh sesi yang mengunggahnya dan untuk
   * fase yang sesuai.
   */
  async owns(
    mediaId: string,
    ownerId: string,
    allowedPurposes: readonly MediaPurpose[],
  ): Promise<boolean> {
    const object = await this.objects.findById(mediaId);
    return Boolean(
      object &&
      object.ownerId === ownerId &&
      allowedPurposes.includes(object.purpose) &&
      !object.deletedAt &&
      !object.quarantinedAt,
    );
  }

  /**
   * Retain authorized work evidence so temporary-upload cleanup cannot
   * remove it.
   */
  async bindWorkMediaToReport(
    reportId: string,
    mediaIds: readonly string[],
    ownerId: string,
  ): Promise<void> {
    for (const mediaId of new Set(mediaIds)) {
      const object = await this.objects.findById(mediaId);
      if (
        !object ||
        !(await this.owns(mediaId, ownerId, [
          'WORK_BEFORE',
          'WORK_PROGRESS',
          'WORK_AFTER',
        ]))
      ) {
        throw new DomainError(
          'MEDIA_REPORT_RELATION_INVALID',
          'Media pekerjaan tidak valid.',
        );
      }
      await this.objects.save(
        { ...object, attachedReportId: reportId },
      );
    }
  }

  /**
   * Controller memeriksa akses laporan sebelum meminta isi object privat
   * ini.
   */
  async read(
    mediaId: string,
  ): Promise<{ mimeType: string; bytes: Uint8Array } | null> {
    const object = await this.objects.findById(mediaId);
    if (
      !object || object.deletedAt || object.quarantinedAt
    ) return null;
    const bytes = await this.readContent(object);
    return bytes ? { mimeType: object.mimeType, bytes } : null;
  }

  /**
   * Public tracking only receives work evidence after report ownership is
   * checked by the report
   * service.
   */
  async readPublic(
    mediaId: string,
    allowedPurposes: readonly MediaPurpose[],
  ): Promise<{ mimeType: string; bytes: Uint8Array } | null> {
    const object = await this.objects.findById(mediaId);
    if (
      !object ||
      !allowedPurposes.includes(object.purpose) ||
      object.deletedAt ||
      object.quarantinedAt
    )
      return null;
    const bytes = await this.readContent(object);
    return bytes ? { mimeType: object.mimeType, bytes } : null;
  }

  /** Reads private bytes from PostgreSQL or the original file storage. */
  private async readContent(object: MediaObject): Promise<Uint8Array | null> {
    const content = await this.objects.readContent?.(object.mediaId);
    return content ?? this.storage.get(object.objectPath);
  }

  /** Cleans up expired temporary uploads. */
  async cleanupExpiredTemporaryUploads(limit = 100): Promise<number> {
    const cutoff = new Date(
      this.now() - this.temporaryUploadTtlMs,
    ).toISOString();
    const expired = await this.objects.findUnattachedBefore(
      cutoff,
      limit,
    );
    let deleted = 0;
    for (const object of expired) {
      if (
        !(await this.objects.deleteIfUnattached(object.mediaId))
      ) continue;
      await this.storage.delete(object.objectPath);
      deleted += 1;
    }
    return deleted;
  }
}

export class InMemoryMediaObjectRepository implements MediaObjectRepository {
  private readonly objects = new Map<string, MediaObject>();

  /** Looks up in memory media object records by ID. */
  async findById(mediaId: string): Promise<MediaObject | null> {
    return this.objects.get(mediaId) ?? null;
  }

  /** Looks up unattached before. */
  async findUnattachedBefore(
    cutoff: string,
    limit: number,
  ): Promise<MediaObject[]> {
    return [...this.objects.values()]
      .filter(
        (object) => !object.attachedReportId &&
          object.createdAt < cutoff,
      )
      .sort(
        (left, right) => left.createdAt.localeCompare(
          right.createdAt,
        ),
      )
      .slice(0, limit);
  }

  /** Saves in memory media object data in the repository. */
  async save(object: MediaObject): Promise<void> {
    this.objects.set(object.mediaId, object);
  }

  /** Deletes if unattached. */
  async deleteIfUnattached(mediaId: string): Promise<boolean> {
    const object = this.objects.get(mediaId);
    if (!object || object.attachedReportId) return false;
    return this.objects.delete(mediaId);
  }
}

export class PostgreSqlMediaObjectRepository implements MediaObjectRepository {
  /**
   * Connects the postgre SQL media object repository to its storage
   * dependencies.
   */
  constructor(private readonly database: SqlExecutor) {}

  /** Loads image bytes only when an authorized media read requests them. */
  async readContent(mediaId: string): Promise<Uint8Array | null> {
    const rows = (await this.database.query(
      'SELECT image_bytes FROM media_objects WHERE media_id = ?',
      [mediaId],
    )) as Array<{ image_bytes: Buffer | null }>;
    return rows[0]?.image_bytes ?? null;
  }

  /** Looks up postgre SQL media object records by ID. */
  async findById(mediaId: string): Promise<MediaObject | null> {
    const rows = (await this.database.query(
      `
      SELECT media_id, purpose, mime_type, object_path, size_bytes, owner_id,
             attached_report_id, deleted_at, quarantined_at, created_at
      FROM media_objects WHERE media_id = ? LIMIT 1
    `,
      [mediaId],
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    return {
      mediaId: String(row.media_id),
      purpose: String(row.purpose) as MediaPurpose,
      mimeType: String(row.mime_type) as MediaObject['mimeType'],
      objectPath: String(row.object_path),
      sizeBytes: Number(row.size_bytes),
      ownerId: row.owner_id === null ? null : String(row.owner_id),
      attachedReportId:
        row.attached_report_id === null ? null : String(
          row.attached_report_id,
        ),
      deletedAt: databaseDate(row.deleted_at),
      quarantinedAt: databaseDate(row.quarantined_at),
      createdAt: databaseDate(row.created_at)!,
    };
  }

  /** Looks up unattached before. */
  async findUnattachedBefore(
    cutoff: string,
    limit: number,
  ): Promise<MediaObject[]> {
    const rows = (await this.database.query(
      `
      SELECT media_id FROM media_objects
      WHERE attached_report_id IS NULL AND created_at < ? AND ${
        unreferencedWorkMediaSql
      }
      ORDER BY created_at ASC
      LIMIT ?
    `,
      [cutoff, limit],
    )) as Array<Record<string, unknown>>;
    const objects = await Promise.all(
      rows.map((row) => this.findById(String(row.media_id))),
    );
    return objects.filter(
      (object): object is MediaObject => object !== null,
    );
  }

  /** Saves postgre SQL media object data in the repository. */
  async save(object: MediaObject): Promise<void> {
    await this.writeObject(object, null);
  }

  /** Writes content on insert and retains it when metadata is updated. */
  protected async writeObject(
    object: MediaObject,
    content: Buffer | null,
  ): Promise<void> {
    await this.database.query(
      `
        INSERT INTO media_objects (
          media_id, purpose, mime_type, object_path, size_bytes, owner_id,
          attached_report_id, deleted_at, quarantined_at, image_bytes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (media_id) DO UPDATE SET
          purpose = EXCLUDED.purpose, mime_type = EXCLUDED.mime_type,
            object_path =
            EXCLUDED.object_path,
          size_bytes = EXCLUDED.size_bytes, owner_id = EXCLUDED.owner_id,
            attached_report_id =
            EXCLUDED.attached_report_id,
          deleted_at = EXCLUDED.deleted_at, quarantined_at =
            EXCLUDED.quarantined_at
      `,
      [
        object.mediaId,
        object.purpose,
        object.mimeType,
        object.objectPath,
        object.sizeBytes,
        object.ownerId,
        object.attachedReportId,
        object.deletedAt ?? null,
        object.quarantinedAt ?? null,
        content,
      ],
    );
  }

  /** Deletes if unattached. */
  async deleteIfUnattached(mediaId: string): Promise<boolean> {
    const result = (await this.database.query(
      `
        DELETE FROM media_objects WHERE media_id = ? AND attached_report_id IS
          NULL AND
      ` +
        `${unreferencedWorkMediaSql}` +
        ' RETURNING media_id',
      [mediaId],
    )) as Array<Record<string, unknown>>;
    return result.length > 0;
  }
}

export class PostgreSqlMediaContentRepository
  extends PostgreSqlMediaObjectRepository {
  /** Inserts sanitized image bytes and metadata in a single SQL statement. */
  async saveUpload(object: MediaObject, bytes: Uint8Array): Promise<void> {
    await this.writeObject(object, Buffer.from(bytes));
  }
}

export class FileSystemPrivateObjectStorage implements PrivateObjectStorage {
  private readonly root: string;

  /**
   * Initializes the dependencies and starting state for file system private
   * object storage.
   */
  constructor(rootDirectory: string) {
    if (!rootDirectory.trim()) throw new Error(
      'OBJECT_STORAGE_PATH wajib diisi.',
    );
    this.root = resolve(rootDirectory);
  }

  /** Resolves put for file system private object storage. */
  async put(
    objectPath: string,
    bytes: Uint8Array,
  ): Promise<void> {
    const target = this.resolveObjectPath(objectPath);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(
      target,
      bytes,
      { flag: 'wx' },
    );
  }

  /** Returns file system private object storage data for the caller. */
  async get(objectPath: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(
        await readFile(this.resolveObjectPath(objectPath)),
      );
    } catch (error) {
      if (isMissingFile(error)) return null;
      throw error;
    }
  }

  /** Deletes file system private object storage data for the caller. */
  async delete(objectPath: string): Promise<void> {
    try {
      await unlink(this.resolveObjectPath(objectPath));
    } catch (error) {
      if (!isMissingFile(error)) throw error;
    }
  }

  /** Reports the readiness of the service and its required dependencies. */
  async healthCheck(): Promise<boolean> {
    try {
      await mkdir(this.root, { recursive: true });
      await access(this.root);
      return true;
    } catch {
      return false;
    }
  }

  /** Resolves object path. */
  private resolveObjectPath(objectPath: string): string {
    const target = resolve(this.root, objectPath);
    const relation = relative(this.root, target);
    if (
      !relation || relation.startsWith('..') || relation.includes(':')
    ) {
      throw new Error('Object path berada di luar private storage.');
    }
    return target;
  }
}

/** Converts a database date value to the application representation. */
function databaseDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  const normalized = String(value).replace(' ', 'T');
  return new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(normalized)
      ? normalized
      : `${normalized}Z`,
  ).toISOString();
}

/** Checks whether file is missing. */
function isMissingFile(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  );
}

export class InMemoryPrivateObjectStorage implements PrivateObjectStorage {
  private readonly objects = new Map<
    string,
    { bytes: Uint8Array; mimeType: string }
  >();

  /** Resolves put for in memory private object storage. */
  async put(
    path: string,
    bytes: Uint8Array,
    mimeType: string,
  ): Promise<void> {
    this.objects.set(
      path,
      { bytes: new Uint8Array(bytes), mimeType },
    );
  }

  /** Returns in memory private object storage data for the caller. */
  async get(path: string): Promise<Uint8Array | null> {
    const object = this.objects.get(path);
    return object ? new Uint8Array(object.bytes) : null;
  }

  /** Deletes in memory private object storage data for the caller. */
  async delete(path: string): Promise<void> {
    this.objects.delete(path);
  }

  /** Resolves has for in memory private object storage. */
  has(path: string): boolean {
    return this.objects.has(path);
  }
}
