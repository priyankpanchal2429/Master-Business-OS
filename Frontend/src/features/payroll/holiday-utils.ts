export const INDIAN_HOLIDAYS_2026 = [
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-03-06', name: 'Holi' },
    { date: '2026-03-20', name: 'Eid-ul-Fitr' },
    { date: '2026-04-03', name: 'Good Friday' },
    { date: '2026-04-14', name: 'Dr. Ambedkar Jayanti' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-08-27', name: 'Raksha Bandhan' },
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
    { date: '2026-10-20', name: 'Dussehra' },
    { date: '2026-11-08', name: 'Diwali' },
    { date: '2026-12-25', name: 'Christmas' },
];

export const getHolidayName = (dateStr: string): string | null => {
    const holiday = INDIAN_HOLIDAYS_2026.find(h => h.date === dateStr);
    return holiday ? holiday.name : null;
};

export const isHoliday = (dateStr: string): boolean => {
    return !!getHolidayName(dateStr);
};
