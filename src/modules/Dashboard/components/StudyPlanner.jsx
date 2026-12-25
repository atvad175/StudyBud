import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Check, Clock, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useFocus } from '../../../context/useFocus';
import { useToast } from '../../../context/useToast';
import { getLocalDateKey } from '../../../utils/localDateKey';
import {
    buildStudyBlocks,
    loadPlan,
    planProgress,
    rebalancePlan,
    savePlan,
    toggleBlockDone,
} from '../../Focus/studyPlan';
import styles from './StudyPlanner.module.css';

const activeUserId = () => localStorage.getItem('studybud_active_user_id') || 'guest';

const parseKey = (key) => {
    const [year, month, day] = String(key).split('-').map(Number);
    return new Date(year, month - 1, day);
};

const formatDay = (dateKey, todayKey) => {
    if (dateKey === todayKey) return 'Today';
    const date = parseKey(dateKey);
    if (Number.isNaN(date.getTime())) return dateKey;
    return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const StudyPlanner = () => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const { isActive, startSession } = useFocus();
    const [plan, setPlan] = useState(null);
    const [subject, setSubject] = useState('');
    const [examDate, setExamDate] = useState('');

    useEffect(() => {
        const sync = () => {
            const userId = activeUserId();
            const stored = loadPlan(userId);
            if (!stored) {
                setPlan(null);
                return;
            }
            const rebalanced = rebalancePlan(stored, new Date());
            if (rebalanced !== stored) savePlan(userId, rebalanced);
            setPlan(rebalanced);
        };
        // Run after the first paint and refresh when the quick bar makes a plan.
        const timer = window.setTimeout(sync, 0);
        window.addEventListener('studybud-plan-updated', sync);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('studybud-plan-updated', sync);
        };
    }, []);

    const todayKey = getLocalDateKey(new Date());
    const progress = planProgress(plan);

    const handleCreate = (event) => {
        event.preventDefault();
        const userId = activeUserId();
        const nextPlan = buildStudyBlocks({ subject: subject.trim() || 'Study', examDate });
        savePlan(userId, nextPlan);
        setPlan(nextPlan);
        setSubject('');
        setExamDate('');
        toast.success(`Plan ready: ${nextPlan.blocks.length} blocks of 25 minutes.`);
    };

    const handleStartNew = () => {
        savePlan(activeUserId(), null);
        setPlan(null);
    };

    const handleToggleDone = (blockId) => {
        if (!plan) return;
        const nextPlan = toggleBlockDone(plan, blockId);
        savePlan(activeUserId(), nextPlan);
        setPlan(nextPlan);
    };

    const handleStart = (block) => {
        if (isActive) {
            toast.info('You already have a focus session running.');
            navigate('/focus/active');
            return;
        }
        const started = startSession({ minutes: block.minutes, category: block.subject, mode: 'TIMER' });
        if (started) {
            toast.success(`${block.minutes} minutes of ${block.subject} started.`);
            navigate('/focus/active');
        } else {
            toast.error('Save or stop your last session first. Opening the timer.');
            navigate('/focus/timer');
        }
    };

    return (
        <section className={`${styles.wrap} app-glass`} aria-labelledby="planner-title">
            <div className={styles.head}>
                <div>
                    <span className={styles.eyebrow}><Sparkles size={13} aria-hidden="true" /> Plan my session</span>
                    <h2 id="planner-title">
                        {plan ? `${plan.subject} plan` : 'Got a test coming? Make a tiny plan.'}
                    </h2>
                    <p>
                        {plan
                            ? 'Small 25-minute blocks. Missed one? We move it forward for you. No guilt.'
                            : 'Type a subject and a test date, or leave the date blank. We split it into 2 or 3 small blocks of 25 minutes.'}
                    </p>
                </div>
                {plan && (
                    <button type="button" className={styles.newBtn} onClick={handleStartNew}>
                        <RotateCcw size={14} aria-hidden="true" /> New plan
                    </button>
                )}
            </div>

            {!plan ? (
                <form className={styles.form} onSubmit={handleCreate}>
                    <label className={styles.field}>
                        <span>What are you studying?</span>
                        <input
                            type="text"
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                            placeholder="e.g. Maths"
                            maxLength={60}
                        />
                    </label>
                    <label className={styles.field}>
                        <span>When is your test? (optional)</span>
                        <input
                            type="date"
                            value={examDate}
                            onChange={(event) => setExamDate(event.target.value)}
                        />
                    </label>
                    <button type="submit" className={styles.planBtn}>
                        <CalendarClock size={16} aria-hidden="true" /> Plan my session
                    </button>
                </form>
            ) : (
                <>
                    <div className={styles.blocks}>
                        {plan.blocks.map(block => (
                            <div key={block.id} className={`${styles.block} ${block.done ? styles.blockDone : ''}`}>
                                <div className={styles.blockTop}>
                                    <span className={styles.blockDay}>
                                        {formatDay(block.dateKey, todayKey)}
                                        {block.moved && !block.done ? ' · moved' : ''}
                                    </span>
                                    <span className={styles.blockTime}><Clock size={13} aria-hidden="true" /> {block.minutes} min</span>
                                </div>
                                <strong className={styles.blockSubject}>{block.subject}</strong>
                                <div className={styles.blockActions}>
                                    {block.done ? (
                                        <button type="button" className={styles.undoneBtn} onClick={() => handleToggleDone(block.id)}>
                                            <RotateCcw size={13} aria-hidden="true" /> Done — undo
                                        </button>
                                    ) : (
                                        <>
                                            <button type="button" className={styles.startBtn} onClick={() => handleStart(block)}>
                                                <Play size={14} aria-hidden="true" /> Start
                                            </button>
                                            <button type="button" className={styles.doneBtn} onClick={() => handleToggleDone(block.id)}>
                                                <Check size={14} aria-hidden="true" /> Done
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                    {plan.movedCount > 0 && (
                        <p className={styles.kindNote}>We moved a missed block forward for you. Keep going. No guilt.</p>
                    )}
                    <p className={styles.progress}>
                        {progress.done} of {progress.total} blocks done. One 25-minute block is enough to count.
                    </p>
                </>
            )}

            <p className={styles.tip}>
                Shortcut: press <kbd>⌘K</kbd> or <kbd>/</kbd> and type “Plan my session for Maths on Friday”.
            </p>
        </section>
    );
};

export default StudyPlanner;
