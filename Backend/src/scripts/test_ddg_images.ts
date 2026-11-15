import axios from 'axios';
import mongoose from 'mongoose';
import { config } from '../config/env';
import Vendor from '../models/Vendor';

interface BearingQuery {
    name: string;
    maxPrice: number;
}

const items: BearingQuery[] = [
    { name: 'CIU UCP 216', maxPrice: 2280.00 },
    { name: 'CIU UCP 218', maxPrice: 3300.00 },
    { name: 'FAG 1212K', maxPrice: 5038.00 },
    { name: 'FAG 22316 E1-XLC3', maxPrice: 10511.60 }
];

async function checkVendor() {
    await mongoose.connect(config.db.url);
    const vendor = await Vendor.findOne({ name: { $regex: /Patel Bearing/i } });
    if (vendor) {
        console.log(`[VENDOR CHECK] Found existing vendor: "${vendor.name}" (ID: ${vendor._id})`);
    } else {
        console.log(`[VENDOR CHECK] Vendor "Patel Bearing Corporation" not found in DB. Will need to create/attach during import.`);
    }
    await mongoose.disconnect();
}

async function fetchAndVerifyDuckDuckGoImages(query: string): Promise<string | null> {
    try {
        const fullQuery = `${query} bearing`;
        // 1. Get DuckDuckGo VQD token
        const htmlResp = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(fullQuery)}`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        const vqdMatch = htmlResp.data.match(/vqd=['"]?([0-9-_]+)['"]?/);
        if (!vqdMatch) {
            console.warn(`[DDG] Could not extract VQD for ${query}`);
            return null;
        }
        const vqd = vqdMatch[1];

        // 2. Query DuckDuckGo image JSON API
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
        console.log(`[DDG] Found ${results.length} candidates for "${query}". Checking availability...`);

        // 3. Verify URLs with HTTP request until we find a working 200 OK image
        for (const candidate of results.slice(0, 10)) {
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
                    const contentType = String(head.headers['content-type'] || '');
                    if (contentType.includes('image/') || head.data.length > 1000) {
                        console.log(`✅ [WORKING IMAGE] "${query}" -> ${url} (${contentType}, size: ${head.data.length} bytes)`);
                        return url;
                    }
                }
            } catch (err: any) {
                // Image URL rejected or timed out, try next candidate
                // console.log(`   [SKIP] ${url}: ${err.message}`);
            }
        }
    } catch (err: any) {
        console.error(`[DDG ERROR] ${query}: ${err.message}`);
    }
    return null;
}

async function run() {
    await checkVendor();
    console.log('\n--- Searching & Verifying Working DuckDuckGo Images ---');
    for (const item of items) {
        const url = await fetchAndVerifyDuckDuckGoImages(item.name);
        if (!url) {
            console.log(`❌ No working image found for "${item.name}" from first 10 candidates.`);
        }
    }
}

run();
