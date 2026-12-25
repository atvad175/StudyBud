import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Layers, Brain, Clock, Activity, BookOpen, Sparkles, ArrowRight, CalendarClock, ListTodo, Flame, Zap } from 'lucide-react';
import { useFocus } from '../../../context/useFocus';
import { useStudy } from '../../../context/useStudy';
import { useTime } from '../../../context/useTime';
import { useHabits } from '../../../context/useHabits';
import { summarizeFocusSessions } from '../../Focus/focusStats';
import MomentumCore from '../components/MomentumCore';
import StudyPlanner from '../components/StudyPlanner';
import styles from './MainDashboard.module.css';

const tone = {
    ember: { color: '#E4572E', wash: 'rgba(228, 87, 46, 0.12)', glow: 'rgba(228, 87, 46, 0.22)' },
    cobalt: { color: '#2D5BD0', wash: 'rgba(45, 91, 208, 0.11)', glow: 'rgba(45, 91, 208, 0.2)' },
    cool: { color: '#4C6B7D', wash: 'rgba(76, 107, 125, 0.12)', glow: 'rgba(76, 107, 125, 0.2)' },
    deep: { color: '#B8411F', wash: 'rgba(184, 65, 31, 0.11)', glow: 'rgba(184, 65, 31, 0.2)' },
    indigo: { color: '#2447A6', wash: 'rgba(36, 71, 166, 0.11)', glow: 'rgba(36, 71, 166, 0.2)' },
};

/** Count from zero to the target over a short, eased interval. */
const useCountUp = (target, duration = 900) => {
    const [value, setValue] = useState(0);

    useEffect(() => {
        const end = Number(target) || 0;
        const reduce = typeof window !== 'undefined'
            && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reduce || end <= 0) {
            const jump = requestAnimationFrame(() => setValue(end));
            return () => cancelAnimationFrame(jump);
        }
        let frame = 0;
        const started = performance.now();
        const step = (now) => {
            const progress = Math.min(1, (now - started) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.round(end * eased));
            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target, duration]);

    return value;
};

const MetricTile = ({ icon, value, suffix = '', label, palette, loading, index }) => {
    const counted = useCountUp(typeof value === 'number' ? value : 0);
    const shown = loading ? '—' : typeof value === 'number' ? `${counted}${suffix}` : value;

    return (
        <div
            className={styles.metric}
            style={{ '--tone': palette.color, '--tone-wash': palette.wash, '--i': index }}
        >
            <span className={styles.metricIcon} aria-hidden="true">{React.createElement(icon, { size: 17 })}</span>
            <div>
                <strong>{shown}</strong>
                <span>{label}</span>
            </div>
        </div>
    );
};

const MODULES = [
    {
        title: 'Small steps',
        name: 'Habits',
        path: '/habits',
        icon: Layers,
        palette: tone.ember,
        desc: 'Small steps you repeat until they feel easy.',
    },
    {
        title: 'Deep work',
        name: 'Focus',
        path: '/focus',
        icon: Brain,
        palette: tone.cobalt,
        desc: 'Timers and rooms to help you stay on task.',
    },
    {
        title: 'Plan your day',
        name: 'Time',
        path: '/time',
        icon: Clock,
        palette: tone.cool,
        desc: 'Tasks and reviews that match your energy.',
    },
    {
        title: 'Calm and clear',
        name: 'Mind',
        path: '/mind',
        icon: Activity,
        palette: tone.deep,
        desc: 'Notes and calm tools when studying feels heavy.',
    },
    {
        title: 'Learn and recall',
        name: 'Study',
        path: '/study',
        icon: BookOpen,
        palette: tone.indigo,
        desc: 'Flashcards, exams, and your courses in one place.',
    },
];

