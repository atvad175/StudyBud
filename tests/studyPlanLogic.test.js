import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStudyPlanPrompt, nearestAllowedMinutes, normalizeStudyPlan, parseDateKey, sanitizeLearnerProfile } from '../api/studyPlanLogic.js';

test('normalizes an AI study plan with dates, focus, technique, and minutes', () => {
    const plan = normalizeStudyPlan({
        title: 'Maths exam sprint',
        strategy: 'Practice one weak topic each day and rest before the test.',
        blocks: [
            { dayOffset: 0, subject: 'Maths', focus: 'Solve 5 quadratic equation problems', technique: 'Practice Problems', minutes: 27 },
            { dayOffset: 1, subject: 'Maths', focus: 'Review mistakes from today', technique: 'Active Recall', minutes: 20 },
        ],
    }, { subject: 'Maths', examDate: '2026-12-31', today: '2026-12-27' });

    assert.equal(plan.title, 'Maths exam sprint');
    assert.equal(plan.source, 'ai');
    assert.equal(plan.blocks.length, 2);
    assert.equal(plan.blocks[0].dateKey, '2026-12-27');
    assert.equal(plan.blocks[1].dateKey, '2026-12-28');
    assert.equal(plan.blocks[0].minutes, 25);
    assert.equal(plan.blocks[0].focus, 'Solve 5 quadratic equation problems');
    assert.equal(plan.blocks[0].technique, 'Practice Problems');
    assert.equal(plan.blocks[0].done, false);
});

test('keeps blocks before the exam date and at most two per day', () => {
    const plan = normalizeStudyPlan({
        title: 'Science plan',
        blocks: [
            { dayOffset: 0, focus: 'A', minutes: 25 },
            { dayOffset: 0, focus: 'B', minutes: 25 },
            { dayOffset: 0, focus: 'C', minutes: 25 },
            { dayOffset: 5, focus: 'Too late', minutes: 25 },
        ],
    }, { subject: 'Science', examDate: '2026-12-29', today: '2026-12-27' });

    const dates = plan.blocks.map(block => block.dateKey);
    assert.deepEqual(dates, ['2026-12-27', '2026-12-27', '2026-12-28', '2026-12-28']);
    assert.ok(plan.blocks.every(block => block.dateKey < '2026-12-29'));
});

test('handles no exam date and an exam on the same day', () => {
    const openPlan = normalizeStudyPlan({
        title: 'Open plan',
        blocks: [{ dayOffset: 9, focus: 'Cells', minutes: 30 }],
    }, { subject: 'Biology', today: '2026-12-27' });
    assert.equal(openPlan.blocks[0].dateKey, '2026-12-29');
    assert.equal(openPlan.examDate, '');

    const todayExam = normalizeStudyPlan({
        title: 'Today plan',
        blocks: [{ dayOffset: 4, focus: 'Quick recall', minutes: 15 }],
    }, { subject: 'History', examDate: '2026-12-27', today: '2026-12-27' });
    assert.equal(todayExam.blocks[0].dateKey, '2026-12-27');
});

test('rejects empty or invalid AI plan output', () => {
    assert.throws(() => normalizeStudyPlan({}, { subject: 'Maths', today: '2026-12-27' }), /study blocks/i);
    assert.throws(() => normalizeStudyPlan('nope', { subject: 'Maths', today: '2026-12-27' }), /right shape/i);
});

test('prompt includes subject, dates, session length, and learner profile', () => {
    const prompt = buildStudyPlanPrompt({
        subject: 'Physics',
        examDate: '2027-01-10',
        today: '2026-12-27',
        minutesPerSession: 30,
        profile: { role: 'Working professional', goal: 'Learn faster after work', struggles: ['Procrastination'] },
    });
    assert.match(prompt, /Physics/);
    assert.match(prompt, /2027-01-10/);
    assert.match(prompt, /2026-12-27/);
    assert.match(prompt, /30 minutes/);
    assert.match(prompt, /Working professional/);
    assert.match(prompt, /Procrastination/);
});

test('helpers handle profiles, minutes, and date keys', () => {
    assert.deepEqual(sanitizeLearnerProfile({ name: '  Ada  ', role: 42, struggles: ['Focus', 3] }), {
        name: 'Ada', role: '', grade: '', board: '', goal: '', struggles: ['Focus'], topics: [],
    });
    assert.equal(nearestAllowedMinutes(27), 25);
    assert.equal(nearestAllowedMinutes(38), 40);
    assert.equal(nearestAllowedMinutes('bad', 25), 25);
    assert.equal(parseDateKey('2026-12-27').toISOString().slice(0, 10), '2026-12-27');
    assert.equal(parseDateKey('2026-02-31'), null);
    assert.equal(parseDateKey('nope'), null);
});
