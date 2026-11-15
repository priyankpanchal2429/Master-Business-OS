import xlsx from 'xlsx';
import axios from 'axios';
import logger from '../../utils/logger';

const getPdfText = async (buffer: Buffer): Promise<string> => {
    let digitalText = '';
    try {
        const pdfParseModule = require('pdf-parse');
        if (typeof pdfParseModule === 'function') {
            const res = await pdfParseModule(buffer);
            digitalText = res.text || '';
        } else if (typeof pdfParseModule.default === 'function') {
            const res = await pdfParseModule.default(buffer);
            digitalText = res.text || '';
        } else if (pdfParseModule.PDFParse) {
            const parser = new pdfParseModule.PDFParse({ data: buffer });
            try {
                const result = await parser.getText();
                if (typeof result === 'object' && result !== null && typeof (result as any).text === 'string') {
                    digitalText = (result as any).text;
                } else {
                    digitalText = typeof result === 'string' ? result : JSON.stringify(result || '');
                }
            } finally {
                if (typeof parser.destroy === 'function') {
                    await parser.destroy();
                }
            }
        }
    } catch (err: any) {
        console.warn('[getPdfText] digital extraction warning:', err.message);
    }

    // Check if digital text has meaningful content (> 100 alphanumeric characters)
    const alphanumericCount = digitalText.replace(/[^a-zA-Z0-9]/g, '').length;
    if (alphanumericCount > 100) {
        return digitalText;
    }

    // Automatic OCR Fallback for scanned/image PDFs
    logger.info('[getPdfText] Digital text insufficient (' + alphanumericCount + ' chars). Running Tesseract OCR on embedded PDF images...');
    try {
        const Tesseract = require('tesseract.js');
        const str = buffer.toString('binary');
        let start = 0;
        const images: Buffer[] = [];
        while (true) {
            const dctIndex = str.indexOf('/DCTDecode', start);
            if (dctIndex === -1) break;
            const streamIndex = str.indexOf('stream', dctIndex);
            if (streamIndex !== -1) {
                let s = streamIndex + 6;
                if (str[s] === '\r') s++;
                if (str[s] === '\n') s++;
                const e = str.indexOf('endstream', s);
                if (e !== -1) {
                    images.push(buffer.subarray(s, e));
                    start = e + 9;
                } else break;
            } else break;
        }
        logger.info(`[getPdfText] Extracted ${images.length} embedded JPEG streams for OCR.`);
        let ocrCombined = digitalText + '\n';
        for (let i = 0; i < images.length; i++) {
            logger.info(`[getPdfText] Running OCR on image ${i + 1} of ${images.length}...`);
            const { data: { text } } = await Tesseract.recognize(images[i], 'eng');
            ocrCombined += `\n-- Page ${i + 1} --\n` + text;
        }
        return ocrCombined;
    } catch (ocrErr: any) {
        console.error('[getPdfText] OCR fallback failed:', ocrErr);
        return digitalText;
    }
};
import mongoose from 'mongoose';
import { InventoryItem } from '../../models/Inventory';
import Vendor from '../../models/Vendor';
import AuditLog from '../../models/AuditLog';
import { InventoryService } from './inventory.service';

export interface ParsedCatalogRow {
    name: string;
    price: number;
    vendor_name?: string;
    category?: string;
}

export interface PreviewItemResult {
    name: string;
    catalog_price: number;
    existing_price: number | null;
    final_price: number;
    action: 'CREATE' | 'UPDATE_MAX_PRICE' | 'UNCHANGED';
    existing_item_id?: string;
    vendor_name?: string;
}

export interface VendorMatchStatus {
    matched: boolean;
    vendor_id?: string;
    vendor_name?: string;
}

export interface CatalogPreviewResponse {
    items: PreviewItemResult[];
    vendors: { [vendorName: string]: VendorMatchStatus };
    total_items: number;
    new_count: number;
    update_count: number;
}

