import { describe, it, expect } from 'vitest';
import React from 'react';
import { NextPaydayCard } from '../NextPaydayCard';
import { getPaydayTier, PaydayTier } from '../paydayTier';

describe('NextPaydayCard logic and rendering', () => {
  describe('getPaydayTier', () => {
    it('returns PAYDAY for 0 days or negative days', () => {
      expect(getPaydayTier(0)).toBe(PaydayTier.PAYDAY);
      expect(getPaydayTier(-1)).toBe(PaydayTier.PAYDAY);
    });

    it('returns IMMINENT for 1 and 2 days', () => {
      expect(getPaydayTier(1)).toBe(PaydayTier.IMMINENT);
      expect(getPaydayTier(2)).toBe(PaydayTier.IMMINENT);
    });

    it('returns APPROACHING for 3, 4, and 5 days', () => {
      expect(getPaydayTier(3)).toBe(PaydayTier.APPROACHING);
      expect(getPaydayTier(4)).toBe(PaydayTier.APPROACHING);
      expect(getPaydayTier(5)).toBe(PaydayTier.APPROACHING);
    });

    it('returns NORMAL for 6 or more days', () => {
      expect(getPaydayTier(6)).toBe(PaydayTier.NORMAL);
      expect(getPaydayTier(8)).toBe(PaydayTier.NORMAL);
      expect(getPaydayTier(30)).toBe(PaydayTier.NORMAL);
    });
  });

  describe('NextPaydayCard element structure', () => {
    it('renders celebration hero card on Payday (0 days)', () => {
      const element = NextPaydayCard({ daysUntilPayday: 0 }) as React.ReactElement<any>;
      expect(element).toBeDefined();
      expect(element.props.role).toBe('region');
      expect(element.props['aria-label']).toBe('Payday is today');
      expect(element.props.className).toContain('npc-emerald-glow');
      expect(element.props.className).toContain('from-emerald-600');
    });

    it('renders imminent heartbeat card for 1 day left', () => {
      const element = NextPaydayCard({ daysUntilPayday: 1 }) as React.ReactElement<any>;
      expect(element).toBeDefined();
      expect(element.props['aria-label']).toBe('Next payday in 1 days');
      expect(element.props.className).toContain('border-indigo-400');
    });

    it('renders approaching card for 4 days left', () => {
      const element = NextPaydayCard({ daysUntilPayday: 4 }) as React.ReactElement<any>;
      expect(element).toBeDefined();
      expect(element.props['aria-label']).toBe('Next payday in 4 days');
      expect(element.props.className).toContain('border-sky-300');
    });

    it('renders standard card for 10 days left', () => {
      const element = NextPaydayCard({ daysUntilPayday: 10 }) as React.ReactElement<any>;
      expect(element).toBeDefined();
      expect(element.props['aria-label']).toBe('Next payday in 10 days');
      expect(element.props.className).toContain('border-slate-100');
    });
  });
});