const MainDashboard = () => {
    const [name] = useState(() => {
        const storedName = localStorage.getItem('studybud_username') || 'Student';
        const firstName = storedName.split(' ')[0];
        return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
    });
    const [welcomeMsg] = useState(() =>
        localStorage.getItem('studybud_first_visit') === 'true' ? 'Welcome' : 'Welcome back'
    );

    const { sessions: focusSessions = [], isActive, isPaused, timeLeft, formatTime, loading: focusLoading = false } = useFocus();
    const { assignments = [], reviews = [], loading: studyLoading = false } = useStudy();
    const { tasks = [], loading: timeLoading = false } = useTime();
    const { atoms = [], getTodayLog, loading: habitsLoading = false } = useHabits();
    const [currentTime] = useState(() => new Date());

    const focusToday = summarizeFocusSessions(focusSessions);
    const todayLogs = typeof getTodayLog === 'function' ? getTodayLog() : {};
    const completedHabits = Object.values(todayLogs || {}).filter(log => log?.status === 'completed' || log?.completed).length;
    const openAssignments = assignments.filter(item => String(item?.status || '').toLowerCase() !== 'completed');
    const plannedTasks = tasks.filter(task => task?.status === 'Planned');
    const dueReviewCount = reviews.filter(review => {
        const reviewDate = review?.next_review_date ? new Date(review.next_review_date) : null;
        return reviewDate && !Number.isNaN(reviewDate.getTime()) && reviewDate.getTime() <= currentTime.getTime();
    }).length;
    const overviewLoading = focusLoading || studyLoading || timeLoading || habitsLoading;

    const nextAction = isActive
        ? { label: 'Continue your active focus session', detail: `${isPaused ? 'Paused' : 'In progress'} · ${formatTime(timeLeft)} remaining`, path: '/focus/active', icon: Clock }
        : dueReviewCount > 0
            ? { label: `Review ${dueReviewCount} due topic${dueReviewCount === 1 ? '' : 's'}`, detail: 'Short retrieval practice beats leaving reviews to pile up.', path: '/study/flashcards', icon: CalendarClock }
            : plannedTasks.length > 0
                ? { label: 'Choose your next planned task', detail: `${plannedTasks.length} task${plannedTasks.length === 1 ? '' : 's'} in your Time queue.`, path: '/time/tasks', icon: ListTodo }
                : openAssignments.length > 0
                    ? { label: 'Break down your next assignment', detail: 'Turn the next piece of schoolwork into clear steps.', path: '/study/assignments', icon: BookOpen }
                    : { label: 'Start a short revision session', detail: 'Choose a subject and practise retrieval.', path: '/study', icon: BookOpen };
    const NextIcon = nextAction.icon;

    useEffect(() => {
        if (localStorage.getItem('studybud_first_visit') === 'true') {
            localStorage.removeItem('studybud_first_visit');
        }
    }, []);

    const handleSpotlight = (event) => {
        const el = event.currentTarget;
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${((event.clientX - rect.left) / rect.width) * 100}%`);
        el.style.setProperty('--my', `${((event.clientY - rect.top) / rect.height) * 100}%`);
    };

    const greeting = welcomeMsg === 'Welcome' ? 'Welcome' : 'Welcome back';

    return (
        <div className={styles.container}>
            <section className={styles.hero}>
                <div className={styles.heroCopy}>
                    <span className={styles.badge}>
                        <Sparkles size={14} aria-hidden="true" />
                        <span>{greeting}, {name}</span>
                    </span>
                    <h1 className={styles.title}>
                        Your quiet space to <span className={styles.titleAccent}>think clearly.</span>
                    </h1>
                    <p className={styles.tagline}>
                        One calm home for focus, habits, time and study. Pick a room below, or start a short session right now.
                    </p>
                    <div className={styles.heroActions}>
                        <NavLink to={isActive ? '/focus/active' : '/focus/timer'} className={styles.heroPrimary}>
                            <span className={styles.heroActionIcon} aria-hidden="true"><Zap size={17} /></span>
                            <span className={styles.heroActionText}>
                                <strong>{isActive ? 'Continue your session' : 'Start a focus session'}</strong>
                                <small>{isActive ? `${isPaused ? 'Paused' : 'Running'} · ${formatTime(timeLeft)}` : 'Choose one task and get going.'}</small>
                            </span>
                            <ArrowRight size={17} aria-hidden="true" />
                        </NavLink>
                        <NavLink to="/study" className={styles.heroSecondary}>
                            <span className={styles.heroActionIcon} aria-hidden="true"><BookOpen size={17} /></span>
                            <span className={styles.heroActionText}>
                                <strong>Open Study Hub</strong>
                                <small>Revise, practise, or use flashcards.</small>
                            </span>
                            <ArrowRight size={17} aria-hidden="true" />
                        </NavLink>
                    </div>
                </div>

                <MomentumCore minutesToday={focusToday.minutesToday} loading={focusLoading} />
            </section>

            <section className={styles.pulse} aria-labelledby="daily-pulse-title">
                <div className={styles.pulseHeader}>
                    <div>
                        <span className={styles.eyebrow}>Your day at a glance</span>
                        <h2 id="daily-pulse-title">Make today feel manageable.</h2>
                        <p>Your saved progress across Focus, Study, Time and Habits. Nothing here is a grade.</p>
                    </div>
                    <span className={styles.pulseDate}>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                </div>

                <div className={styles.pulseGrid}>
                    <MetricTile icon={Clock} value={focusToday.minutesToday} suffix=" min" label="Focus today" palette={tone.ember} loading={overviewLoading} index={0} />
                    <MetricTile icon={CalendarClock} value={dueReviewCount} label="Reviews due" palette={tone.cobalt} loading={overviewLoading} index={1} />
                    <MetricTile icon={ListTodo} value={plannedTasks.length} label="Planned tasks" palette={tone.cool} loading={overviewLoading} index={2} />
                    <MetricTile icon={Flame} value={`${completedHabits}/${atoms.length}`} label="Habits completed" palette={tone.deep} loading={overviewLoading} index={3} />
                    <MetricTile icon={BookOpen} value={openAssignments.length} label="Open assignments" palette={tone.indigo} loading={overviewLoading} index={4} />
                </div>

                <div className={styles.next}>
                    <div className={styles.nextIcon}><NextIcon size={22} aria-hidden="true" /></div>
                    <div className={styles.nextCopy}>
                        <span>Recommended next step</span>
                        <strong>{nextAction.label}</strong>
                        <p>{overviewLoading ? 'Loading your saved overview…' : nextAction.detail}</p>
                    </div>
                    <NavLink to={nextAction.path} className={styles.nextLink} aria-label={nextAction.label}>
                        Open <ArrowRight size={16} aria-hidden="true" />
                    </NavLink>
                </div>
                <p className={styles.footnote}>Overview uses saved records from this account. Focus totals reflect the latest 50 sessions available in history.</p>
            </section>

            <StudyPlanner />

            <section className={styles.modules} aria-labelledby="modules-heading">
                <div className={styles.sectionHead}>
                    <div>
                        <span className={styles.eyebrow}>Your toolkit</span>
                        <h2 id="modules-heading">Five rooms. One calm system.</h2>
                    </div>
                    <p>Each room is built for a different moment of study. Open one and it picks up where you left off.</p>
                </div>

                <div className={`${styles.grid} app-stagger`}>
                    {MODULES.map((m, index) => (
                        <NavLink
                            key={m.name}
                            to={m.path}
                            className={styles.card}
                            style={{ '--i': index, '--tone': m.palette.color, '--tone-wash': m.palette.wash, '--tone-glow': m.palette.glow }}
                            onMouseMove={handleSpotlight}
                        >
                            <div className={styles.cardHeader}>
                                <div className={styles.iconBox} aria-hidden="true">
                                    <m.icon size={22} />
                                </div>
                                <span className={styles.moduleTitle}>{m.title}</span>
                                <span className={styles.cardIndex}>0{index + 1}</span>
                            </div>
                            <div className={styles.cardBody}>
                                <h3>{m.name}</h3>
                                <p>{m.desc}</p>
                            </div>
                            <div className={styles.cardFooter}>
                                <span>Open {m.name}</span>
                                <ArrowRight size={16} aria-hidden="true" />
                            </div>
                        </NavLink>
                    ))}
                </div>
            </section>

            <footer className={styles.footer}>
                <p>One habit at a time. You’ve got this.</p>
            </footer>
        </div>
    );
};

export default MainDashboard;
