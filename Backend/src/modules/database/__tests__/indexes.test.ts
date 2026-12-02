import { describe, it, expect } from 'vitest';
import Attendance from '../../../models/Attendance';
import { PayrollRecord, PayrollPeriod } from '../../../models/Payroll';
import Employee from '../../../models/Employee';
import { InventoryItem, InventoryTransaction } from '../../../models/Inventory';
import { CustomerPartsSheet } from '../../../models/CustomerPartsSheet';
import { StickerBatch } from '../../../models/StickerBatch';
import { Loan, LoanLedger } from '../../../models/Loan';

describe('Database Hardening - Mongoose Compound & Performance Index Tests', () => {
    // Helper to check if an index spec exists on a schema
    const hasIndex = (indexes: any[], expectedKeys: Record<string, number>, expectedOptions?: Record<string, any>): boolean => {
        return indexes.some(([keys, options]) => {
            const keyMatches = Object.entries(expectedKeys).every(
                ([k, v]) => keys[k] === v
            ) && Object.keys(keys).length === Object.keys(expectedKeys).length;

            if (!keyMatches) return false;
            if (!expectedOptions) return true;

            return Object.entries(expectedOptions).every(
                ([optK, optV]) => options && options[optK] === optV
            );
        });
    };

    describe('Attendance Model Indexes', () => {
        const indexes = Attendance.schema.indexes();

        it('has compound index { employeeId: 1, timestamp: -1 } for fast punch history lookups', () => {
            expect(hasIndex(indexes, { employeeId: 1, timestamp: -1 })).toBe(true);
        });

        it('has timestamp index { timestamp: -1 } for real-time live punch feeds', () => {
            expect(hasIndex(indexes, { timestamp: -1 })).toBe(true);
        });

        it('has daily compound index { attendanceDate: 1, employeeId: 1 }', () => {
            expect(hasIndex(indexes, { attendanceDate: 1, employeeId: 1 })).toBe(true);
        });
    });

    describe('Payroll Models Indexes', () => {
        const recordIndexes = PayrollRecord.schema.indexes();
        const periodIndexes = PayrollPeriod.schema.indexes();

        it('has compound UNIQUE index { payroll_period_id: 1, employee_id: 1 } to prevent duplicate payslips', () => {
            expect(hasIndex(recordIndexes, { payroll_period_id: 1, employee_id: 1 }, { unique: true })).toBe(true);
        });

        it('has employee history index { employee_id: 1, createdAt: -1 } on PayrollRecord', () => {
            expect(hasIndex(recordIndexes, { employee_id: 1, createdAt: -1 })).toBe(true);
        });

        it('has unique date-range index { start_date: 1, end_date: 1 } on PayrollPeriod', () => {
            expect(hasIndex(periodIndexes, { start_date: 1, end_date: 1 }, { unique: true })).toBe(true);
        });
    });

    describe('Employee & Operations Indexes', () => {
        const employeeIndexes = Employee.schema.indexes();
        const inventoryItemIndexes = InventoryItem.schema.indexes();
        const inventoryTxIndexes = InventoryTransaction.schema.indexes();
        const partsSheetIndexes = CustomerPartsSheet.schema.indexes();
        const batchIndexes = StickerBatch.schema.indexes();

        it('has { deleted_at: 1, status: 1 } compound index on Employee for fast active roster queries', () => {
            expect(hasIndex(employeeIndexes, { deleted_at: 1, status: 1 })).toBe(true);
        });

        it('has { sequence: 1, first_name: 1 } index on Employee for ordering', () => {
            expect(hasIndex(employeeIndexes, { sequence: 1, first_name: 1 })).toBe(true);
        });

        it('has { deleted_at: 1, name: 1 } on InventoryItem', () => {
            expect(hasIndex(inventoryItemIndexes, { deleted_at: 1, name: 1 })).toBe(true);
        });

        it('has { item_id: 1, createdAt: -1 } on InventoryTransaction', () => {
            expect(hasIndex(inventoryTxIndexes, { item_id: 1, createdAt: -1 })).toBe(true);
        });

        it('has { customer_name: 1, createdAt: -1 } on CustomerPartsSheet', () => {
            expect(hasIndex(partsSheetIndexes, { customer_name: 1, createdAt: -1 })).toBe(true);
        });

        it('has { createdAt: -1 } on StickerBatch', () => {
            expect(hasIndex(batchIndexes, { createdAt: -1 })).toBe(true);
        });

        it('has compound index { employeeId: 1, date: 1 } on Loan', () => {
            const loanIndexes = Loan.schema.indexes();
            expect(hasIndex(loanIndexes, { employeeId: 1, date: 1 })).toBe(true);
        });

        it('has compound UNIQUE index { employeeId: 1, periodStartDate: 1, periodEndDate: 1 } on LoanLedger', () => {
            const ledgerIndexes = LoanLedger.schema.indexes();
            expect(hasIndex(ledgerIndexes, { employeeId: 1, periodStartDate: 1, periodEndDate: 1 }, { unique: true })).toBe(true);
        });

        it('has index { employeeId: 1, periodEndDate: -1 } on LoanLedger', () => {
            const ledgerIndexes = LoanLedger.schema.indexes();
            expect(hasIndex(ledgerIndexes, { employeeId: 1, periodEndDate: -1 })).toBe(true);
        });
    });
});
