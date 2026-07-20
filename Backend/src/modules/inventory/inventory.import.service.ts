import xlsx from 'xlsx';
import axios from 'axios';

const getPdfText = async (buffer: Buffer): Promise<string> => {
    try {
        const pdfParseModule = require('pdf-parse');
        if (typeof pdfParseModule === 'function') {
            const res = await pdfParseModule(buffer);
            return res.text || '';
        }
        if (typeof pdfParseModule.default === 'function') {
            const res = await pdfParseModule.default(buffer);
            return res.text || '';
        }
        if (pdfParseModule.PDFParse) {
            const parser = new pdfParseModule.PDFParse({ data: buffer });
            try {
                const result = await parser.getText();
                if (typeof result === 'object' && result !== null && typeof (result as any).text === 'string') {
                    return (result as any).text;
                }
                return typeof result === 'string' ? result : JSON.stringify(result || '');
            } finally {
                if (typeof parser.destroy === 'function') {
                    await parser.destroy();
                }
            }
        }
        throw new Error('Unsupported pdf-parse module structure.');
    } catch (error: any) {
        throw new Error(`PDF extraction failed: ${error.message}`);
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
            console.log('[CatalogImport] PDF extracted length:', text.length, 'lines:', lines.length);

            // Attempt to detect title vendor name e.g. "Patel Bearing Corporation"
            for (const line of lines.slice(0, 30)) {
                if (/corporation|industries|bearings?|suppliers?|enterprise|traders/i.test(line) && !/de-duplicated|catalog|price list|buyer|consignee|ship to|invoice/i.test(line)) {
                    detectedVendor = line.replace(/[-–_]?(de-duplicated|item|price|catalog|list).*$/i, '').trim();
                    if (detectedVendor && detectedVendor.length > 3) break;
                }
            }

            // Parse lines with Item Description and numbers
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || /item description|min price|max price|ordered alphabetically|total|round off|subtotal|amount chargeable|tax invoice|consignee/i.test(trimmed)) continue;

                let parsedName: string | undefined;
                let parsedPrice: number | undefined;

                // 1. Tax Invoice / Bill table format (e.g. "1 FAG 6202 2RS 84821020 18 % 2 PCS 223.00 PCS 50 % 223.00")
                const invoiceMatch = trimmed.match(/^(?:(?:\d+|\b[A-Za-z0-9-_]{1,4}\b)\s+)?(.+?)\s+(\d{6,8})\s+(?:\d+\s*%\s+)?(?:\d+\s*(?:PCS|NOS|SET|UNITS|PC)\s+)?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i);
                if (invoiceMatch) {
                    let rawName = invoiceMatch[1].trim();
                    rawName = rawName.replace(/^\d+\s+/, '').trim();
                    const rawPrice = parseFloat(invoiceMatch[3].replace(/,/g, ''));
                    if (rawName.length >= 2 && !isNaN(rawPrice) && rawPrice > 0) {
                        parsedName = rawName;
                        parsedPrice = rawPrice;
                    }
                }

                // 2. Fallback / General Catalog format (e.g. "ABC 3984/3920 1,888.80 1,888.80 Stable")
                if (!parsedName || !parsedPrice) {
                    const priceMatches = trimmed.match(/([0-9]{1,3}(,[0-9]{3})*(\.[0-9]{2}))/g);
                    if (priceMatches && priceMatches.length > 0) {
                        const prices = priceMatches.map((p: string) => parseFloat(p.replace(/,/g, ''))).filter((n: number) => !isNaN(n) && n > 0);
                        if (prices.length > 0) {
                            const maxPrice = Math.max(...prices);
                            const firstPriceIndex = trimmed.indexOf(priceMatches[0]);
                            if (firstPriceIndex > 0) {
                                let rawName = trimmed.substring(0, firstPriceIndex).trim();
                                rawName = rawName.replace(/^\d+\s+/, '').trim();
                                if (rawName.length >= 2 && !/price|trend|status|total|amount/i.test(rawName)) {
                                    parsedName = rawName;
                                    parsedPrice = maxPrice;
                                }
                            }
                        }
                    }
                }

                if (parsedName && parsedPrice && parsedPrice > 0) {
                    items.push({
                        name: parsedName,
                        price: parsedPrice,
                        vendor_name: detectedVendor,
                        category: 'Bearings'
                    });
                }
            }
            console.log('[CatalogImport] PDF parsed items count before deduplication:', items.length);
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
        }

        // Trigger asynchronous white/transparent background image search queue in background
        this.fetchAndAttachDuckDuckGoImages(processedItems.map(p => ({ id: p._id.toString(), name: p.name }))).catch(err => {
            console.error('[ASYNC DDG IMAGE QUEUE ERROR]:', err.message);
        });

        return {
            success: true,
            created_count: createdCount,
            updated_count: updatedCount,
            items: processedItems
        };
    }

    /**
     * Background Worker: Fetches DuckDuckGo white/transparent background images and verifies HTTP 200 OK.
     */
    private static async fetchAndAttachDuckDuckGoImages(itemsToProcess: Array<{ id: string; name: string }>) {
        console.log(`[ASYNC IMAGE QUEUE] Starting white-background image search for ${itemsToProcess.length} items...`);

        for (const item of itemsToProcess) {
            try {
                const dbItem = await InventoryItem.findById(item.id);
                // Skip if item already has a working image
                if (!dbItem || dbItem.image_url) continue;

                const fullQuery = `${item.name} bearing isolated on white background transparent png`;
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
                for (const candidate of results.slice(0, 8)) {
                    const url = candidate.image;
                    if (!url || !url.match(/\.(jpeg|jpg|png|webp)($|\?)/i)) continue;

                    try {
                        const head = await axios.get(url, {
                            timeout: 4000,
                            responseType: 'arraybuffer',
                            headers: {
                                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                            }
                        });

                        if (head.status === 200) {
                            const contentType = head.headers['content-type'] || '';
                            if (contentType.includes('image/') && head.data.length > 2000) {
                                dbItem.image_url = url;
                                await dbItem.save();
                                console.log(`✅ [ASYNC IMAGE ATTACHED] "${item.name}" -> ${url}`);
                                break;
                            }
                        }
                    } catch (e) {
                        // Candidate unavailable, try next
                    }
                }
            } catch (err: any) {
                console.warn(`[ASYNC IMAGE ERROR] Item "${item.name}": ${err.message}`);
            }
        }
        console.log(`[ASYNC IMAGE QUEUE] Completed for ${itemsToProcess.length} items.`);
    }
}
