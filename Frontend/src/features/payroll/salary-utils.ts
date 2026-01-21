
export interface DailyWorkRecord {
    date: string; // YYYY-MM-DD
    dayName: string; // Mon, Tue...
    startTime: string; // HH:mm
    endTime: string; // HH:mm
    breakMinutes: number;
    isTravel: boolean;

    // Computed
    normalHours: number;
    otHours: number;
    dailyEarnings: number;
    hasLightNightBreak: boolean; // 8-9 PM deduction
}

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
    bonusAmount: number;

    loanBalanceForward: number;
    bonusBalanceForward: number;
    presentDays: number;
    attendanceBonus: number;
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

export const calculateDailyStats = (
    date: string,
    startTime: string,
    endTime: string,
    breakMinutes: number,
    isTravel: boolean,
    hourlyRate: number,
    shiftStartTime: string = '09:00',
    shiftEndTime: string = '18:00'
): DailyWorkRecord => {
    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });

    if (!startTime || !endTime) {
        return {
            date,
            dayName,
            startTime: startTime || '',
            endTime: endTime || '',
            breakMinutes,
            isTravel,
            normalHours: 0, otHours: 0, dailyEarnings: 0, hasLightNightBreak: false
        };
    }

    const actualIn = timeToDecimal(startTime);
    let actualOut = timeToDecimal(endTime);
    if (actualOut < actualIn) actualOut += 24;

    // --- STEP 1: CALCULATE NORMAL SHIFT HOURS ---
    const shiftStart = timeToDecimal(shiftStartTime);
    let shiftEnd = timeToDecimal(shiftEndTime);
    if (shiftEnd < shiftStart) shiftEnd += 24;

    const breakHours = (breakMinutes ?? 60) / 60;
    const normalShiftHours = Math.max(0, (shiftEnd - shiftStart) - breakHours);

    // --- STEP 2: CALCULATE ACTUAL WORKING HOURS ---
    // Clamp ActualIn to ShiftStart for OT safety (as per backend logic decision)
    const effectiveIn = Math.max(actualIn, shiftStart);
    // But for "Actual Working Hours" we should usually count what they worked?
    // Backend logic: "effectiveIn = Math.max(actualIn, shiftStart)" was the decision to satisfy "No OT before Shift Start".
    // We will mirror backend exactly.

    // Total Duration considering the effective start
    const actualDurationGross = actualOut - effectiveIn;
    // Note: If they arrived EARLY (e.g. 8am for 9am shift), effectiveIn=9am. actualDuration is 9am-End.
    // If they arrived LATE (10am), effectiveIn=10am. actualDuration is 10am-End.
    // This is correct.

    const actualWorkingHours = Math.max(0, actualDurationGross - breakHours);

    // --- STEP 3: SPLIT HOURS (STRICT OVERTIME AFTER SHIFT END) ---
    // User Rule: "Count the OT time after the shift time end".
    // OT is exactly the duration worked AFTER shift end.

    let normalHours = 0;
    let overtimeHours = 0;

    if (isTravel) {
        // Special Case: Travel Days has NO OVERTIME.
        normalHours = actualWorkingHours;
        overtimeHours = 0;
    } else {
        // 1. Calculate raw time after shift end
        const timeAfterShiftEnd = Math.max(0, actualOut - shiftEnd);

        // 2. OT cannot exceed total actual working hours (e.g. if they just arrived 1h ago)
        overtimeHours = Math.min(actualWorkingHours, timeAfterShiftEnd);

        // 3. Normal Hours is the remainder
        normalHours = Math.max(0, actualWorkingHours - overtimeHours);
    }

    // --- STEP 4: SALARY CALCULATION ---
    // Refine OT logic moved to Step 3.


    const normalPay = normalHours * hourlyRate;
    const otPay = overtimeHours * (hourlyRate * 1.5);
    const dailyEarnings = Number((normalPay + otPay).toFixed(2));

    return {
        date,
        dayName,
        startTime,
        endTime,
        breakMinutes,
        isTravel,
        normalHours: Number(normalHours.toFixed(2)),
        otHours: Number(overtimeHours.toFixed(2)),
        dailyEarnings,
        hasLightNightBreak: false // Deprecated/Removed from logic
    };
};

export const calculatePayrollTotals = (
    dailyRecords: DailyWorkRecord[],
    hourlyRate: number,
    advanceDeduction: number,
    _loanDeduction: number,
    currentLoanBalance: number,
    bonusAmount: number,
    loanDeductionOverride?: number // Optional manual override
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
        totalOTPay += ot * (rate * 1.5);
        if (r.startTime && r.endTime) {
            presentDays++;
        }
    });

    // Attendance bonus: 35 per present day (DISPLAY ONLY, NOT in Final Pay)
    const attendanceBonus = presentDays * 35;

    const grossPay = totalBasicPay + totalOTPay + bonusAmount;

    // User requested removal of default deduction.
    // We use the override (manual input) if provided, otherwise 0.
    // The 'loanDeduction' param passed might be the old auto-calc, so we ignore it or use it as fallback?
    // Let's assume the caller will pass 0 for loanDeduction if they want no default.
    // But to be safe and explicit:
    const effectiveLoanDeduction = loanDeductionOverride !== undefined ? loanDeductionOverride : 0;

    const actualLoanDeduction = Math.min(effectiveLoanDeduction, currentLoanBalance);
    const netPay = grossPay - advanceDeduction - actualLoanDeduction;

    return {
        totalDays: dailyRecords.length,
        presentDays,
        attendanceBonus,
        totalNormalHours,
        totalOTHours,
        totalBasicPay: Math.round(totalBasicPay),
        totalOTPay: Math.round(totalOTPay),
        grossPay: Math.round(grossPay),
        netPay: Math.round(netPay),
        advanceDeduction: Math.round(advanceDeduction),
        loanDeduction: Math.round(actualLoanDeduction),
        bonusAmount: Math.round(bonusAmount),
        loanBalanceForward: Math.round(Math.max(0, currentLoanBalance - actualLoanDeduction)),
        bonusBalanceForward: 0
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
