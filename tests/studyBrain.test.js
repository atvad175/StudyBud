import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeQuizItem, normalizeStudyPack, readNotes } from '../api/studyPackLogic.js';
import { buildHintPrompt, hintLeaksAnswer, normalizeHint, readHintInput, MAX_SOCRATIC_HINTS } from '../api/hintLogic.js';
import { buildLocalStudyPack } from '../src/modules/Study/studyPackFallback.js';
import { buildLocalHint } from '../src/modules/Study/hintFallback.js';
import { currentStreakWithRest, longestStreakWithRest } from '../src/utils/restDayStreak.js';
import { buildStudyBlocks, rebalancePlan, parseWhen, toggleBlockDone, BLOCK_MINUTES } from '../src/modules/Focus/studyPlan.js';
import { routeCommand } from '../src/modules/command/intentRouter.js';
import { buildMindMapPrompt, normalizeMindMap, readMindMapInput } from '../api/mindMapLogic.js';
import { buildLocalMindMap } from '../src/modules/Study/mindMapFallback.js';
import { buildMindMapLayout, wrapLines } from '../src/modules/Study/mindMapLayout.js';
import { buildMindMapPdfString, mindMapPdfFileName } from '../src/utils/pdfSimple.js';

const sampleNotes = 'Photosynthesis is the process plants use to make food from sunlight. Chlorophyll is the green pigment that captures light energy. Plants take in carbon dioxide and water and release oxygen. The light reaction happens in the thylakoid membranes. The Calvin cycle turns carbon dioxide into sugar inside the stroma.';

const validPack = {
    title: 'Photosynthesis',
    summary: ['Plants make food from light.', 'Chlorophyll captures light.', 'Oxygen is released.', 'Water and carbon dioxide are used.', 'Sugar is made in the stroma.'],
    terms: [
        { term: 'Chlorophyll', meaning: 'Green pigment that captures light.' },
        { term: 'Stroma', meaning: 'The fluid inside a chloroplast.' },
        { term: 'Calvin cycle', meaning: 'Stage that turns carbon dioxide into sugar.' },
    ],
    flashcards: [
        { front: 'What is photosynthesis?', back: 'How plants make food from sunlight.' },
        { front: 'Where does the Calvin cycle happen?', back: 'In the stroma.' },
        { front: 'What gas do plants release?', back: 'Oxygen.' },
    ],
    quiz: [
        { type: 'mcq', question: 'Which gas do plants take in?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'], answer: 'B', explanation: 'Plants take in carbon dioxide.' },
        { type: 'mcq', question: 'What captures light?', options: ['Chlorophyll', 'Sugar', 'Oxygen', 'Water'], answer: 'Chlorophyll', explanation: 'Chlorophyll is green and captures light.' },
        { type: 'short', question: 'Where does the Calvin cycle happen?', answer: 'Stroma', explanation: 'It happens in the stroma.' },
    ],
};

test('study pack validation keeps a good pack and maps letter answers', () => {
    const pack = normalizeStudyPack(validPack, { topic: 'Biology' });
    assert.equal(pack.title, 'Photosynthesis');
    assert.equal(pack.summary.length, 5);
    assert.equal(pack.quiz[0].answer, 'Carbon dioxide');
    assert.equal(pack.quiz[1].answer, 'Chlorophyll');
    assert.equal(pack.quiz[2].type, 'short');
    assert.equal(pack.quiz[2].answer, 'Stroma');
});

test('study pack validation rejects thin packs with a clear message', () => {
    assert.throws(() => normalizeStudyPack({ summary: ['one'], flashcards: [], quiz: [] }), /key takeaways/);
    assert.throws(() => normalizeStudyPack({ ...validPack, flashcards: [] }), /flashcards/);
    assert.throws(() => normalizeStudyPack({ ...validPack, quiz: [] }), /quiz/);
    assert.equal(normalizeQuizItem({ type: 'mcq', question: 'Bad options', options: ['a', 'a', 'b', 'c'], answer: 'a' }), null);
});

test('study pack notes need a few words but a short topic works', () => {
    assert.equal(readNotes('  Photosynthesis  '), 'Photosynthesis');
    assert.throws(() => readNotes(''), /Paste your notes/);
    assert.throws(() => readNotes('ab'), /few more words/);
    assert.throws(() => readNotes('x'.repeat(12001)), /too long/);
});

test('socratic hints never leak the answer and stop at three', () => {
    assert.equal(hintLeaksAnswer('Think about the green pigment in leaves.', 'Chlorophyll'), false);
    assert.equal(hintLeaksAnswer('The answer is chlorophyll.', 'Chlorophyll'), true);
    assert.equal(hintLeaksAnswer('It is made of carbon dioxide and water', 'carbon dioxide'), true);
    assert.equal(normalizeHint({ hint: '  Start with the   main idea. ' }, 1), 'Start with the main idea.');
    assert.throws(() => normalizeHint({ hint: '   ' }, 1), /Clue 1/);
    assert.match(buildHintPrompt({ question: 'Q?', answer: 'A', priorHints: ['first'], hintNumber: 2 }), /clue number 2 of 3/);
    assert.equal(readHintInput({ question: 'Q?', answer: 'A' }).hintNumber, 1);
    assert.throws(() => readHintInput({
        question: 'Q?',
        answer: 'A',
        priorHints: ['a', 'b', 'c'],
    }), /all 3 clues/);
    assert.equal(MAX_SOCRATIC_HINTS, 3);
});

