import React, { useState, useEffect } from 'react';
import './NextPaydayCard.css';

/**
 * Urgency tier thresholds for payday countdown.
 * Each tier drives a different visual treatment.
 */
enum PaydayTier {
  /** Payday is today — celebration mode */
  PAYDAY = 'payday',
  /** 1-2 days — high urgency, heartbeat animation */
  IMMINENT = 'imminent',
  /** 3-5 days — warm glow, hover scale */
  APPROACHING = 'approaching',
  /** 6+ days — clean, static card */
  NORMAL = 'normal',
}

interface NextPaydayCardProps {
  daysUntilPayday: number;
}

/**
 * Determines the urgency tier based on days remaining.
 */
const getTier = (days: number): PaydayTier => {
  if (days === 0) return PaydayTier.PAYDAY;
  if (days <= 2) return PaydayTier.IMMINENT;
  if (days <= 5) return PaydayTier.APPROACHING;
  return PaydayTier.NORMAL;
};

/**
 * Returns the contextual label shown on the bar-chart tooltip.
 */
const getLabel = (days: number): string => {
  if (days === 0) return '💰 PAYDAY!';
  if (days === 1) return 'Tomorrow';
  if (days <= 5) return 'Soon';
  return 'Upcoming';
};

/**
 * Returns dynamic tooltip/badge styles per tier.
 */
const getBadgeStyles = (tier: PaydayTier): string => {
  switch (tier) {
    case PaydayTier.PAYDAY:
      return 'bg-blue-600 text-white font-extrabold shadow-lg npc-bounce';
    case PaydayTier.IMMINENT:
      return 'bg-white text-blue-700 dark:bg-slate-800 dark:text-sky-300 font-bold shadow-md border border-blue-100 dark:border-slate-700';
    case PaydayTier.APPROACHING:
      return 'bg-white/95 text-blue-600 dark:bg-slate-800 dark:text-sky-300 font-semibold shadow-sm border border-blue-50 dark:border-slate-700';
    default:
      return 'bg-white/95 text-blue-600 dark:bg-slate-800 dark:text-sky-300 font-semibold shadow-sm border border-blue-50 dark:border-slate-700';
  }
};

/**
 * Calculates water fill percentage.
 * - Payday (0 days): 100% (flooded celebration)
 * - Tomorrow (1 day): 90% (almost completely full)
 * - Imminent (2 days): 78%
 * - Approaching (3-5 days): 55%
 * - Upcoming (6-10 days): 38%
 * - Normal (11-20 days): 26%
 * - Base (20+ days): 18% (never completely dry)
 */
const getFillPercent = (days: number): number => {
  if (days <= 0) return 100;
  if (days === 1) return 90;
  if (days === 2) return 78;
  if (days <= 5) return 55;
  if (days <= 10) return 38;
  if (days <= 20) return 26;
  return 18;
};

/**
 * NextPaydayCard — Dashboard metric card showing days until next payday.
 */
