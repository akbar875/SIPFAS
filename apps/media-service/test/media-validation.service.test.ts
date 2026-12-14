import {
  describe,
  expect,
  it,
} from 'vitest';
import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import {
  InMemoryMediaObjectRepository,
  InMemoryPrivateObjectStorage,
  ValidateAndStoreMediaService,
} from '../src/index.js';
const validJpeg = await sharp({
  create: {
    width: 2,
    height: 2,
    channels: 3,
    background: '#69836a',
  },
})
  .jpeg()
  .toBuffer();

describe('ValidateAndStoreMediaService', () => {
  it((
    "rejects malformed metadata instead of storing the original private " +
    "payload"
  ), async () => {
    const service = new ValidateAndStoreMediaService(
      new InMemoryPrivateObjectStorage(),
    );
    await expect(
      service.execute({
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/jpeg',
        originalExtension: '.jpg',
        bytes: new Uint8Array(
          [
            255,
            216,
            255,
            225,
            255,
            255,
            69,
            120,
            105,
            102,
          ],
        ),
      }),
    ).rejects.toMatchObject({ code: 'MEDIA_FILE_INVALID' });
  });
  it(
    'handles a large JPEG without overflowing the argument stack',
    async () => {
      const service = new ValidateAndStoreMediaService(
        new InMemoryPrivateObjectStorage(),
      );
      const bytes = await sharp(randomBytes(1024 * 1024 * 3), {
        raw: {
          width: 1024,
          height: 1024,
          channels: 3,
        },
      })
        .jpeg({ quality: 95 })
        .toBuffer();
      const object = await service.execute({
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/jpeg',
        originalExtension: '.jpg',
        bytes,
      });
      expect(bytes.length).toBeGreaterThan(500_000);
      expect(
        (await sharp(
          (await service.read(object.mediaId))!.bytes,
        ).metadata()).width,
      ).toBe(1024);
    },
  );

  it(
    'retains attached work evidence after temporary uploads expire',
    async () => {
      let now = Date.parse('2026-10-21T00:00:00Z');
      const service = new ValidateAndStoreMediaService(
        new InMemoryPrivateObjectStorage(),
        undefined,
        () => now,
      );
      const work = await service.execute(
        {
          purpose: 'WORK_AFTER',
          mimeType: 'image/jpeg',
          originalExtension: '.jpg',
          bytes: validJpeg,
        },
        'officer',
      );
      await expect(
        service.bindWorkMediaToReport(
          'report',
          [work.mediaId],
          'other-officer',
        ),
      ).rejects.toMatchObject(
        { code: 'MEDIA_REPORT_RELATION_INVALID' },
      );
      await service.bindWorkMediaToReport(
        'report',
        [work.mediaId],
        'officer',
      );
      now += 25 * 60 * 60 * 1000;
      expect(await service.cleanupExpiredTemporaryUploads()).toBe(0);
      expect(await service.read(work.mediaId)).not.toBeNull();
    },
  );

  it(
    'blocks internal reads and reuse of quarantined or deleted media',
    async () => {
      const objects = new InMemoryMediaObjectRepository();
      const service = new ValidateAndStoreMediaService(
        new InMemoryPrivateObjectStorage(),
        objects,
      );
      const work = await service.execute(
        {
          purpose: 'WORK_AFTER',
          mimeType: 'image/jpeg',
          originalExtension: '.jpg',
          bytes: validJpeg,
        },
        'officer',
      );
      for (const flag of ['quarantinedAt', 'deletedAt'] as const) {
        await objects.save(
          { ...work, [flag]: '2026-10-21T00:00:00Z' },
        );
        expect(await service.read(work.mediaId)).toBeNull();
        expect(
          await service.owns(
            work.mediaId,
            'officer',
            ['WORK_AFTER'],
          ),
        ).toBe(
          false,
        );
      }
    },
  );
  it('accepts a JPEG whose magic bytes match the declared MIME', async () => {
    const storage = new InMemoryPrivateObjectStorage();
    const service = new ValidateAndStoreMediaService(storage);
    const result = await service.execute({
      purpose: 'REPORT_INITIAL',
      mimeType: 'image/jpeg',
      originalExtension: '.jpg',
      bytes: validJpeg,
    });

    expect(result.objectPath).toContain('temporary/');
    expect(storage.has(result.objectPath)).toBe(true);
  });

  it('rejects a mismatched file signature', async () => {
    const service = new ValidateAndStoreMediaService(
      new InMemoryPrivateObjectStorage(),
    );
    await expect(
      service.execute({
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/png',
        originalExtension: '.png',
        bytes: new Uint8Array([0xff, 0xd8, 0xff]),
      }),
    ).rejects.toMatchObject({
      code: 'MEDIA_SIGNATURE_INVALID',
    });
  });

  it('strips EXIF/IPTC JPEG segments before storing the object', async () => {
    const storage = new InMemoryPrivateObjectStorage();
    const service = new ValidateAndStoreMediaService(storage);
    const input = await sharp(validJpeg)
      .withExif({
        IFD0: {
          Artist: 'Private reporter',
          ImageDescription: 'Private location',
        },
      })
      .jpeg()
      .toBuffer();
    const result = await service.execute({
      purpose: 'REPORT_INITIAL',
      mimeType: 'image/jpeg',
      originalExtension: '.jpg',
      bytes: input,
    });

    const output = (await storage.get(result.objectPath))!;
    expect((await sharp(output).metadata()).exif).toBeUndefined();
    expect(
      Buffer.from(output).includes(Buffer.from('Private reporter')),
    ).toBe(
      false,
    );
  });

  it(
    'serves public work evidence only for an allow-listed purpose',
    async () => {
      const storage = new InMemoryPrivateObjectStorage();
      const service = new ValidateAndStoreMediaService(storage);
      const object = await service.execute({
        purpose: 'WORK_AFTER',
        mimeType: 'image/jpeg',
        originalExtension: '.jpg',
        bytes: validJpeg,
      });

      await expect(
        service.readPublic(object.mediaId, ['WORK_AFTER']),
      ).resolves.toEqual({
        mimeType: 'image/jpeg',
        bytes: expect.any(Uint8Array),
      });
      expect(
        (
          await sharp(
            (await service.readPublic(
              object.mediaId,
              ['WORK_AFTER'],
            ))!.bytes,
          ).metadata()
        ).width,
      ).toBe(2);
      await expect(
        service.readPublic(object.mediaId, ['WORK_BEFORE']),
      ).resolves.toBeNull();
    },
  );

  it('does not serve deleted or quarantined evidence', async () => {
    const service = new ValidateAndStoreMediaService(
      new InMemoryPrivateObjectStorage(),
    );
    const object = await service.execute({
      purpose: 'WORK_BEFORE',
      mimeType: 'image/png',
      originalExtension: '.png',
      bytes: new Uint8Array(
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD' +
            '6AG1e1JrAAAAEUlEQVQImWPIbM7KbM5igFAAJXIFWT7e/tkAAAAASUVORK5CYII=',
          'base64',
        ),
      ),
    });

    object.deletedAt = '2026-09-16T04:00:00.000Z';
    await expect(
      service.readPublic(object.mediaId, ['WORK_BEFORE']),
    ).resolves.toBeNull();
    object.deletedAt = null;
    object.quarantinedAt = '2026-09-16T04:00:00.000Z';
    await expect(
      service.readPublic(object.mediaId, ['WORK_BEFORE']),
    ).resolves.toBeNull();
  });

  it(
    'removes unattached temporary uploads after the retention window',
    async () => {
      let now = Date.parse('2026-09-16T04:00:00.000Z');
      const storage = new InMemoryPrivateObjectStorage();
      const service = new ValidateAndStoreMediaService(
        storage,
        undefined,
        () => now,
      );
      const expired = await service.execute({
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/jpeg',
        originalExtension: '.jpg',
        bytes: validJpeg,
      });

      now += 25 * 60 * 60 * 1000;
      await service.execute({
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/jpeg',
        originalExtension: '.jpg',
        bytes: validJpeg,
      });

      await expect(service.read(expired.mediaId)).resolves.toBeNull();
      expect(storage.has(expired.objectPath)).toBe(false);
    },
  );
});
