
export interface DailyWorkRecord {
    date: string; // YYYY-MM-DD
    dayName: string; // Mon, Tue...
    // Regular
    startTime: string; // HH:mm
    endTime: string; // HH:mm
    // Travel
    travelStartTime?: string;
    travelEndTime?: string;
    // Overtime (Explicit)
    otStartTime?: string;
    otEndTime?: string;
    breakMinutes: number;
    isTravel: boolean; // Deprecated but kept for compatibility/UI logic if needed
    // Computed
    normalHours: number;
    otHours: number;
    dailyEarnings: number;
    graceMinutes?: number;
    hasLightNightBreak: boolean; // Deprecated
}

export interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

// Helper: Format decimal hours to H.MM (e.g., 8.75 -> "8.45")
export const formatDecimalAsTime = (hours: number): string => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}.${m.toString().padStart(2, '0')}`;
};

// Helper: Format Time Equation
// "8:15 am - 6:00 pm - 60m BRK = 8.45"
// If OT > 0: "8:15 am - 6:00 pm - 60m BRK + 1h OT = 9.45"
export const formatTimeEquation = (
    startTime: string | undefined,
    endTime: string | undefined,
    breakMinutes: number,
    normalHours: number,
    otHours: number
): string => {
    if (!startTime || !endTime) return '-';

    const format12 = (t: string) => {
        const [h, m] = t.split(':').map(Number);
        const p = h >= 12 ? 'pm' : 'am';
        const h12 = h % 12 || 12;
        return `${h12}:${m.toString().padStart(2, '0')} ${p}`;
    };

    const s = format12(startTime);
    const e = format12(endTime);
    // Total decimal hours = normalHours + otHours
    // Note: 'normalHours' from DailyWorkRecord usually excludes Break but excludes OT?
    // User logic: "8:15 - 6:00 - 60m = 8.45". 
    // And "add 1 OT = 9.45". 
    // So Total = Normal + OT.
    const total = normalHours + otHours;

    let eq = `${s} - ${e} - ${breakMinutes}m break`;
    if (otHours > 0) {
        eq += ` + ${formatDecimalAsTime(otHours)} OT`;
    }
    eq += ` = ${formatDecimalAsTime(total)}`;
    return eq;
};

export interface PayslipTotals {
    totalDays: number;
    totalNormalHours: number;
    totalOTHours: number;
    totalBasicPay: number;
    totalOTPay: number;
    grossPay: number;
    netPay: number;

    // Deductions/Additions
    advanceDeduction: number;
    loanDeduction: number;
    presentDays: number;
    manualAdditions: number;
    manualDeductions: number;
    loanBalanceForward: number;
}

export const toLocalISO = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// Helper to parse time string to hours (decimal)
// e.g. "08:15" -> 8.25
export const timeToDecimal = (time: string): number => {
    if (!time) return 0;
    // Normalize: remove space, lowercase
    const clean = time.toLowerCase().trim();
    let [hStr, mStr] = clean.split(':');

    // Handle AM/PM
    let offset = 0;
    if (mStr && mStr.includes('pm')) {
        offset = 12;
        mStr = mStr.replace('pm', '');
    } else if (mStr && mStr.includes('am')) {
        mStr = mStr.replace('am', '');
    } else if (hStr.includes('pm')) {
        // Case like "6pm"
        offset = 12;
        hStr = hStr.replace('pm', '');
    }

    let h = Number(hStr);
    const m = Number(mStr) || 0;

    if (offset === 12 && h < 12) h += 12;
    if (clean.includes('am') && h === 12) h = 0; // 12 AM is 0

    return h + m / 60;
};

export const DINNER_BREAK_START_HOUR = 20; // 8:00 PM
export const DINNER_BREAK_END_HOUR = 21; // 9:00 PM
export const GRACE_ELIGIBLE_SHIFT_START_MINUTES = 8 * 60 + 15; // 8:15 AM
export const GRACE_ELIGIBLE_SHIFT_END_MINUTES = 18 * 60; // 6:00 PM
export const MORNING_GRACE_MINUTES = 10; // Until 8:25 AM

/**
 * Checks whether an employee shift matches the official 8:15 AM – 6:00 PM window
 * eligible for the 10-minute morning grace and arrival clamping rule.
 */
export const isMorningGraceShift = (shiftStartTime?: string, shiftEndTime?: string): boolean => {
    if (!shiftStartTime || !shiftEndTime) return false;
    const shiftStartMin = Math.round(timeToDecimal(shiftStartTime) * 60);
    const shiftEndMin = Math.round(timeToDecimal(shiftEndTime) * 60);
    return (
        shiftStartMin === GRACE_ELIGIBLE_SHIFT_START_MINUTES &&
        shiftEndMin === GRACE_ELIGIBLE_SHIFT_END_MINUTES
    );
};

/**
 * Resolves payable regular start hour (decimal) for an employee shift.
 * Applies only to 8:15 AM – 6:00 PM shifts:
 * - Early arrivals (< 8:15 AM) clamp to 8:15 AM (no extra regular pay).
 * - Arrivals within grace (8:15 AM – 8:25 AM) snap to 8:15 AM (no deduction).
 * - Arrivals after 8:25 AM deduct only minutes beyond 8:25 AM (actualStart - 10 min).
 * - Arrivals at/after 6:00 PM remain unshifted so post-shift OT yields zero regular hours.
 */
export const resolveEffectiveRegularStart = (
    rawStartDec: number,
    shiftStartTime?: string,
    shiftEndTime?: string
): number => {
    if (!isMorningGraceShift(shiftStartTime, shiftEndTime)) {
        return rawStartDec;
    }

    const startMin = Math.round(rawStartDec * 60);
    if (startMin >= GRACE_ELIGIBLE_SHIFT_END_MINUTES) {
        return rawStartDec;
    }

    const graceCutoffMin = GRACE_ELIGIBLE_SHIFT_START_MINUTES + MORNING_GRACE_MINUTES;
    if (startMin <= graceCutoffMin) {
        return GRACE_ELIGIBLE_SHIFT_START_MINUTES / 60;
    }

    return (startMin - MORNING_GRACE_MINUTES) / 60;
};

/**
 * Returns applied morning grace minutes (1-10) when an 8:15 AM - 6:00 PM worker clocks in
 * strictly within the grace window (8:16 AM - 8:25 AM). Returns 0 outside that window
 * (<= 8:15 AM, > 8:25 AM, or non-eligible shifts).
 */
export const calculateMorningGraceMinutes = (
    startTime?: string,
    shiftStartTime?: string,
    shiftEndTime?: string
): number => {
    if (!startTime || !isMorningGraceShift(shiftStartTime, shiftEndTime)) {
        return 0;
    }

    const startMin = Math.round(timeToDecimal(startTime) * 60);
    const graceCutoffMin = GRACE_ELIGIBLE_SHIFT_START_MINUTES + MORNING_GRACE_MINUTES;
    if (startMin > GRACE_ELIGIBLE_SHIFT_START_MINUTES && startMin <= graceCutoffMin) {
        return startMin - GRACE_ELIGIBLE_SHIFT_START_MINUTES;
    }

    return 0;
};

/**
 * Calculates net automatic overtime hours for a post-shift interval [startDec, endDec],
 * deducting overlap with the fixed 8:00 PM – 9:00 PM dinner break.
 */
export const calculateAutoOTWithDinnerBreak = (startDec: number, endDec: number): number => {
    if (endDec <= startDec) return 0;
    const grossOT = endDec - startDec;
    const dinnerOverlap = Math.max(
        0,
        Math.min(endDec, DINNER_BREAK_END_HOUR) - Math.max(startDec, DINNER_BREAK_START_HOUR)
    );
    return Math.max(0, grossOT - dinnerOverlap);
};

export const calculateDailyStats = (
    date: string,
    startTime: string,
    endTime: string,
    breakMinutes: number,
    isTravel: boolean,
    hourlyRate: number,
    shiftEndTime: string = '18:00',
    travelStartTime?: string,
    travelEndTime?: string,
    otStartTime?: string,
    otEndTime?: string,
    shiftStartTime?: string
): DailyWorkRecord => {
    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });

    // Remove aggressive reset. If time fields are empty, regular calculations will naturally handle them.

    // --- 1. Calculate REGULAR Hours (1x Rate) ---
    // Inputs: startTime, endTime, breakMinutes
    // Logic: Duration - Break

    let regularHours = 0;
    let autoOTHours = 0;
    let graceMinutes = 0;

    if (startTime && endTime) {
        const rStart = timeToDecimal(startTime);
        let rEnd = timeToDecimal(endTime);
        if (rEnd < rStart) rEnd += 24;

        // Auto-OT Logic: Split work into Regular (before shiftEnd) and OT (after shiftEnd)
        // Default shift end is 18:00 (6 PM)
        const shiftEndDec = timeToDecimal(shiftEndTime) || 18;

        if (rEnd > rStart) {
            graceMinutes = calculateMorningGraceMinutes(startTime, shiftStartTime, shiftEndTime);
            const effectiveRegStart = resolveEffectiveRegularStart(rStart, shiftStartTime, shiftEndTime);

            // Regular Interval: [effectiveRegStart, min(WorkEnd, ShiftEnd)]
            // Early departure before shiftEnd is computed independently of morning grace.
            const effectiveRegEnd = Math.min(rEnd, shiftEndDec);
            const grossRegular = Math.max(0, effectiveRegEnd - effectiveRegStart);

            // OT Interval: [max(rawWorkStart, ShiftEnd), WorkEnd]
            const effectiveOTStart = Math.max(rStart, shiftEndDec);

            // Break Logic: Deduct from Regular Hours first
            const breakHours = (breakMinutes || 0) / 60;
            regularHours = Math.max(0, grossRegular - breakHours);

            // Auto OT: deduct fixed 8:00 PM - 9:00 PM dinner break for all employees
            autoOTHours = calculateAutoOTWithDinnerBreak(effectiveOTStart, rEnd);
        }
    }

    // --- 2. Calculate TRAVEL Hours (1x Rate) ---
    // Inputs: travelStartTime, travelEndTime
    // Logic: Duration (No break by default)

    let travelHours = 0;
    if (travelStartTime && travelEndTime) {
        const tStart = timeToDecimal(travelStartTime);
        let tEnd = timeToDecimal(travelEndTime);
        if (tEnd < tStart) tEnd += 24;

        travelHours = Math.max(0, tEnd - tStart);
    }

    // --- 3. Calculate OVERTIME Hours (1.5x Rate) ---
    // Inputs: otStartTime, otEndTime
    // Logic: Duration (No break by default)
    // NOTE: Explicit OT + Auto-calculated OT (post-shift)

    let otHours = 0;
    if (otStartTime && otEndTime) {
        const oStart = timeToDecimal(otStartTime);
        let oEnd = timeToDecimal(otEndTime);
        if (oEnd < oStart) oEnd += 24;

        otHours = Math.max(0, oEnd - oStart);
    }

    // --- 4. Totals & Pay ---
    // Total OT = Explicit OT + Auto OT
    const finalOTHours = otHours + autoOTHours;
    const normalHours = regularHours + travelHours;

    const normalPay = normalHours * hourlyRate;
    const overtimePay = finalOTHours * (hourlyRate * 1.5);
    const dailyEarnings = Number((normalPay + overtimePay).toFixed(2));

    return {
        date,
        dayName,
        startTime: startTime || '',
        endTime: endTime || '',
        travelStartTime: travelStartTime || '',
        travelEndTime: travelEndTime || '',
        otStartTime: otStartTime || '',
        otEndTime: otEndTime || '',
        breakMinutes,
        isTravel,
        normalHours: Number(normalHours.toFixed(2)),
        otHours: Number(finalOTHours.toFixed(2)),
        dailyEarnings,
        graceMinutes,
        hasLightNightBreak: false
    };
};

/**
 * Single source of truth for daily bonus calculation rate (2025–2026 legacy).
 */
export const DAILY_BONUS_RATE = 35;
export const BONUS_PERCENTAGE_RATE = 0.0289;
export const NEW_OPERATING_YEAR_START = '2026-11-09';

export interface BonusStrategyFrontend {
    type: 'DAILY_RATE' | 'SALARY_PERCENTAGE';
    rate: number;
}

/**
 * Returns the bonus strategy for a given period start or record date.
 */
export const getBonusStrategyForDate = (dateStr?: string | Date): BonusStrategyFrontend => {
    if (!dateStr) return { type: 'DAILY_RATE', rate: DAILY_BONUS_RATE };
    const dateObj = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    const boundary = new Date(NEW_OPERATING_YEAR_START);
    if (dateObj >= boundary) {
        return { type: 'SALARY_PERCENTAGE', rate: BONUS_PERCENTAGE_RATE };
    }
    return { type: 'DAILY_RATE', rate: DAILY_BONUS_RATE };
};

/**
 * Calculates bonus for a period based on the period date, worked days, and period earnings.
 */
export const calculatePeriodBonus = (
    dateStr: string | Date | undefined,
    presentDays: number,
    periodEarnings: number = 0
): number => {
    const strategy = getBonusStrategyForDate(dateStr);
    if (strategy.type === 'SALARY_PERCENTAGE') {
        return Number(((periodEarnings || 0) * strategy.rate).toFixed(2));
    }
    return presentDays * strategy.rate;
};

/**
 * Single source of truth to check if an employee worked on a given timesheet day.
 * True if regular startTime, travelStartTime, or otStartTime is recorded.
 */
export const isDayPresent = (record?: { startTime?: string; travelStartTime?: string; otStartTime?: string } | null): boolean => {
    if (!record) return false;
    return !!(
        (record.startTime && record.startTime.trim() !== '') ||
        (record.travelStartTime && record.travelStartTime.trim() !== '') ||
        (record.otStartTime && record.otStartTime.trim() !== '')
    );
};

/**
 * Calculates bonus for a period by splitting at NEW_OPERATING_YEAR_START boundary.
 * Days before boundary: DAILY_RATE × DAILY_BONUS_RATE
 * Days from boundary onward: SALARY_PERCENTAGE × daily earnings
 * This is the correct approach for periods that straddle the boundary.
 */
export const calculateSplitBonus = (
    records: Array<{ date: string; normalHours: number; otHours: number; dailyEarnings: number; startTime?: string; travelStartTime?: string; otStartTime?: string }>
): { bonusAmount: number; oldDays: number; newDays: number; strategyType: 'DAILY_RATE' | 'SALARY_PERCENTAGE' | 'SPLIT' } => {
    const boundary = new Date(NEW_OPERATING_YEAR_START);
    let oldDays = 0;
    let newDays = 0;
    let oldBonus = 0;
    let newBonus = 0;

    records.forEach(r => {
        if (!isDayPresent(r)) return;

        const recordDate = new Date(r.date);
        if (recordDate >= boundary) {
            newDays++;
            newBonus += Number(((r.dailyEarnings || 0) * BONUS_PERCENTAGE_RATE).toFixed(2));
        } else {
            oldDays++;
            oldBonus += DAILY_BONUS_RATE;
        }
    });

    let strategyType: 'DAILY_RATE' | 'SALARY_PERCENTAGE' | 'SPLIT' = 'DAILY_RATE';
    if (newDays > 0 && oldDays > 0) {
        strategyType = 'SPLIT';
    } else if (newDays > 0 || (records.length > 0 && new Date(records[records.length - 1].date) >= boundary)) {
        strategyType = 'SALARY_PERCENTAGE';
    }

    return { bonusAmount: Number((oldBonus + newBonus).toFixed(2)), oldDays, newDays, strategyType };
};

export const calculatePayrollTotals = (
    dailyRecords: DailyWorkRecord[],
    hourlyRate: number,
    advanceDeduction: number,
    loanDeduction: number = 0,
    manualAdditions: number = 0,
    manualDeductions: number = 0
) => {
    let totalNormalHours = 0;
    let totalOTHours = 0;
    let totalBasicPay = 0;
    let totalOTPay = 0;
    let presentDays = 0;

    dailyRecords.forEach(r => {
        const norm = Number(r.normalHours) || 0;
        const ot = Number(r.otHours) || 0;
        const rate = Number(hourlyRate) || 0;

        totalNormalHours += norm;
        totalOTHours += ot;
        totalBasicPay += norm * rate;
        totalOTPay += ot * (rate * (Number(process.env.GLOBAL_MULTIPLIER) || 1.5));
        if (isDayPresent(r)) {
            presentDays++;
        }
    });

    // --- DEDUCTION & EARNINGS RULES ---
    // 1. Adjusted Basic = Max(0, Basic - Loan Deduction) for display purposes
    const originalBasic = totalBasicPay;
    const adjustedBasic = Math.max(0, originalBasic - loanDeduction);

    // 2. Gross = Original Basic (Strictly Basic Salary as per User Request)
    // "in Gross Pay amount is basic salary dont add anything init."
    const grossPay = originalBasic;

    // 3. Net Pay = Total Earnings (Basic + OT + Manual Additions) - Total Deductions (Advance + Loan + Manual Deductions)
    const netPay = (originalBasic + totalOTPay + manualAdditions) - (advanceDeduction + loanDeduction + manualDeductions);

    return {
        totalDays: dailyRecords.length,
        presentDays,
        totalNormalHours,
        totalOTHours,
        totalBasicPay: Math.round(originalBasic),
        totalOTPay: Math.round(totalOTPay),
        grossPay: Math.round(grossPay),
        netPay: Math.round(netPay),
        advanceDeduction: Math.round(advanceDeduction),
        loanDeduction: Math.round(loanDeduction),
        loanBalanceForward: 0,
        manualAdditions: Math.round(manualAdditions),
        manualDeductions: Math.round(manualDeductions)
    };
};

export const generateDateRange = (startDate: string, endDate: string) => {
    const dates = [];
    const curr = new Date(startDate);
    const end = new Date(endDate);

    while (curr <= end) {
        dates.push(new Date(curr).toISOString().split('T')[0]);
        curr.setDate(curr.getDate() + 1);
    }
    return dates;
};
