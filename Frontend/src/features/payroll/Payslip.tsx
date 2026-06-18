import React from 'react';

export const Payslip: React.FC = () => {
    // Placeholder for Staff Payslip view
    return (
        <div className="p-6 max-w-2xl mx-auto border rounded shadow-sm bg-white dark:bg-dark-card mt-8">
            <h2 className="text-xl font-bold mb-4">My Payslip</h2>
            <div className="bg-gray-50 p-4 rounded text-center text-gray-500">
                Select a period to view payslip.
            </div>
        </div>
    );
};
