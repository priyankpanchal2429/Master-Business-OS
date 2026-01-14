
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
    bonusBalanceForward: number; // If applicable (prompt implies remaining bonus balance?)
}

// Helper to parse time string to hours (decimal)
// e.g. "08:15" -> 8.25
export const timeToDecimal = (time: string): number => {
    if (!time) return 0;
    const [h, m] = time.split(':').map(Number);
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
            date, dayName, startTime: '', endTime: '', breakMinutes: 0, isTravel: false,
            normalHours: 0, otHours: 0, dailyEarnings: 0, hasLightNightBreak: false
        };
    }

    let start = timeToDecimal(startTime);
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
    let grossDuration = end - start;

    // Deduct Breaks
    let totalBreakHours = breakMinutes / 60;
    if (hasLightNightBreak) {
        totalBreakHours += 1;
    }

    let payableDuration = Math.max(0, grossDuration - totalBreakHours);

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
    const dailyEarnings = normalPay + otPay;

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

export const generateDateRange = (startDate: string, endDate: string) => {
    const dates = [];
    let curr = new Date(startDate);
    const end = new Date(endDate);

    while (curr <= end) {
        dates.push(new Date(curr).toISOString().split('T')[0]);
        curr.setDate(curr.getDate() + 1);
    }
    return dates;
};
