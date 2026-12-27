// Extra guide information for each Fission lesson.
// The full lesson text lives in fissionContent.js; this file adds the short
// summary, key takeaways, and reading time that the guide UI shows.

export const LEVEL_META = {
    1: {
        label: 'Amateur',
        description: 'Start here. See why motivation fades, and learn to build tiny, reliable systems.',
    },
    2: {
        label: 'Habitual',
        description: 'Go deeper. Design your environment, identity, and patience so habits survive real life.',
    },
};

export const LESSON_META = {
    1: {
        summary: 'Motivation starts a habit. Discipline keeps it going. Build your routine around commitment instead of mood.',
        takeaways: [
            'Motivation is emotional energy made for beginnings.',
            'Discipline is a system you can design, not a talent you are born with.',
            'Act first. Readiness and motivation follow the action.',
        ],
    },
    2: {
        summary: 'Shrink a habit until it is almost impossible to fail. Consistency grows from tiny starts.',
        takeaways: [
            'Start so small that you cannot fail.',
            'Tiny wins build momentum and quiet confidence.',
            'Small habits grow larger once the routine holds.',
        ],
    },
    3: {
        summary: 'Goals show the destination. Systems build the stairs. Measure showing up, not just results.',
        takeaways: [
            'Goals give direction. Systems create motion.',
            'A fixed routine removes daily negotiation and decision fatigue.',
            'Measure participation, not perfection.',
        ],
    },
    4: {
        summary: 'Feelings are information, not commands. Commit to the action first and let your mood catch up.',
        takeaways: [
            'Do the action before your mood agrees.',
            'Boredom is a normal part of the process, not a sign to quit.',
            'Keep the system flexible so it survives hard days.',
        ],
    },
    5: {
        summary: 'Small, frequent effort beats rare heroic bursts. Aim for a minimum dose you can hit on any day.',
        takeaways: [
            'Frequency builds fluency faster than intensity.',
            'Define a minimum dose you can do on a tired day.',
            'Missing one day does not break the habit. Quitting does.',
        ],
    },
    6: {
        summary: 'Change the room, not your willpower. Make good habits easy and distracting habits hard.',
        takeaways: [
            'Remove friction in front of the habit you want.',
            'Add friction in front of the habit you want to avoid.',
            'Let cues in your space start the action for you.',
        ],
    },
    7: {
        summary: 'Every repetition is a vote for who you are becoming. Act, repeat, believe, and become.',
        takeaways: [
            'Identity grows from evidence, not from affirmations.',
            'Act first. Belief follows repeated action.',
            'Choose people and spaces that match the person you are becoming.',
        ],
    },
    8: {
        summary: 'Boredom is where mastery begins. Stay through the repetition after the novelty fades.',
        takeaways: [
            'Boredom often means the habit is working, not failing.',
            'Mastery comes from depth, not from new excitement.',
            'Stay long enough for progress to compound.',
        ],
    },
};

export const FISSION_GUIDE_STEPS = [
    {
        id: 'read',
        number: '01',
        title: 'Read a short lesson',
        detail: 'Each lesson takes about four to six minutes and teaches one habit idea.',
    },
    {
        id: 'reflect',
        number: '02',
        title: 'Write your reflection',
        detail: 'Answer the prompts. Your reflection saves to Mind → Mood timeline.',
    },
    {
        id: 'act',
        number: '03',
        title: 'Accept the challenge',
        detail: 'Turn the idea into a small action. It saves to Study → Break it down.',
    },
    {
        id: 'log',
        number: '04',
        title: 'Log your entry point',
        detail: 'Use Quick Fission to mark a two-minute habit step done today.',
    },
];

export const FISSION_FAQ = [
    {
        question: 'What does “Fission” mean?',
        answer: 'Fission means splitting one big habit into a tiny entry point you can start in about two minutes. The lessons teach the habit ideas. Quick Fission helps you act on them today.',
    },
    {
        question: 'Do I need to finish a lesson before I log a habit?',
        answer: 'No. You can log a two-minute step at any time from Quick Fission. The lessons only explain why small steps work.',
    },
    {
        question: 'Where do my reflections and challenges go?',
        answer: 'Reflections save to Mind → Mood timeline with the label “Fission”. Challenges save to Study → Break it down as assignments so you can track them.',
    },
    {
        question: 'Do I need to do the lessons in order?',
        answer: 'The order helps because each lesson builds on the last one. You can still open any lesson whenever you like. Your progress is saved on this device for your account.',
    },
];

export const countWords = (text) => String(text || '').trim().split(/\s+/).filter(Boolean).length;

export const getLessonReadMinutes = (lesson) => Math.max(3, Math.ceil(countWords(lesson?.chapter) / 200));

export const getLessonParagraphs = (lesson) =>
    String(lesson?.chapter || '')
        .split('\n\n')
        .map((paragraph) => paragraph.trim())
        .filter(Boolean);
