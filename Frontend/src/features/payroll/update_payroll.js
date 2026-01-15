
const fs = require('fs');
const path = '/Users/priyank/Documents/Master-Business-OS/Frontend/src/features/payroll/Payroll.tsx';

const newRenderContent = `    // Calculate Dashboard Stats
    const dashboardStats = React.useMemo(() => {
        let totalUnpaid = 0;
        let totalAdvance = 0;
        let activeEmployees = 0;

        // Note: We use 'Object.keys(payrollData)' to find loaded data, 
        // or iterate 'employees' and check if data exists.
        // Since we initialize payrollData for all employees in useEffect, it should be fine.
        
        employees.forEach(emp => {
            const data = payrollData[emp.id];
            if (!data) return;

            activeEmployees++;
            const rate = getHourlyRate(emp);
            const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
            const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;
            
            const empTotals = calculatePayrollTotals(
                data.records,
                rate,
                data.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
                loanDeduction,
                currentLoanBalance,
                0
            );
            
            totalUnpaid += empTotals.netPay;
            totalAdvance += empTotals.advanceDeduction;
        });

        return { totalUnpaid, totalAdvance, activeEmployees };
    }, [employees, payrollData]);
    
    // Editing Employee Logic
    const editingEmployee = editingEmployeeId ? employees.find(e => e.id === editingEmployeeId) : null;
    const editingEmployeeData = editingEmployeeId ? payrollData[editingEmployeeId] : null;
    
    // Calculate totals for the editing employee (passed to Modal)
    const editingEmployeeTotals = React.useMemo(() => {
        if (!editingEmployee || !editingEmployeeData) return null;
        const rate = getHourlyRate(editingEmployee);
        const loanDeduction = editingEmployee.loan_active ? (editingEmployee.loan_weekly_deduction || 500) * 2 : 0;
        const currentLoanBalance = editingEmployee.loan_active ? (editingEmployee.loan_balance_amount || 0) : 0;
        
        return calculatePayrollTotals(
            editingEmployeeData.records,
            rate,
            editingEmployeeData.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
            loanDeduction,
            currentLoanBalance,
            0
        );
    }, [editingEmployee, editingEmployeeData]);


    return (
        <div className="min-h-screen flex flex-col gap-6 pb-10">
            {/* Header */}
            <div className="flex-shrink-0">
                <PageHeader
                    title="Payroll"
                    subtitle="Bi-weekly salary calculation and payslip generation"
                />

                {/* Period Selector & Dashboard Cards */}
                <div className="mt-6 flex flex-col gap-6">
                    {/* Period Selector (Full Width or aligned?) Keeping it simple */}
                    <div className="flex items-center bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden w-fit">
                        <button
                            onClick={() => setPeriodOffset(p => p - 1)}
                            className="px-3 py-4 hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors border-r border-gray-100 self-stretch"
                        >
                            <Icons.ChevronDown className="w-4 h-4 rotate-90" />
                        </button>
                        <div className="px-5 py-2 text-center min-w-[220px]">
                            <div className="text-[10px] font-bold text-blue-600 uppercase tracking-widest leading-none mb-1">
                                {period.label}
                            </div>
                            <div className="text-lg font-black text-gray-900 tabular-nums leading-tight mb-0.5">
                                {new Date(period.startStr).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })} — {new Date(period.endStr).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                            </div>
                        </div>
                        <button
                            onClick={() => setPeriodOffset(p => p + 1)}
                            className="px-3 py-4 hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors border-l border-gray-100 self-stretch"
                        >
                            <Icons.ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Dashboard Cards x3 */}
                    <div className="grid grid-cols-3 gap-6">
                        {/* Card 1: Unpaid Obligations */}
                        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col">
                            <div className="text-sm font-medium text-gray-500 mb-2">Unpaid Obligations</div>
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                                    <Icons.Clock className="w-5 h-5 text-red-500" />
                                </div>
                                <div>
                                    <div className="text-2xl font-black text-gray-900">₹{dashboardStats.totalUnpaid.toLocaleString()}</div>
                                    <div className="text-xs text-gray-400">{dashboardStats.activeEmployees} Employees Pending</div>
                                </div>
                            </div>
                        </div>

                        {/* Card 2: Paid This Period */}
                        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col">
                            <div className="text-sm font-medium text-gray-500 mb-2">Paid This Period</div>
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
                                    <Icons.Check className="w-5 h-5 text-green-500" />
                                </div>
                                <div>
                                    <div className="text-2xl font-black text-gray-900">₹0</div>
                                    <div className="text-xs text-gray-400">Successfully Disbursed</div>
                                </div>
                            </div>
                        </div>

                        {/* Card 3: Total Advance Salary */}
                        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col">
                            <div className="text-sm font-medium text-gray-500 mb-2">Total Advance Salary</div>
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                                    <span className="text-blue-600 font-bold text-lg">₹</span>
                                </div>
                                <div>
                                    <div className="text-2xl font-black text-gray-900">₹{dashboardStats.totalAdvance.toLocaleString()}</div>
                                    <div className="text-xs text-gray-400">Issued this Period</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Employee List Table */}
            <GlassCard className="flex-1 overflow-hidden flex flex-col">
                 <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                     <h3 className="font-bold text-gray-800">Employee Payroll</h3>
                     <div className="flex gap-2">
                        {/* Search or Filters could go here */}
                     </div>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto">
                     <table className="w-full text-left border-collapse">
                         <thead className="bg-gray-50 sticky top-0 z-10 text-xs uppercase text-gray-500 font-bold tracking-wider">
                             <tr>
                                 <th className="px-6 py-4">Employee</th>
                                 <th className="px-6 py-4">Department</th>
                                 <th className="px-6 py-4 text-center">Days</th>
                                 <th className="px-6 py-4 text-right">Net Pay</th>
                                 <th className="px-6 py-4 text-center">Status</th>
                                 <th className="px-6 py-4 text-center">Actions</th>
                             </tr>
                         </thead>
                         <tbody className="divide-y divide-gray-100">
                             {employees.map(emp => {
                                 const data = payrollData[emp.id];
                                 if (!data) return null; // Should not happen after load
                                 
                                 const rate = getHourlyRate(emp);
                                 const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
                                 const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;
                                 
                                 const totals = calculatePayrollTotals(
                                     data.records,
                                     rate,
                                     data.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
                                     loanDeduction,
                                     currentLoanBalance,
                                     0
                                 );

                                 return (
                                     <tr key={emp.id} className="hover:bg-gray-50/50 transition-colors group">
                                         <td className="px-6 py-4">
                                             <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold border border-blue-100">
                                                    {emp.profile_picture ? (
                                                        <img src={emp.profile_picture} className="w-full h-full object-cover rounded-xl" />
                                                    ) : (
                                                        emp.first_name[0]
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{emp.name}</div>
                                                    <div className="text-xs text-gray-500">{emp.role}</div>
                                                </div>
                                             </div>
                                         </td>
                                         <td className="px-6 py-4">
                                             <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                 {emp.department}
                                             </span>
                                         </td>
                                         <td className="px-6 py-4 text-center">
                                             <div className="font-bold text-gray-900">{totals.presentDays} <span className="text-gray-400 font-normal">/ {totals.totalDays}</span></div>
                                         </td>
                                         <td className="px-6 py-4 text-right">
                                             <div className="font-bold text-gray-900">₹{totals.netPay.toLocaleString()}</div>
                                             {totals.attendanceBonus > 0 && (
                                                <div className="text-[10px] text-green-600">+₹{totals.attendanceBonus} Bonus</div>
                                             )}
                                         </td>
                                         <td className="px-6 py-4 text-center">
                                             <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-100">
                                                 Draft
                                             </span>
                                         </td>
                                         <td className="px-6 py-4 text-center">
                                             <button 
                                                onClick={() => setEditingEmployeeId(emp.id)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                title="Edit Timesheet"
                                             >
                                                 <Icons.Calendar className="w-5 h-5" />
                                             </button>
                                         </td>
                                     </tr>
                                 );
                             })}
                         </tbody>
                     </table>
                     
                     {employees.length === 0 && !loading && (
                         <div className="p-10 text-center text-gray-400">
                             No employees found.
                         </div>
                     )}
                 </div>
            </GlassCard>

            {/* Timesheet Modal */}
            {editingEmployeeId && editingEmployeeData && editingEmployee && editingEmployeeTotals && (
                <TimesheetModal
                    employee={editingEmployee}
                    dailyRecords={editingEmployeeData.records}
                    updateRecord={(index, field, value) => updateRecord(editingEmployee.id, index, field, value)}
                    advanceEntries={editingEmployeeData.advanceEntries}
                    setAdvanceEntries={(newEntries) => {
                         // Wrapper to handle dispatch logic: if function or value
                         if (typeof newEntries === 'function') {
                             handleUpdateAdvances(editingEmployee.id, newEntries);
                         } else {
                             handleUpdateAdvances(editingEmployee.id, () => newEntries);
                         }
                    }}
                    totals={editingEmployeeTotals}
                    isFinalized={isFinalized}
                    onClose={() => setEditingEmployeeId(null)}
                    currentLoanBalance={editingEmployee.loan_active ? (editingEmployee.loan_balance_amount || 0) : 0}
                    // Pass loan handlers if needed, or implement local form in modal that calls global handler
                    // For now, modal has its own state
                    showLoanForm={showLoanForm}
                    setShowLoanForm={setShowLoanForm}
                    handleCreateLoan={handleCreateLoan}
                />
            )}
        </div>
    );
};
`;

const fileContent = fs.readFileSync(path, 'utf8');

// We want to replace everything from "const SectionTitle =" (line 359ish) down to the end of the file.
// Or finding "return ("
const returnIndex = fileContent.indexOf('return (');
const sectionTitleIndex = fileContent.indexOf('const SectionTitle =');

// Find a good split point. 
// We want to preserve imports and the helpers we defined up to 'handleGeneratePDF' or 'handleCreateLoan'.
const splitPoint = sectionTitleIndex > 0 ? sectionTitleIndex : returnIndex;

if (splitPoint === -1) {
    console.error('Could not find split point');
    process.exit(1);
}

const head = fileContent.substring(0, splitPoint);
const finalContent = head + newRenderContent;

fs.writeFileSync(path, finalContent);
console.log('Successfully updated Payroll.tsx');
