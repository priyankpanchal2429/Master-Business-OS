import pool, { query } from '../../db';
import { CreateItemDTO, CreateMovementDTO, UpdateItemDTO } from './inventory.types';

export class InventoryService {
    /**
     * Create Inventory Item
     */
    static async createItem(actorId: string, data: CreateItemDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `INSERT INTO inventory_items (sku, name, description, unit_price, reorder_level, current_stock, category, image_url)
         VALUES ($1, $2, $3, $4, $5, 0, $6, $7)
         RETURNING *`,
                [data.sku, data.name, data.description, data.unit_price, data.reorder_level || 5, data.category, data.image_url]
            );
            const item = res.rows[0];

            // Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'CREATE', $3)`,
                [actorId, item.id, JSON.stringify(data)]
            );

            await client.query('COMMIT');
            return item;
        } catch (error: any) {
            await client.query('ROLLBACK');
            // Auto-fix for missing columns
            if (error.message && (error.message.includes('column "category" does not exist') || error.message.includes('column "image_url" does not exist'))) {
                await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS category VARCHAR(100)`);
                await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS image_url TEXT`);
                // Retry once recursively
                return this.createItem(actorId, data);
            }
            throw error;
        } finally {
            client.release();
        }
    }

    // ... createMovement ...

    static async getItems() {
        return (await query(`SELECT * FROM inventory_items WHERE deleted_at IS NULL ORDER BY name ASC`)).rows;
    }

    static async updateItem(actorId: string, id: string, data: UpdateItemDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const oldRes = await client.query(`SELECT * FROM inventory_items WHERE id = $1`, [id]);
            if (oldRes.rowCount === 0) throw new Error('Item not found');
            const oldData = oldRes.rows[0];

            // Build Dynamic Update
            const fields: string[] = [];
            const values: any[] = [];
            let idx = 1;

            if (data.name) { fields.push(`name = $${idx++}`); values.push(data.name); }
            if (data.description) { fields.push(`description = $${idx++}`); values.push(data.description); }
            if (data.unit_price) { fields.push(`unit_price = $${idx++}`); values.push(data.unit_price); }
            if (data.reorder_level) { fields.push(`reorder_level = $${idx++}`); values.push(data.reorder_level); }
            if (data.category) { fields.push(`category = $${idx++}`); values.push(data.category); }
            if (data.image_url) { fields.push(`image_url = $${idx++}`); values.push(data.image_url); }

            values.push(id);

            const res = await client.query(
                `UPDATE inventory_items SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`,
                values
            );
            const newData = res.rows[0];

            // Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, old_values, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'UPDATE', $3, $4)`,
                [actorId, id, JSON.stringify(oldData), JSON.stringify(newData)]
            );

            await client.query('COMMIT');
            return newData;
        } catch (error: any) {
            await client.query('ROLLBACK');
            // Auto-fix for missing columns
            if (error.message && (error.message.includes('column "category" does not exist') || error.message.includes('column "image_url" does not exist'))) {
                await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS category VARCHAR(100)`);
                await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS image_url TEXT`);
                // Retry once recursively
                return this.updateItem(actorId, id, data);
            }
            throw error;
        } finally {
            client.release();
        }
    }

    static async deleteItem(actorId: string, id: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Soft Delete
            await client.query(`UPDATE inventory_items SET deleted_at = NOW() WHERE id = $1`, [id]);

            // Audit
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type)
         VALUES (uuid_generate_v4(), $1, 'inventory_items', $2, 'SOFT_DELETE')`,
                [actorId, id]
            );

            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    static async getItemStock(id: string) {
        const res = await query(`SELECT current_stock FROM inventory_items WHERE id = $1`, [id]);
        return res.rows[0];
    }

    static async getMovements() {
        return (await query(`SELECT * FROM inventory_transactions ORDER BY created_at DESC LIMIT 100`)).rows;
    }
}
