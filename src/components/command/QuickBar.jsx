import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, X } from 'lucide-react';
import { routeCommand, QUICK_BAR_SUGGESTIONS } from '../../modules/command/intentRouter';
import { useFocus } from '../../context/useFocus';
import { useToast } from '../../context/useToast';
import { savePlan } from '../../modules/Focus/studyPlan';
import { generateStudyPlan } from '../../services/aiService';
import { getLocalDateKey } from '../../utils/localDateKey';
import styles from './QuickBar.module.css';

const KIND_LABEL = {
    focus: 'Focus',
    quiz: 'Quiz',
    mindmap: 'Mind map',
    pack: 'Study pack',
    plan: 'Plan',
    navigate: 'Go to',
    ask: 'Ask Bud',
};

const QuickBar = () => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlighted, setHighlighted] = useState(0);
    const inputRef = useRef(null);
    const navigate = useNavigate();
    const { isActive, startSession } = useFocus();
    const { toast } = useToast();

    const openBar = useCallback(() => {
        setQuery('');
        setHighlighted(0);
        setOpen(true);
        // Focus after paint so the input exists when the panel opens.
        window.setTimeout(() => inputRef.current?.focus(), 40);
    }, []);

    useEffect(() => {
        const handleKey = (event) => {
            const target = event.target;
            const typing = target instanceof HTMLElement && (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable
            );
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (open) setOpen(false);
                else openBar();
                return;
            }
            if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
                event.preventDefault();
                openBar();
                return;
            }
            if (event.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', handleKey);
        window.addEventListener('studybud-open-quickbar', openBar);
        return () => {
            window.removeEventListener('keydown', handleKey);
            window.removeEventListener('studybud-open-quickbar', openBar);
        };
    }, [open, openBar]);

    const preview = useMemo(() => {
        const text = query.trim();
        if (!text) return null;
        const action = routeCommand(text);
        return action ? { ...action, text } : null;
    }, [query]);

    const rows = useMemo(() => {
        if (preview) {
            return [{
                text: preview.text,
                kind: KIND_LABEL[preview.kind] || 'Run',
                label: preview.label,
            }];
        }
        return QUICK_BAR_SUGGESTIONS.map(text => {
            const action = routeCommand(text);
            return {
                text,
                kind: KIND_LABEL[action?.kind] || 'Run',
                label: action?.label || text,
            };
        });
    }, [preview]);

    const makePlanWithAi = async (action) => {
        const userId = localStorage.getItem('studybud_active_user_id') || 'guest';
        const profile = {
            name: localStorage.getItem('studybud_username') || '',
            role: localStorage.getItem('studybud_role') || '',
            grade: localStorage.getItem('studybud_grade') || '',
            board: localStorage.getItem('studybud_board') || '',
            goal: localStorage.getItem('studybud_intention') || '',
        };
        toast.info('Bud is making your study plan…');
        navigate('/');
        try {
            const plan = await generateStudyPlan({
                subject: action.subject,
                examDate: action.examDate,
                today: getLocalDateKey(new Date()),
                minutesPerSession: 25,
                profile,
            });
            savePlan(userId, plan);
            window.dispatchEvent(new CustomEvent('studybud-plan-updated'));
            toast.success(`Bud made your plan: ${plan.blocks.length} focused blocks.`);
        } catch (error) {
            toast.error(error?.message || 'Bud could not make your plan. Open the planner and try again.');
        }
    };

    const run = (text) => {
        const action = routeCommand(text);
        if (!action) return;
        setOpen(false);

        if (action.kind === 'focus') {
            if (isActive) {
                toast.info('You already have a focus session running.');
                navigate('/focus/active');
                return;
            }
            const started = startSession({ minutes: action.minutes, category: action.subject, mode: 'TIMER' });
            if (started) {
                toast.success(`${action.minutes} minutes of ${action.subject} focus started.`);
                navigate('/focus/active');
            } else {
                toast.error('Save or stop your last session first. Opening the timer.');
                navigate('/focus/timer');
            }
            return;
        }

        if (action.kind === 'mindmap') {
            navigate(action.topic ? `/study/mindmap?topic=${encodeURIComponent(action.topic)}&go=1` : '/study/mindmap');
            return;
        }

        if (action.kind === 'quiz') {
            navigate(action.topic ? `/study/pack?topic=${encodeURIComponent(action.topic)}&go=1` : '/study/pack');
            return;
        }

        if (action.kind === 'pack') {
            navigate(action.topic ? `/study/pack?topic=${encodeURIComponent(action.topic)}` : '/study/pack');
            return;
        }

        if (action.kind === 'plan') {
            void makePlanWithAi(action);
            return;
        }

        if (action.kind === 'navigate') {
            navigate(action.path);
            return;
        }

        if (action.kind === 'ask') {
            window.dispatchEvent(new CustomEvent('studybud-ask-bud', { detail: { prompt: action.prompt } }));
            toast.info('Bud is opening with your question.');
        }
    };

    const handleInputKeyDown = (event) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlighted(current => (rows.length ? (current + 1) % rows.length : 0));
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlighted(current => (rows.length ? (current - 1 + rows.length) % rows.length : 0));
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            const chosen = query.trim() ? query.trim() : rows[highlighted]?.text;
            if (chosen) run(chosen);
        }
    };

    if (!open) return null;

    return (
        <div
            className={styles.overlay}
            role="dialog"
            aria-modal="true"
            aria-label="Quick actions"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
            <div className={styles.panel}>
                <div className={styles.inputRow}>
                    <Search size={18} aria-hidden="true" />
                    <input
                        ref={inputRef}
                        className={styles.input}
                        value={query}
                        onChange={(event) => { setQuery(event.target.value); setHighlighted(0); }}
                        onKeyDown={handleInputKeyDown}
                        placeholder="Type what you want to do… e.g. Quiz me on Photosynthesis"
                        aria-label="Quick action"
                    />
                    <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label="Close quick actions">
                        <X size={16} />
                    </button>
                </div>

                <ul className={styles.list} role="listbox" aria-label="Quick actions">
                    {rows.map((row, index) => (
                        <li key={row.text} role="option" aria-selected={index === highlighted}>
                            <button
                                type="button"
                                className={`${styles.row} ${index === highlighted ? styles.rowActive : ''}`}
                                onMouseEnter={() => setHighlighted(index)}
                                onClick={() => run(row.text)}
                            >
                                <span className={styles.rowKind}>{row.kind}</span>
                                <span className={styles.rowText}>{row.text}</span>
                                <span className={styles.rowLabel}>{row.label}</span>
                                <ArrowRight size={14} aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>

                <div className={styles.foot}>
                    <span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
                    <span><kbd>Enter</kbd> run</span>
                    <span><kbd>Esc</kbd> close</span>
                    <span className={styles.tip}><Sparkles size={12} aria-hidden="true" /> Plain English works</span>
                </div>
            </div>
        </div>
    );
};

export default QuickBar;
