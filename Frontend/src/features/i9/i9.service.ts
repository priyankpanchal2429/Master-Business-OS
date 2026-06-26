import api from '../../services/api';

export interface II9Form {
  _id?: string;
  employeeId?: { _id: string; firstName: string; lastName: string; email: string };
  status: 'Draft' | 'Pending Review' | 'Completed';
  lastName: string;
  firstName: string;
  middleInitial?: string;
  otherLastNames?: string;
  address: string;
  aptNumber?: string;
  city: string;
  state: string;
  zipCode: string;
  dateOfBirth: string; // ISO Date string from backend
  ssn?: string;
  email?: string;
  phone?: string;
  citizenshipStatus: 'Citizen' | 'NoncitizenNational' | 'LawfulPermanentResident' | 'AlienAuthorizedToWork';
  alienRegNumber?: string;
  formI94AdmissionNumber?: string;
  foreignPassportNumber?: string;
  countryOfIssuance?: string;
  workAuthExpirationDate?: string;
  employeeSignature: boolean;
  employeeSignatureDate: string;
  usedPreparer?: boolean;
  preparerLastName?: string;
  preparerFirstName?: string;
  preparerAddress?: string;
  preparerCity?: string;
  preparerState?: string;
  preparerZipCode?: string;
  preparerSignature?: boolean;
  preparerSignatureDate?: string;
  listADocumentTitle?: string;
  listAIssuingAuthority?: string;
  listADocumentNumber?: string;
  listAExpirationDate?: string;
  listBDocumentTitle?: string;
  listBIssuingAuthority?: string;
  listBDocumentNumber?: string;
  listBExpirationDate?: string;
  listCDocumentTitle?: string;
  listCIssuingAuthority?: string;
  listCDocumentNumber?: string;
  listCExpirationDate?: string;
  additionalInformation?: string;
  firstDayOfEmployment?: string;
  employerSignature?: boolean;
  employerSignatureDate?: string;
  employerName?: string;
  employerTitle?: string;
  businessName?: string;
  businessAddress?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const i9Service = {
  getAllForms: async () => {
    const response = await api.get('/i9');
    return response.data as II9Form[];
  },
  
  getFormById: async (id: string) => {
    const response = await api.get(`/i9/${id}`);
    return response.data as II9Form;
  },
  
  createForm: async (data: Partial<II9Form>) => {
    const response = await api.post('/i9', data);
    return response.data as II9Form;
  },
  
  updateForm: async (id: string, data: Partial<II9Form>) => {
    const response = await api.put(`/i9/${id}`, data);
    return response.data as II9Form;
  },
  
  deleteForm: async (id: string) => {
    const response = await api.delete(`/i9/${id}`);
    return response.data;
  }
};
