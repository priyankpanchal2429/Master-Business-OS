import mongoose, { Schema, Document } from 'mongoose';

export interface II9Form extends Document {
  employeeId?: mongoose.Types.ObjectId; // Optional link to an employee
  status: 'Draft' | 'Pending Review' | 'Completed';

  // Section 1: Employee Information
  lastName: string;
  firstName: string;
  middleInitial?: string;
  otherLastNames?: string;
  address: string;
  aptNumber?: string;
  city: string;
  state: string;
  zipCode: string;
  dateOfBirth: Date;
  ssn?: string;
  email?: string;
  phone?: string;

  // Attestation
  citizenshipStatus: 'Citizen' | 'NoncitizenNational' | 'LawfulPermanentResident' | 'AlienAuthorizedToWork';
  alienRegNumber?: string; // USCIS A-Number
  formI94AdmissionNumber?: string;
  foreignPassportNumber?: string;
  countryOfIssuance?: string;
  workAuthExpirationDate?: Date;
  
  employeeSignature: boolean; // True implies signed
  employeeSignatureDate: Date;

  // Supplement A: Preparer/Translator Certification
  usedPreparer?: boolean;
  preparerLastName?: string;
  preparerFirstName?: string;
  preparerAddress?: string;
  preparerCity?: string;
  preparerState?: string;
  preparerZipCode?: string;
  preparerSignature?: boolean;
  preparerSignatureDate?: Date;

  // Section 2: Employer Review
  // List A OR (List B AND List C)
  listADocumentTitle?: string;
  listAIssuingAuthority?: string;
  listADocumentNumber?: string;
  listAExpirationDate?: Date;

  listBDocumentTitle?: string;
  listBIssuingAuthority?: string;
  listBDocumentNumber?: string;
  listBExpirationDate?: Date;

  listCDocumentTitle?: string;
  listCIssuingAuthority?: string;
  listCDocumentNumber?: string;
  listCExpirationDate?: Date;

  additionalInformation?: string;
  
  firstDayOfEmployment?: Date;
  employerSignature?: boolean;
  employerSignatureDate?: Date;
  employerName?: string;
  employerTitle?: string;
  businessName?: string;
  businessAddress?: string;

  createdAt: Date;
  updatedAt: Date;
}

const I9FormSchema: Schema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    status: {
      type: String,
      enum: ['Draft', 'Pending Review', 'Completed'],
      default: 'Draft',
    },

    // Section 1
    lastName: { type: String, required: true },
    firstName: { type: String, required: true },
    middleInitial: { type: String },
    otherLastNames: { type: String },
    address: { type: String, required: true },
    aptNumber: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zipCode: { type: String, required: true },
    dateOfBirth: { type: Date, required: true },
    ssn: { type: String },
    email: { type: String },
    phone: { type: String },

    citizenshipStatus: {
      type: String,
      enum: ['Citizen', 'NoncitizenNational', 'LawfulPermanentResident', 'AlienAuthorizedToWork'],
      required: true,
    },
    alienRegNumber: { type: String },
    formI94AdmissionNumber: { type: String },
    foreignPassportNumber: { type: String },
    countryOfIssuance: { type: String },
    workAuthExpirationDate: { type: Date },

    employeeSignature: { type: Boolean, required: true, default: false },
    employeeSignatureDate: { type: Date, required: true },

    // Supplement A
    usedPreparer: { type: Boolean },
    preparerLastName: { type: String },
    preparerFirstName: { type: String },
    preparerAddress: { type: String },
    preparerCity: { type: String },
    preparerState: { type: String },
    preparerZipCode: { type: String },
    preparerSignature: { type: Boolean, default: false },
    preparerSignatureDate: { type: Date },

    // Section 2
    listADocumentTitle: { type: String },
    listAIssuingAuthority: { type: String },
    listADocumentNumber: { type: String },
    listAExpirationDate: { type: Date },

    listBDocumentTitle: { type: String },
    listBIssuingAuthority: { type: String },
    listBDocumentNumber: { type: String },
    listBExpirationDate: { type: Date },

    listCDocumentTitle: { type: String },
    listCIssuingAuthority: { type: String },
    listCDocumentNumber: { type: String },
    listCExpirationDate: { type: Date },

    additionalInformation: { type: String },

    firstDayOfEmployment: { type: Date },
    employerSignature: { type: Boolean, default: false },
    employerSignatureDate: { type: Date },
    employerName: { type: String },
    employerTitle: { type: String },
    businessName: { type: String },
    businessAddress: { type: String },
  },
  { timestamps: true }
);

export const I9Form = mongoose.model<II9Form>('I9Form', I9FormSchema);
