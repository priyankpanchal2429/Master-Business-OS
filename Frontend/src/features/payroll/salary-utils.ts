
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
    loanBalanceForward: number;
    bonusAmount: number;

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
    // normalShiftHours removed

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
    const hasLightNightBreak = actualOut > 21; // Works past 9 PM

    if (isTravel) {
        // Special Case: Travel Days has NO OVERTIME.
        normalHours = actualWorkingHours;
        overtimeHours = 0;
    } else {
        // 1. Calculate raw time after shift end
        let timeAfterShiftEnd = Math.max(0, actualOut - shiftEnd);

        // Dinner Break Logic (8 PM - 9 PM)
        // If they worked past 9 PM, they took a break from 8-9.
        // We must DEDUCT this 1 hour from OT if that hour was "After Shift End".
        if (hasLightNightBreak) {
            // Check overlap of [20, 21] with [shiftEnd, actualOut]
            // We know actualOut > 21, so the break [20, 21] is fully before actualOut.
            // We just need to check if it matches "After Shift End".

            // Overlap Start = Max(ShiftEnd, 20)
            // Overlap End = Min(ActualOut, 21) -> Which is 21 since ActualOut > 21

            const breakStart = 20;
            const breakEnd = 21;

            const overlapStart = Math.max(shiftEnd, breakStart);
            const overlapEnd = Math.min(actualOut, breakEnd);

            if (overlapEnd > overlapStart) {
                const deduction = overlapEnd - overlapStart;
                timeAfterShiftEnd = Math.max(0, timeAfterShiftEnd - deduction);

                // Also reduce Actual Working Hours? User said "dont add in OT".
                // Usually implies they are physically not working.
                // But for safety, let's just reduce the OT potential.
            }
        }

        // 2. OT cannot exceed total actual working hours (e.g. if they just arrived 1h ago)
        // Note: If we deducted from timeAfterShiftEnd, we might need to deduct from ActualWorkingHours too 
        // if we want to be mathematically consistent (Total Pay = Normal + OT).
        // If we don't reduce ActualWorkingHours, the deducted OT hour implicitly becomes Normal Hour 
        // (because Normal = Actual - OT).
        // User said: "dont add... in the OT". 
        // If I move it to Normal, does it matter?
        // Shift 6pm end. Work till 12am. 6h duration.
        // Break 8-9.
        // OT (6-12) = 6h. Deduct 1h = 5h OT.
        // Actual Work (Theory) = 6h.
        // Normal = 6 - 5 = 1h ??? 
        // No, Normal should be capped at NormalShiftHours.
        // So Normal stays at NormalShift.
        // So effectively we just lost 1h of Pay. Correct.
        // BUT `normalHours` logic below: `Math.max(0, actualWorkingHours - overtimeHours)`
        // If Actual=6, OT=5. Normal=1 ??
        // Normal Shift is 9-6 (8h).
        // Actual (arrived 9am) -> 15h gross. 1h break (standard). Actual=14h.
        // Normal=8. OT=6.
        // Adjusted OT=5.
        // New Normal = 14 - 5 = 9h.
        // BUT Normal IS CAPPED at NormalShiftHours elsewhere?
        // No, `normalHours` logic here is purely remainder.
        // Wait, Steps 1-3 logic I wrote previously:
        // `normalHours = Math.max(0, actualWorkingHours - overtimeHours);`
        // This allows Normal to exceed Shift if OT is reduced!
        // This is WRONG if we imply Strict Shift.
        // BUT `timeAfterShiftEnd` is usually the limiting factor.
        // If OT is "After Shift End", then "During Shift" is Normal.
        // If I remove 1h from OT (Dinner), it means that 1h was NOT worked.
        // So I should ALSO reduce `actualWorkingHours`.

        let adjustedActualHours = actualWorkingHours;
        if (hasLightNightBreak) {
            // Deduct the break duration (1h) from Actual Working Hours too, 
            // because they were eating, not working.
            // But valid only if they didn't punch out? 
            // User implies auto-deduction.
            adjustedActualHours = Math.max(0, adjustedActualHours - 1);
        }

        overtimeHours = Math.min(adjustedActualHours, timeAfterShiftEnd);
        normalHours = Math.max(0, adjustedActualHours - overtimeHours);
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
    bonusAmount: number = 0,
    loanDeduction: number = 0,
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

    // ATTENDANCE BONUS (Display Only)
    const attendanceBonus = presentDays * 35;

    // --- STRICT DEDUCTION RULE (User Request) ---
    // 'loanDeduction' input is treated as "Deduction This Period"
    // It must strictly reduce BASIC SALARY.

    // 1. Adjusted Basic = Max(0, Basic - Deduction)
    const originalBasic = totalBasicPay;
    const adjustedBasic = Math.max(0, originalBasic - loanDeduction);

    // 2. Gross = Original Basic + OT + Bonus (Display Value - Before Deductions)
    // User requested "Gross Pay need to show basic salary amount", so we don't deduct Loan here.
    const grossPay = originalBasic + totalOTPay + bonusAmount;

    // 3. Net = (Adjusted Basic + OT + Bonus) - Advance
    // We maintain the legacy "Strict Deduction" logic for the ACTUAL Net Pay calculation:
    // Loan is deducted ONLY from Basic. If Loan > Basic, Basic becomes 0.
    // The visual table checks out: Gross(Basic) - Loan - Advance = Net.
    // (Mathematically, if AdjustedBasic = 0, effectively Net = OT - Advance).
    const netPay = (adjustedBasic + totalOTPay + bonusAmount) - advanceDeduction;

    return {
        totalDays: dailyRecords.length,
        presentDays,
        attendanceBonus,
        totalNormalHours,
        totalOTHours,
        totalBasicPay: Math.round(originalBasic), // Keep original for display?
        // Let's return originalBasic for 'Earnings Breakdown' to show "Basic Salary"
        // But the total breakdown math might look off if we don't show the deduction explicitly.
        // The UI shows: Basic + OT - Advance - Loan.
        // If we want the UI to match `Net Payable` bottom line, the components must sum up.
        // Old UI: Basic + OT - Advance - Loan = Net.
        // New Math: (Basic - Loan) + OT - Advance = Net.
        // Mathematically: Basic + OT - Loan - Advance = Net.
        // Result is IDENTICAL unless Basic < Loan.
        // User said: "If Deduction > Basic ... Adjusted Basic = 0 ... Excess handled separately".
        // If Loan=1000, Basic=800. AdjustedBasic=0.
        // Old Math: 800 + OT - 1000 - Adv. (Could go negative or eat into OT).
        // New Math: 0 + OT - Adv. (Loan capped at 800 effectively for this pay packet).

        // So we return the VALUES that drive the UI.
        // NetPay is the critical result.

        totalOTPay: Math.round(totalOTPay),
        grossPay: Math.round(grossPay),
        netPay: Math.round(netPay),
        advanceDeduction: Math.round(advanceDeduction),
        loanDeduction: Math.round(loanDeduction), // Deduction This Period
        loanBalanceForward: 0,
        bonusAmount: Math.round(bonusAmount),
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
