import { parseWhen } from '../Focus/studyPlan.js';
import { getLocalDateKey } from '../../utils/localDateKey.js';

const capitalizeFirst = (text) => {
    const clean = String(text || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    return clean.charAt(0).toUpperCase() + clean.slice(1);
};

export const PAGE_ALIASES = [
    { name: 'Home', path: '/', keys: ['home', 'dashboard', 'main'] },
    { name: 'Flashcards', path: '/study/flashcards', keys: ['flashcards', 'flashcard', 'cards', 'deck', 'decks', 'my cards'] },
    { name: 'Study pack', path: '/study/pack', keys: ['study pack', 'make a pack', 'make a study pack', 'notes to flashcards', 'pack'] },
    { name: 'Mind map', path: '/study/mindmap', keys: ['mind map', 'mindmap', 'printable map', 'mind map maker'] },
    { name: 'Focus timer', path: '/focus/timer', keys: ['timer', 'focus timer', 'pomodoro', 'focus now'] },
    { name: 'Focus', path: '/focus', keys: ['focus', 'focus home', 'deep work'] },
    { name: 'Focus music', path: '/focus/beats', keys: ['beats', 'music', 'focus music', 'study music'] },
    { name: 'Streaks', path: '/habits/streaks', keys: ['streaks', 'streak', 'heatmap', 'progress', 'streak board'] },
    { name: 'My habits', path: '/habits', keys: ['habits', 'my habits', 'atom', 'atoms'] },
    { name: 'Add a habit', path: '/habits/add', keys: ['add habit', 'add a habit', 'new habit', 'create habit'] },
    { name: 'Today\u2019s habits', path: '/habits/track', keys: ['track', 'track habits', 'done today', 'today habits'] },
    { name: 'Habit steps', path: '/habits/fission', keys: ['fission', 'habit steps', 'break a habit'] },
    { name: 'Task list', path: '/time/tasks', keys: ['tasks', 'task list', 'to do', 'todo', 'task', 'intelligence'] },
    { name: 'Daily schedule', path: '/time', keys: ['time', 'schedule', 'daily schedule', 'plan my day'] },
    { name: 'Calendar', path: '/time/calendar', keys: ['calendar', 'day calendar', 'time blocks', 'time block', 'day plan', 'planner', 'block schedule'] },
    { name: 'Weekly review', path: '/time/weekly', keys: ['weekly review', 'week review', 'week'] },
    { name: 'Brain dump', path: '/mind/offload', keys: ['brain dump', 'offload', 'dump', 'clear my mind'] },
    { name: 'Mind space', path: '/mind', keys: ['mind', 'mind space', 'mind home'] },
    { name: 'Relaxation tools', path: '/mind/meditation', keys: ['relax', 'relaxation', 'breathing', 'meditation', 'meditate', 'calm'] },
    { name: 'Daily wins', path: '/mind/growth', keys: ['wins', 'daily wins', 'growth', 'win log'] },
    { name: 'Mood timeline', path: '/mind/timeline', keys: ['mood', 'timeline', 'moods', 'mood timeline'] },
    { name: 'Practice tests', path: '/study/exams', keys: ['exam', 'exams', 'practice exam', 'practice tests', 'test simulator', 'exam simulation'] },
    { name: 'Explain it back', path: '/study/feynman', keys: ['feynman', 'explain it back', 'explain', 'whiteboard'] },
    { name: 'Break it down', path: '/study/assignments', keys: ['assignments', 'assignment', 'break it down', 'project'] },
    { name: 'Study hub', path: '/study', keys: ['study', 'study hub', 'library', 'subjects', 'how to study'] },
    { name: 'Settings', path: '/settings', keys: ['settings', 'preferences', 'account'] },
    { name: 'Guides', path: '/guides', keys: ['guides', 'user guide', 'user guides', 'help center', 'manual'] },
];

export const findPage = (text) => {
    const target = String(text || '').toLocaleLowerCase().replace(/[?!.]+$/g, '').trim();
    if (!target) return null;
    let best = null;
    let bestScore = 0;
    for (const page of PAGE_ALIASES) {
        for (const key of page.keys) {
            let score = 0;
            if (target === key) score = 100 + key.length;
            else if (target.includes(key) && key.length >= 3) score = key.length;
            else if (key.includes(target) && target.length >= 3) score = target.length - 5;
            if (score > bestScore) {
                bestScore = score;
                best = page;
            }
        }
    }
    return best;
};

const parseFocusCommand = (input) => {
    const lower = input.toLocaleLowerCase();
    const hasFocusWord = /\b(focus|timer|pomodoro|sprint|session)\b/.test(lower);
    const hasStartWord = /\b(start|begin|do|go|give me)\b/.test(lower);
    const minutesMatch = lower.match(/(\d{1,3})\s*(?:m|min|mins|minute|minutes)\b/);
    if (!hasFocusWord && !(hasStartWord && minutesMatch)) return null;
    if (!hasStartWord && !minutesMatch && !/^focus\b/.test(lower)) return null;

    let minutes = minutesMatch ? Number(minutesMatch[1]) : 25;
    minutes = Math.min(180, Math.max(25, Math.round(minutes / 5) * 5));

    let subject = input
        .replace(/\b(?:start|begin|do|a|an|the|me|please|now|for|on|of|in|with)\b/gi, ' ')
        .replace(/\b\d{1,3}\s*(?:m|mins?|minutes?)\b/gi, ' ')
        .replace(/\b(?:focus|timer|pomodoro|sprint|session|block|blocks)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    subject = subject.replace(/^[-:,\s]+|[-:,\s]+$/g, '');
    if (subject.toLocaleLowerCase() === 'study' || !subject) subject = 'Study';

    return {
        kind: 'focus',
        minutes,
        subject: capitalizeFirst(subject).slice(0, 60),
        label: `Start a ${minutes}-minute focus block on ${capitalizeFirst(subject)}`,
    };
};

const parsePlanCommand = (input, now = new Date()) => {
    const lower = input.toLocaleLowerCase();
    if (!/\bplan\b/.test(lower)) return null;
    let rest = input.replace(/^.*?\bplan\b/gi, '').trim();
    rest = rest.replace(/^(?:me\s+)?(?:a\s+|my\s+|the\s+)?(?:(?:study|focus)\s+)?(?:session|sessions|blocks?|time)?\b/i, '').trim();
    rest = rest.replace(/^for\b/i, '').trim();

    let when = parseWhen(rest, now);
    let subject = rest;
    if (when) {
        // Cut the date phrase off the subject text.
        const datePattern = /\b(?:today|tonight|tomorrow|in\s+\d{1,2}\s+days?|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/;
        subject = rest.split(new RegExp(`(?:\\bon\\b|\\bby\\b|\\bbefore\\b|\\bfor\\b|\\buntil\\b)?\\s*${datePattern.source}`, 'i'))[0];
    } else {
        const splitMatch = rest.match(/^(.+?)\s+(?:on|by|before|for|until)\s+(.+)$/i);
        if (splitMatch && parseWhen(splitMatch[2], now)) {
            subject = splitMatch[1];
            when = parseWhen(splitMatch[2], now);
        }
    }

    subject = subject.replace(/\b(?:on|by|before|for|until|my|test|exam)\s*$/i, '').replace(/[,.:;-]+$/g, '').trim();
    const cleanSubject = capitalizeFirst(subject).slice(0, 60) || 'Study';
    return {
        kind: 'plan',
        subject: cleanSubject,
        examDate: when ? getLocalDateKey(when) : '',
        label: when
            ? `Ask Bud to plan ${cleanSubject} before ${when.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`
            : `Ask Bud to build a study plan for ${cleanSubject}`,
    };
};

/**
 * Turn plain English into one action. No AI needed, so it runs instantly.
 */
export const routeCommand = (rawInput, { now = new Date() } = {}) => {
    const input = String(rawInput || '').trim();
    if (!input) return null;
    const lower = input.toLocaleLowerCase();

    // 1. Make a mind map about a topic.
    const mapMatch = input.match(/^(?:make|draw|create|build|give me)?\s*(?:a\s+)?mind\s*map(?:\s+(?:of|on|about|for))?\s*(.*)$/i);
    if (mapMatch) {
        const topic = mapMatch[1].replace(/[?.!]+$/g, '').trim().slice(0, 80);
        return {
            kind: 'mindmap',
            topic,
            label: topic ? `Make a mind map about ${capitalizeFirst(topic)}` : 'Open the mind map maker',
        };
    }

    // 2. Quiz me on a topic.
    const quizMatch = input.match(/^(?:quiz|test|practice test|practice)\s+(?:me\s+)?(?:(?:on|about|over)\s+)?(.+)$/i);
    if (quizMatch) {
        const topic = quizMatch[1].replace(/[?.!]+$/g, '').trim();
        return {
            kind: 'quiz',
            topic: topic.slice(0, 80),
            label: topic ? `Make a quiz pack about ${capitalizeFirst(topic)}` : 'Open the study pack maker',
        };
    }

    // 3. Turn notes into flashcards or a study pack.
    if (/\b(study pack|flashcards?|pack)\b/.test(lower) && /\b(notes?|make|turn|convert|create|pack|from|into|generate)\b/.test(lower)) {
        const topicMatch = input.match(/\bon\s+(.+?)\s+(?:into|to)\b/i) || input.match(/\babout\s+(.+)$/i);
        const topic = topicMatch ? topicMatch[1].replace(/[?.!]+$/g, '').trim().slice(0, 80) : '';
        return {
            kind: 'pack',
            topic,
            label: topic ? `Open the study pack maker for ${capitalizeFirst(topic)}` : 'Open the study pack maker',
        };
    }

    // 4. Start a focus block.
    const focusAction = parseFocusCommand(input);
    if (focusAction) return focusAction;

    // 5. Plan my session.
    const planAction = parsePlanCommand(input, now);
    if (planAction) return planAction;

    // 6. Open a page.
    const openMatch = input.match(/^(?:open|go to|show(?: me)?|take me to|jump to)\s+(.+)$/i);
    if (openMatch) {
        const page = findPage(openMatch[1]);
        if (page) return { kind: 'navigate', path: page.path, name: page.name, label: `Open ${page.name}` };
    }
    const directPage = findPage(input);
    if (directPage && input.split(' ').length <= 4) {
        return { kind: 'navigate', path: directPage.path, name: directPage.name, label: `Open ${directPage.name}` };
    }

    // 7. Anything else goes to Bud, the AI helper.
    return { kind: 'ask', prompt: input, label: `Ask Bud: \u201c${input.slice(0, 60)}\u201d` };
};

export const QUICK_BAR_SUGGESTIONS = [
    'Make a mind map of Photosynthesis',
    'Quiz me on Photosynthesis',
    'Start 25m Maths focus',
    'Turn my notes into flashcards',
    'Plan my session for Science on Friday',
    'Open my flashcards',
];

export const describeNow = (now = new Date()) => getLocalDateKey(now);
