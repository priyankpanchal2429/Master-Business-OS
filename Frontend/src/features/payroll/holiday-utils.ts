export const INDIAN_HOLIDAYS = [
    // 2025 Holidays (17)
    { date: '2025-01-14', name: 'Makar Sankranti' },
    { date: '2025-01-26', name: 'Republic Day' },
    { date: '2025-02-26', name: 'Maha Shivaratri' },
    { date: '2025-03-14', name: 'Holi' },
    { date: '2025-03-31', name: 'Eid-ul-Fitr' },
    { date: '2025-04-14', name: 'Dr. Ambedkar Jayanti' },
    { date: '2025-04-18', name: 'Good Friday' },
    { date: '2025-08-09', name: 'Raksha Bandhan' },
    { date: '2025-08-15', name: 'Independence Day' },
    { date: '2025-08-16', name: 'Janmashtami' },
    { date: '2025-08-27', name: 'Ganesh Chaturthi' },
    { date: '2025-09-05', name: 'Milad-un-Nabi' },
    { date: '2025-10-02', name: 'Gandhi Jayanti' },
    { date: '2025-10-02', name: 'Dussehra' },
    { date: '2025-10-20', name: 'Diwali' },
    { date: '2025-11-05', name: 'Guru Nanak Jayanti' },
    { date: '2025-12-25', name: 'Christmas' },

    // 2026 Holidays (17)
    { date: '2026-01-14', name: 'Makar Sankranti' },
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-02-15', name: 'Maha Shivaratri' },
    { date: '2026-03-04', name: 'Holi' },
    { date: '2026-03-21', name: 'Eid-ul-Fitr' },
    { date: '2026-04-03', name: 'Good Friday' },
    { date: '2026-04-14', name: 'Dr. Ambedkar Jayanti' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-08-26', name: 'Milad-un-Nabi' },
    { date: '2026-08-28', name: 'Raksha Bandhan' },
    { date: '2026-09-04', name: 'Janmashtami' },
    { date: '2026-09-14', name: 'Ganesh Chaturthi' },
    { date: '2026-10-02', name: 'Gandhi Jayanti' },
    { date: '2026-10-20', name: 'Dussehra' },
    { date: '2026-11-08', name: 'Diwali' },
    { date: '2026-11-24', name: 'Guru Nanak Jayanti' },
    { date: '2026-12-25', name: 'Christmas' },

    // 2027 Holidays (19) — Independence Day & Milad-un-Nabi share Aug 15
    { date: '2027-01-15', name: 'Makar Sankranti' },
    { date: '2027-01-26', name: 'Republic Day' },
    { date: '2027-03-06', name: 'Maha Shivaratri' },
    { date: '2027-03-10', name: 'Eid-ul-Fitr' },
    { date: '2027-03-22', name: 'Holi' },
    { date: '2027-03-26', name: 'Good Friday' },
    { date: '2027-04-14', name: 'Dr. Ambedkar Jayanti' },
    { date: '2027-08-15', name: 'Independence Day' },
    { date: '2027-08-15', name: 'Milad-un-Nabi' },
    { date: '2027-08-17', name: 'Raksha Bandhan' },
    { date: '2027-08-25', name: 'Janmashtami' },
    { date: '2027-09-04', name: 'Ganesh Chaturthi' },
    { date: '2027-10-02', name: 'Gandhi Jayanti' },
    { date: '2027-10-09', name: 'Dussehra' },
    { date: '2027-10-29', name: 'Diwali' },
    { date: '2027-11-14', name: 'Guru Nanak Jayanti' },
    { date: '2027-12-25', name: 'Christmas' },
];

export const getHolidayName = (dateStr: string): string | null => {
    const holiday = INDIAN_HOLIDAYS.find(h => h.date === dateStr);
    return holiday ? holiday.name : null;
};

export const isHoliday = (dateStr: string): boolean => {
    return !!getHolidayName(dateStr);
};