test('local study pack fallback builds takeaways, cards, and a quiz from notes', () => {
    const pack = buildLocalStudyPack(sampleNotes, 'Biology');
    assert.equal(pack.title, 'Biology');
    assert.ok(pack.summary.length >= 3 && pack.summary.length <= 5);
    assert.ok(pack.terms.length >= 2);
    assert.ok(pack.flashcards.length >= 3 && pack.flashcards.length <= 5);
    assert.ok(pack.quiz.length >= 3 && pack.quiz.length <= 5);
    for (const item of pack.quiz) {
        assert.ok(item.question && item.answer);
        if (item.type === 'mcq') {
            assert.equal(item.options.length, 4);
            assert.ok(item.options.includes(item.answer));
        }
    }
});

test('local clues do not show the answer on clue 1 or 2', () => {
    const answer = 'Chlorophyll';
    const one = buildLocalHint({ answer, hintNumber: 1 });
    const two = buildLocalHint({ answer, hintNumber: 2 });
    const three = buildLocalHint({ answer, hintNumber: 3 });
    assert.equal(/chlorophyll/i.test(one), false);
    assert.equal(/chlorophyll/i.test(two), false);
    assert.match(two, /C_+/);
    assert.match(three, /C_+l/);
    assert.deepEqual(buildLocalHint({ answer, hintNumber: 1 }), one);
});

test('streaks forgive one rest day but break after two missed days', () => {
    const today = new Date(2026, 11, 25);
    const keys = ['2026-12-25', '2026-12-24', '2026-12-22', '2026-12-21'];
    const current = currentStreakWithRest(keys, today);
    assert.equal(current.streak, 4);
    assert.equal(current.restDaysInStreak, 1);
    assert.equal(longestStreakWithRest(keys), 4);
    // Two missed days in a row break the run.
    assert.equal(longestStreakWithRest(['2026-12-20', '2026-12-21', '2026-12-24', '2026-12-25']), 2);
    // Today is still open, so a win yesterday keeps the streak alive.
    assert.equal(currentStreakWithRest(['2026-12-24', '2026-12-23'], today).streak, 2);
    // Three quiet days break it.
    assert.equal(currentStreakWithRest(['2026-12-21', '2026-12-20'], today).streak, 0);
});

test('study plan builds 2 to 3 blocks of 25 minutes and rebalances missed ones', () => {
    const now = new Date(2026, 11, 25, 9, 0);
    const tight = buildStudyBlocks({ subject: 'Maths', examDate: '2026-12-26', now, idPrefix: 'test' });
    assert.equal(tight.blocks.length, 2);
    assert.ok(tight.blocks.every(block => block.minutes === BLOCK_MINUTES));
    // A test tomorrow means both blocks happen today, so the test morning stays calm.
    assert.deepEqual(tight.blocks.map(block => block.dateKey), ['2026-12-25', '2026-12-25']);

    const spread = buildStudyBlocks({ subject: 'Science', examDate: '2026-12-30', now, idPrefix: 'test' });
    assert.equal(spread.blocks.length, 3);
    assert.equal(spread.blocks[2].dateKey, '2026-12-29');
    assert.equal(spread.examDate, '2026-12-30');

    const open = buildStudyBlocks({ subject: '', now, idPrefix: 'test' });
    assert.equal(open.subject, 'Study');
    assert.equal(open.blocks.length, 3);

    const later = new Date(2026, 11, 28, 9, 0);
    const moved = rebalancePlan(spread, later);
    // Only the overdue block moves. Later blocks stay where they are.
    assert.equal(moved.movedCount, 1);
    assert.equal(moved.blocks[0].dateKey, '2026-12-28');
    assert.equal(moved.blocks[0].moved, true);
    assert.ok(moved.blocks.every(block => block.dateKey >= '2026-12-28'));
    assert.equal(moved.blocks.filter(block => block.dateKey === '2026-12-28').length <= 2, true);

    const late = new Date(2027, 0, 3, 9, 0);
    const allLate = rebalancePlan(spread, late);
    // Two blocks per day at most, so three missed blocks need two days.
    assert.equal(allLate.movedCount, 3);
    assert.equal(allLate.blocks.filter(block => block.dateKey === '2027-01-03').length, 2);
    assert.equal(allLate.blocks.filter(block => block.dateKey === '2027-01-04').length, 1);

    const donePlan = toggleBlockDone(moved, moved.blocks[0].id);
    assert.equal(donePlan.blocks[0].done, true);
    const afterDone = rebalancePlan(donePlan, new Date(2027, 0, 3, 9, 0));
    assert.equal(afterDone.blocks[0].dateKey, '2026-12-28');
});

