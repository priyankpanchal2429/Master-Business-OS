import React from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { AttendanceRegister } from './AttendanceRegister';

export const UtilityHub: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Tools for manual operations and printing."
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 no-print">
                {/* Tool Card */}
                <GlassCard className="p-6 flex flex-col gap-4 hover:shadow-lg transition-shadow cursor-default border-l-4 border-blue-500">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                            <Icons.List width={24} height={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900">Attendance Register</h3>
                            <p className="text-xs text-gray-500">Manual Print Format</p>
                        </div>
                    </div>
                    <p className="text-sm text-gray-600">
                        Generate a 4-week manual attendance register for physical signature logging.
                    </p>
                    <button
                        onClick={() => document.getElementById('attendance-register-section')?.scrollIntoView({ behavior: 'smooth' })}
                        className="mt-auto w-full py-2 bg-gray-50 text-blue-600 font-bold rounded-lg hover:bg-gray-100 transition-colors text-sm"
                    >
                        Open Tool
                    </button>
                </GlassCard>
            </div>

            {/* Expanded Tool Section */}
            <div id="attendance-register-section" className="flex-1 min-h-0 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                <AttendanceRegister />
            </div>
        </div>
    );
};