export const NextPaydayCard: React.FC<NextPaydayCardProps> = ({ daysUntilPayday }) => {
  const tier = getTier(daysUntilPayday);
  const label = getLabel(daysUntilPayday);
  const badgeStyles = getBadgeStyles(tier);
  const fillPercent = getFillPercent(daysUntilPayday);

  /** Animate fill from 0% on mount for a smooth rise effect */
  const [fillMounted, setFillMounted] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setFillMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  /** Build the tier-specific CSS class for the card wrapper */
  const tierClass =
    tier === PaydayTier.PAYDAY ? 'npc-payday' :
    tier === PaydayTier.IMMINENT ? 'npc-imminent' :
    tier === PaydayTier.APPROACHING ? 'npc-approaching' :
    'npc-normal';

  /** Bar heights — the 3rd bar (active) grows taller as payday nears */
  const activeBarHeight =
    tier === PaydayTier.PAYDAY ? '100%' :
    tier === PaydayTier.IMMINENT ? '85%' :
    tier === PaydayTier.APPROACHING ? '78%' :
    '70%';

  return (
    <div
      className={`npc-card ${tierClass} bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-40 relative`}
    >
      {/* Water-level fill — rises based on proximity to payday */}
      <div
        className="npc-fill"
        style={{ height: fillMounted ? `${fillPercent}%` : '0%' }}
      >
        {/* Secondary background swell (slower counter-phase) */}
        <svg className="npc-wave npc-wave-back" viewBox="0 0 1200 200" preserveAspectRatio="none">
          <defs>
            <linearGradient id="npc-grad-back" x1="0" y1="0" x2="0" y2="1">
              <stop className="npc-stop-back-0" offset="0%" />
              <stop className="npc-stop-back-50" offset="50%" />
              <stop className="npc-stop-back-100" offset="100%" />
            </linearGradient>
          </defs>
          <path
            d="M 0,10 C 33,5 67,5 100,10 S 167,15 200,10 S 267,5 300,10 S 367,15 400,10 S 467,5 500,10 S 567,15 600,10 S 667,5 700,10 S 767,15 800,10 S 867,5 900,10 S 967,15 1000,10 S 1033,5 1067,10 S 1133,15 1200,10 L 1200,200 L 0,200 Z"
            fill="url(#npc-grad-back)"
          />
        </svg>

        {/* Foreground wave body & crisp surface tension line */}
        <svg className="npc-wave npc-wave-front" viewBox="0 0 1200 200" preserveAspectRatio="none">
          <defs>
            <linearGradient id="npc-grad-front" x1="0" y1="0" x2="0" y2="1">
              <stop className="npc-stop-front-0" offset="0%" />
              <stop className="npc-stop-front-50" offset="50%" />
              <stop className="npc-stop-front-100" offset="100%" />
            </linearGradient>
          </defs>
          <path
            d="M 0,9 C 50,2 100,2 150,9 S 250,16 300,9 S 400,2 450,9 S 550,16 600,9 S 700,2 750,9 S 850,16 900,9 S 1000,2 1050,9 S 1150,16 1200,9 L 1200,200 L 0,200 Z"
            fill="url(#npc-grad-front)"
          />
          {/* Surface tension refraction crest — strokes ONLY top curve */}
          <path
            className="npc-crest-path"
            d="M 0,9 C 50,2 100,2 150,9 S 250,16 300,9 S 400,2 450,9 S 550,16 600,9 S 700,2 750,9 S 850,16 900,9 S 1000,2 1050,9 S 1150,16 1200,9"
          />
        </svg>

        {/* Ambient rising micro-bubbles inside the dense water body */}
        <div className="npc-bubble npc-bubble-1" />
        <div className="npc-bubble npc-bubble-2" />
        <div className="npc-bubble npc-bubble-3" />
        <div className="npc-bubble npc-bubble-4" />
      </div>

      {/* Tier-specific background effects */}
      {tier === PaydayTier.PAYDAY && (
        <>
          <div className="npc-bg-shimmer rounded-3xl" />
          <div className="npc-confetti-container">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="npc-confetti" />
            ))}
          </div>
        </>
      )}
      {(tier === PaydayTier.IMMINENT || tier === PaydayTier.APPROACHING) && (
        <div className="npc-bg-glow" />
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-4 relative z-10">
        <h3 className="text-slate-600 dark:text-dark-muted font-bold text-[14px]">Next Payday</h3>
      </div>

      {/* Content */}
      <div className="flex justify-between items-end relative z-10">
        <div className="z-10 pb-1">
          <p
            className={`text-[34px] leading-none font-extrabold text-slate-900 dark:text-dark-text tracking-tight ${
              tier === PaydayTier.IMMINENT ? 'npc-heartbeat' : ''
            }`}
          >
            {daysUntilPayday}
            <span className="text-xl font-bold ml-0.5">d</span>
          </p>
        </div>

        {/* Bar Chart — frosted glass aesthetic with prominent active marker */}
        <div className="flex items-end gap-[3px] h-14 pb-1">
          <div className="w-[6px] h-[30%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
          <div className="w-[6px] h-[40%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
          <div
            className="w-[6px] rounded-full bg-blue-600 dark:bg-sky-400 relative shadow-[0_0_10px_rgba(2,132,199,0.6)] dark:shadow-[0_0_10px_rgba(56,189,248,0.5)]"
            style={{ height: activeBarHeight }}
          >
            <div
              className={`absolute -top-7 left-1/2 -translate-x-1/2 text-[9px] px-2 py-0.5 rounded-full whitespace-nowrap ${badgeStyles}`}
            >
              {label}
            </div>
          </div>
          <div className="w-[6px] h-[50%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
          <div className="w-[6px] h-[20%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
          <div className="w-[6px] h-[35%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
          <div className="w-[6px] h-[45%] rounded-full bg-white/70 dark:bg-white/20 shadow-sm" />
        </div>
      </div>
    </div>
  );
};
