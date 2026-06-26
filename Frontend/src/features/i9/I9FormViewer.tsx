import React, { useRef } from 'react';
import { II9Form } from './i9.service';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    formData: II9Form;
}

export const I9FormViewer: React.FC<Props> = ({ isOpen, onClose, formData }) => {
    if (!isOpen) return null;

    const printRef = useRef<HTMLDivElement>(null);

    const handlePrint = () => {
        window.print();
    };

    const formatDate = (isoString?: string) => {
        if (!isoString) return '';
        try {
            const datePart = isoString.split('T')[0];
            const [y, m, d] = datePart.split('-');
            if (y && m && d) return `${m}/${d}/${y}`;
            return isoString;
        } catch (e) {
            return '';
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-start md:items-center justify-center bg-black/60 backdrop-blur-sm overflow-y-auto p-0 md:p-8 print:p-0 print:bg-white print:block print:inset-auto print:static h-screen w-screen">
            <div className="bg-white text-black w-full max-w-5xl md:my-auto print:shadow-none print:max-w-none print:w-full print:border-none shadow-2xl relative min-h-screen md:min-h-0">
                
                {/* Modal Controls (Hidden when printing) */}
                <div className="flex justify-end p-4 border-b border-gray-200 print:hidden sticky top-0 bg-white z-10 shadow-sm">
                    <button onClick={handlePrint} className="mr-4 px-4 py-2 bg-blue-600 text-white rounded font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                        Print / Save PDF
                    </button>
                    <button onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-800 rounded font-semibold hover:bg-gray-300 transition-colors">
                        Close
                    </button>
                </div>

                {/* Form Content */}
                <div ref={printRef} className="p-6 md:p-12 print:p-0 text-sm i9-form-viewer" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
                    {/* Header */}
                    <div className="text-center border-b-[3px] border-black pb-4 mb-2 relative">
                        <h1 className="text-2xl md:text-3xl font-bold uppercase tracking-wide">Employment Eligibility Verification</h1>
                        <h2 className="text-lg md:text-xl font-bold mt-1">Department of Homeland Security</h2>
                        <h3 className="text-md">U.S. Citizenship and Immigration Services</h3>
                        
                        <div className="md:absolute top-0 right-0 md:text-right mt-4 md:mt-0">
                            <p className="font-bold text-xl md:text-2xl uppercase leading-none">USCIS</p>
                            <p className="font-bold text-lg uppercase leading-none mt-1">Form I-9</p>
                            <p className="text-xs mt-2">OMB No. 1615-0047</p>
                            <p className="text-xs">Expires 05/31/2027</p>
                        </div>
                    </div>

                    <div className="text-[11px] mb-2 font-sans">
                        <strong>START HERE:</strong> Employers must ensure the form instructions are available to employees when completing this form. Employers are liable for failing to comply with the requirements for completing this form.
                    </div>

                    {/* Section 1 */}
                    <div className="bg-gray-200 font-bold p-1 border border-black mb-0 border-b-0">
                        Section 1. Employee Information and Attestation
                    </div>
                    <div className="border border-black flex flex-col mb-4 font-sans text-xs">
                        <div className="flex border-b border-black">
                            <div className="flex-1 border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">Last Name (Family Name)</span>
                                <div className="font-semibold text-sm mt-1">{formData.lastName}</div>
                            </div>
                            <div className="flex-1 border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">First Name (Given Name)</span>
                                <div className="font-semibold text-sm mt-1">{formData.firstName}</div>
                            </div>
                            <div className="w-24 border-r border-black p-1">
                                <span className="text-[10px] block leading-none">Middle Initial</span>
                                <div className="font-semibold text-sm mt-1">{formData.middleInitial || 'N/A'}</div>
                            </div>
                            <div className="flex-1 p-1">
                                <span className="text-[10px] block leading-none">Other Last Names Used (if any)</span>
                                <div className="font-semibold text-sm mt-1">{formData.otherLastNames || 'N/A'}</div>
                            </div>
                        </div>

                        <div className="flex border-b border-black">
                            <div className="flex-[2] border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">Address (Street Number and Name)</span>
                                <div className="font-semibold text-sm mt-1">{formData.address}</div>
                            </div>
                            <div className="flex-1 border-r border-black p-1">
                                <span className="text-[10px] block leading-none">Apt. Number (if any)</span>
                                <div className="font-semibold text-sm mt-1">{formData.aptNumber || 'N/A'}</div>
                            </div>
                            <div className="flex-1 border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">City or Town</span>
                                <div className="font-semibold text-sm mt-1">{formData.city}</div>
                            </div>
                            <div className="w-16 border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">State</span>
                                <div className="font-semibold text-sm mt-1">{formData.state}</div>
                            </div>
                            <div className="w-24 p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">ZIP Code</span>
                                <div className="font-semibold text-sm mt-1">{formData.zipCode}</div>
                            </div>
                        </div>

                        <div className="flex">
                            <div className="w-32 border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">Date of Birth (mm/dd/yyyy)</span>
                                <div className="font-semibold text-sm mt-1">{formatDate(formData.dateOfBirth)}</div>
                            </div>
                            <div className="w-40 border-r border-black p-1">
                                <span className="text-[10px] block leading-none">U.S. Social Security Number</span>
                                <div className="font-semibold text-sm mt-1 tracking-wider">{formData.ssn || 'N/A'}</div>
                            </div>
                            <div className="flex-1 border-r border-black p-1">
                                <span className="text-[10px] block leading-none">Employee's Email Address</span>
                                <div className="font-semibold text-sm mt-1">{formData.email || 'N/A'}</div>
                            </div>
                            <div className="flex-1 p-1">
                                <span className="text-[10px] block leading-none">Employee's Telephone Number</span>
                                <div className="font-semibold text-sm mt-1">{formData.phone || 'N/A'}</div>
                            </div>
                        </div>
                    </div>

                    {/* Attestation */}
                    <div className="flex flex-col md:flex-row border border-black mb-4 font-sans text-xs">
                        <div className="w-full md:w-1/3 p-2 border-b md:border-b-0 md:border-r border-black">
                            <p className="font-bold text-[11px] mb-2 leading-tight">
                                I am aware that federal law provides for imprisonment and/or fines for false statements, or the use of false documents, in connection with the completion of this form. I attest, under penalty of perjury, that this information, including my selection of the box attesting to my citizenship or immigration status, is true and correct.
                            </p>
                        </div>
                        <div className="w-full md:w-2/3 p-2 bg-yellow-50/50">
                            <p className="mb-2">Check one of the following boxes to attest to your citizenship or immigration status (See page 2 and 3 of the instructions.):</p>
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border border-black flex items-center justify-center font-bold bg-white">{formData.citizenshipStatus === 'Citizen' ? 'X' : ''}</div>
                                    <span>1. A citizen of the United States</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border border-black flex items-center justify-center font-bold bg-white">{formData.citizenshipStatus === 'NoncitizenNational' ? 'X' : ''}</div>
                                    <span>2. A noncitizen national of the United States (See Instructions.)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border border-black flex items-center justify-center font-bold bg-white">{formData.citizenshipStatus === 'LawfulPermanentResident' ? 'X' : ''}</div>
                                    <span>3. A lawful permanent resident <span className="text-[10px]">(Enter USCIS or A-Number.)</span> <span className="font-bold border-b border-black ml-1 inline-block w-32">{formData.alienRegNumber || ''}</span></span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border border-black flex items-center justify-center font-bold bg-white">{formData.citizenshipStatus === 'AlienAuthorizedToWork' ? 'X' : ''}</div>
                                    <span>4. An alien authorized to work until <span className="text-[10px]">(exp. date, if any)</span> <span className="font-bold border-b border-black ml-1 inline-block w-24">{formatDate(formData.workAuthExpirationDate)}</span></span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Employee Signature */}
                    <div className="flex flex-col md:flex-row border border-black mb-4 font-sans text-xs">
                        <div className="w-full md:w-2/3 border-b md:border-b-0 md:border-r border-black p-2 flex items-end">
                            <span className="text-[10px] block leading-none mr-2">Signature of Employee:</span>
                            <div className="font-signature text-2xl border-b border-black flex-1 text-blue-900 pb-1">{formData.employeeSignature ? `${formData.firstName} ${formData.lastName}` : ''}</div>
                        </div>
                        <div className="w-full md:w-1/3 p-2 flex items-end bg-yellow-50/50">
                            <span className="text-[10px] block leading-none mr-2">Today's Date (mm/dd/yyyy):</span>
                            <div className="font-bold border-b border-black flex-1 text-center pb-1">{formatDate(formData.employeeSignatureDate)}</div>
                        </div>
                    </div>

                    {/* Supplement A */}
                    {formData.usedPreparer && (
                        <div className="mb-4 break-inside-avoid">
                            <div className="bg-gray-200 font-bold p-1 border border-black mb-0 border-b-0 text-xs text-center md:text-left">
                                Supplement A, Preparer and/or Translator Certification for Section 1
                            </div>
                            <div className="border border-black flex flex-col font-sans text-xs">
                                <div className="p-2 border-b border-black font-bold">
                                    I attest, under penalty of perjury, that I have assisted in the completion of Section 1 of this form and that to the best of my knowledge the information is true and correct.
                                </div>
                                <div className="flex flex-col md:flex-row border-b border-black">
                                    <div className="w-full md:w-2/3 border-b md:border-b-0 md:border-r border-black p-2 flex items-end bg-yellow-50/50">
                                        <span className="text-[10px] block leading-none mr-2">Signature of Preparer or Translator:</span>
                                        <div className="font-signature text-2xl border-b border-black flex-1 text-blue-900 pb-1">{formData.preparerSignature ? `${formData.preparerFirstName} ${formData.preparerLastName}` : ''}</div>
                                    </div>
                                    <div className="w-full md:w-1/3 p-2 flex items-end bg-yellow-50/50">
                                        <span className="text-[10px] block leading-none mr-2">Date (mm/dd/yyyy):</span>
                                        <div className="font-bold border-b border-black flex-1 text-center pb-1">{formatDate(formData.preparerSignatureDate)}</div>
                                    </div>
                                </div>
                                <div className="flex flex-col md:flex-row border-b border-black">
                                    <div className="flex-1 border-b md:border-b-0 md:border-r border-black p-1 bg-yellow-50/50">
                                        <span className="text-[10px] block leading-none">Last Name (Family Name)</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerLastName}</div>
                                    </div>
                                    <div className="flex-1 p-1 bg-yellow-50/50">
                                        <span className="text-[10px] block leading-none">First Name (Given Name)</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerFirstName}</div>
                                    </div>
                                </div>
                                <div className="flex flex-col md:flex-row">
                                    <div className="w-full md:flex-[2] border-b md:border-b-0 md:border-r border-black p-1">
                                        <span className="text-[10px] block leading-none">Address (Street Number and Name)</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerAddress}</div>
                                    </div>
                                    <div className="flex-1 border-b md:border-b-0 md:border-r border-black p-1">
                                        <span className="text-[10px] block leading-none">City or Town</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerCity}</div>
                                    </div>
                                    <div className="w-full md:w-16 border-b md:border-b-0 md:border-r border-black p-1">
                                        <span className="text-[10px] block leading-none">State</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerState}</div>
                                    </div>
                                    <div className="w-full md:w-24 p-1">
                                        <span className="text-[10px] block leading-none">ZIP Code</span>
                                        <div className="font-semibold text-sm mt-1">{formData.preparerZipCode}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Section 2 */}
                    <div className="bg-gray-200 font-bold p-1 border border-black mb-0 border-b-0 mt-8 text-xs break-inside-avoid">
                        Section 2. Employer Review and Verification
                    </div>
                    <div className="border border-black font-sans text-xs mb-4">
                        <div className="flex border-b border-black">
                            <div className="flex-1 border-r border-black p-1 text-center font-bold bg-gray-100">List A</div>
                            <div className="w-8 flex items-center justify-center font-bold text-[10px] border-r border-black bg-gray-200">OR</div>
                            <div className="flex-1 border-r border-black p-1 text-center font-bold bg-gray-100">List B</div>
                            <div className="w-8 flex items-center justify-center font-bold text-[10px] border-r border-black bg-gray-200">AND</div>
                            <div className="flex-1 p-1 text-center font-bold bg-gray-100">List C</div>
                        </div>
                        
                        <div className="flex border-b border-black min-h-[140px]">
                            {/* List A col */}
                            <div className="w-[33%] border-r border-black flex flex-col">
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Title 1</span><div className="font-semibold text-xs truncate">{formData.listADocumentTitle}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Issuing Authority</span><div className="font-semibold text-xs truncate">{formData.listAIssuingAuthority}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Number</span><div className="font-semibold text-xs truncate">{formData.listADocumentNumber}</div></div>
                                <div className="p-1 h-10"><span className="text-[9px]">Expiration Date (if any)</span><div className="font-semibold text-xs">{formatDate(formData.listAExpirationDate)}</div></div>
                            </div>
                            
                            {/* List B col */}
                            <div className="w-[33.5%] border-r border-black flex flex-col">
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Title</span><div className="font-semibold text-xs truncate">{formData.listBDocumentTitle}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Issuing Authority</span><div className="font-semibold text-xs truncate">{formData.listBIssuingAuthority}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Number</span><div className="font-semibold text-xs truncate">{formData.listBDocumentNumber}</div></div>
                                <div className="p-1 h-10"><span className="text-[9px]">Expiration Date (if any)</span><div className="font-semibold text-xs">{formatDate(formData.listBExpirationDate)}</div></div>
                            </div>
                            
                            {/* List C col */}
                            <div className="w-[33.5%] flex flex-col">
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Title</span><div className="font-semibold text-xs truncate">{formData.listCDocumentTitle}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Issuing Authority</span><div className="font-semibold text-xs truncate">{formData.listCIssuingAuthority}</div></div>
                                <div className="p-1 border-b border-black h-10"><span className="text-[9px]">Document Number</span><div className="font-semibold text-xs truncate">{formData.listCDocumentNumber}</div></div>
                                <div className="p-1 h-10"><span className="text-[9px]">Expiration Date (if any)</span><div className="font-semibold text-xs">{formatDate(formData.listCExpirationDate)}</div></div>
                            </div>
                        </div>

                        <div className="p-2 border-b border-black bg-yellow-50/30">
                            <span className="font-bold text-sm">Certification:</span> I attest, under penalty of perjury, that (1) I have examined the documentation presented by the above-named employee, (2) the above-listed documentation appears to be genuine and to relate to the employee named, and (3) to the best of my knowledge, the employee is authorized to work in the United States.
                        </div>

                        <div className="flex flex-col md:flex-row border-b border-black">
                            <div className="w-full md:flex-[2] border-b md:border-b-0 md:border-r border-black p-2 flex items-end bg-yellow-50/50">
                                <span className="text-[10px] block leading-none mr-2">Signature of Employer or Authorized Representative:</span>
                                <div className="font-signature text-2xl border-b border-black flex-1 text-blue-900 pb-1">{formData.employerSignature ? formData.employerName || formData.businessName || 'Signed' : ''}</div>
                            </div>
                            <div className="w-full md:flex-1 p-2 flex items-end bg-yellow-50/50">
                                <span className="text-[10px] block leading-none mr-2">Today's Date:</span>
                                <div className="font-bold border-b border-black flex-1 text-center pb-1">{formatDate(formData.employerSignatureDate)}</div>
                            </div>
                        </div>

                        <div className="flex flex-col md:flex-row border-b border-black">
                            <div className="w-full md:flex-1 border-b md:border-b-0 md:border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">Last Name of Employer</span>
                                <div className="font-semibold text-sm mt-1">{formData.employerName ? formData.employerName.split(' ').pop() : ''}</div>
                            </div>
                            <div className="w-full md:flex-1 border-b md:border-b-0 md:border-r border-black p-1 bg-yellow-50/50">
                                <span className="text-[10px] block leading-none">First Name of Employer</span>
                                <div className="font-semibold text-sm mt-1">{formData.employerName ? formData.employerName.split(' ')[0] : ''}</div>
                            </div>
                            <div className="w-full md:flex-1 p-1">
                                <span className="text-[10px] block leading-none">Employer's Business or Organization Name</span>
                                <div className="font-semibold text-sm mt-1">{formData.businessName}</div>
                            </div>
                        </div>

                        <div className="flex flex-col md:flex-row">
                            <div className="w-full md:flex-[2] p-1">
                                <span className="text-[10px] block leading-none">Employer's Business or Organization Address</span>
                                <div className="font-semibold text-sm mt-1">{formData.businessAddress}</div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
            
            {/* Global style to hide other elements in print and fix fonts */}
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Cedarville+Cursive&display=swap');
                
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    .i9-form-viewer, .i9-form-viewer * {
                        visibility: visible;
                    }
                    .i9-form-viewer {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                    }
                }
                .font-signature {
                    font-family: 'Cedarville Cursive', cursive;
                }
            `}</style>
        </div>
    );
};
