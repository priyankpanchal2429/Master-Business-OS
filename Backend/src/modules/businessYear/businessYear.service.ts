import BusinessYear, { IBusinessYear, BusinessYearStatus } from '../../models/BusinessYear';
import { BadRequestError, NotFoundError, BusinessYearLockedError } from '../../errors/AppError';

export class BusinessYearService {
    /**
     * Seeds the standard initial operational years if the collection is empty.
     */
    static async seedInitialYearsIfEmpty(): Promise<void> {
        const count = await BusinessYear.countDocuments();
        if (count > 0) return;

        // Year 1: 2025-2026 (Active)
        await BusinessYear.create({
            name: '2025–2026',
            startDate: new Date('2025-10-27T00:00:00.000Z'),
            endDate: new Date('2026-11-05T23:59:59.999Z'),
            freezeStartDate: new Date('2026-11-06T00:00:00.000Z'),
            freezeEndDate: new Date('2026-11-15T23:59:59.999Z'),
            status: 'ACTIVE',
            isCurrent: true,
            notes: 'Current Operating Year. Annual shutdown/vacation is 06-11-2026 to 15-11-2026.',
        });

        // Year 2: 2026-2027 (Upcoming, starts after vacation)
        await BusinessYear.create({
            name: '2026–2027',
            startDate: new Date('2026-11-16T00:00:00.000Z'),
            endDate: null,
            freezeStartDate: null,
            freezeEndDate: null,
            status: 'UPCOMING',
            isCurrent: false,
            notes: 'Upcoming Operating Year. Resumes operations on 16-11-2026. End date to be finalized.',
        });
    }

    /**
     * Get all business years sorted chronologically.
     */
    static async getAllYears(): Promise<IBusinessYear[]> {
        await this.seedInitialYearsIfEmpty();
        return BusinessYear.find().sort({ startDate: 1 });
    }

    /**
     * Get the currently active business year.
     */
    static async getCurrentActiveYear(): Promise<IBusinessYear | null> {
        await this.seedInitialYearsIfEmpty();
        let current = await BusinessYear.findOne({ isCurrent: true });
        if (!current) {
            current = await BusinessYear.findOne({ status: 'ACTIVE' }).sort({ startDate: -1 });
        }
        return current;
    }

    /**
     * Get a specific business year by ID.
     */
    static async getYearById(id: string): Promise<IBusinessYear | null> {
        return BusinessYear.findById(id);
    }

    /**
     * Create a new business year.
     */
    static async createYear(data: {
        name: string;
        startDate: Date | string;
        endDate?: Date | string | null;
        freezeStartDate?: Date | string | null;
        freezeEndDate?: Date | string | null;
        notes?: string;
    }): Promise<IBusinessYear> {
        const startDate = new Date(data.startDate);
        const endDate = data.endDate ? new Date(data.endDate) : null;
        const freezeStartDate = data.freezeStartDate ? new Date(data.freezeStartDate) : null;
        const freezeEndDate = data.freezeEndDate ? new Date(data.freezeEndDate) : null;

        if (endDate && endDate <= startDate) {
            throw new BadRequestError('End date must be strictly after start date.', 'INVALID_BUSINESS_YEAR_DATES');
        }

        if (freezeStartDate && freezeEndDate && freezeEndDate <= freezeStartDate) {
            throw new BadRequestError('Freeze end date must be strictly after freeze start date.', 'INVALID_FREEZE_DATES');
        }

        return BusinessYear.create({
            name: data.name.trim(),
            startDate,
            endDate,
            freezeStartDate,
            freezeEndDate,
            status: 'UPCOMING',
            isCurrent: false,
            notes: data.notes?.trim(),
        });
    }

    /**
     * Update an existing business year.
     */
    static async updateYear(
        id: string,
        data: {
            name?: string;
            startDate?: Date | string;
            endDate?: Date | string | null;
            freezeStartDate?: Date | string | null;
            freezeEndDate?: Date | string | null;
            notes?: string;
            status?: BusinessYearStatus;
        }
    ): Promise<IBusinessYear | null> {
        const updateData: any = {};
        if (data.name !== undefined) updateData.name = data.name.trim();
        if (data.startDate !== undefined) updateData.startDate = new Date(data.startDate);
        if (data.endDate !== undefined) {
            updateData.endDate = data.endDate ? new Date(data.endDate) : null;
        }
        if (data.freezeStartDate !== undefined) {
            updateData.freezeStartDate = data.freezeStartDate ? new Date(data.freezeStartDate) : null;
        }
        if (data.freezeEndDate !== undefined) {
            updateData.freezeEndDate = data.freezeEndDate ? new Date(data.freezeEndDate) : null;
        }
        if (data.notes !== undefined) updateData.notes = data.notes?.trim();
        if (data.status !== undefined) updateData.status = data.status;

        return BusinessYear.findByIdAndUpdate(id, updateData, { new: true });
    }

    /**
     * Asserts that an operating year can receive modifications.
     * Closed or frozen years reject writes.
     */
    static assertYearModifiable(year: { status?: string; name?: string }): void {
        if (!year) return;
        if (year.status === 'CLOSED') {
            throw new BusinessYearLockedError(year.name || 'Historical Operating Year');
        }
    }

    /**
     * Activate a specific year as the current operating year.
     */
    static async activateYear(id: string): Promise<IBusinessYear | null> {
        const target = await BusinessYear.findById(id);
        if (!target) {
            throw new NotFoundError('Business year not found.', 'YEAR_NOT_FOUND');
        }

        // Set all others isCurrent: false. If previous was ACTIVE, mark as CLOSED.
        await BusinessYear.updateMany(
            { _id: { $ne: id }, isCurrent: true },
            { $set: { isCurrent: false, status: 'CLOSED' } }
        );

        target.isCurrent = true;
        target.status = 'ACTIVE';
        await target.save();

        return target;
    }

    /**
     * Checks whether a given date falls inside an annual freeze window.
     */
    static async isDateInFreezeWindow(checkDate: Date = new Date()): Promise<{
        isFrozen: boolean;
        freezeName?: string;
        resumeDate?: Date | null;
    }> {
        const years = await this.getAllYears();
        for (const y of years) {
            const freezeStart = y.freezeStartDate;
            const freezeEnd = y.freezeEndDate;
            if (freezeStart && freezeEnd) {
                if (checkDate >= freezeStart && checkDate <= freezeEnd) {
                    // Next year's start date is the resume date
                    const nextYear = years.find((ny) => ny.startDate > freezeEnd);
                    return {
                        isFrozen: true,
                        freezeName: `${y.name} Annual Freeze`,
                        resumeDate: nextYear ? nextYear.startDate : null,
                    };
                }
            }
        }
        return { isFrozen: false };
    }
}
