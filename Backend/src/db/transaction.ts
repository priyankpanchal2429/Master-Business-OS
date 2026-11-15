import mongoose, { ClientSession } from 'mongoose';

/**
 * Checks if the active MongoDB deployment supports multi-document transactions.
 * Transactions require a Replica Set (e.g. MongoDB Atlas, production clusters) or Sharded cluster.
 */
export function areTransactionsSupported(): boolean {
    try {
        const client = mongoose.connection.getClient();
        if (!client) return false;

        const topology = (client as any).topology;
        const type = topology?.description?.type;

        // If explicitly 'Single', transactions are not supported by the mongod standalone engine
        if (type === 'Single') {
            return false;
        }

        return true;
    } catch {
        return false;
    }
}

/**
 * Executes a callback within a MongoDB ACID transaction session.
 * 
 * Guarantees:
 * 1. Atomicity: All database operations inside the callback succeed together or abort together.
 * 2. Session Lifecycle: Guarantees session is ended in a finally block without resource leaks.
 * 3. Graceful Fallback: If running in standalone development/memory instances that do not support
 *    replica set transactions, executes the callback with null session to prevent local crashes.
 */
export async function runInTransaction<T>(
    work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
    if (mongoose.connection.readyState !== 1) {
        return work(null);
    }

    if (!areTransactionsSupported()) {
        return work(null);
    }

    const session = await mongoose.startSession();
    try {
        let result: T;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result!;
    } catch (error: any) {
        const msg = String(error?.message || '');
        if (
            msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
            msg.includes('Transactions are not supported')
        ) {
            console.warn('[runInTransaction] Deployment is standalone MongoDB. Executing without transaction.');
            return work(null);
        }
        throw error;
    } finally {
        await session.endSession();
    }
}
