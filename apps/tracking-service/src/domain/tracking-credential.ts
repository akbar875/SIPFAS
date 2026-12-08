export interface TrackingCredentialSnapshot {
  reportId: string;
  lookupHash: string;
  verifierHash: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export class TrackingCredential {
  private constructor(private readonly props: TrackingCredentialSnapshot) {}

  static issue(input: {
    reportId: string;
    lookupHash: string;
    verifierHash: string;
    now: string;
  }): TrackingCredential {
    return new TrackingCredential({
      reportId: input.reportId,
      lookupHash: input.lookupHash,
      verifierHash: input.verifierHash,
      createdAt: input.now,
      lastUsedAt: null,
      revokedAt: null,
    });
  }

  static rehydrate(snapshot: TrackingCredentialSnapshot): TrackingCredential {
    return new TrackingCredential({ ...snapshot });
  }

  get reportId(): string {
    return this.props.reportId;
  }

  get lookupHash(): string {
    return this.props.lookupHash;
  }

  isActive(): boolean {
    return this.props.revokedAt === null;
  }

  markUsed(now: string): void {
    this.props.lastUsedAt = now;
  }

  revoke(now: string): void {
    this.props.revokedAt = now;
  }

  toSnapshot(): TrackingCredentialSnapshot {
    return { ...this.props };
  }
}
