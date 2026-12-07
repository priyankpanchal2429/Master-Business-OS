import { Request, Response } from 'express';
import FactoryLog, { FACTORY_LOG_CATEGORIES, FACTORY_LOG_STATUSES, FACTORY_LOG_PRIORITIES } from '../../models/FactoryLog';

/**
 * Factory Log Controller
 *
 * Handles all CRUD operations, search, filtering, stats, and reminder queries
 * for the Factory Operations Log feature.
 */

// --- Helper: Build filter query from request params ---
const buildFilterQuery = (query: Record<string, any>) => {
    const filter: Record<string, any> = {};

    // Category filter
    if (query.category && FACTORY_LOG_CATEGORIES.includes(query.category)) {
        filter.category = query.category;
    }

    // Status filter
    if (query.status && FACTORY_LOG_STATUSES.includes(query.status)) {
        filter.status = query.status;
    }

    // Priority filter
    if (query.priority && FACTORY_LOG_PRIORITIES.includes(query.priority)) {
        filter.priority = query.priority;
    }

    // Date range filter
    if (query.startDate || query.endDate) {
        filter.date = {};
        if (query.startDate) filter.date.$gte = new Date(query.startDate);
        if (query.endDate) {
            // Set end date to end of day
            const end = new Date(query.endDate);
            end.setHours(23, 59, 59, 999);
            filter.date.$lte = end;
        }
    }

    // Full-text search
    if (query.search && query.search.trim()) {
        filter.$text = { $search: query.search.trim() };
    }

    return filter;
};

// --- GET /  —  List entries with pagination, filters, search ---
export const getEntries = async (req: Request, res: Response) => {
    try {
        const page = Math.max(1, parseInt(req.query.page as string) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
        const skip = (page - 1) * limit;

        const filter = buildFilterQuery(req.query as Record<string, any>);
        const sortField = req.query.sortBy as string || 'date';
        const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

        const [entries, total] = await Promise.all([
            FactoryLog.find(filter)
                .sort({ [sortField]: sortOrder })
                .skip(skip)
                .limit(limit)
                .lean(),
            FactoryLog.countDocuments(filter),
        ]);

        res.status(200).json({
            success: true,
            data: entries,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (err) {
        console.error('FactoryLog getEntries error:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch factory log entries' });
    }
};

// --- GET /stats  —  Dashboard statistics ---
export const getStats = async (req: Request, res: Response) => {
    try {
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const todayEnd = new Date(todayStart);
        todayEnd.setHours(23, 59, 59, 999);

        // Start of current month for "this month" stats
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        const [
            totalEntries,
            pendingTasks,
            overdueCount,
            dueTodayCount,
            visitorsThisMonth,
            categoryBreakdown,
        ] = await Promise.all([
            FactoryLog.countDocuments({}),
            FactoryLog.countDocuments({
                status: { $in: ['PENDING', 'IN_PROGRESS'] },
                category: { $in: ['TASK', 'REMINDER'] },
            }),
            FactoryLog.countDocuments({
                dueDate: { $lt: todayStart },
                status: { $in: ['PENDING', 'IN_PROGRESS'] },
            }),
            FactoryLog.countDocuments({
                dueDate: { $gte: todayStart, $lte: todayEnd },
                status: { $in: ['PENDING', 'IN_PROGRESS'] },
            }),
            FactoryLog.countDocuments({
                category: 'VISITOR',
                date: { $gte: monthStart },
            }),
            FactoryLog.aggregate([
                { $group: { _id: '$category', count: { $sum: 1 } } },
            ]),
        ]);

        res.status(200).json({
            success: true,
            data: {
                totalEntries,
                pendingTasks,
                overdueCount,
                dueTodayCount,
                visitorsThisMonth,
                categoryBreakdown: categoryBreakdown.reduce(
                    (acc, item) => ({ ...acc, [item._id]: item.count }),
                    {} as Record<string, number>
                ),
            },
        });
    } catch (err) {
        console.error('FactoryLog getStats error:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch stats' });
    }
};

// --- GET /reminders  —  Overdue + due today (for nav badge) ---
export const getReminders = async (req: Request, res: Response) => {
    try {
        const now = new Date();
        const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        const reminders = await FactoryLog.find({
            dueDate: { $lte: todayEnd },
            status: { $in: ['PENDING', 'IN_PROGRESS'] },
        })
            .sort({ dueDate: 1 })
            .limit(20)
            .lean();

        res.status(200).json({
            success: true,
            data: reminders,
            count: reminders.length,
        });
    } catch (err) {
        console.error('FactoryLog getReminders error:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch reminders' });
    }
};

// --- GET /:id  —  Single entry detail ---
export const getEntryById = async (req: Request, res: Response) => {
    try {
        const entry = await FactoryLog.findById(req.params.id).lean();

        if (!entry) {
            return res.status(404).json({ success: false, error: 'Entry not found' });
        }

        res.status(200).json({ success: true, data: entry });
    } catch (err) {
        console.error('FactoryLog getEntryById error:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch entry' });
    }
};

