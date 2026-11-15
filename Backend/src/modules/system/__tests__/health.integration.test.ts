import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../../app';

describe('System & Health HTTP Endpoints (Integration)', () => {
    describe('GET /health & /api/health', () => {
        it('responds with 200 and health check payload on /health', async () => {
            const res = await request(app).get('/health');
            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('status', 'UP');
            expect(res.body).toHaveProperty('timestamp');
            expect(res.body).toHaveProperty('environment');
        });

        it('responds with 200 on /api/health alias', async () => {
            const res = await request(app).get('/api/health');
            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('status', 'UP');
        });

        it('responds with 200 on root path /', async () => {
            const res = await request(app).get('/');
            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('message', 'Backend is running 🚀');
            expect(res.body).toHaveProperty('status', 'OK');
        });
    });

    describe('Security Headers (Helmet)', () => {
        it('includes standard security headers in HTTP responses', async () => {
            const res = await request(app).get('/health');
            expect(res.headers).toHaveProperty('x-content-type-options', 'nosniff');
            expect(res.headers).toHaveProperty('x-dns-prefetch-control', 'off');
            expect(res.headers).toHaveProperty('x-download-options', 'noopen');
        });
    });

    describe('404 Undefined Route Handler', () => {
        it('returns standardized JSON error response for non-existent endpoints', async () => {
            const res = await request(app).get('/api/non-existent-endpoint-test-404');
            expect(res.status).toBe(404);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Route not found: GET /api/non-existent-endpoint-test-404'
                }
            });
        });
    });
});