test('mind map validation keeps a good map and rejects thin ones', () => {
    const map = normalizeMindMap({
        title: 'Photosynthesis',
        branches: [
            { label: 'Light', children: ['Captured by chlorophyll', 'Splits water', 'Releases oxygen'] },
            { label: 'Calvin cycle', children: ['Turns carbon dioxide into sugar', 'Happens in the stroma'] },
            { label: 'Needs', children: ['Water', 'Carbon dioxide', 'Sunlight'] },
        ],
    }, { topic: 'Biology' });
    assert.equal(map.title, 'Photosynthesis');
    assert.equal(map.branches.length, 3);
    assert.equal(map.branches[0].children.length, 3);
    assert.throws(() => normalizeMindMap({ title: 'Bad', branches: [{ label: 'One', children: ['x'] }] }), /enough branches/);
    assert.equal(readMindMapInput('  Photosynthesis  '), 'Photosynthesis');
    assert.match(buildMindMapPrompt({ notes: 'Light is used.', subject: 'Biology' }), /valid JSON/);
});

test('mind map fallback, layout and PDF work from plain notes', () => {
    const map = buildLocalMindMap(sampleNotes, 'Biology');
    assert.equal(map.title, 'Biology');
    assert.ok(map.branches.length >= 3);
    assert.ok(map.branches.every(branch => branch.label && branch.children.length > 0));

    const short = buildLocalMindMap('Photosynthesis', '');
    assert.ok(short.branches.length >= 3);

    assert.deepEqual(wrapLines('one two three four five six', 10, 2).length, 2);
    const layout = buildMindMapLayout(map);
    assert.ok(layout.branches.length === map.branches.length);
    assert.ok(layout.branches.every(branch => branch.h > 0 && branch.x >= 0 && branch.x + branch.w <= layout.width));
    assert.ok(layout.branches.every(branch => branch.y >= 0 && branch.y + branch.h <= layout.height));

    const pdf = buildMindMapPdfString(layout);
    assert.ok(pdf.startsWith('%PDF-1.4'));
    assert.ok(pdf.includes('/MediaBox [0 0 841.89 595.28]'));
    assert.ok(pdf.includes('xref') && pdf.includes('startxref') && pdf.includes('%%EOF'));
    assert.ok(pdf.includes('Biology'));
    assert.equal(mindMapPdfFileName('Photosynthesis: Light & Dark'), 'mind-map-photosynthesis-light-dark.pdf');
});

test('plain-English dates parse for planning', () => {
    const now = new Date(2026, 11, 25, 9, 0); // Friday
    assert.equal(parseWhen('today', now).getDate(), 25);
    assert.equal(parseWhen('tomorrow', now).getDate(), 26);
    assert.equal(parseWhen('on monday', now).getDate(), 28);
    assert.equal(parseWhen('in 3 days', now).getDate(), 28);
    assert.equal(parseWhen('no date here', now), null);
});

test('command bar intent router handles plain English commands', () => {
    const now = new Date(2026, 11, 25, 9, 0);
    const quiz = routeCommand('Quiz me on Photosynthesis', { now });
    assert.equal(quiz.kind, 'quiz');
    assert.equal(quiz.topic, 'Photosynthesis');

    const focus = routeCommand('Start 25m Maths focus', { now });
    assert.equal(focus.kind, 'focus');
    assert.equal(focus.minutes, 25);
    assert.equal(focus.subject, 'Maths');

    const focus30 = routeCommand('Start a 30 minute focus session on Biology', { now });
    assert.equal(focus30.minutes, 30);
    assert.equal(focus30.subject, 'Biology');

    const pack = routeCommand('Turn my notes into flashcards', { now });
    assert.equal(pack.kind, 'pack');

    const plan = routeCommand('Plan my session for Maths on Friday', { now });
    assert.equal(plan.kind, 'plan');
    assert.equal(plan.subject, 'Maths');
    assert.equal(plan.examDate, '2027-01-01');

    const nav = routeCommand('Open brain dump', { now });
    assert.equal(nav.kind, 'navigate');
    assert.equal(nav.path, '/mind/offload');

    const direct = routeCommand('flashcards', { now });
    assert.equal(direct.kind, 'navigate');
    assert.equal(direct.path, '/study/flashcards');

    const map = routeCommand('Make a mind map of Photosynthesis', { now });
    assert.equal(map.kind, 'mindmap');
    assert.equal(map.topic, 'Photosynthesis');

    const openMap = routeCommand('Open mind map', { now });
    assert.equal(openMap.kind, 'navigate');
    assert.equal(openMap.path, '/study/mindmap');

    const ask = routeCommand('Why do I forget things when I am stressed?', { now });
    assert.equal(ask.kind, 'ask');
    assert.equal(routeCommand('   '), null);
});