const ALLOWED_FACTORY_LOG_FIELDS = [
    'category',
    'title',
    'description',
    'date',
    'dueDate',
    'status',
    'priority',
    'visitorName',
    'visitorPhone',
    'visitorCompany',
    'visitPurpose',
    'labourName',
    'labourPhone',
    'workDescription',
    'labourCount',
    'amount',
    'paymentStatus',
    'paymentDate',
    'tags',
] as const;

const pickFactoryLogPayload = (body: Record<string, any> = {}): Record<string, any> => {
    const clean: Record<string, any> = {};
    for (const key of ALLOWED_FACTORY_LOG_FIELDS) {
        if (body[key] !== undefined) {
            clean[key] = body[key];
        }
    }
    return clean;
};

// --- POST /  —  Create new entry ---
export const createEntry = async (req: Request, res: Response) => {
    try {
        const entry = await FactoryLog.create({
            ...pickFactoryLogPayload(req.body),
            createdBy: req.user!.id,
        });

        res.status(201).json({ success: true, data: entry });
    } catch (err: any) {
        console.error('FactoryLog createEntry error:', err);

        // Handle validation errors with meaningful messages
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors).map((e: any) => e.message);
            return res.status(400).json({ success: false, error: messages.join(', ') });
        }

        res.status(400).json({ success: false, error: 'Failed to create entry' });
    }
};

// --- PUT /:id  —  Update entry ---
export const updateEntry = async (req: Request, res: Response) => {
    try {
        const updatePayload = pickFactoryLogPayload(req.body);
        const entry = await FactoryLog.findByIdAndUpdate(
            req.params.id,
            updatePayload,
            { new: true, runValidators: true }
        );

        if (!entry) {
            return res.status(404).json({ success: false, error: 'Entry not found' });
        }

        res.status(200).json({ success: true, data: entry });
    } catch (err: any) {
        console.error('FactoryLog updateEntry error:', err);

        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors).map((e: any) => e.message);
            return res.status(400).json({ success: false, error: messages.join(', ') });
        }

        res.status(500).json({ success: false, error: 'Failed to update entry' });
    }
};

// --- PATCH /:id/status  —  Quick status toggle ---
export const updateStatus = async (req: Request, res: Response) => {
    try {
        const { status } = req.body;

        if (!status || !FACTORY_LOG_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, error: 'Invalid status value' });
        }

        const entry = await FactoryLog.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );

        if (!entry) {
            return res.status(404).json({ success: false, error: 'Entry not found' });
        }

        res.status(200).json({ success: true, data: entry });
    } catch (err) {
        console.error('FactoryLog updateStatus error:', err);
        res.status(500).json({ success: false, error: 'Failed to update status' });
    }
};

// --- DELETE /:id  —  Delete entry ---
export const deleteEntry = async (req: Request, res: Response) => {
    try {
        const entry = await FactoryLog.findByIdAndDelete(req.params.id);

        if (!entry) {
            return res.status(404).json({ success: false, error: 'Entry not found' });
        }

        res.status(200).json({ success: true, message: 'Entry deleted successfully', data: entry });
    } catch (err) {
        console.error('FactoryLog deleteEntry error:', err);
        res.status(500).json({ success: false, error: 'Failed to delete entry' });
    }
};
