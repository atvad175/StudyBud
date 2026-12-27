import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Check, Clock, Loader2, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useFocus } from '../../../context/useFocus';
import { useToast } from '../../../context/useToast';
import { getLocalDateKey } from '../../../utils/localDateKey';
import { generateStudyPlan } from '../../../services/aiService';
import {
    loadPlan,
    planProgress,
    rebalancePlan,
    savePlan,
    toggleBlockDone,
} from '../../Focus/studyPlan';
import styles from './StudyPlanner.module.css';

const activeUserId = () => localStorage.getItem('studybud_active_user_id') || 'guest';

const readStoredList = (key) => {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string').slice(0, 8) : [];
    } catch {
        return [];
    }
};

const getStudentProfile = () => ({
    name: localStorage.getItem('studybud_username') || '',
    role: localStorage.getItem('studybud_role') || '',
    grade: localStorage.getItem('studybud_grade') || '',
    board: localStorage.getItem('studybud_board') || '',
    goal: localStorage.getItem('studybud_intention') || '',
    struggles: readStoredList('studybud_struggles'),
    topics: readStoredList('studybud_fav_subjects'),
});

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
    const [isPlanning, setIsPlanning] = useState(false);
    const [planError, setPlanError] = useState('');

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

    const handleCreate = async (event) => {
        event.preventDefault();
        if (isPlanning) return;
        setIsPlanning(true);
        setPlanError('');
        try {
            const userId = activeUserId();
            const nextPlan = await generateStudyPlan({
                subject: subject.trim() || 'Study',
                examDate,
                today: getLocalDateKey(new Date()),
                minutesPerSession: 25,
                profile: getStudentProfile(),
            });
            savePlan(userId, nextPlan);
            setPlan(nextPlan);
            setSubject('');
            setExamDate('');
            toast.success(`Bud made your plan: ${nextPlan.blocks.length} focused blocks.`);
        } catch (error) {
            const message = error?.message || 'Bud could not make your plan right now. Please try again.';
            setPlanError(message);
            toast.error(message);
        } finally {
            setIsPlanning(false);
        }
    };

    const handleStartNew = () => {
        savePlan(activeUserId(), null);
        setPlan(null);
        setPlanError('');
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
                    <span className={styles.eyebrow}><Sparkles size={13} aria-hidden="true" /> Bud plans it with AI</span>
                    <h2 id="planner-title">
                        {plan ? (plan.title || `${plan.subject} plan`) : 'Got a test coming? Let Bud make a plan.'}
                    </h2>
                    <p>
                        {plan
                            ? (plan.strategy || 'Small 25-minute blocks. Missed one? We move it forward for you. No guilt.')
                            : 'Type a subject and a test date. Bud builds a personal plan with focused topics, study techniques, and 25-minute blocks.'}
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
                            disabled={isPlanning}
                        />
                    </label>
                    <label className={styles.field}>
                        <span>When is your test? (optional)</span>
                        <input
                            type="date"
                            value={examDate}
                            onChange={(event) => setExamDate(event.target.value)}
                            disabled={isPlanning}
                        />
                    </label>
                    <button type="submit" className={styles.planBtn} disabled={isPlanning}>
                        {isPlanning
                            ? <Loader2 size={16} className={styles.spin} aria-hidden="true" />
                            : <CalendarClock size={16} aria-hidden="true" />}
                        {isPlanning ? 'Bud is planning…' : 'Plan with AI'}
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
                                {block.focus && <p className={styles.blockFocus}>{block.focus}</p>}
                                {block.technique && <span className={styles.blockTechnique}>{block.technique}</span>}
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

            {!plan && isPlanning && (
                <div className={styles.loading} role="status">
                    <Loader2 size={15} className={styles.spin} aria-hidden="true" />
                    <span>Bud is reading your goal and building a plan…</span>
                </div>
            )}
            {!plan && planError && <p className={styles.error} role="alert">{planError}</p>}

            <p className={styles.tip}>
                Shortcut: press <kbd>⌘K</kbd> or <kbd>/</kbd> and type “Plan my session for Maths on Friday”.
            </p>
        </section>
    );
};

export default StudyPlanner;
