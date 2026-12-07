/**
 * Urgency tier thresholds for payday countdown.
 * Drives progressive visual escalation toward payday.
 */
export enum PaydayTier {
  /** Payday is today — luminous emerald hero celebration */
  PAYDAY = 'payday',
  /** 1-2 days — high urgency, rhythmic heartbeat pulse */
  IMMINENT = 'imminent',
  /** 3-5 days — sky-blue glow & calculation badge */
  APPROACHING = 'approaching',
  /** 6+ days — clean standard dashboard metric card */
  NORMAL = 'normal',
}

/**
 * Determines urgency tier from days remaining.
 */
export const getPaydayTier = (days: number): PaydayTier => {
  if (days <= 0) return PaydayTier.PAYDAY;
  if (days <= 2) return PaydayTier.IMMINENT;
  if (days <= 5) return PaydayTier.APPROACHING;
  return PaydayTier.NORMAL;
};
