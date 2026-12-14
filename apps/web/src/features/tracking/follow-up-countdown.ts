/** Returns remaining seconds. */
export function getRemainingSeconds(
  nextEligibleAt: string | null,
  serverOffsetMs: number,
  clientNow = Date.now(),
): number {
  if (!nextEligibleAt || !Number.isFinite(serverOffsetMs))
    return 0;
  const nextAt = Date.parse(nextEligibleAt);
  if (!Number.isFinite(nextAt)) return 0;
  return Math.max(
    0,
    (nextAt - (clientNow + serverOffsetMs)) / 1_000,
  );
}

/** Formats follow up countdown. */
export function formatFollowUpCountdown(
  remainingSeconds: number,
  locale: 'id' | 'en',
): string {
  if (remainingSeconds <= 0)
    return locale === 'id'
      ? 'Tindak lanjut berikutnya sudah tersedia.'
      : 'The next follow-up is available.';
  if (remainingSeconds < 60) {
    return locale === 'id'
      ? 'Tindak lanjut berikutnya tersedia dalam kurang dari 1 menit.'
      : 'The next follow-up is available in less than 1 minute.';
  }

  const totalMinutes = Math.ceil(remainingSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (locale === 'id') {
    if (hours > 0 && minutes > 0)
      return `Tindak lanjut berikutnya tersedia dalam ${
        hours
      } jam ${
        minutes
      } menit.`;
    if (hours > 0)
      return `Tindak lanjut berikutnya tersedia dalam ${hours} jam.`;
    return `Tindak lanjut berikutnya tersedia dalam ${minutes} menit.`;
  }
  if (hours > 0 && minutes > 0)
    return `The next follow-up is available in ${
      hours
    } hours ${
      minutes
    } minutes.`;
  if (hours > 0)
    return `The next follow-up is available in ${hours} hours.`;
  return `The next follow-up is available in ${minutes} minutes.`;
}
