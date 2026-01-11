import pool from '../db';

const checkInventorySchema = async () => {
    try {
        const tables = ['inventory_items', 'inventory_transactions'];

        for (const table of tables) {
            const res = await pool.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = $1
                ORDER BY ordinal_position
            `, [table]);

            console.log(`\n--- ${table} ---`);
            res.rows.forEach(r => console.log(`${r.column_name}: ${r.data_type}`));
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        pool.end();
    }
};

checkInventorySchema();
