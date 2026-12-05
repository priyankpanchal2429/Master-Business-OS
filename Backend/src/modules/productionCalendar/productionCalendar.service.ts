import mongoose from 'mongoose';
import { ProductionOrder, ProductionOrderStatus } from '../../models/ProductionOrder';
import { FactoryHoliday } from '../../models/FactoryHoliday';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/AppError';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ProductionOrderDTO {
    customer_name: string;
    phone_number?: string;
    location?: string;
    start_date: string;
    expected_completion_date: string;
    notes?: string;
}

export interface ProductionOrderUpdateDTO extends Partial<ProductionOrderDTO> {
    status?: ProductionOrderStatus;
}

export interface FactoryHolidayDTO {
    date: string;
    name: string;
    notes?: string;
}

function assertIsoDate(value: string, label: string): string {
    const cleaned = (value || '').trim();
    if (!ISO_DATE_RE.test(cleaned)) {
        throw new BadRequestError(`${label} must be in YYYY-MM-DD format`);
    }
    const parsed = new Date(`${cleaned}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().split('T')[0] !== cleaned) {
        throw new BadRequestError(`${label} is not a valid calendar date`);
    }
    return cleaned;
}

function assertObjectId(id: string, entityLabel: string): void {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new BadRequestError(`Invalid ${entityLabel} ID`);
    }
}

export class ProductionCalendarService {
    /**
     * Fetches all production orders and custom factory holidays in parallel.
     */
    public static async getOverview() {
        const [orders, holidays] = await Promise.all([
            ProductionOrder.find().sort({ status: 1, expected_completion_date: 1, createdAt: -1 }).lean(),
            FactoryHoliday.find().sort({ date: 1 }).lean()
        ]);
        return { orders, holidays };
    }

    /**
     * Creates a new production order schedule after validating date range invariants.
     */
    public static async createOrder(input: ProductionOrderDTO) {
        const customerName = (input.customer_name || '').trim();
        if (!customerName) {
            throw new BadRequestError('Customer Name is required');
        }

        const startDate = assertIsoDate(input.start_date, 'Start Date');
        const expectedDate = assertIsoDate(input.expected_completion_date, 'Expected Completion Date');

        if (expectedDate < startDate) {
            throw new BadRequestError('Expected Completion Date cannot be earlier than Start Date');
        }

        const order = await ProductionOrder.create({
            customer_name: customerName,
            phone_number: (input.phone_number || '').trim(),
            location: (input.location || '').trim(),
            start_date: startDate,
            expected_completion_date: expectedDate,
            notes: (input.notes || '').trim(),
            status: 'ACTIVE',
            completed_at: null
        });

        return order;
    }

    /**
     * Updates an existing production order or toggles ACTIVE/COMPLETED status.
     */
    public static async updateOrder(id: string, updates: ProductionOrderUpdateDTO) {
        assertObjectId(id, 'production order');

        const existing = await ProductionOrder.findById(id);
        if (!existing) {
            throw new NotFoundError('Production order not found');
        }

        if (updates.customer_name !== undefined) {
            const name = updates.customer_name.trim();
            if (!name) throw new BadRequestError('Customer Name cannot be empty');
            existing.customer_name = name;
        }
        if (updates.phone_number !== undefined) {
            existing.phone_number = updates.phone_number.trim();
        }
        if (updates.location !== undefined) {
            existing.location = updates.location.trim();
        }
        if (updates.notes !== undefined) {
            existing.notes = updates.notes.trim();
        }

        const nextStart =
            updates.start_date !== undefined
                ? assertIsoDate(updates.start_date, 'Start Date')
                : existing.start_date;
        const nextExpected =
            updates.expected_completion_date !== undefined
                ? assertIsoDate(updates.expected_completion_date, 'Expected Completion Date')
                : existing.expected_completion_date;

        if (nextExpected < nextStart) {
            throw new BadRequestError('Expected Completion Date cannot be earlier than Start Date');
        }

        existing.start_date = nextStart;
        existing.expected_completion_date = nextExpected;

        if (updates.status !== undefined) {
            if (updates.status !== 'ACTIVE' && updates.status !== 'COMPLETED') {
                throw new BadRequestError('Invalid order status');
            }
            existing.status = updates.status;
            existing.completed_at = updates.status === 'COMPLETED' ? new Date() : null;
        }

        await existing.save();
        return existing;
    }

    /**
     * Permanently removes a production order.
     */
    public static async deleteOrder(id: string): Promise<void> {
        assertObjectId(id, 'production order');
        const deleted = await ProductionOrder.findByIdAndDelete(id);
        if (!deleted) {
            throw new NotFoundError('Production order not found');
        }
    }

    /**
     * Creates a custom factory holiday stored in MongoDB (rejecting duplicate dates).
     */
    public static async createHoliday(input: FactoryHolidayDTO) {
        const date = assertIsoDate(input.date, 'Holiday Date');
        const name = (input.name || '').trim();
        if (!name) {
            throw new BadRequestError('Holiday name is required');
        }

        const existing = await FactoryHoliday.findOne({ date }).lean();
        if (existing) {
            throw new ConflictError(`A custom holiday already exists on ${date}`);
        }

        try {
            return await FactoryHoliday.create({
                date,
                name,
                notes: (input.notes || '').trim()
            });
        } catch (err: unknown) {
            if ((err as { code?: number })?.code === 11000) {
                throw new ConflictError(`A custom holiday already exists on ${date}`);
            }
            throw err;
        }
    }

    /**
     * Removes a custom factory holiday.
     */
    public static async deleteHoliday(id: string): Promise<void> {
        assertObjectId(id, 'factory holiday');
        const deleted = await FactoryHoliday.findByIdAndDelete(id);
        if (!deleted) {
            throw new NotFoundError('Factory holiday not found');
        }
    }
}
