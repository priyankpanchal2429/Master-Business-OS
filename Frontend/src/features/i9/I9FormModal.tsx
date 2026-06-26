import React, { useState } from 'react';
import { II9Form, i9Service } from './i9.service';

interface I9FormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    initialData?: Partial<II9Form>;
}

export const I9FormModal: React.FC<I9FormModalProps> = ({ isOpen, onClose, onSuccess, initialData }) => {
    const [formData, setFormData] = useState<Partial<II9Form>>(initialData || {
        status: 'Draft',
        employeeSignature: false,
        employerSignature: false
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        const parsedValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
        setFormData(prev => ({ ...prev, [name]: parsedValue }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (formData._id) {
                await i9Service.updateForm(formData._id, formData);
            } else {
                await i9Service.createForm(formData);
            }
            onSuccess();
        } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Failed to save I-9 form');
        } finally {
            setLoading(false);
        }
    };

    const fillSampleData = () => {
        setFormData({
            status: 'Completed',
            lastName: 'Williams',
            firstName: 'Sarah',
            middleInitial: 'J',
            otherLastNames: 'Smith',
            address: '100 Innovation Way',
            aptNumber: 'Apt 4B',
            city: 'Seattle',
            state: 'WA',
            zipCode: '98109',
            dateOfBirth: '1993-08-25T00:00:00.000Z',
            ssn: '000-11-2222',
            email: 'sarah.williams@example.com',
            phone: '206-555-0199',
            citizenshipStatus: 'Citizen',
            usedPreparer: true,
            preparerLastName: 'Doe',
            preparerFirstName: 'John',
            preparerAddress: '123 Legal Ave',
            preparerCity: 'Seattle',
            preparerState: 'WA',
            preparerZipCode: '98101',
            preparerSignature: true,
            preparerSignatureDate: new Date().toISOString(),
            employeeSignature: true,
            employeeSignatureDate: new Date().toISOString(),
            listADocumentTitle: 'U.S. Passport',
            listAIssuingAuthority: 'Dept of State',
            listADocumentNumber: 'P09876543',
            listAExpirationDate: '2031-10-15T00:00:00.000Z',
            firstDayOfEmployment: new Date().toISOString(),
            employerSignature: true,
            employerSignatureDate: new Date().toISOString(),
            businessName: 'Tech Innovators LLC'
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm overflow-y-auto p-4 md:p-8">
            <div className="bg-white dark:bg-[#1e293b] rounded-2xl border border-slate-200 dark:border-slate-700/50 shadow-2xl w-full max-w-5xl my-auto">
                <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700/50">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        Employment Eligibility Verification (Form I-9)
                    </h2>
                    <div className="flex items-center gap-4">
                        {!formData._id && (
                            <button type="button" onClick={fillSampleData} className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 dark:text-blue-400 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 rounded-lg transition-colors border border-blue-200 dark:border-blue-500/30">
                                Fill Sample Data
                            </button>
                        )}
                        <button onClick={onClose} className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[70vh]">
                    {error && (
                        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/50 rounded-xl text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <div className="space-y-8">
                        {/* Section 1 */}
                        <section>
                            <h3 className="text-lg font-semibold text-blue-600 dark:text-blue-400 mb-4 border-b border-slate-200 dark:border-slate-700/50 pb-2">Section 1. Employee Information and Attestation</h3>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Last Name</label>
                                    <input type="text" name="lastName" value={formData.lastName || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">First Name</label>
                                    <input type="text" name="firstName" value={formData.firstName || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Middle Initial</label>
                                    <input type="text" name="middleInitial" value={formData.middleInitial || ''} onChange={handleChange} maxLength={1} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Other Last Names</label>
                                    <input type="text" name="otherLastNames" value={formData.otherLastNames || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                                    <input type="text" name="address" value={formData.address || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Apt Number</label>
                                    <input type="text" name="aptNumber" value={formData.aptNumber || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">City</label>
                                    <input type="text" name="city" value={formData.city || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">State</label>
                                    <input type="text" name="state" value={formData.state || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">ZIP Code</label>
                                    <input type="text" name="zipCode" value={formData.zipCode || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Date of Birth</label>
                                    <input type="date" name="dateOfBirth" value={formData.dateOfBirth ? formData.dateOfBirth.split('T')[0] : ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">SSN</label>
                                    <input type="text" name="ssn" value={formData.ssn || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Citizenship Status</label>
                                <select name="citizenshipStatus" value={formData.citizenshipStatus || ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all">
                                    <option value="">Select Status...</option>
                                    <option value="Citizen">A citizen of the United States</option>
                                    <option value="NoncitizenNational">A noncitizen national of the United States</option>
                                    <option value="LawfulPermanentResident">A lawful permanent resident</option>
                                    <option value="AlienAuthorizedToWork">An alien authorized to work</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 p-4 bg-slate-100 dark:bg-slate-800/50 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <input type="checkbox" name="employeeSignature" checked={!!formData.employeeSignature} onChange={handleChange} id="empSignature" className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-500 focus:ring-blue-500/20 bg-white dark:bg-slate-700" required />
                                    <label htmlFor="empSignature" className="text-sm text-slate-700 dark:text-slate-300">I attest, under penalty of perjury, that this information is true and correct.</label>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Signature Date</label>
                                    <input type="date" name="employeeSignatureDate" value={formData.employeeSignatureDate ? formData.employeeSignatureDate.split('T')[0] : ''} onChange={handleChange} required className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>
                            <div className="mb-4 pt-4 border-t border-slate-200 dark:border-slate-700/50">
                                <h4 className="font-medium text-slate-800 dark:text-slate-200 mb-3">Supplement A. Preparer and/or Translator Certification</h4>
                                <div className="flex flex-col md:flex-row gap-4 mb-4">
                                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <input type="radio" name="usedPreparer" value="false" checked={formData.usedPreparer === false || formData.usedPreparer === undefined} onChange={() => setFormData(prev => ({ ...prev, usedPreparer: false }))} className="text-blue-600" />
                                        I did not use a preparer or translator.
                                    </label>
                                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                                        <input type="radio" name="usedPreparer" value="true" checked={formData.usedPreparer === true} onChange={() => setFormData(prev => ({ ...prev, usedPreparer: true }))} className="text-blue-600" />
                                        A preparer(s) and/or translator(s) assisted the employee.
                                    </label>
                                </div>
                                {formData.usedPreparer && (
                                    <div className="bg-slate-50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50 space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Preparer Last Name</label>
                                                <input type="text" name="preparerLastName" value={formData.preparerLastName || ''} onChange={handleChange} required className="w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Preparer First Name</label>
                                                <input type="text" name="preparerFirstName" value={formData.preparerFirstName || ''} onChange={handleChange} required className="w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white outline-none" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                                                <input type="text" name="preparerAddress" value={formData.preparerAddress || ''} onChange={handleChange} required className="w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">City</label>
                                                <input type="text" name="preparerCity" value={formData.preparerCity || ''} onChange={handleChange} required className="w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">State</label>
                                                <input type="text" name="preparerState" value={formData.preparerState || ''} onChange={handleChange} required className="w-full bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white outline-none" />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 mt-2">
                                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                                                <input type="checkbox" name="preparerSignature" checked={!!formData.preparerSignature} onChange={handleChange} required className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-500 bg-white dark:bg-slate-700" />
                                                Preparer Signature
                                            </label>
                                            <div>
                                                <input type="date" name="preparerSignatureDate" value={formData.preparerSignatureDate ? formData.preparerSignatureDate.split('T')[0] : ''} onChange={handleChange} required className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white text-sm outline-none" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Section 2 */}
                        <section>
                            <h3 className="text-lg font-semibold text-emerald-600 dark:text-emerald-400 mb-4 border-b border-slate-200 dark:border-slate-700/50 pb-2">Section 2. Employer Review and Verification</h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                                <div className="bg-slate-100 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50">
                                    <h4 className="font-medium text-slate-800 dark:text-slate-200 mb-3 text-center">List A Document</h4>
                                    <div className="space-y-3">
                                        <input type="text" name="listADocumentTitle" placeholder="Document Title" value={formData.listADocumentTitle || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listAIssuingAuthority" placeholder="Issuing Authority" value={formData.listAIssuingAuthority || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listADocumentNumber" placeholder="Document Number" value={formData.listADocumentNumber || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="date" name="listAExpirationDate" title="Expiration Date" value={formData.listAExpirationDate ? formData.listAExpirationDate.split('T')[0] : ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                    </div>
                                </div>
                                <div className="bg-slate-100 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50">
                                    <h4 className="font-medium text-slate-800 dark:text-slate-200 mb-3 text-center">List B Document</h4>
                                    <div className="space-y-3">
                                        <input type="text" name="listBDocumentTitle" placeholder="Document Title" value={formData.listBDocumentTitle || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listBIssuingAuthority" placeholder="Issuing Authority" value={formData.listBIssuingAuthority || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listBDocumentNumber" placeholder="Document Number" value={formData.listBDocumentNumber || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="date" name="listBExpirationDate" title="Expiration Date" value={formData.listBExpirationDate ? formData.listBExpirationDate.split('T')[0] : ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                    </div>
                                </div>
                                <div className="bg-slate-100 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50">
                                    <h4 className="font-medium text-slate-800 dark:text-slate-200 mb-3 text-center">List C Document</h4>
                                    <div className="space-y-3">
                                        <input type="text" name="listCDocumentTitle" placeholder="Document Title" value={formData.listCDocumentTitle || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listCIssuingAuthority" placeholder="Issuing Authority" value={formData.listCIssuingAuthority || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="text" name="listCDocumentNumber" placeholder="Document Number" value={formData.listCDocumentNumber || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                        <input type="date" name="listCExpirationDate" title="Expiration Date" value={formData.listCExpirationDate ? formData.listCExpirationDate.split('T')[0] : ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white" />
                                    </div>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">First Day of Employment</label>
                                    <input type="date" name="firstDayOfEmployment" value={formData.firstDayOfEmployment ? formData.firstDayOfEmployment.split('T')[0] : ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Employer/Business Name</label>
                                    <input type="text" name="businessName" value={formData.businessName || ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 p-4 bg-slate-100 dark:bg-slate-800/50 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <input type="checkbox" name="employerSignature" checked={!!formData.employerSignature} onChange={handleChange} id="employerSignature" className="w-5 h-5 rounded border-slate-300 dark:border-slate-600 text-blue-600 dark:text-blue-500 focus:ring-blue-500/20 bg-white dark:bg-slate-700" />
                                    <label htmlFor="employerSignature" className="text-sm text-slate-700 dark:text-slate-300">Employer Attestation Signature</label>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Signature Date</label>
                                    <input type="date" name="employerSignatureDate" value={formData.employerSignatureDate ? formData.employerSignatureDate.split('T')[0] : ''} onChange={handleChange} className="w-full bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 text-slate-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all" />
                                </div>
                            </div>
                        </section>
                    </div>
                </form>

                <div className="p-6 border-t border-slate-200 dark:border-slate-700/50 flex justify-end gap-3 bg-slate-100 dark:bg-slate-800/50 rounded-b-2xl">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-700/50 hover:bg-slate-300 dark:hover:bg-slate-700 rounded-xl transition-colors">
                        Cancel
                    </button>
                    <button type="button" onClick={handleSubmit} disabled={loading} className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center gap-2">
                        {loading ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Saving...
                            </>
                        ) : 'Save Form I-9'}
                    </button>
                </div>
            </div>
        </div>
    );
};