export class InventoryImportService {
    /**
     * Parses an uploaded file buffer (.xlsx, .csv, or .pdf) and returns raw structured items.
     */
    static async parseCatalogFile(buffer: Buffer, mimetype: string, originalname: string): Promise<{ items: ParsedCatalogRow[]; detected_vendor?: string }> {
        const ext = originalname.toLowerCase();
        let items: ParsedCatalogRow[] = [];
        let detectedVendor: string | undefined;

        if (ext.endsWith('.xlsx') || ext.endsWith('.xls') || ext.endsWith('.csv') || mimetype.includes('spreadsheet') || mimetype.includes('excel') || mimetype.includes('csv')) {
            const workbook = xlsx.read(buffer, { type: 'buffer' });
            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const rows = xlsx.utils.sheet_to_json<any>(sheet, { defval: '' });

            for (const row of rows) {
                // Find item description / name column
                const nameKey = Object.keys(row).find(k => /item|name|bearing|description|product/i.test(k));
                if (!nameKey) continue;
                const nameStr = String(row[nameKey]).trim();
                if (!nameStr || nameStr.toLowerCase().includes('item description')) continue;

                // Find price column (max price or unit price)
                const priceKey = Object.keys(row).find(k => /max price|price|unit price|rate|cost|mrp/i.test(k));
                let priceVal = 0;
                if (priceKey) {
                    const cleanNumStr = String(row[priceKey]).replace(/[^0-9.]/g, '');
                    priceVal = parseFloat(cleanNumStr) || 0;
                }

                // Find vendor column if any
                const vendorKey = Object.keys(row).find(k => /vendor|supplier|manufacturer|company/i.test(k));
                const vendorVal = vendorKey ? String(row[vendorKey]).trim() : undefined;
                if (vendorVal && !detectedVendor) {
                    detectedVendor = vendorVal;
                }

                if (nameStr && priceVal > 0) {
                    items.push({
                        name: nameStr,
                        price: priceVal,
                        vendor_name: vendorVal || detectedVendor,
                        category: 'Bearings'
                    });
                }
            }
        } else if (ext.endsWith('.pdf') || mimetype === 'application/pdf') {
            const text = await getPdfText(buffer);
            const lines = text.split(/\r?\n/);
            logger.info(`[CatalogImport] PDF extracted length: ${text.length} lines: ${lines.length}`);

            // Clean and normalize lines from OCR / digital text
            const normalizedLines = lines.map(l => l.replace(/[\|~_•]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);

            // Attempt to detect title vendor name e.g. "PATEL BEARING CORPORATION" across lines
            for (const line of normalizedLines.slice(0, 50)) {
                const tr = line.trim();
                if (/^\d/.test(tr) || /\d{2,}\.\d{2}/.test(tr) || /udyam|gstin|contact|state name|consignee|buyer|reference|delivery/i.test(tr)) continue;
                // Exclude lines that are purely headers like 'de-duplicated', 'buyer', 'ship to' but ALLOW 'invoice' to be stripped
                if (/corporation|industries|bearings?|suppliers?|enterprise|pvt|ltd|llp/i.test(tr) && !/de-duplicated|catalog|price list|buyer|consignee|ship to/i.test(tr)) {
                    detectedVendor = tr.replace(/tax invoice|invoice/ig, '').replace(/[-–_]?(de-duplicated|item|price|catalog|list).*$/i, '').trim();
                    detectedVendor = detectedVendor.replace(/["']/g, '').replace(/\b(?:No\.?|Dated?|Date)\b.*$/i, '').trim();
                    // Strip stray brackets, braces, and trailing non-alphanumeric OCR noise
                    detectedVendor = detectedVendor.replace(/[\[\]{}()|\\]/g, '').replace(/[^a-zA-Z0-9]+$/, '').trim();
                    if (detectedVendor && detectedVendor.length > 3) break;
                }
            }

            // Parse lines with Item Description and numbers
            for (const trimmed of normalizedLines) {
                if (!trimmed || /item description|min price|max price|ordered alphabetically|total|round off|subtotal|amount chargeable|tax invoice|consignee|sgst|cgst|igst|utgst|previous balance|current balance|inr |amount in words|less :|tax amount|taxable value|bank name|a\/c no|branch|ifsc|declaration|feel\]/i.test(trimmed)) continue;

                let parsedName: string | undefined;
                let parsedPrice: number | undefined;

                // 1. Tax Invoice / Bill table format (Digital + OCR noise tolerant)
                const invoiceMatch = trimmed.match(/^(?:\d+[\s\.\/-]+)?(.+?)(?:\s+[0-9]?848\d{1,5}|\s+\d{6,8})?(?:\s+\d+\s*%)?\s+(\d+)\s*(?:PCS|NOS|SET|UNITS|PC|EACH)(?:\s+([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?))?/i);
                if (invoiceMatch && invoiceMatch[1]) {
                    let rawName = invoiceMatch[1].replace(/^(?:[0-9]+|[a-z]{1,2})\s+/i, '').replace(/\b[0-9]?848\d{1,5}\b.*$/, '').replace(/\b\d+\s*%.*$/, '').trim();
                    // Clean up common OCR noise
                    rawName = rawName.replace(/\b(?:sanz|san|joell|topes)\b/ig, '').replace(/\[|\]|\(|\)/g, ' ').trim();
                    
                    const qty = invoiceMatch[2] ? parseInt(invoiceMatch[2], 10) : 1;
                    
                    let rawPrice = 0;
                    if (invoiceMatch[3]) {
                        rawPrice = parseFloat(invoiceMatch[3].replace(/,/g, ''));
                    }

                    // If unit price was missing but line has a price at the end, use it and divide by Qty
                    const endPriceMatch = trimmed.match(/([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2})(?:\s*PCS|\s*NOS)?$/i);
                    if (endPriceMatch && rawPrice === 0) {
                         const totalAmt = parseFloat(endPriceMatch[1].replace(/,/g, ''));
                         rawPrice = totalAmt;
                         if (qty > 1 && totalAmt > 0) {
                             rawPrice = totalAmt / qty;
                         }
                    }

                    if (rawName.length >= 2 && !isNaN(rawPrice) && rawPrice > 0 && !/price|trend|status|total|amount/i.test(rawName)) {
                        parsedName = rawName;
                        parsedPrice = rawPrice;
                    }
                }

                // 2. Fallback / General Catalog format
                if (!parsedName || !parsedPrice) {
                    const priceMatches = trimmed.match(/([0-9]{1,3}(,[0-9]{3})*(\.[0-9]{2}))/g);
                    if (priceMatches && priceMatches.length > 0) {
                        const prices = priceMatches.map((p: string) => parseFloat(p.replace(/,/g, ''))).filter((n: number) => !isNaN(n) && n > 0);
                        if (prices.length > 0) {
                            let maxPrice = Math.max(...prices);
                            
                            // Check for Qty to derive Unit Price
                            const qtyMatch = trimmed.match(/\b(\d+)\s*(?:PCS|NOS|SET|UNITS|PC|EACH)\b/i);
                            if (qtyMatch && parseInt(qtyMatch[1], 10) > 1) {
                                maxPrice = maxPrice / parseInt(qtyMatch[1], 10);
                            }

                            const firstPriceIndex = trimmed.indexOf(priceMatches[0]);
                            if (firstPriceIndex > 0) {
                                let rawName = trimmed.substring(0, firstPriceIndex).replace(/^(?:[0-9]+|[a-z]{1,2})\s+/i, '').trim();
                                rawName = rawName.replace(/\b(?:sanz|san|joell|topes)\b/ig, '').replace(/\[|\]/g, '').replace(/\b\d{6,8}\b.*$/, '').trim();

                                if (rawName.length >= 3 && /[a-zA-Z]{2,}/.test(rawName) && !/price|trend|status|total|amount|balance|inr |taxable|banee|samos|—|\]|\.\s+\.|joell/i.test(rawName)) {
                                    parsedName = rawName;
                                    parsedPrice = maxPrice;
                                }
                            }
                        }
                    }
                }

                if (parsedName && parsedPrice && parsedPrice > 0) {
                    items.push({
                        name: parsedName.toUpperCase(),
                        price: parsedPrice,
                        vendor_name: detectedVendor,
                        category: 'Bearings'
                    });
                }
            }
            logger.info(`[CatalogImport] PDF parsed items count before deduplication: ${items.length}`);
        } else {
            throw new Error('Unsupported file format. Please upload an Excel (.xlsx/.csv) or PDF (.pdf) file.');
        }

        // Deduplicate raw items inside file taking max price
        const itemMap = new Map<string, ParsedCatalogRow>();
        for (const it of items) {
            const key = it.name.toUpperCase();
            if (itemMap.has(key)) {
                const existing = itemMap.get(key)!;
                if (it.price > existing.price) {
                    existing.price = it.price;
                }
                if (!existing.vendor_name && it.vendor_name) {
                    existing.vendor_name = it.vendor_name;
                }
            } else {
                itemMap.set(key, { ...it });
            }
        }

        return {
            items: Array.from(itemMap.values()),
            detected_vendor: detectedVendor
        };
    }

    /**
     * Verifies parsed rows against existing inventory items and vendors.
     */
    static async verifyCatalogPreview(rows: ParsedCatalogRow[], defaultVendorName?: string): Promise<CatalogPreviewResponse> {
        const previewItems: PreviewItemResult[] = [];
        const vendorMap: { [vendorName: string]: VendorMatchStatus } = {};
        let newCount = 0;
        let updateCount = 0;

        // Collect all distinct vendor names
        const uniqueVendorNames = new Set<string>();
        if (defaultVendorName) uniqueVendorNames.add(defaultVendorName.trim());
        for (const row of rows) {
            if (row.vendor_name) uniqueVendorNames.add(row.vendor_name.trim());
        }

        // Check each vendor name against Vendor collection
        for (const vName of uniqueVendorNames) {
            if (!vName) continue;
            // Exact or regex case-insensitive match
            const existingVendor = await Vendor.findOne({
                name: { $regex: new RegExp(`^${vName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') }
            });
            if (existingVendor) {
                vendorMap[vName] = {
                    matched: true,
                    vendor_id: existingVendor._id.toString(),
                    vendor_name: existingVendor.name
                };
            } else {
                vendorMap[vName] = {
                    matched: false
                };
            }
        }

        // Check items against InventoryItem
        for (const row of rows) {
            const cleanName = row.name.trim();
            const existingItem = await InventoryItem.findOne({
                name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
                deleted_at: null
            });

            const vendorName = row.vendor_name || defaultVendorName;

            if (existingItem) {
                const currentPrice = existingItem.unit_price || 0;
                const maxPrice = Math.max(currentPrice, row.price);
                if (maxPrice > currentPrice) {
                    updateCount++;
                    previewItems.push({
                        name: cleanName,
                        catalog_price: row.price,
                        existing_price: currentPrice,
                        final_price: maxPrice,
                        action: 'UPDATE_MAX_PRICE',
                        existing_item_id: existingItem._id.toString(),
                        vendor_name: vendorName
                    });
                } else {
                    previewItems.push({
                        name: cleanName,
                        catalog_price: row.price,
                        existing_price: currentPrice,
                        final_price: currentPrice,
                        action: 'UNCHANGED',
                        existing_item_id: existingItem._id.toString(),
                        vendor_name: vendorName
                    });
                }
            } else {
                newCount++;
                previewItems.push({
                    name: cleanName,
                    catalog_price: row.price,
                    existing_price: null,
                    final_price: row.price,
                    action: 'CREATE',
                    vendor_name: vendorName
                });
            }
        }

        return {
            items: previewItems,
            vendors: vendorMap,
            total_items: previewItems.length,
            new_count: newCount,
            update_count: updateCount
        };
    }

    /**
     * Executes the catalog import: upserts DB items with max price, links vendors, and triggers async image search.
     */
    static async executeCatalogImport(
        actorId: string,
        items: Array<{ name: string; price: number; vendor_id?: string; vendor_name?: string; category?: string }>
    ): Promise<{ success: boolean; created_count: number; updated_count: number; items: any[] }> {
        let createdCount = 0;
        let updatedCount = 0;
        const processedItems: any[] = [];

        for (const item of items) {
            const cleanName = item.name.trim();
            const existingItem = await InventoryItem.findOne({
                name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
                deleted_at: null
            });

            if (existingItem) {
                const currentPrice = existingItem.unit_price || 0;
                const maxPrice = Math.max(currentPrice, item.price);
                let isModified = false;

                if (existingItem.unit_price !== maxPrice) {
                    existingItem.unit_price = maxPrice;
                    isModified = true;
                }

                if (item.vendor_id && (!existingItem.vendor_id || existingItem.vendor_id.toString() !== item.vendor_id)) {
                    existingItem.vendor_id = new mongoose.Types.ObjectId(item.vendor_id);
                    existingItem.vendor_name = item.vendor_name;
                    isModified = true;
                }

                if (isModified) {
                    await existingItem.save();
                    updatedCount++;
                    await AuditLog.create({
                        actor_user_id: actorId,
                        target_collection: 'inventory_items',
                        target_record_id: existingItem._id.toString(),
                        action_type: 'UPDATE',
                        old_values: { unit_price: currentPrice },
                        new_values: { unit_price: maxPrice, vendor_id: existingItem.vendor_id, vendor_name: existingItem.vendor_name }
                    });
                }
                processedItems.push(existingItem);
            } else {
                try {
                    // Double check if item was already created earlier in this same import run
                    const doubleCheck = await InventoryItem.findOne({
                        name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
                        deleted_at: null
                    });
                    if (doubleCheck) {
                        const currentPrice = doubleCheck.unit_price || 0;
                        const maxPrice = Math.max(currentPrice, item.price);
                        if (doubleCheck.unit_price !== maxPrice) {
                            doubleCheck.unit_price = maxPrice;
                            await doubleCheck.save();
                        }
                        processedItems.push(doubleCheck);
                    } else {
                        const created = await InventoryService.createItem(actorId, {
                            name: cleanName,
                            unit_price: item.price,
                            category: item.category || 'Bearings',
                            vendor_id: item.vendor_id,
                            vendor_name: item.vendor_name,
                            reorder_level: 5
                        });
                        createdCount++;
                        processedItems.push(created);
                    }
                } catch (createErr: any) {
                    console.error(`[CatalogImport] Error creating item "${cleanName}":`, createErr.message);
                    // Continue batch so remaining items can still be created or updated safely
                }
            }
        }

        // Synchronously in parallel fetch and attach working DuckDuckGo images before returning to UI
        const itemsToEnrich = processedItems.filter(p => !p.image_url || p.image_url.trim() === '');
        if (itemsToEnrich.length > 0) {
            logger.info(`[CatalogImport] Parallel fetching DuckDuckGo images for ${itemsToEnrich.length} imported items before returning...`);
            await Promise.allSettled(itemsToEnrich.map(async (p) => {
                const url = await InventoryImportService.fetchWorkingDuckDuckGoImage(p.name);
                if (url) {
                    p.image_url = url;
                    const dbItem = await InventoryItem.findById(p._id);
                    if (dbItem) {
                        dbItem.image_url = url;
                        await dbItem.save();
                    }
                }
            }));
        }

        return {
            success: true,
            created_count: createdCount,
            updated_count: updatedCount,
            items: processedItems
        };
    }

    /**
     * Helper: Fetches a working DuckDuckGo image address (verified HTTP 200 OK) for any bearing/item name.
     */
    public static async fetchWorkingDuckDuckGoImage(itemName: string): Promise<string | null> {
        try {
            const queries = [
                `${itemName} bearing isolated on white background transparent png`,
                `${itemName} bearing`
            ];

            for (const fullQuery of queries) {
                const htmlResp = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(fullQuery)}`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    }
                });

                const vqdMatch = htmlResp.data.match(/vqd=['"]?([0-9-_]+)['"]?/);
                if (!vqdMatch) continue;
                const vqd = vqdMatch[1];

                const imgResp = await axios.get(`https://duckduckgo.com/i.js`, {
                    params: {
                        l: 'us-en',
                        o: 'json',
                        q: fullQuery,
                        vqd: vqd,
                        f: ',,,',
                        p: '1'
                    },
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Referer': 'https://duckduckgo.com/'
                    }
                });

                const results = imgResp.data.results || [];
                const candidates = results.slice(0, 6).map((c: any) => c.image).filter((url: string) => url && url.match(/\.(jpeg|jpg|png|webp)($|\?)/i));

                if (candidates.length > 0) {
                    const promiseAny = <T>(promises: Promise<T>[]): Promise<T> => {
                        return new Promise((resolve, reject) => {
                            let count = 0;
                            if (promises.length === 0) return reject(new Error('No candidates'));
                            for (const p of promises) {
                                Promise.resolve(p).then(resolve).catch(() => {
                                    count++;
                                    if (count === promises.length) reject(new Error('All candidates failed'));
                                });
                            }
                        });
                    };

                    try {
                        const workingUrl = await promiseAny<string>(candidates.map(async (url: string): Promise<string> => {
                            const head = await axios.get(url, {
                                timeout: 2500,
                                responseType: 'arraybuffer',
                                headers: {
                                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                                }
                            });
                            if (head.status === 200) {
                                const contentType = String(head.headers['content-type'] || '');
                                if (contentType.includes('image/') && head.data.length > 2000) {
                                    return url;
                                }
                            }
                            throw new Error('Invalid image candidate');
                        }));
                        if (typeof workingUrl === 'string' && workingUrl) {
                            logger.info(`✅ [WORKING DDG IMAGE] "${itemName}" -> ${workingUrl}`);
                            return workingUrl;
                        }
                    } catch (e) {
                        // All candidates in this query failed, continue to next query or exit
                    }
                }
            }
        } catch (err: any) {
            console.warn(`[DDG IMAGE ERROR] Item "${itemName}": ${err.message}`);
        }
        return null;
    }
}
