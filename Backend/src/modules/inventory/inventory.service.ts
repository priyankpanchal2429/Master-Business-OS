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

            let sku = data.sku;
            if (!sku) {
                sku = await this.generateSku(client);
            }

            const res = await client.query(
                `INSERT INTO inventory_items (sku, name, description, unit_price, reorder_level, image_url, category, vendor_name, hsn_code, in_use, current_stock)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0)
         RETURNING *`,
                [
                    sku,
                    data.name,
                    data.description,
                    data.unit_price,
                    data.reorder_level || 5,
                    data.image_url,
                    data.category,
                    data.vendor_name,
                    data.hsn_code,
                    data.in_use
                ]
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
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Create Movement (Transactional Stock Update)
     * RULES:
     * - IN: Adds to stock
     * - OUT: Subtracts (Cannot go < 0)
     * - ADJUSTMENT: Can be +/-, strict audit
     */
    static async createMovement(actorId: string, data: CreateMovementDTO) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Lock Item
            const itemRes = await client.query(
                `SELECT * FROM inventory_items WHERE id = $1 FOR UPDATE`,
                [data.item_id]
            );
            if (itemRes.rowCount === 0) throw new Error('Item not found');
            const item = itemRes.rows[0];

            // 2. Calculate New Stock
            let qtyDelta = 0;
            if (data.transaction_type === 'IN') qtyDelta = data.quantity;
            if (data.transaction_type === 'OUT') qtyDelta = -data.quantity;
            if (data.transaction_type === 'ADJUSTMENT') qtyDelta = data.quantity; // Adjustment can be negative

            const currentStock = parseInt(item.current_stock);
            const newStock = currentStock + qtyDelta;

            if (newStock < 0) {
                throw new Error(`Insufficient stock. Current: ${currentStock}, Requested: ${Math.abs(qtyDelta)}`);
            }

            // 3. Insert Movement
            const moveRes = await client.query(
                `INSERT INTO inventory_transactions (item_id, transaction_type, quantity, reference_id, notes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
                [data.item_id, data.transaction_type, qtyDelta, data.reference_id, data.notes]
            );
            const movement = moveRes.rows[0];

            // 4. Update Item Cache (Schema Requirement)
            await client.query(
                `UPDATE inventory_items SET current_stock = $1, updated_at = NOW() WHERE id = $2`,
                [newStock, data.item_id]
            );

            // 5. Audit (Financial Impact)
            await client.query(
                `INSERT INTO audit_logs (id, actor_user_id, target_table, target_record_id, action_type, new_values)
         VALUES (uuid_generate_v4(), $1, 'inventory_transactions', $2, 'CREATE', $3)`,
                [actorId, movement.id, JSON.stringify(movement)]
            );

            await client.query('COMMIT');
            return movement;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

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
            if (data.image_url !== undefined) { fields.push(`image_url = $${idx++}`); values.push(data.image_url); }
            if (data.category !== undefined) { fields.push(`category = $${idx++}`); values.push(data.category); }
            if (data.vendor_name !== undefined) { fields.push(`vendor_name = $${idx++}`); values.push(data.vendor_name); }
            if (data.hsn_code !== undefined) { fields.push(`hsn_code = $${idx++}`); values.push(data.hsn_code); }
            if (data.in_use !== undefined) { fields.push(`in_use = $${idx++}`); values.push(data.in_use); }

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
        } catch (error) {
            await client.query('ROLLBACK');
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

    /**
     * Generate SKU Helper
     * Format: SKU-INV-YYYY-XXXXXX
     * Strategy: Incremental (Max + 1)
     */
    private static async generateSku(client: any): Promise<string> {
        // Lock to prevent race conditions
        await client.query('SELECT pg_advisory_xact_lock(999999)');

        const year = new Date().getFullYear();
        const prefix = `SKU-INV-${year}-`;

        // Find max SKU for current year to increment
        const res = await client.query(
            `SELECT sku FROM inventory_items WHERE sku LIKE $1 ORDER BY sku DESC LIMIT 1`,
            [`${prefix}%`]
        );

        let nextSeq = 1;
        if (res.rows.length > 0) {
            const lastSku = res.rows[0].sku; // e.g. SKU-INV-2025-000005
            const parts = lastSku.split('-');
            if (parts.length === 4) {
                const currentSeq = parseInt(parts[3], 10);
                if (!isNaN(currentSeq)) {
                    nextSeq = currentSeq + 1;
                }
            }
        }

        const suffix = nextSeq.toString().padStart(6, '0');
        return `${prefix}${suffix}`;
    }
}
