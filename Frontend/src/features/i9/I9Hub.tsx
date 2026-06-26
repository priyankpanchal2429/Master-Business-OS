import React, { useState, useEffect } from 'react';
import { II9Form, i9Service } from './i9.service';
import { I9FormModal } from './I9FormModal';
import { I9FormViewer } from './I9FormViewer';
import { format, parseISO } from 'date-fns';

export const I9Hub: React.FC = () => {
    const [forms, setForms] = useState<II9Form[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isViewerOpen, setIsViewerOpen] = useState(false);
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

    const handleView = (form: II9Form) => {
        setSelectedForm(form);
        setIsViewerOpen(true);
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

    const handleSeedData = async () => {
        if (!window.confirm('This will insert 3 realistic I-9 forms into your database so you can view them. Proceed?')) return;
        setLoading(true);
        const mockForms: Partial<II9Form>[] = [
            {
                status: 'Completed',
                lastName: 'Chen',
                firstName: 'Emily',
                middleInitial: 'S',
                address: '742 Evergreen Terrace',
                city: 'Springfield',
                state: 'IL',
                zipCode: '62704',
                dateOfBirth: '1992-04-12T00:00:00.000Z',
                ssn: '888-55-1234',
                email: 'emily.chen@example.com',
                phone: '217-555-0198',
                citizenshipStatus: 'Citizen',
                usedPreparer: false,
                employeeSignature: true,
                employeeSignatureDate: '2023-01-10T10:00:00.000Z',
                firstDayOfEmployment: '2023-01-15T09:00:00.000Z',
                businessName: 'Master Business OS Inc.',
                employerSignature: true,
                employerSignatureDate: '2023-01-11T14:30:00.000Z',
                listADocumentTitle: 'U.S. Passport',
                listAIssuingAuthority: 'Department of State',
                listADocumentNumber: 'P12345678',
                listAExpirationDate: '2032-04-11T00:00:00.000Z'
            },
            {
                status: 'Pending Review',
                lastName: 'Johnson',
                firstName: 'Michael',
                middleInitial: 'T',
                address: '1010 Binary Blvd',
                aptNumber: 'Suite 404',
                city: 'San Jose',
                state: 'CA',
                zipCode: '95110',
                dateOfBirth: '1988-11-23T00:00:00.000Z',
                email: 'mjohnson.dev@example.com',
                citizenshipStatus: 'LawfulPermanentResident',
                alienRegNumber: 'A098765432',
                employeeSignature: true,
                employeeSignatureDate: '2023-11-01T08:15:00.000Z',
                usedPreparer: true,
                preparerLastName: 'Doe',
                preparerFirstName: 'John',
                preparerAddress: '123 Legal Ave',
                preparerCity: 'San Jose',
                preparerState: 'CA',
                preparerZipCode: '95110',
                preparerSignature: true,
                preparerSignatureDate: '2023-11-01T08:00:00.000Z'
            },
            {
                status: 'Draft',
                lastName: 'Patel',
                firstName: 'Aarav',
                address: '456 Innovation Drive',
                city: 'Austin',
                state: 'TX',
                zipCode: '73301',
                dateOfBirth: '1995-07-30T00:00:00.000Z',
                citizenshipStatus: 'AlienAuthorizedToWork',
                workAuthExpirationDate: '2026-12-31T00:00:00.000Z',
                employeeSignature: false,
                employeeSignatureDate: new Date().toISOString()
            }
        ];
        
        try {
            for (const form of mockForms) {
                await i9Service.createForm(form);
            }
            await fetchForms();
            alert('Successfully seeded 3 demo forms!');
        } catch (error: any) {
            console.error('Failed to seed forms:', error);
            const url = error?.config?.url || 'Unknown URL';
            const method = error?.config?.method || 'Unknown Method';
            alert(`Failed to seed forms! Error: ${error.message}\nURL: ${method.toUpperCase()} ${url}\nDetails: ${error?.response?.data?.message || 'No response data'}`);
        } finally {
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
                        onClick={handleSeedData}
                        className="px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-700/50 hover:bg-slate-300 dark:hover:bg-slate-700 rounded-xl transition-colors"
                    >
                        Seed Demo Data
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
                                            {form.firstDayOfEmployment ? format(parseISO(form.firstDayOfEmployment), 'MMM dd, yyyy') : '-'}
                                        </td>
                                        <td className="px-6 py-4">
                                            {getStatusBadge(form.status)}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-3">
                                                <button onClick={() => handleView(form)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded-lg transition-colors" title="View Form">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    View
                                                </button>
                                                <button onClick={() => handleEdit(form)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors" title="Edit Form">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                    </svg>
                                                    Edit
                                                </button>
                                                <button onClick={() => handleDelete(form._id!)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors" title="Delete Form">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                    Delete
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

            {selectedForm && (
                <I9FormViewer
                    isOpen={isViewerOpen}
                    onClose={() => setIsViewerOpen(false)}
                    formData={selectedForm as II9Form}
                />
            )}
        </div>
    );
};
