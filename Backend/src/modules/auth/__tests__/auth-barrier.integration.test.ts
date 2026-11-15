import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../../app';

describe('Auth Middleware Security Barrier (Integration)', () => {
    describe('Rejection of Unauthenticated Requests', () => {
        it('rejects access to /api/payroll/periods without token', async () => {
            const res = await request(app).get('/api/payroll/periods');
            expect(res.status).toBe(401);
            expect(res.body).toEqual({ error: 'Not authorized, no token' });
        });

        it('rejects access to /api/employees without token', async () => {
            const res = await request(app).get('/api/employees');
            expect(res.status).toBe(401);
            expect(res.body).toEqual({ error: 'Not authorized, no token' });
        });

        it('rejects access to /api/business-years/current without token', async () => {
            const res = await request(app).get('/api/business-years/current');
            expect(res.status).toBe(401);
            expect(res.body).toEqual({ error: 'Not authorized, no token' });
        });

        it('rejects access to /api/inventory without token', async () => {
            const res = await request(app).get('/api/inventory');
            expect(res.status).toBe(401);
            expect(res.body).toEqual({ error: 'Not authorized, no token' });
        });
    });

    describe('Rejection of Malformed & Invalid Tokens', () => {
        it('rejects non-Bearer authentication schemes', async () => {
            const res = await request(app)
                .get('/api/payroll/periods')
                .set('Authorization', 'Basic dXNlcjpwYXNzd29yZA==');
            expect(res.status).toBe(401);
            expect(res.body).toEqual({ error: 'Not authorized, no token' });
        });

        it('rejects forged or malformed JWT strings', async () => {
            const res = await request(app)
                .get('/api/payroll/periods')
                .set('Authorization', 'Bearer forged.tampered.signature');
            expect(res.status).toBe(401);
            expect(res.body).toHaveProperty('error');
            expect(res.body.error).toMatch(/token failed|not authorized/i);
        });
    });
});
