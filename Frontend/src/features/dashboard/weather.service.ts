export type WeatherIconKind =
    | 'sun'
    | 'moon'
    | 'partly_cloudy'
    | 'partly_cloudy_night'
    | 'cloudy'
    | 'rain'
    | 'storm'
    | 'fog';

export interface WeatherSnapshot {
    temperatureC: number;
    conditionLabel: string;
    iconKind: WeatherIconKind;
    locationLabel: string;
    isDay: boolean;
    fetchedAt: number;
}

const MADHI_COORDS = {
    latitude: 21.148,
    longitude: 73.208,
    locationLabel: 'Madhi, GJ'
} as const;

const WEATHER_CACHE_KEY = 'masteros_weather_madhi_v1';
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const WEATHER_TIMEOUT_MS = 6000;

interface WeatherDescriptor {
    label: string;
    iconKind: WeatherIconKind;
}

/**
 * Maps WMO Open-Meteo weather codes and day/night state into concise condition labels & icons.
 */
export function resolveWeatherDescriptor(code: number, isDay: boolean): WeatherDescriptor {
    if (code === 0) {
        return { label: 'Clear', iconKind: isDay ? 'sun' : 'moon' };
    }
    if (code === 1 || code === 2) {
        return {
            label: 'Partly Cloudy',
            iconKind: isDay ? 'partly_cloudy' : 'partly_cloudy_night'
        };
    }
    if (code === 3) {
        return { label: 'Cloudy', iconKind: 'cloudy' };
    }
    if (code === 45 || code === 48) {
        return { label: 'Misty', iconKind: 'fog' };
    }
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        return { label: code >= 63 || code >= 81 ? 'Rainy' : 'Drizzle', iconKind: 'rain' };
    }
    if (code >= 95 && code <= 99) {
        return { label: 'Storm', iconKind: 'storm' };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        return { label: 'Cool', iconKind: 'cloudy' };
    }
    return { label: isDay ? 'Fair' : 'Clear', iconKind: isDay ? 'sun' : 'moon' };
}

export function readCachedWeather(): WeatherSnapshot | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(WEATHER_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as WeatherSnapshot;
        if (
            typeof parsed?.temperatureC === 'number' &&
            typeof parsed?.conditionLabel === 'string' &&
            typeof parsed?.iconKind === 'string' &&
            typeof parsed?.fetchedAt === 'number'
        ) {
            return parsed;
        }
    } catch {
        // Ignore storage read errors
    }
    return null;
}

function writeCachedWeather(snapshot: WeatherSnapshot): void {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
        // Ignore storage quota errors
    }
}

/**
 * Fetches live temperature & weather code for Madhi, Gujarat via Open-Meteo (no API key required).
 * Falls back cleanly to cached snapshot or null when offline/timed out.
 */
export async function fetchLocalWeather(): Promise<WeatherSnapshot | null> {
    const cached = readCachedWeather();
    if (cached && Date.now() - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
        return cached;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
        ? setTimeout(() => controller.abort(), WEATHER_TIMEOUT_MS)
        : null;

    try {
        const url =
            `https://api.open-meteo.com/v1/forecast` +
            `?latitude=${MADHI_COORDS.latitude}` +
            `&longitude=${MADHI_COORDS.longitude}` +
            `&current=temperature_2m,weather_code,is_day` +
            `&timezone=Asia%2FKolkata`;

        const response = await fetch(url, {
            signal: controller?.signal,
            headers: { Accept: 'application/json' }
        });

        if (!response.ok) {
            return cached;
        }

        const payload = await response.json();
        const current = payload?.current;
        if (typeof current?.temperature_2m !== 'number') {
            return cached;
        }

        const isDay = current.is_day === 1;
        const code = Number(current.weather_code ?? 0);
        const descriptor = resolveWeatherDescriptor(code, isDay);

        const snapshot: WeatherSnapshot = {
            temperatureC: Math.round(current.temperature_2m),
            conditionLabel: descriptor.label,
            iconKind: descriptor.iconKind,
            locationLabel: MADHI_COORDS.locationLabel,
            isDay,
            fetchedAt: Date.now()
        };

        writeCachedWeather(snapshot);
        return snapshot;
    } catch {
        return cached;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
    }
}
