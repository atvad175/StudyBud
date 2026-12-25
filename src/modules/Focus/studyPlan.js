import { getLocalDateKey } from '../../utils/localDateKey.js';

export const BLOCK_MINUTES = 25;
export const MAX_BLOCKS_PER_DAY = 2;
const MAX_BLOCKS = 3;
const PLAN_KEY_PREFIX = 'studybud_study_plan_';

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const shiftDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const diffDays = (from, to) => Math.round((
    Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
    Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())
) / 86_400_000);

const parseDateInput = (value) => {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : startOfDay(value);
    if (typeof value === 'string') {
        const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
    }
    return null;
};

const cleanSubject = (value) => {
    const text = String(value || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    return text || 'Study';
};

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/**
 * Read a simple date phrase from plain English. Returns a Date or null.
 */
export const parseWhen = (text, now = new Date()) => {
    const lower = String(text || '').toLowerCase();
    const today = startOfDay(now);
    if (/\btoday\b|\btonight\b/.test(lower)) return today;
    if (/\btomorrow\b/.test(lower)) return shiftDays(today, 1);
    const inDays = lower.match(/\bin\s+(\d{1,2})\s+days?\b/);
    if (inDays) return shiftDays(today, Number(inDays[1]));
    for (let index = 0; index < DAY_NAMES.length; index += 1) {
        const dayName = DAY_NAMES[index];
        const short = dayName.slice(0, 3);
        const words = lower.split(/[^a-z]+/);
        if (words.includes(dayName) || words.includes(short) || (dayName === 'tuesday' && words.includes('tues')) || (dayName === 'thursday' && words.includes('thurs'))) {
            const delta = (index - today.getDay() + 7) % 7;
            return shiftDays(today, delta === 0 ? 7 : delta);
        }
    }
    return null;
};

/**
 * Split study time into 2 or 3 bite-sized 25-minute blocks. No setup needed.
 * Without a test date, the blocks land today and tomorrow. With a test date,
 * the last block lands the day before the test.
 */
export const buildStudyBlocks = ({ subject = '', examDate = '', now = new Date(), idPrefix = '' } = {}) => {
    const today = startOfDay(now);
    const exam = parseDateInput(examDate);
    const daysUntil = exam ? Math.max(0, diffDays(today, exam)) : null;
    const count = daysUntil !== null && daysUntil <= 1 ? 2 : MAX_BLOCKS;
    const lastStudyOffset = daysUntil === null ? 1 : Math.max(0, daysUntil - 1);

    let offsets;
    if (daysUntil === 0) {
        offsets = [0, 0];
    } else if (count === 2) {
        offsets = [0, Math.min(1, lastStudyOffset)];
    } else {
        const middle = Math.min(lastStudyOffset, Math.max(1, Math.round(daysUntil / 2)));
        offsets = [0, middle, lastStudyOffset];
    }

    const stamp = new Date(now).getTime();
    const blocks = offsets.map((offset, index) => ({
        id: `${idPrefix || 'blk'}-${stamp}-${index}`,
        subject: cleanSubject(subject),
        minutes: BLOCK_MINUTES,
        dateKey: getLocalDateKey(shiftDays(today, offset)),
        done: false,
    }));

    return {
        subject: cleanSubject(subject),
        examDate: exam ? getLocalDateKey(exam) : '',
        createdAt: new Date(now).toISOString(),
        blocks,
    };
};

/**
 * Missed blocks are moved forward to the next day with room (at most two per
 * day). Nothing is marked as failed, and the student is never told off.
 */
export const rebalancePlan = (plan, now = new Date()) => {
    if (!plan || !Array.isArray(plan.blocks)) return plan;
    const todayKey = getLocalDateKey(now);
    const counts = {};
    plan.blocks.forEach(block => {
        if (!block.done) counts[block.dateKey] = (counts[block.dateKey] || 0) + 1;
    });

    let moved = 0;
    const blocks = plan.blocks.map(block => {
        if (block.done || block.dateKey >= todayKey) return block;
        let cursor = startOfDay(now);
        for (let step = 0; step < 21; step += 1) {
            const key = getLocalDateKey(cursor);
            if ((counts[key] || 0) < MAX_BLOCKS_PER_DAY) {
                counts[key] = (counts[key] || 0) + 1;
                moved += 1;
                return { ...block, dateKey: key, moved: true };
            }
            cursor = shiftDays(cursor, 1);
        }
        return block;
    });

    if (moved === 0) return plan;
    return {
        ...plan,
        blocks,
        movedCount: moved,
        lastRebalancedAt: new Date(now).toISOString(),
    };
};

export const blocksForDay = (plan, dateKey) => (
    plan && Array.isArray(plan.blocks)
        ? plan.blocks.filter(block => block.dateKey === dateKey)
        : []
);

export const planProgress = (plan) => {
    const blocks = plan?.blocks || [];
    return {
        total: blocks.length,
        done: blocks.filter(block => block.done).length,
    };
};

export const toggleBlockDone = (plan, blockId) => {
    if (!plan || !Array.isArray(plan.blocks)) return plan;
    return {
        ...plan,
        blocks: plan.blocks.map(block => (
            block.id === blockId ? { ...block, done: !block.done } : block
        )),
    };
};

export const planStorageKey = (userId) => `${PLAN_KEY_PREFIX}${userId || 'guest'}`;

export const loadPlan = (userId) => {
    try {
        const parsed = JSON.parse(localStorage.getItem(planStorageKey(userId)) || 'null');
        if (!parsed || !Array.isArray(parsed.blocks)) return null;
        return parsed;
    } catch {
        return null;
    }
};

export const savePlan = (userId, plan) => {
    try {
        if (!plan) localStorage.removeItem(planStorageKey(userId));
        else localStorage.setItem(planStorageKey(userId), JSON.stringify(plan));
    } catch {
        // Storage can be full or blocked. The plan still works for this visit.
    }
};
