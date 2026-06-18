const mongoose = require('mongoose');

mongoose.connect("mongodb://testuser:password321@ac-mjrwuvc-shard-00-00.0qxyo5z.mongodb.net:27017/master_business_os?ssl=true&authSource=admin");

const PayrollPeriod = mongoose.model('PayrollPeriod', new mongoose.Schema({}, { strict: false }));
const PayrollRecord = mongoose.model('PayrollRecord', new mongoose.Schema({}, { strict: false }));

async function test() {
    try {
        const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const todayDate = new Date(todayStr);
        console.log("Today Date:", todayDate);

        const periods = await PayrollPeriod.find().lean();
        console.log("All Periods:", periods.map(p => ({
            id: p._id,
            start: p.start_date,
            end: p.end_date,
            status: p.status
        })));

        let currentPeriod = await PayrollPeriod.findOne({
            start_date: { $lte: todayDate },
            end_date: { $gte: todayDate }
        }).lean();
        console.log("Current Period:", currentPeriod ? currentPeriod._id : "NULL");

        if (currentPeriod) {
            const records = await PayrollRecord.find({ payroll_period_id: currentPeriod._id }).lean();
            let needToPay = 0;
            records.forEach(r => {
                const hasWork = r.timesheet && r.timesheet.some(day => day.startTime && day.startTime.trim() !== '');
                if (hasWork) {
                    const pay = Math.max(0, r.net_pay || 0);
                    if (r.status !== 'PAID') {
                        needToPay += pay;
                    }
                }
            });
            console.log("Need to Pay calculated (with hasWork):", needToPay);
            
            let needToPayWithoutHasWork = 0;
            records.forEach(r => {
                const pay = Math.max(0, r.net_pay || 0);
                if (r.status !== 'PAID') {
                    needToPayWithoutHasWork += pay;
                }
            });
            console.log("Need to Pay calculated (WITHOUT hasWork):", needToPayWithoutHasWork);
        }
        
    } catch (e) {
        console.error(e);
    }
    process.exit(0);
}
test();
