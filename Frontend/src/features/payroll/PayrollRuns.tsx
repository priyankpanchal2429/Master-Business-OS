import React, { useEffect, useState } from 'react';
import { getPayrollPeriods } from './payroll.service';
import type { PayrollPeriod } from './payroll.service';
import { Table } from '../../components/Table';
import { useAuth } from '../auth/AuthContext';

export const PayrollRuns: React.FC = () => {
    const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
    const { user } = useAuth();

    useEffect(() => {
        getPayrollPeriods().then((data) => {
            // Handle array response
            setPeriods(Array.isArray(data) ? data : data.data || []);
        }).catch(console.error);
    }, []);

    // RBAC: Staff shouldn't see this Page actually. 
    // But if they land here, show empty or unauthorized.
    if (user?.role === 'STAFF') {
        return <div className="p-8 text-center">You do not have access to Payroll Runs.</div>;
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Payroll Runs</h1>
                <button className="bg-black text-white px-4 py-2 rounded text-sm font-medium">
                    Running Payroll
                </button>
            </div>

            <Table
                data={periods}
                columns={[
                    { header: 'Period ID', accessor: (p) => p.id.slice(0, 8) + '...' },
                    { header: 'Start Date', accessor: (p) => new Date(p.start_date).toLocaleDateString() },
                    { header: 'End Date', accessor: (p) => new Date(p.end_date).toLocaleDateString() },
                    {
                        header: 'Status', accessor: (p) => (
                            <span className={`px-2 py-1 rounded text-xs font-bold ${p.status === 'PAID' ? 'bg-green-100 text-green-800' :
                                p.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100'
                                }`}>
                                {p.status}
                            </span>
                        )
                    },
                ]}
            />
        </div>
    );
};
