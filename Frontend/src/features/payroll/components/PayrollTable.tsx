import React from 'react';
import { DndContext, closestCenter, DragEndEvent, SensorDescriptor, SensorOptions } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { PayrollTableRow } from './PayrollTableRow';
import { UIEmployee, PayrollEmployeeData, CalculatedEmployeeTotals } from '../types';

interface PayrollTableProps {
    employees: UIEmployee[];
    tableRows: Array<{
        emp: UIEmployee;
        totals: CalculatedEmployeeTotals | null;
        isPaid: boolean;
    }>;
    payrollData: Record<string, PayrollEmployeeData>;
    loading: boolean;
    sensors: SensorDescriptor<SensorOptions>[];
    onDragEnd: (event: DragEndEvent) => void;
    onViewPayslip: (emp: UIEmployee) => void;
    onEditTimesheet: (empId: string) => void;
    onTogglePaid: (empId: string) => void;
}

export const PayrollTable: React.FC<PayrollTableProps> = ({
    employees,
    tableRows,
    payrollData,
    loading,
    sensors,
    onDragEnd,
    onViewPayslip,
    onEditTimesheet,
    onTogglePaid
}) => {
    return (
        <div className="flex-1 overflow-hidden flex flex-col bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-sm font-['DM_Sans',sans-serif]">
            <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse min-w-[1000px]">
                    <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-dark-bg border-b border-slate-200 dark:border-dark-border">
                        <tr className="text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                            <th className="px-4 py-3.5">Employee</th>
                            <th className="px-2 py-3.5 text-center">Gross Pay</th>
                            <th className="px-2 py-3.5 text-center">Overtime</th>
                            <th className="px-2 py-3.5 text-center">Advance</th>
                            <th className="px-2 py-3.5 text-center">Loan EMI</th>
                            <th className="px-2 py-3.5 text-center">Adjustments</th>
                            <th className="px-2 py-3.5 text-center">Bonus (YTD)</th>
                            <th className="px-2 py-3.5 text-center">Net Payable</th>
                            <th className="px-2 py-3.5 text-center">Status</th>
                            <th className="px-2 py-3.5 text-center">Actions</th>
                        </tr>
                    </thead>
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={onDragEnd}
                    >
                        <tbody className="divide-y divide-slate-100 dark:divide-dark-border text-sm">
                            <SortableContext
                                items={employees.map(e => e.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                {tableRows.map((row) => {
                                    const { emp, totals, isPaid } = row;

                                    if (!totals) {
                                        return (
                                            <tr key={emp.id}>
                                                <td colSpan={10} className="px-6 py-4 text-center text-slate-500 dark:text-dark-muted text-xs animate-pulse">
                                                    Loading payroll data...
                                                </td>
                                            </tr>
                                        );
                                    }

                                    return (
                                        <PayrollTableRow
                                            key={emp.id}
                                            emp={emp}
                                            totals={totals}
                                            isPaid={isPaid}
                                            payrollDataEmp={payrollData[emp.id]}
                                            onViewPayslip={onViewPayslip}
                                            onEditTimesheet={onEditTimesheet}
                                            onTogglePaid={onTogglePaid}
                                        />
                                    );
                                })}
                            </SortableContext>
                        </tbody>
                    </DndContext>
                </table>

                {employees.length === 0 && !loading && (
                    <div className="p-10 text-center font-bold text-slate-400">
                        No employees found.
                    </div>
                )}
            </div>
        </div>
    );
};
