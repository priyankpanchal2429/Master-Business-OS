import { describe, it, expect } from 'vitest';
import { resolveWeatherDescriptor } from '../weather.service';

describe('weather.service resolveWeatherDescriptor', () => {
    it('maps clear sky codes based on day/night', () => {
        expect(resolveWeatherDescriptor(0, true)).toEqual({ label: 'Clear', iconKind: 'sun' });
        expect(resolveWeatherDescriptor(0, false)).toEqual({ label: 'Clear', iconKind: 'moon' });
    });

    it('maps partly cloudy and overcast codes accurately', () => {
        expect(resolveWeatherDescriptor(2, true)).toEqual({
            label: 'Partly Cloudy',
            iconKind: 'partly_cloudy'
        });
        expect(resolveWeatherDescriptor(2, false)).toEqual({
            label: 'Partly Cloudy',
            iconKind: 'partly_cloudy_night'
        });
        expect(resolveWeatherDescriptor(3, true)).toEqual({ label: 'Cloudy', iconKind: 'cloudy' });
    });

    it('maps fog, rain, and storm WMO codes', () => {
        expect(resolveWeatherDescriptor(45, true)).toEqual({ label: 'Misty', iconKind: 'fog' });
        expect(resolveWeatherDescriptor(61, true)).toEqual({ label: 'Drizzle', iconKind: 'rain' });
        expect(resolveWeatherDescriptor(65, true)).toEqual({ label: 'Rainy', iconKind: 'rain' });
        expect(resolveWeatherDescriptor(95, true)).toEqual({ label: 'Storm', iconKind: 'storm' });
    });
});
