import { getLocalDateKey } from './localDateKey.js';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const parseKey = (key) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const shiftDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

const diffDays = (from, to) => Math.round((
    Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
    Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())
) / 86_400_000);

const cleanKeys = (keys) => [...new Set(
    (Array.isArray(keys) ? keys : []).filter(key => typeof key === 'string' && DATE_KEY.test(key))
)].sort();

/**
 * Forgiving streak: one missed day is a rest day and does not break the streak.
 * Two missed days in a row break it. Today is still open, so it never breaks
 * the streak before the day is over.
 */
export const currentStreakWithRest = (doneKeys, today = new Date()) => {
    const done = new Set(cleanKeys(doneKeys));
    let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let streak = 0;
    let restDays = 0;
    // Missed days wait here. They only count as rest days once the streak
    // continues after them; trailing missed days are not part of the streak.
    let pendingRest = 0;
    let isToday = true;

    for (let guard = 0; guard < 400; guard += 1) {
        const key = getLocalDateKey(cursor);
        if (done.has(key)) {
            streak += 1;
            restDays += pendingRest;
            pendingRest = 0;
        } else if (!isToday) {
            pendingRest += 1;
            if (pendingRest >= 2) break;
        }
        isToday = false;
        cursor = shiftDays(cursor, -1);
    }

    return { streak, restDaysInStreak: restDays };
};

export const longestStreakWithRest = (doneKeys) => {
    const days = cleanKeys(doneKeys);
    if (days.length === 0) return 0;
    let best = 1;
    let run = 1;
    for (let index = 1; index < days.length; index += 1) {
        const gap = diffDays(parseKey(days[index - 1]), parseKey(days[index]));
        if (gap === 1 || gap === 2) {
            run += 1;
            best = Math.max(best, run);
        } else {
            run = 1;
        }
    }
    return best;
};
