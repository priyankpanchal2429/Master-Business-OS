import { useState, useEffect } from 'react';

interface BankStatus {
    isOpen: boolean;
    statusText: string;
    isHoliday: boolean;
    nextOpen: string; // Text representation like "Tomorrow 10:00 AM"
    payday: {
        date: string;
        daysLeft: string;
        isClose: boolean; // True if <= 2 days
    };
    ui?: {
        todayStr: string;
        tomorrowStr: string;
        tomorrowStatus: {
            isOpen: boolean;
            text: string;
            timings: string;
        };
    };
}

export const useBankStatus = (): BankStatus => {
    const [status, setStatus] = useState<BankStatus>({
        isOpen: false,
        statusText: 'Checking...',
        isHoliday: false,
        nextOpen: '',
        payday: { date: '', daysLeft: '', isClose: false }
    });

    useEffect(() => {
        const calculateStatus = () => {
            const now = new Date();
            const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat
            const dayOfMonth = now.getDate();
            const hour = now.getHours();

            // 1. Bank Open/Close Logic (10 AM - 4 PM)
            // Rules: Closed Sunday. Closed 2nd & 4th Saturday.
            const isSunday = dayOfWeek === 0;
            const isSaturday = dayOfWeek === 6;

            let isSecondOrFourthSat = false;
            if (isSaturday) {
                // 1st Sat: 1-7, 2nd: 8-14, 3rd: 15-21, 4th: 22-28, 5th: 29-31
                if ((dayOfMonth >= 8 && dayOfMonth <= 14) || (dayOfMonth >= 22 && dayOfMonth <= 28)) {
                    isSecondOrFourthSat = true;
                }
            }

            const isHoliday = isSunday || isSecondOrFourthSat;
            const isWorkHours = hour >= 10 && hour < 16;
            const isOpen = !isHoliday && isWorkHours;

            // 2. Status Text & Next Open
            let statusText = '';
            let nextOpen = '';

            if (isOpen) {
                statusText = 'Closes at 4:00 PM';
                nextOpen = 'Open Now';
            } else {
                if (isHoliday) {
                    statusText = isSunday ? 'Closed (Sunday)' : 'Closed (Bank Holiday)';
                } else if (hour < 10) {
                    statusText = 'Opens Today';
                } else {
                    statusText = 'Closed for the day';
                }

                // Calculate Next Open
                // If today is Sunday -> Opens Mon
                // If today is 2nd Sat -> Opens Mon (Sun is holiday)
                // If today is 4th Sat -> Opens Mon
                // If today is Mon-Fri after 4pm -> Opens Tomorrow
                // If today is Mon-Fri before 10am -> Opens Today

                if (hour < 10 && !isHoliday) {
                    nextOpen = 'Today 10:00 AM';
                } else {
                    // Find next valid day
                    const checkDate = new Date(now);
                    checkDate.setDate(checkDate.getDate() + 1); // Start checking tomorrow
                    // Loop until valid day found
                    while (true) {
                        const d = checkDate.getDay();
                        const dm = checkDate.getDate();
                        const checkSunday = d === 0;
                        let checkSatHoliday = false;
                        if (d === 6) {
                            if ((dm >= 8 && dm <= 14) || (dm >= 22 && dm <= 28)) {
                                checkSatHoliday = true;
                            }
                        }

                        if (!checkSunday && !checkSatHoliday) {
                            // Valid day found
                            const options: Intl.DateTimeFormatOptions = { weekday: 'long' };
                            const dayName = new Intl.DateTimeFormat('en-IN', options).format(checkDate);
                            nextOpen = `${dayName} 10:00 AM`;
                            break;
                        }
                        checkDate.setDate(checkDate.getDate() + 1);
                    }
                }
            }

            // 3. Payday Logic (Every 2nd Saturday Cycle - Ref Jan 3, 2026)
            // Existing logic from dashboard used Jan 3 2026 as reference
            const referenceDate = new Date('2026-01-03T00:00:00');
            const nextPayDate = new Date(referenceDate);
            const todayReset = new Date(now.getFullYear(), now.getMonth(), now.getDate());

            // Fast forward to next future date
            while (nextPayDate < todayReset) {
                nextPayDate.setDate(nextPayDate.getDate() + 14);
            }

            const diffTime = nextPayDate.getTime() - todayReset.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            const payday = {
                date: nextPayDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
                daysLeft: diffDays === 0 ? 'Today!' : `${diffDays} Days`,
                isClose: diffDays <= 2
            };

            // 4. Detailed Date Info for UI
            const optionsDate: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
            const todayStr = `TODAY, ${now.toLocaleDateString('en-IN', optionsDate).toUpperCase()}`;

            const tomorrow = new Date(now);
            tomorrow.setDate(tomorrow.getDate() + 1);
            const tomorrowStr = `Tomorrow, ${tomorrow.toLocaleDateString('en-IN', optionsDate)}`;

            // Check Tomorrow Status
            const tmDay = tomorrow.getDay();
            const tmDate = tomorrow.getDate();
            const tmIsSun = tmDay === 0;
            let tmIsSatHol = false;
            if (tmDay === 6) {
                if ((tmDate >= 8 && tmDate <= 14) || (tmDate >= 22 && tmDate <= 28)) {
                    tmIsSatHol = true;
                }
            }
            const tmIsHol = tmIsSun || tmIsSatHol;
            const tomorrowStatus = {
                isOpen: !tmIsHol,
                text: tmIsHol ? 'Closed' : 'Open',
                timings: tmIsHol ? 'Holiday' : '10:00 AM - 04:00 PM'
            };

            setStatus({
                isOpen,
                statusText,
                isHoliday,
                nextOpen,
                payday,
                ui: {
                    todayStr,
                    tomorrowStr,
                    tomorrowStatus
                }
            });
        };

        calculateStatus();
        const interval = setInterval(calculateStatus, 60000); // Update every minute
        return () => clearInterval(interval);
    }, []);

    return status;
};
