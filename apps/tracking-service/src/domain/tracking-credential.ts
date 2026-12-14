export interface TrackingCredentialSnapshot {
  reportId: string;
  lookupHash: string;
  verifierHash: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export class TrackingCredential {
  /**
   * Initializes the dependencies and starting state for tracking
   * credential.
   */
  private constructor(private readonly props: TrackingCredentialSnapshot) {}

  /** Issues tracking credential data for the caller. */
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

  /** Restores the domain object from its stored snapshot. */
  static rehydrate(
    snapshot: TrackingCredentialSnapshot,
  ): TrackingCredential {
    return new TrackingCredential({ ...snapshot });
  }

  /** Returns the identifier linking this record to its report. */
  get reportId(): string {
    return this.props.reportId;
  }

  /** Derives the hash used to look up a stored credential. */
  get lookupHash(): string {
    return this.props.lookupHash;
  }

  /** Checks whether the current value is active. */
  isActive(): boolean {
    return this.props.revokedAt === null;
  }

  /** Marks tracking credential as used. */
  markUsed(now: string): void {
    this.props.lastUsedAt = now;
  }

  /** Revokes tracking credential data for the caller. */
  revoke(now: string): void {
    this.props.revokedAt = now;
  }

  /** Converts the input to snapshot. */
  toSnapshot(): TrackingCredentialSnapshot {
    return { ...this.props };
  }
}
