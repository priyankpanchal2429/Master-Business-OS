import jwt from 'jsonwebtoken';
import { config } from '../../config/env';

export interface TestUserPayload {
    id: string;
    email: string;
}

export const DEFAULT_TEST_USER: TestUserPayload = {
    id: '678000000000000000000001',
    email: 'admin@rajeshengineering.test'
};

/**
 * Generates a valid signed JWT bearer token for testing authenticated routes.
 */
export function generateTestToken(payload: Partial<TestUserPayload> = {}): string {
    const data = { ...DEFAULT_TEST_USER, ...payload };
    return jwt.sign(data, config.jwt.secret || 'test_jwt_secret', { expiresIn: '1h' });
}

/**
 * Returns the Authorization header object for Supertest requests.
 */
export function createTestAuthHeader(payload: Partial<TestUserPayload> = {}): { Authorization: string } {
    return {
        Authorization: `Bearer ${generateTestToken(payload)}`
    };
}
