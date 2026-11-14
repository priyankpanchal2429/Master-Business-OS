import { describe, it, expect } from 'vitest';
import { BusinessYearService } from '../businessYear.service';
import { BadRequestError, BusinessYearLockedError } from '../../../errors/AppError';

describe('BusinessYearService - Guardrail & Integrity Tests', () => {
    describe('Validation of Operating Year Boundaries', () => {
        it('throws BadRequestError when endDate is before or equal to startDate', async () => {
            const invalidData = {
                name: 'Invalid-Year',
                startDate: '2026-11-16T00:00:00.000Z',
                endDate: '2026-11-15T23:59:59.999Z',
            };

            await expect(BusinessYearService.createYear(invalidData)).rejects.toThrowError(BadRequestError);
            await expect(BusinessYearService.createYear(invalidData)).rejects.toMatchObject({
                statusCode: 400,
                code: 'INVALID_BUSINESS_YEAR_DATES',
            });
        });

        it('throws BadRequestError when freezeEndDate is before or equal to freezeStartDate', async () => {
            const invalidData = {
                name: 'Invalid-Freeze-Year',
                startDate: '2025-10-27T00:00:00.000Z',
                endDate: '2026-11-20T00:00:00.000Z',
                freezeStartDate: '2026-11-15T00:00:00.000Z',
                freezeEndDate: '2026-11-10T00:00:00.000Z',
            };

            await expect(BusinessYearService.createYear(invalidData)).rejects.toThrowError(BadRequestError);
            await expect(BusinessYearService.createYear(invalidData)).rejects.toMatchObject({
                statusCode: 400,
                code: 'INVALID_FREEZE_DATES',
            });
        });
    });

    describe('assertYearModifiable Security Check', () => {
        it('throws BusinessYearLockedError (HTTP 403) when modifying a CLOSED year', () => {
            const closedYear = {
                name: '2024–2025',
                status: 'CLOSED',
            };

            expect(() => BusinessYearService.assertYearModifiable(closedYear)).toThrowError(BusinessYearLockedError);
            expect(() => BusinessYearService.assertYearModifiable(closedYear)).toThrowError(
                /Modifications are permanently locked for frozen year: 2024–2025/
            );
        });

        it('permits modifications for ACTIVE or UPCOMING operating years', () => {
            const activeYear = { name: '2025–2026', status: 'ACTIVE' };
            const upcomingYear = { name: '2026–2027', status: 'UPCOMING' };

            expect(() => BusinessYearService.assertYearModifiable(activeYear)).not.toThrow();
            expect(() => BusinessYearService.assertYearModifiable(upcomingYear)).not.toThrow();
        });
    });
});
