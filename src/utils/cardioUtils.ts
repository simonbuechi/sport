export const CARDIO_ACTIVITY_KEYS = [
    'running',
    'cycling',
    'swimming',
    'rowing',
    'hiking',
    'walking',
    'hiit',
    'custom',
] as const;

export type CardioActivityKey = typeof CARDIO_ACTIVITY_KEYS[number];

/**
 * Formats pace in min:sec /km given duration (minutes) and distance (km).
 * Returns null if inputs are missing or non-positive.
 */
export const formatPacePerKm = (durationMin?: number, distanceKm?: number): string | null => {
    if (!durationMin || !distanceKm || durationMin <= 0 || distanceKm <= 0) return null;
    const totalSecondsPerKm = Math.round((durationMin * 60) / distanceKm);
    const mins = Math.floor(totalSecondsPerKm / 60);
    const secs = totalSecondsPerKm % 60;
    return `${String(mins)}:${String(secs).padStart(2, '0')} /km`;
};

/**
 * Formats average speed in km/h given duration (minutes) and distance (km).
 * Returns null if inputs are missing or non-positive.
 */
export const formatSpeedKmh = (durationMin?: number, distanceKm?: number): string | null => {
    if (!durationMin || !distanceKm || durationMin <= 0 || distanceKm <= 0) return null;
    const kmh = distanceKm / (durationMin / 60);
    return `${kmh.toFixed(1)} km/h`;
};

/**
 * Formats a total duration in seconds as e.g. "45s" or "3m 15s".
 */
export const formatDurationSeconds = (totalSeconds: number): string => {
    if (totalSeconds <= 0) return '0s';
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (mins === 0) return `${String(secs)}s`;
    return secs === 0 ? `${String(mins)}m` : `${String(mins)}m ${String(secs)}s`;
};
