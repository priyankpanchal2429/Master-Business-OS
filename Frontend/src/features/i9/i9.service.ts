import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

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
    const response = await axios.get(`${API_URL}/i9`, { withCredentials: true });
    return response.data as II9Form[];
  },
  
  getFormById: async (id: string) => {
    const response = await axios.get(`${API_URL}/i9/${id}`, { withCredentials: true });
    return response.data as II9Form;
  },
  
  createForm: async (data: Partial<II9Form>) => {
    const response = await axios.post(`${API_URL}/i9`, data, { withCredentials: true });
    return response.data as II9Form;
  },
  
  updateForm: async (id: string, data: Partial<II9Form>) => {
    const response = await axios.put(`${API_URL}/i9/${id}`, data, { withCredentials: true });
    return response.data as II9Form;
  },
  
  deleteForm: async (id: string) => {
    const response = await axios.delete(`${API_URL}/i9/${id}`, { withCredentials: true });
    return response.data;
  }
};
