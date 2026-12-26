import React, { useMemo, useState } from 'react';
import { AlertCircle, Calendar, Save } from 'lucide-react';
import { useTime } from '../../../context/useTime';
import { useMind } from '../../../context/useMind';
import { useToast } from '../../../context/useToast';
import { formatDuration, getDurationMinutes, toDateKey } from '../calendarUtils';
import styles from '../TimeShared.module.css';

const QUESTIONS = [
    {
        key: 'wentWell',
        label: 'What went well?',
        placeholder: 'Celebrate your wins, no matter how small…',
        rows: 3,
    },
    {
        key: 'drainedEnergy',
        label: 'What drained your energy?',
        placeholder: 'Name the friction points and energy leaks…',
        rows: 3,
    },
    {
        key: 'doDifferently',
        label: 'What will you do differently?',
        placeholder: 'One or two practical changes for next week…',
        rows: 3,
    },
    {
        key: 'nextIntention',
        label: 'One intention for next week',
        placeholder: 'The single thing that matters most next week…',
        rows: 2,
    },
];

const EMPTY_ANSWERS = {
    wentWell: '',
    drainedEnergy: '',
    doDifferently: '',
    nextIntention: '',
};

const WeeklyReview = () => {
    const { tasks = [], blocks = [] } = useTime();
    const { addLog } = useMind();
    const { toast } = useToast();

    const [answers, setAnswers] = useState(EMPTY_ANSWERS);
    const [isSaving, setIsSaving] = useState(false);

    const week = useMemo(() => {
        const start = new Date();
        const day = start.getDay();
        start.setDate(start.getDate() + (day === 0 ? -6 : 1 - day));
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 7);

        const weekTasks = tasks.filter(task => {
            const created = new Date(task.created_at);
            return !Number.isNaN(created.getTime()) && created >= start && created < end;
        });
        const done = weekTasks.filter(task => task.status === 'Executed' || task.status === 'Reflected').length;

        const startKey = toDateKey(start);
        const endKey = toDateKey(end);
        const weekBlocks = blocks.filter(block => block.date >= startKey && block.date < endKey);
        const plannedMinutes = weekBlocks.reduce(
            (sum, block) => sum + getDurationMinutes(block.start, block.end),
            0
        );

        return {
            done,
            total: weekTasks.length,
            blocks: weekBlocks.length,
            plannedMinutes,
            isSunday: new Date().getDay() === 0,
        };
    }, [tasks, blocks]);

    const isReady = QUESTIONS.every(question => answers[question.key].trim().length > 0);

    const handleSave = async () => {
        if (isSaving || !isReady) return;
        setIsSaving(true);
        try {
            await addLog({
                type: 'weekly',
                content: {
                    tasksCompleted: week.done,
                    tasksTotal: week.total,
                    blocksPlanned: week.blocks,
                    plannedMinutes: week.plannedMinutes,
                    wentWell: answers.wentWell.trim(),
                    drainedEnergy: answers.drainedEnergy.trim(),
                    doDifferently: answers.doDifferently.trim(),
                    nextIntention: answers.nextIntention.trim(),
                },
                tags: ['weekly_review', 'planning'],
            });

            toast.success('Weekly review saved to your account.');
            setAnswers(EMPTY_ANSWERS);
        } catch (error) {
            console.error('Unable to save weekly review:', error?.code || 'unknown');
            toast.error(error?.message || 'Your weekly review could not be saved. Your answers are still here; please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <div>
                    <span className={styles.breadcrumb}>Time / Weekly review</span>
                    <h1>Weekly review</h1>
                    <p style={{ marginTop: '0.4rem', color: 'var(--ink-2)', lineHeight: 1.55, maxWidth: 560 }}>
                        A short look back at your week. Write it down, then pick one thing to do better.
                    </p>
                </div>
            </header>

            {week.isSunday && (
                <div
                    role="status"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.8rem 1rem', marginBottom: '1.25rem', borderRadius: 12, border: '1px solid #EFE2C6', background: '#FBF4E6', color: '#7A5A1B', fontSize: '0.88rem', fontWeight: 600 }}
                >
                    <AlertCircle size={18} aria-hidden="true" />
                    It is Sunday. A good day for your weekly review.
                </div>
            )}

            <div className="app-split app-split--side">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {QUESTIONS.map(question => (
                        <label key={question.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                            <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.02rem', fontWeight: 600, color: 'var(--ink)' }}>
                                {question.label}
                            </span>
                            <textarea
                                value={answers[question.key]}
                                onChange={(event) => setAnswers(previous => ({ ...previous, [question.key]: event.target.value }))}
                                placeholder={question.placeholder}
                                rows={question.rows}
                                style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: 12, border: '1px solid #E2DCD2', background: '#FCFBF8', fontSize: '0.9rem', lineHeight: 1.55, resize: 'vertical', fontFamily: 'inherit', color: 'var(--ink)', outline: 'none' }}
                            />
                        </label>
                    ))}

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving || !isReady}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', alignSelf: 'flex-start', padding: '0.68rem 1.1rem', borderRadius: 10, border: 'none', background: '#2C2A27', color: '#fff', fontSize: '0.86rem', fontWeight: 600, cursor: isSaving || !isReady ? 'not-allowed' : 'pointer', opacity: isSaving || !isReady ? 0.45 : 1 }}
                    >
                        <Save size={16} aria-hidden="true" />
                        {isSaving ? 'Saving review…' : 'Save review'}
                    </button>
                    {!isReady && (
                        <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--ink-3)', lineHeight: 1.5 }}>
                            Answer all four questions to save the review.
                        </p>
                    )}
                </div>

                <aside className="app-glass" style={{ padding: '1.15rem', borderRadius: 14, position: 'sticky', top: '1.5rem' }} aria-label="This week at a glance">
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: '0 0 0.9rem', fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 600, color: 'var(--ink)' }}>
                        <Calendar size={17} aria-hidden="true" /> This week
                    </h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '0.55rem', borderBottom: '1px solid #EEEBE4' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Tasks done</span>
                            <strong style={{ fontSize: '0.95rem', color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{week.done} / {week.total}</strong>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '0.55rem', borderBottom: '1px solid #EEEBE4' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Time blocks planned</span>
                            <strong style={{ fontSize: '0.95rem', color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{week.blocks}</strong>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Planned time</span>
                            <strong style={{ fontSize: '0.95rem', color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{formatDuration(week.plannedMinutes)}</strong>
                        </div>
                    </div>
                    <p style={{ margin: '0.85rem 0 0', fontSize: '0.75rem', lineHeight: 1.55, color: 'var(--ink-3)' }}>
                        Saved reviews appear in your Mind timeline.
                    </p>
                </aside>
            </div>
        </div>
    );
};

export default WeeklyReview;
