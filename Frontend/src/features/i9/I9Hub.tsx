import React, { useState, useEffect } from 'react';
import { II9Form, i9Service } from './i9.service';
import { I9FormModal } from './I9FormModal';
import { format } from 'date-fns';

export const I9Hub: React.FC = () => {
    const [forms, setForms] = useState<II9Form[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedForm, setSelectedForm] = useState<Partial<II9Form> | undefined>();

    const fetchForms = async () => {
        try {
            setLoading(true);
            const data = await i9Service.getAllForms();
            setForms(data);
        } catch (error) {
            console.error('Failed to fetch I-9 forms:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchForms();
    }, []);

    const handleCreateNew = () => {
        setSelectedForm(undefined);
        setIsModalOpen(true);
    };

    const handleEdit = (form: II9Form) => {
        setSelectedForm(form);
        setIsModalOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this form?')) {
            try {
                await i9Service.deleteForm(id);
                fetchForms();
            } catch (error) {
                console.error('Failed to delete form:', error);
            }
        }
    };

    const handleGenerateMockData = async () => {
        if (!window.confirm('This will create 3 mock I-9 forms. Proceed?')) return;
        setLoading(true);
        const mockForms: Partial<II9Form>[] = [
            {
                status: 'Completed',
                lastName: 'Doe',
                firstName: 'John',
                middleInitial: 'A',
                address: '123 Main St',
                city: 'New York',
                state: 'NY',
                zipCode: '10001',
                dateOfBirth: '1990-01-01',
                ssn: '123-45-6789',
                email: 'john.doe@example.com',
                phone: '555-1234',
                citizenshipStatus: 'Citizen',
                employeeSignature: true,
                employeeSignatureDate: new Date().toISOString(),
                firstDayOfEmployment: new Date().toISOString(),
                employerSignature: true,
                employerSignatureDate: new Date().toISOString(),
                listADocumentTitle: 'U.S. Passport',
                listAIssuingAuthority: 'Dept of State',
                listADocumentNumber: '987654321',
                listAExpirationDate: '2030-01-01'
            },
            {
                status: 'Pending Review',
                lastName: 'Smith',
                firstName: 'Jane',
                middleInitial: 'B',
                address: '456 Oak Ave',
                city: 'San Francisco',
                state: 'CA',
                zipCode: '94102',
                dateOfBirth: '1985-05-15',
                email: 'jane.smith@example.com',
                citizenshipStatus: 'LawfulPermanentResident',
                alienRegNumber: 'A123456789',
                employeeSignature: true,
                employeeSignatureDate: new Date().toISOString()
            },
            {
                status: 'Draft',
                lastName: 'Garcia',
                firstName: 'Maria',
                address: '789 Pine Rd',
                city: 'Austin',
                state: 'TX',
                zipCode: '73301',
                dateOfBirth: '1995-08-20',
                citizenshipStatus: 'AlienAuthorizedToWork',
                workAuthExpirationDate: '2025-12-31',
                employeeSignature: false,
                employeeSignatureDate: new Date().toISOString() // Required field placeholder
            }
        ];
        
        try {
            for (const form of mockForms) {
                await i9Service.createForm(form);
            }
            await fetchForms();
        } catch (error) {
            console.error('Failed to create mock forms:', error);
            setLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'Completed':
                return <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-medium">Completed</span>;
            case 'Pending Review':
                return <span className="px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-xs font-medium">Pending Review</span>;
            default:
                return <span className="px-3 py-1 bg-slate-500/10 text-slate-400 border border-slate-500/20 rounded-full text-xs font-medium">Draft</span>;
        }
    };

    return (
        <div className="p-6 md:p-8 max-w-[1600px] mx-auto min-h-screen">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 tracking-tight">I-9 Forms Directory</h1>
                    <p className="text-slate-500 dark:text-slate-400 font-medium">Manage Employment Eligibility Verifications</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleGenerateMockData}
                        className="px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-700/50 hover:bg-slate-300 dark:hover:bg-slate-700 rounded-xl transition-colors"
                    >
                        Load Mock Data
                    </button>
                    <button
                        onClick={handleCreateNew}
                        className="group relative inline-flex items-center justify-center px-6 py-3 font-semibold text-white transition-all duration-200 bg-blue-600 border border-transparent rounded-xl hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 shadow-lg shadow-blue-500/30 overflow-hidden"
                    >
                        <div className="absolute inset-0 flex h-full w-full justify-center [transform:skew(-12deg)_translateX(-100%)] group-hover:duration-1000 group-hover:[transform:skew(-12deg)_translateX(100%)]">
                            <div className="relative h-full w-8 bg-white/20" />
                        </div>
                        <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Initiate I-9
                    </button>
                </div>
            </div>

            {/* Content List */}
            <div className="bg-white dark:bg-[#1e293b] rounded-2xl border border-slate-200 dark:border-slate-700/50 shadow-xl overflow-hidden backdrop-blur-xl">
                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Loading records...</span>
                        </div>
                    </div>
                ) : forms.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-center px-4">
                        <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                            <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">No I-9 forms found</h3>
                        <p className="text-slate-500 dark:text-slate-400 max-w-sm">Get started by initiating a new I-9 form for employment eligibility verification.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700/50">
                                    <th className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">Employee Name</th>
                                    <th className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">Citizenship Status</th>
                                    <th className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">First Day</th>
                                    <th className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">Status</th>
                                    <th className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/50">
                                {forms.map((form) => (
                                    <tr key={form._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="font-medium text-slate-900 dark:text-white">{form.lastName}, {form.firstName} {form.middleInitial}</div>
                                            <div className="text-sm text-slate-500 dark:text-slate-400">{form.email || 'No email provided'}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-slate-600 dark:text-slate-300 text-sm">
                                                {form.citizenshipStatus === 'Citizen' ? 'U.S. Citizen' : 
                                                 form.citizenshipStatus === 'NoncitizenNational' ? 'Noncitizen National' :
                                                 form.citizenshipStatus === 'LawfulPermanentResident' ? 'Permanent Resident' : 'Alien Authorized to Work'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                                            {form.firstDayOfEmployment ? format(new Date(form.firstDayOfEmployment), 'MMM dd, yyyy') : '-'}
                                        </td>
                                        <td className="px-6 py-4">
                                            {getStatusBadge(form.status)}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => handleEdit(form)} className="p-2 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors" title="Edit Form">
                                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                    </svg>
                                                </button>
                                                <button onClick={() => handleDelete(form._id!)} className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" title="Delete Form">
                                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <I9FormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={() => {
                    setIsModalOpen(false);
                    fetchForms();
                }}
                initialData={selectedForm}
            />
        </div>
    );
};
