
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

// Helper: Calculate standard work day logic
export const calculateDailyStats = (
    date: string,
    startTime: string,
    endTime: string,
    breakMinutes: number,
    isTravel: boolean,
    hourlyRate: number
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

    const start = timeToDecimal(startTime);
    let end = timeToDecimal(endTime);

    // Handle crossing midnight (e.g., 18:00 to 02:00 -> 18.0 to 26.0)
    if (end < start) {
        end += 24;
    }

    // Mandatory 8PM-9PM (20:00-21:00) break logic
    // "If an employee works up to 12:00 AM, a mandatory 1-hour break between 8:00–9:00 PM must be deducted"
    // We assume this applies if the shift covers 20:00-21:00 completely.
    let hasLightNightBreak = false;
    if (start <= 20 && end >= 21) {
        hasLightNightBreak = true; // effectively we will deduct 1 hour from payable time or treat as non-work?
        // User says "deducted from payable hours". 
        // Usually standard break is deducted manually. 
        // This sounds like an EXTRA deduction or part of the adjustable break?
        // "manually adjustable break (default 1 hour)... a mandatory 1-hour break between 8:00–9:00 PM must be deducted"
        // I will add this to the total break deduction.
    }

    // Calculate Duration
    const grossDuration = end - start;

    // Deduct Breaks
    let totalBreakHours = breakMinutes / 60;
    if (hasLightNightBreak) {
        totalBreakHours += 1;
    }

    const payableDuration = Math.max(0, grossDuration - totalBreakHours);

    // Split into Normal vs OT
    // "Shifts are typically 8:15 AM–6:00 PM"
    // "Overtime is paid... after 6:00 PM" (18.0)
    // "Except on travel days, where all hours are paid at normal rate"

    const OT_START_THRESHOLD = 18.0; // 6:00 PM

    let normalHours = 0;
    let otHours = 0;

    if (isTravel) {
        // Travel: All hours are normal
        normalHours = payableDuration;
        otHours = 0;
    } else {
        // Regular Day: Split at 18:00
        // But we must account for where the break happened. 
        // Usually breaks happen during normal time (lunch). 
        // The "Late Night Break" (20-21) happens during OT time.

        // Simplification: 
        // 1. Calculate potential Normal Hours (Start -> min(End, 18.0)) - Standard Break
        // 2. Calculate potential OT Hours (max(Start, 18.0) -> End) - Late Night Break

        // Assume Standard Break falls in Normal Time (Lunch)
        // Assume Late Night Break falls in OT Time (Dinner)

        const standardBreakHrs = breakMinutes / 60;

        // Normal Window Calculation
        const normalEnd = Math.min(end, OT_START_THRESHOLD);
        const normalDurationGross = Math.max(0, normalEnd - start);
        // Deduct standard break from normal time (clamped)
        normalHours = Math.max(0, normalDurationGross - standardBreakHrs);

        // OT Window Calculation
        const otStart = Math.max(start, OT_START_THRESHOLD);
        const otDurationGross = Math.max(0, end - otStart);
        // Deduct late night break from OT time
        const lateNightBreakHrs = hasLightNightBreak ? 1 : 0;
        otHours = Math.max(0, otDurationGross - lateNightBreakHrs);
    }

    // Calculate Earnings
    const normalPay = normalHours * hourlyRate;
    const otPay = otHours * (hourlyRate * 1.5);
    const dailyEarnings = Number((normalPay + otPay).toFixed(2));

    return {
        date,
        dayName,
        startTime,
        endTime,
        breakMinutes,
        isTravel,
        normalHours,
        otHours,
        dailyEarnings,
        hasLightNightBreak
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
