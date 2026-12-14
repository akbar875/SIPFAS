export const releaseGateIds = [
  'authorization',
  'upload',
  'dependency-scan',
  'secret-scan',
  'backup-restore',
  'uat',
  'load-test',
  'rollback',
] as const;
export interface ReleaseEvidence {
  id: string;
  kind: string;
  status: string;
  owner: string;
  evidence: string;
  expiresAt: string | null;
  severity: string;
}
/** Releases approved. */
export function releaseApproved(
  entries: ReleaseEvidence[],
  now = Date.now(),
): boolean {
  return (
    releaseGateIds.every((id) =>
      entries.some(
        (entry) =>
          entry.id === id &&
          entry.kind === 'GATE' &&
          entry.status === 'VERIFIED' &&
          entry.owner.trim() &&
          entry.evidence.trim() &&
          entry.expiresAt &&
          Date.parse(entry.expiresAt) > now,
      ),
    ) &&
    !entries.some(
      (entry) =>
        entry.status !== 'CLOSED' &&
        (entry.kind === 'INCIDENT' || [
          'HIGH',
          'CRITICAL',
        ].includes(entry.severity)),
    )
  );
}
