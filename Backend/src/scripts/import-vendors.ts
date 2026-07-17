import mongoose from 'mongoose';
import path from 'path';
import { execSync } from 'child_process';
import Vendor from '../models/Vendor';
import connectDB from '../db';
import { config } from '../config/env';

async function importVendors() {
    console.log('🔄 Connecting to MongoDB via central connectDB...');
    await connectDB();
    console.log('✅ Connected to MongoDB.');

    const excelPath = path.join(__dirname, '../../../Customers-2026-07-17.xlsx');
    console.log('📖 Parsing Excel spreadsheet using native Python XML extraction:', excelPath);

    const pythonScript = `
import zipfile, json, sys
import xml.etree.ElementTree as ET

try:
    with zipfile.ZipFile('${excelPath}', 'r') as z:
        shared_strings = []
        if 'xl/sharedStrings.xml' in z.namelist():
            tree = ET.fromstring(z.read('xl/sharedStrings.xml'))
            for si in tree.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t'):
                shared_strings.append(si.text or '')
        
        sheet_tree = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        rows = sheet_tree.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row')
        
        def get_cell_val(cell):
            t = cell.attrib.get('t')
            v = cell.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
            if v is None:
                return ''
            val = v.text
            if t == 's' and val is not None and val.isdigit():
                idx = int(val)
                return shared_strings[idx] if idx < len(shared_strings) else val
            return val
            
        if not rows:
            print("[]")
            sys.exit(0)
            
        headers = [get_cell_val(c).strip() for c in rows[0].findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c')]
        
        result = []
        for r in rows[1:]:
            cells = r.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c')
            row_dict = {}
            for idx, col_name in enumerate(headers):
                if idx < len(cells):
                    row_dict[col_name] = get_cell_val(cells[idx]).strip()
                else:
                    row_dict[col_name] = ''
            if any(row_dict.values()):
                result.append(row_dict)
                
        print(json.dumps(result))
except Exception as e:
    sys.stderr.write(str(e))
    sys.exit(1)
`;

    const rawJson = execSync(`python3 -c "${pythonScript.replace(/"/g, '\\"')}"`, { encoding: 'utf-8' });
    const rows = JSON.parse(rawJson);
    console.log(`Total non-empty rows parsed from Excel: ${rows.length}`);

    let createdCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
        const name = (row['VENDOR NAME'] || '').trim();
        if (!name) continue;

        const contact_person = (row['CONTACT PERSON'] || '').trim();
        const phone = (row['CONTACT NO'] || '').trim();

        // Path 1 Concatenation: Address 1, Address 2 (S), Landmark, City, State, Pincode, Country
        const addrParts = [
            (row['ADDRESS 1'] || '').trim(),
            (row['S'] || '').trim(), // Address 2
            (row['LANDMARK'] || '').trim(),
            (row['CITY'] || '').trim(),
            (row['STATE'] || '').trim(),
            (row['Pincode'] || '').trim() ? `PIN: ${(row['Pincode'] || '').trim()}` : '',
            (row['COUNTRY'] || '').trim()
        ].filter(p => Boolean(p));

        const address = addrParts.join(', ');
        const gstin = (row['GSTIN'] || '').trim();
        const pan_number = (row['PAN'] || '').trim() || (gstin && gstin.length >= 12 ? gstin.substring(2, 12).toUpperCase() : '');
        const tax_id = gstin || pan_number;

        // Check for existing vendor to avoid duplicates
        const existing = await Vendor.findOne({
            $or: [
                { name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
                ...(gstin ? [{ gstin: gstin }] : [])
            ]
        });

        if (existing) {
            await Vendor.findByIdAndUpdate(existing._id, {
                name,
                contact_person: contact_person || existing.contact_person,
                phone: phone || existing.phone,
                address: address || existing.address,
                gstin: gstin || existing.gstin,
                tax_id: tax_id || existing.tax_id,
                pan_number: pan_number || existing.pan_number
            });
            updatedCount++;
        } else {
            await Vendor.create({
                name,
                contact_person,
                phone,
                address,
                gstin,
                tax_id,
                pan_number
            });
            createdCount++;
        }
    }

    console.log(`\n✅ Import Completed Successfully!`);
    console.log(`- New Vendors Created: ${createdCount}`);
    console.log(`- Existing Vendors Updated/Synced: ${updatedCount}`);
    console.log(`- Total Processed: ${createdCount + updatedCount}`);

    await mongoose.disconnect();
    console.log('🔒 Disconnected from MongoDB.');
}

importVendors().catch(err => {
    console.error('❌ Fatal error during import:', err);
    process.exit(1);
});
