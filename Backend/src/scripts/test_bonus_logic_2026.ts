import { BonusService, BONUS_STRATEGIES } from '../modules/payroll/bonus.service';

function assert(condition: boolean, message: string) {
    if (!condition) {
        console.error(`❌ Assertion Failed: ${message}`);
        process.exit(1);
    }
    console.log(`✅ Passed: ${message}`);
}

async function runTests() {
    console.log('--- Testing Bonus Strategy Resolution ---');

    // 1. Strategy for 2025-2026 legacy
    const stratLegacy = BonusService.getStrategyForDate('2026-02-01');
    assert(stratLegacy.type === 'DAILY_RATE', '2026-02-01 resolves to DAILY_RATE');
    assert(stratLegacy.dailyRate === 35, '2026-02-01 daily rate is 35');

    // 2. Strategy for freeze boundary
    const stratFreezeEnd = BonusService.getStrategyForDate('2026-11-08');
    assert(stratFreezeEnd.type === 'DAILY_RATE', '2026-11-08 resolves to DAILY_RATE');

    // 3. Strategy for 2026-2027 start
    const stratNewYear = BonusService.getStrategyForDate('2026-11-09');
    assert(stratNewYear.type === 'SALARY_PERCENTAGE', '2026-11-09 resolves to SALARY_PERCENTAGE');
    assert(stratNewYear.percentage === 0.0289, '2026-11-09 percentage is 0.0289 (2.89%)');

    // 4. Strategy for future period in 2027
    const strat2027 = BonusService.getStrategyForDate('2027-01-10');
    assert(strat2027.type === 'SALARY_PERCENTAGE', '2027-01-10 resolves to SALARY_PERCENTAGE');

    console.log('\n--- Testing Period Bonus Calculations ---');

    // 5. Calculation under legacy strategy
    const legacyBonus = BonusService.calculatePeriodBonus(stratLegacy, 12, 10000);
    assert(legacyBonus === 12 * 35, `Legacy bonus for 12 days is 420 (got ${legacyBonus})`);

    // 6. Calculation under percentage strategy (User's example: ₹7,000 salary)
    const newBonus7000 = BonusService.calculatePeriodBonus(stratNewYear, 12, 7000);
    const expected7000 = Number((7000 * 0.0289).toFixed(2)); // 202.3
    assert(newBonus7000 === expected7000, `2026-2027 bonus for ₹7,000 is ${expected7000} (got ${newBonus7000})`);

    // 7. Calculation with other salary amounts
    const newBonus14250 = BonusService.calculatePeriodBonus(stratNewYear, 12, 14250);
    const expected14250 = Number((14250 * 0.0289).toFixed(2)); // 411.83
    assert(newBonus14250 === expected14250, `2026-2027 bonus for ₹14,250 is ${expected14250} (got ${newBonus14250})`);

    // 8. 0 salary
    const newBonus0 = BonusService.calculatePeriodBonus(stratNewYear, 0, 0);
    assert(newBonus0 === 0, 'Bonus for ₹0 salary is 0');

    console.log('\n--- Testing Timesheet Day Eligibility ---');
    // Worked day in legacy year
    const dayLegacy = { date: '2026-05-10', startTime: '09:00', endTime: '17:00' };
    assert(BonusService.isDayBonusEligible(dayLegacy, stratLegacy), 'Worked day in legacy year is bonus eligible');

    // Non-worked day
    const dayNotWorked = { date: '2026-05-10', startTime: '', endTime: '' };
    assert(!BonusService.isDayBonusEligible(dayNotWorked, stratLegacy), 'Non-worked day is not bonus eligible');

    // Worked day in new year
    const dayNewYear = { date: '2026-11-20', startTime: '09:00', endTime: '17:00' };
    assert(BonusService.isDayBonusEligible(dayNewYear, stratNewYear), 'Worked day in new year is bonus eligible');

    console.log('\n🎉 ALL BONUS LOGIC UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
    console.error(err);
    process.exit(1);
});
