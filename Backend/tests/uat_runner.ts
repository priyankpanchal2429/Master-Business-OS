import axios from 'axios';

const API_URL = 'http://localhost:5001';
const WEB_URL = 'http://localhost:5173';

async function runTests() {
    console.log('--- STARTING FUNCTIONAL VERIFICATION ---\n');
    let passed = 0;
    let failed = 0;

    // Helper to log result
    const check = async (name: string, fn: () => Promise<boolean>) => {
        process.stdout.write(`TEST: ${name.padEnd(50)} ... `);
        try {
            const success = await fn();
            if (success) {
                console.log('PASS');
                passed++;
            } else {
                console.log('FAIL');
                failed++;
            }
        } catch (error: any) {
            console.log('FAIL');
            console.log(`  Error: ${error.message}`);
            if (error.response) {
                console.log(`  Status: ${error.response.status} ${error.response.statusText}`);
            }
            failed++;
        }
    };

    // 1. Frontend Check
    await check('Frontend Reachability', async () => {
        const res = await axios.get(WEB_URL);
        return res.status === 200;
    });

    // 2. Backend Health
    await check('Backend Health Endpoint', async () => {
        const res = await axios.get(`${API_URL}/health`);
        return res.status === 200 && res.data.status === 'ok';
    });

    // 3. Auth Check (Login) - Mocked Creds
    let token = '';
    await check('Auth: Login (Owner)', async () => {
        // Since logic is missing, this is expected to fail unless mocked
        try {
            const res = await axios.post(`${API_URL}/api/auth/login`, {
                email: 'admin@master.com',
                password: 'password'
            });
            if (res.status === 200) {
                token = res.data.token;
                return true;
            }
            return false;
        } catch (e) {
            // If 404, it means endpoint doesn't exist
            return false;
        }
    });

    // 4. Employee RBAC
    await check('Employees: List Fetch (Protected)', async () => {
        const res = await axios.get(`${API_URL}/api/employees`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.status === 200;
    });

    // 5. Payroll Lock Check
    await check('Payroll: Finalize Logic (Immutable)', async () => {
        // Try to finalize a dummy payroll
        const res = await axios.post(`${API_URL}/api/payroll/finalize`, { month: '2025-12' }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.status === 200;
    });

    // 6. Inventory Logic
    await check('Inventory: Stock Fetch', async () => {
        const res = await axios.get(`${API_URL}/api/inventory`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        return res.status === 200;
    });

    console.log('\n--- VERIFICATION SUMMARY ---');
    console.log(`TOTAL: ${passed + failed}`);
    console.log(`PASS:  ${passed}`);
    console.log(`FAIL:  ${failed}`);

    if (failed > 0) {
        process.exit(1);
    }
}

runTests();
