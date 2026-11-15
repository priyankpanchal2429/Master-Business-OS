import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { runInTransaction, areTransactionsSupported } from '../transaction';

describe('Database ACID Transactions (runInTransaction)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe('areTransactionsSupported', () => {
        it('returns false if mongoose client is not available or disconnected', () => {
            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue(null as any);
            expect(areTransactionsSupported()).toBe(false);
        });

        it('returns false for standalone MongoDB (Single topology)', () => {
            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: {
                    description: { type: 'Single' }
                }
            } as any);
            expect(areTransactionsSupported()).toBe(false);
        });

        it('returns true for ReplicaSet or Sharded deployments', () => {
            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: {
                    description: { type: 'ReplicaSetWithPrimary' }
                }
            } as any);
            expect(areTransactionsSupported()).toBe(true);

            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: {
                    description: { type: 'Sharded' }
                }
            } as any);
            expect(areTransactionsSupported()).toBe(true);
        });
    });

    describe('runInTransaction execution semantics', () => {
        it('executes callback directly with null session if deployment does not support transactions', async () => {
            // Mock disconnected readyState
            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: { description: { type: 'Single' } }
            } as any);

            const mockWork = vi.fn().mockResolvedValue('success_standalone');
            const result = await runInTransaction(mockWork);

            expect(result).toBe('success_standalone');
            expect(mockWork).toHaveBeenCalledWith(null);
        });

        it('manages session lifecycle with commit when transactions are supported', async () => {
            // Mock connection readyState to connected (1)
            Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });

            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: { description: { type: 'ReplicaSetWithPrimary' } }
            } as any);

            const mockSession = {
                withTransaction: vi.fn().mockImplementation(async (cb) => {
                    await cb();
                }),
                endSession: vi.fn().mockResolvedValue(undefined)
            };

            vi.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession as any);

            const mockWork = vi.fn().mockResolvedValue({ status: 'committed' });
            const result = await runInTransaction(mockWork);

            expect(result).toEqual({ status: 'committed' });
            expect(mockSession.withTransaction).toHaveBeenCalled();
            expect(mockSession.endSession).toHaveBeenCalled();
            expect(mockWork).toHaveBeenCalledWith(mockSession);
        });

        it('aborts and bubbles error when inner work throws in a transaction', async () => {
            Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });

            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: { description: { type: 'ReplicaSetWithPrimary' } }
            } as any);

            const mockSession = {
                withTransaction: vi.fn().mockImplementation(async (cb) => {
                    await cb();
                }),
                endSession: vi.fn().mockResolvedValue(undefined)
            };

            vi.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession as any);

            const mockWork = vi.fn().mockRejectedValue(new Error('Integrity check failed mid-transaction'));

            await expect(runInTransaction(mockWork)).rejects.toThrow('Integrity check failed mid-transaction');
            expect(mockSession.endSession).toHaveBeenCalled();
        });

        it('gracefully falls back if mongod throws unsupported transaction error', async () => {
            Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });

            vi.spyOn(mongoose.connection, 'getClient').mockReturnValue({
                topology: { description: { type: 'ReplicaSetWithPrimary' } }
            } as any);

            const mockSession = {
                withTransaction: vi.fn().mockRejectedValue(
                    new Error('Transaction numbers are only allowed on a replica set member or mongos')
                ),
                endSession: vi.fn().mockResolvedValue(undefined)
            };

            vi.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession as any);

            const mockWork = vi.fn().mockResolvedValue('fallback_done');

            const result = await runInTransaction(mockWork);
            expect(result).toBe('fallback_done');
            expect(mockSession.endSession).toHaveBeenCalled();
            expect(mockWork).toHaveBeenCalledWith(null);
        });
    });
});
