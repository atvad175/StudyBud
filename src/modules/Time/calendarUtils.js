export const BLOCK_CATEGORIES = [
    { id: 'study', label: 'Study', color: '#3A6FB0', bg: '#EAF1FB', border: '#C7DAF4', text: '#1E3F66' },
    { id: 'revision', label: 'Revision', color: '#7B5AB8', bg: '#F0EAFB', border: '#D8CBEF', text: '#3F2A68' },
    { id: 'homework', label: 'Homework', color: '#C56A1F', bg: '#FBEDE0', border: '#F0D2B4', text: '#6B3A10' },
    { id: 'reading', label: 'Reading', color: '#2E8B6E', bg: '#E6F4EE', border: '#C2E3D6', text: '#1D5141' },
    { id: 'break', label: 'Break', color: '#A8841A', bg: '#FBF3D8', border: '#ECDDA8', text: '#5C4810' },
    { id: 'other', label: 'Other', color: '#6E7278', bg: '#F0EFEC', border: '#DAD8D2', text: '#3B3E42' },
];

export const HOUR_HEIGHT = 60;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const categoryInfo = (id) => BLOCK_CATEGORIES.find(item => item.id === id) || BLOCK_CATEGORIES[BLOCK_CATEGORIES.length - 1];

export const toDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const fromDateKey = (key) => {
    if (typeof key !== 'string' || !DATE_KEY_PATTERN.test(key)) return null;
    const [year, month, day] = key.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
};

export const isValidDateKey = (key) => Boolean(fromDateKey(key));

export const addDays = (date, amount) => {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
};

export const getWeekDays = (date) => {
    const start = new Date(date);
    const weekday = start.getDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    start.setDate(start.getDate() + mondayOffset);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
};

export const minutesFromTime = (time) => {
    if (typeof time !== 'string' || !TIME_PATTERN.test(time)) return 0;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
};

export const minutesToTime = (totalMinutes) => {
    const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(totalMinutes)));
    const hours = Math.floor(clamped / 60);
    const minutes = clamped % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

export const addMinutesToTime = (time, minutes) => {
    const start = minutesFromTime(time);
    return minutesToTime(Math.min(23 * 60 + 59, start + minutes));
};

export const getDurationMinutes = (start, end) => {
    const startMinutes = minutesFromTime(start);
    const endMinutes = minutesFromTime(end);
    return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
};

export const formatDuration = (minutes) => {
    const safe = Math.max(0, Math.round(Number(minutes) || 0));
    if (safe < 60) return `${safe}m`;
    const hours = Math.floor(safe / 60);
    const rest = safe % 60;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

export const formatHourLabel = (hour) => {
    const normalized = ((hour % 24) + 24) % 24;
    const suffix = normalized >= 12 ? 'PM' : 'AM';
    const display = normalized % 12 || 12;
    return `${display} ${suffix}`;
};

export const formatTime12 = (time) => {
    if (typeof time !== 'string' || !TIME_PATTERN.test(time)) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const suffix = hours >= 12 ? 'PM' : 'AM';
    const display = hours % 12 || 12;
    return `${display}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

export const formatTimeRange = (start, end) => {
    const startLabel = formatTime12(start);
    const endLabel = formatTime12(end);
    if (!startLabel || !endLabel) return '';
    if (startLabel.slice(-2) === endLabel.slice(-2)) {
        return `${startLabel.slice(0, -3)} – ${endLabel}`;
    }
    return `${startLabel} – ${endLabel}`;
};

export const getGridRange = (blocks = []) => {
    const valid = blocks.filter(block => TIME_PATTERN.test(block.start || '') && TIME_PATTERN.test(block.end || ''));
    const starts = valid.map(block => Math.floor(minutesFromTime(block.start) / 60));
    const ends = valid.map(block => Math.ceil(minutesFromTime(block.end) / 60));
    const startHour = Math.max(0, Math.min(6, ...starts));
    const endHour = Math.max(24, ...ends);
    const safeEndHour = Math.max(startHour + 1, Math.min(24, endHour));
    const hours = Array.from({ length: safeEndHour - startHour }, (_, index) => startHour + index);
    return {
        startHour,
        endHour: safeEndHour,
        hours,
        startMinutes: startHour * 60,
        totalHeight: (safeEndHour - startHour) * HOUR_HEIGHT,
    };
};

/**
 * Place blocks on the day grid. Overlapping blocks share columns instead of
 * covering each other, the same way a Notion calendar lays out busy hours.
 */
export const layoutDayBlocks = (blocks = [], gridStartMinutes = 0, hourHeight = HOUR_HEIGHT) => {
    const pxPerMinute = hourHeight / 60;
    const sorted = blocks
        .filter(block => TIME_PATTERN.test(block.start || '') && TIME_PATTERN.test(block.end || ''))
        .map(block => {
            const startMinutes = minutesFromTime(block.start);
            const endMinutes = Math.max(startMinutes + 15, minutesFromTime(block.end));
            return { ...block, startMinutes, endMinutes, lane: 0, lanes: 1 };
        })
        .sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);

    const laidOut = [];
    let cluster = [];
    let clusterEnd = -1;

    const flushCluster = () => {
        if (!cluster.length) return;
        const lanes = Math.max(...cluster.map(item => item.lane + 1));
        cluster.forEach(item => { laidOut.push({ ...item, lanes }); });
        cluster = [];
        clusterEnd = -1;
    };

    for (const item of sorted) {
        if (cluster.length && item.startMinutes >= clusterEnd) flushCluster();
        const busyLanes = new Set(
            cluster.filter(other => other.endMinutes > item.startMinutes).map(other => other.lane)
        );
        let lane = 0;
        while (busyLanes.has(lane)) lane += 1;
        cluster.push({ ...item, lane });
        clusterEnd = Math.max(clusterEnd, item.endMinutes);
    }
    flushCluster();

    return laidOut.map(block => {
        const top = Math.max(0, (block.startMinutes - gridStartMinutes) * pxPerMinute);
        const height = Math.max(26, (block.endMinutes - block.startMinutes) * pxPerMinute);
        const laneWidth = 100 / block.lanes;
        return {
            block,
            style: {
                top: `${top + 2}px`,
                height: `${Math.max(24, height - 4)}px`,
                left: `calc(${block.lane * laneWidth}% + 2px)`,
                width: `calc(${laneWidth}% - 4px)`,
            },
        };
    });
};

export const getNextDefaultStart = (now = new Date()) => {
    const minutes = now.getHours() * 60 + now.getMinutes();
    let start = Math.ceil((minutes + 15) / 30) * 30;
    if (start < 6 * 60 || start > 22 * 60) start = 9 * 60;
    return minutesToTime(start);
};
