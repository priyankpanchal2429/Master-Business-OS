export type IndianHolidayCategory = 'national' | 'gujarat';

export interface IndianHolidayEntry {
    date: string;
    name: string;
    category: IndianHolidayCategory;
}

export const INDIAN_HOLIDAYS: IndianHolidayEntry[] = [
    // 2025 National & Gujarat Public Holidays
    { date: '2025-01-14', name: 'Makar Sankranti', category: 'gujarat' },
    { date: '2025-01-15', name: 'Vasi Uttarayan', category: 'gujarat' },
    { date: '2025-01-26', name: 'Republic Day', category: 'national' },
    { date: '2025-02-26', name: 'Maha Shivaratri', category: 'national' },
    { date: '2025-03-14', name: 'Holi (Dhuleti)', category: 'national' },
    { date: '2025-03-31', name: 'Eid-ul-Fitr', category: 'national' },
    { date: '2025-04-06', name: 'Ram Navami', category: 'gujarat' },
    { date: '2025-04-10', name: 'Mahavir Jayanti', category: 'gujarat' },
    { date: '2025-04-14', name: 'Dr. Ambedkar Jayanti', category: 'national' },
    { date: '2025-04-18', name: 'Good Friday', category: 'national' },
    { date: '2025-05-01', name: 'Gujarat Foundation Day', category: 'gujarat' },
    { date: '2025-08-09', name: 'Raksha Bandhan', category: 'national' },
    { date: '2025-08-15', name: 'Independence Day', category: 'national' },
    { date: '2025-08-16', name: 'Janmashtami', category: 'national' },
    { date: '2025-08-27', name: 'Ganesh Chaturthi', category: 'gujarat' },
    { date: '2025-09-05', name: 'Milad-un-Nabi', category: 'national' },
    { date: '2025-10-02', name: 'Gandhi Jayanti', category: 'national' },
    { date: '2025-10-02', name: 'Dussehra', category: 'national' },
    { date: '2025-10-20', name: 'Diwali', category: 'national' },
    { date: '2025-10-22', name: 'Gujarati New Year (Bestu Varas)', category: 'gujarat' },
    { date: '2025-10-23', name: 'Bhai Dooj (Bhai Bij)', category: 'gujarat' },
    { date: '2025-10-31', name: 'Sardar Patel Jayanti', category: 'gujarat' },
    { date: '2025-11-05', name: 'Guru Nanak Jayanti', category: 'national' },
    { date: '2025-12-25', name: 'Christmas', category: 'national' },

    // 2026 National & Gujarat Public Holidays (Official Gujarat GAD Calendar)
    { date: '2026-01-14', name: 'Makar Sankranti (Uttarayan)', category: 'gujarat' },
    { date: '2026-01-15', name: 'Vasi Uttarayan', category: 'gujarat' },
    { date: '2026-01-26', name: 'Republic Day', category: 'national' },
    { date: '2026-02-15', name: 'Maha Shivaratri', category: 'national' },
    { date: '2026-03-04', name: 'Holi (Dhuleti)', category: 'national' },
    { date: '2026-03-19', name: 'Cheti Chand', category: 'gujarat' },
    { date: '2026-03-21', name: 'Eid-ul-Fitr', category: 'national' },
    { date: '2026-03-26', name: 'Shree Ram Navami', category: 'gujarat' },
    { date: '2026-03-31', name: 'Mahavir Janma Kalyanak', category: 'gujarat' },
    { date: '2026-04-03', name: 'Good Friday', category: 'national' },
    { date: '2026-04-14', name: 'Dr. Ambedkar Jayanti', category: 'national' },
    { date: '2026-05-01', name: 'Gujarat Foundation Day', category: 'gujarat' },
    { date: '2026-05-27', name: 'Eid-ul-Adha', category: 'national' },
    { date: '2026-06-26', name: 'Muharram', category: 'gujarat' },
    { date: '2026-08-15', name: 'Independence Day', category: 'national' },
    { date: '2026-08-15', name: 'Parsi New Year (Pateti)', category: 'gujarat' },
    { date: '2026-08-26', name: 'Milad-un-Nabi', category: 'national' },
    { date: '2026-08-28', name: 'Raksha Bandhan', category: 'national' },
    { date: '2026-09-04', name: 'Janmashtami', category: 'national' },
    { date: '2026-09-14', name: 'Ganesh Chaturthi', category: 'gujarat' },
    { date: '2026-09-15', name: 'Samvatsari', category: 'gujarat' },
    { date: '2026-10-02', name: 'Gandhi Jayanti', category: 'national' },
    { date: '2026-10-20', name: 'Dussehra', category: 'national' },
    { date: '2026-10-31', name: 'Sardar Patel Jayanti', category: 'gujarat' },
    { date: '2026-11-08', name: 'Diwali', category: 'national' },
    { date: '2026-11-10', name: 'Gujarati New Year (Bestu Varas)', category: 'gujarat' },
    { date: '2026-11-11', name: 'Bhai Dooj (Bhai Bij)', category: 'gujarat' },
    { date: '2026-11-24', name: 'Guru Nanak Jayanti', category: 'national' },
    { date: '2026-12-25', name: 'Christmas', category: 'national' },

    // 2027 National & Gujarat Public Holidays (Official Gujarat GAD Calendar)
    { date: '2027-01-14', name: 'Makar Sankranti (Uttarayan)', category: 'gujarat' },
    { date: '2027-01-15', name: 'Vasi Uttarayan', category: 'gujarat' },
    { date: '2027-01-26', name: 'Republic Day', category: 'national' },
    { date: '2027-03-06', name: 'Maha Shivaratri', category: 'national' },
    { date: '2027-03-10', name: 'Eid-ul-Fitr', category: 'national' },
    { date: '2027-03-23', name: 'Holi (Dhuleti)', category: 'national' },
    { date: '2027-03-26', name: 'Good Friday', category: 'national' },
    { date: '2027-04-07', name: 'Cheti Chand', category: 'gujarat' },
    { date: '2027-04-14', name: 'Dr. Ambedkar Jayanti', category: 'national' },
    { date: '2027-04-15', name: 'Shree Ram Navami', category: 'gujarat' },
    { date: '2027-04-19', name: 'Mahavir Janma Kalyanak', category: 'gujarat' },
    { date: '2027-05-01', name: 'Gujarat Foundation Day', category: 'gujarat' },
    { date: '2027-05-17', name: 'Eid-ul-Adha', category: 'national' },
    { date: '2027-06-16', name: 'Muharram', category: 'gujarat' },
    { date: '2027-08-15', name: 'Independence Day', category: 'national' },
    { date: '2027-08-15', name: 'Milad-un-Nabi', category: 'national' },
    { date: '2027-08-17', name: 'Raksha Bandhan', category: 'national' },
    { date: '2027-08-25', name: 'Janmashtami', category: 'national' },
    { date: '2027-09-04', name: 'Ganesh Chaturthi', category: 'gujarat' },
    { date: '2027-09-04', name: 'Samvatsari', category: 'gujarat' },
    { date: '2027-10-02', name: 'Gandhi Jayanti', category: 'national' },
    { date: '2027-10-09', name: 'Dussehra', category: 'national' },
    { date: '2027-10-29', name: 'Diwali', category: 'national' },
    { date: '2027-10-30', name: 'Gujarati New Year (Bestu Varas)', category: 'gujarat' },
    { date: '2027-10-31', name: 'Bhai Dooj (Bhai Bij)', category: 'gujarat' },
    { date: '2027-11-14', name: 'Guru Nanak Jayanti', category: 'national' },
    { date: '2027-12-25', name: 'Christmas', category: 'national' },
];

export const getHolidayEntry = (dateStr: string): IndianHolidayEntry | null => {
    return INDIAN_HOLIDAYS.find(h => h.date === dateStr) || null;
};

export const getHolidayEntriesForDate = (dateStr: string): IndianHolidayEntry[] => {
    return INDIAN_HOLIDAYS.filter(h => h.date === dateStr);
};

export const getHolidayName = (dateStr: string): string | null => {
    const entries = getHolidayEntriesForDate(dateStr);
    if (entries.length === 0) return null;
    return entries.map(e => e.name).join(' / ');
};

export const isHoliday = (dateStr: string): boolean => {
    return getHolidayEntriesForDate(dateStr).length > 0;
};
