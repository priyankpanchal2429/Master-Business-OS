import React from 'react';
import './NextPaydayCard.css';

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

export interface NextPaydayCardProps {
  daysUntilPayday: number;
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

/**
 * NextPaydayCard — Clean Financial Bento card with 4-tier progressive tension
 * and emerald hero celebration on Payday.
 */
export const NextPaydayCard: React.FC<NextPaydayCardProps> = ({ daysUntilPayday }) => {
  const tier = getPaydayTier(daysUntilPayday);

  // Dynamic configuration per tier
  let cardClasses =
    'bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-[0_4px_24px_rgba(0,0,0,0.02)]';
  let title = 'Next Payday';
  let titleClass = 'text-slate-500 dark:text-dark-muted font-bold text-[14px]';
  let badge = 'Upcoming';
  let badgeClass = 'bg-slate-100 dark:bg-dark-border text-slate-600 dark:text-dark-muted font-bold';
  let subtext = 'Scheduled cycle';
  let subtextClass = 'text-[11px] text-slate-400 dark:text-dark-muted font-medium';
  let barHeights = ['30%', '40%', '65%', '50%', '25%', '40%'];
  let inactiveBarClass = 'bg-slate-200/70 dark:bg-dark-border shadow-sm';
  let activeBarClass = 'bg-blue-600 dark:bg-sky-400 shadow-[0_0_10px_rgba(2,132,199,0.5)]';

  if (tier === PaydayTier.APPROACHING) {
    cardClasses =
      'bg-white dark:bg-dark-card border-2 border-sky-300 dark:border-sky-500/60 shadow-[0_6px_25px_rgba(14,165,233,0.12)] hover:scale-[1.015]';
    titleClass = 'text-slate-600 dark:text-slate-300 font-bold text-[14px]';
    badge = `Soon • ${daysUntilPayday} Days`;
    badgeClass =
      'bg-sky-50 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-extrabold';
    subtext = 'Payroll calculation in progress';
    subtextClass = 'text-[11px] text-sky-600 dark:text-sky-400 font-semibold';
    barHeights = ['30%', '45%', '78%', '50%', '30%', '45%'];
    activeBarClass = 'bg-sky-500 dark:bg-sky-400 shadow-[0_0_12px_rgba(14,165,233,0.6)]';
  } else if (tier === PaydayTier.IMMINENT) {
    cardClasses =
      'bg-white dark:bg-dark-card border-2 border-indigo-400 dark:border-indigo-500 shadow-[0_8px_30px_rgba(99,102,241,0.22)] ring-2 ring-indigo-400/20 hover:scale-[1.015]';
    titleClass = 'text-indigo-900 dark:text-indigo-300 font-bold text-[14px]';
    badge = daysUntilPayday === 1 ? '🔥 Tomorrow!' : `🔥 ${daysUntilPayday} Days!`;
    badgeClass = 'bg-indigo-600 text-white font-extrabold shadow-md';
    subtext = 'Disbursement queue armed';
    subtextClass = 'text-[11px] text-indigo-600 dark:text-indigo-300 font-semibold';
    barHeights = ['35%', '50%', '92%', '60%', '40%', '55%'];
    inactiveBarClass = 'bg-indigo-100 dark:bg-indigo-950/60 shadow-sm';
    activeBarClass = 'bg-indigo-600 dark:bg-indigo-400 shadow-[0_0_14px_rgba(99,102,241,0.7)]';
  } else if (tier === PaydayTier.PAYDAY) {
    cardClasses =
      'bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-2xl border-2 border-emerald-300/80 npc-emerald-glow';
    title = '🎉 PAYDAY IS HERE';
    titleClass = 'text-emerald-100 font-extrabold tracking-wide uppercase text-[12px]';
    badge = '💰 READY TO DISBURSE';
    badgeClass = 'bg-white/20 text-white border border-white/40 backdrop-blur-sm font-extrabold';
    subtext = 'All salaries verified & approved';
    subtextClass = 'text-[11px] text-emerald-100 font-medium';
    barHeights = ['45%', '65%', '100%', '75%', '55%', '70%'];
    inactiveBarClass = 'bg-white/30';
    activeBarClass = 'bg-white text-emerald-700 shadow-[0_0_12px_rgba(255,255,255,0.8)]';
  }

  return (
    <div
      role="region"
      aria-label={tier === PaydayTier.PAYDAY ? 'Payday is today' : `Next payday in ${daysUntilPayday} days`}
      className={`npc-card rounded-3xl p-6 flex flex-col justify-between h-40 relative ${cardClasses}`}
    >
      {tier === PaydayTier.PAYDAY && <div className="npc-shimmer-line" aria-hidden="true" />}

      {/* Card Header */}
      <div className="flex justify-between items-start mb-2 relative z-10">
        <h3 className={titleClass}>{title}</h3>
      </div>

      {/* Card Content & Micro-Visual */}
      <div className="flex justify-between items-end relative z-10">
        <div className="z-10 pb-1">
          {tier === PaydayTier.PAYDAY ? (
            <p className="text-[30px] leading-none font-black text-white tracking-tight">
              TODAY! 🎉
            </p>
          ) : (
            <p
              className={`text-[34px] leading-none tracking-tight ${
                tier === PaydayTier.IMMINENT
                  ? 'font-black text-indigo-950 dark:text-indigo-100 npc-heartbeat'
                  : 'font-extrabold text-slate-900 dark:text-dark-text'
              }`}
            >
              {daysUntilPayday}
              <span className="text-xl font-bold ml-0.5">d</span>
            </p>
          )}
          <p className={`mt-2 ${subtextClass}`}>{subtext}</p>
        </div>

        {/* 6-Bar Micro Equalizer with Dynamic Urgency Tooltip */}
        <div className="flex items-end gap-[3px] h-14 pb-1" aria-hidden="true">
          {barHeights.map((h, i) => {
            const isActive = i === 2;
            return (
              <div
                key={i}
                style={{ height: h }}
                className={`w-[6px] rounded-full transition-all duration-300 relative ${
                  isActive ? activeBarClass : inactiveBarClass
                }`}
              >
                {isActive && (
                  <div
                    className={`absolute -top-7 left-1/2 -translate-x-1/2 text-[9px] px-2 py-0.5 rounded-full whitespace-nowrap shadow-sm pointer-events-none ${badgeClass}`}
                  >
                    {badge}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
