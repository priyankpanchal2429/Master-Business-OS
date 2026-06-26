import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { I9Form } from '../modules/i9/i9.model';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const seedI9 = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/master-business-os');
        console.log('Connected to MongoDB');

        const mockForms = [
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
                employeeSignature: true,
                employeeSignatureDate: new Date('2023-01-10T10:00:00.000Z'),
                firstDayOfEmployment: new Date('2023-01-15T09:00:00.000Z'),
                businessName: 'Master Business OS Inc.',
                employerSignature: true,
                employerSignatureDate: new Date('2023-01-11T14:30:00.000Z'),
                listADocumentTitle: 'U.S. Passport',
                listAIssuingAuthority: 'Department of State',
                listADocumentNumber: 'P12345678',
                listAExpirationDate: new Date('2032-04-11T00:00:00.000Z')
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
                employeeSignatureDate: new Date('2023-11-01T08:15:00.000Z')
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
                workAuthExpirationDate: new Date('2026-12-31T00:00:00.000Z'),
                employeeSignature: false,
                employeeSignatureDate: new Date()
            }
        ];

        // Clear existing forms (optional, but good for a pure seed)
        await I9Form.deleteMany({});
        console.log('Cleared existing I-9 forms');

        await I9Form.insertMany(mockForms);
        console.log('Successfully seeded 3 realistic I-9 forms');

        await mongoose.disconnect();
        console.log('Disconnected from MongoDB');
    } catch (error) {
        console.error('Error seeding I-9 forms:', error);
        process.exit(1);
    }
};

seedI9();
