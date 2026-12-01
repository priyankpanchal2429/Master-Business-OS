import { describe, it, expect } from 'vitest';
import {
    calculateDampedPullDistance,
    shouldTriggerPullRefresh,
} from '../usePullToRefresh';

describe('usePullToRefresh helpers', () => {
    it('returns 0 for non-positive pull distances and applies damped clamping', () => {
        expect(calculateDampedPullDistance(0)).toBe(0);
        expect(calculateDampedPullDistance(-40)).toBe(0);
        expect(calculateDampedPullDistance(100)).toBe(52);
        expect(calculateDampedPullDistance(400, 112)).toBe(112);
    });

    it('triggers refresh only when enabled, idle, and pulled past threshold', () => {
        expect(shouldTriggerPullRefresh(40, 68, false, true)).toBe(false);
        expect(shouldTriggerPullRefresh(68, 68, false, true)).toBe(true);
        expect(shouldTriggerPullRefresh(85, 68, true, true)).toBe(false);
        expect(shouldTriggerPullRefresh(85, 68, false, false)).toBe(false);
    });
});
