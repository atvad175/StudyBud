import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Layers, Brain, Clock, Activity, BookOpen, ArrowRight, CalendarClock, ListTodo, Flame } from 'lucide-react';
import { useFocus } from '../../../context/useFocus';
import { useStudy } from '../../../context/useStudy';
import { useTime } from '../../../context/useTime';
import { useHabits } from '../../../context/useHabits';
import { summarizeFocusSessions } from '../../Focus/focusStats';
import StudyPlanner from '../components/StudyPlanner';
import styles from './MainDashboard.module.css';

const tone = {
    ember: 'rgba(228, 87, 46, 0.12)',
    cobalt: 'rgba(45, 91, 208, 0.11)',
    cool: 'rgba(76, 107, 125, 0.12)',
    deep: 'rgba(184, 65, 31, 0.11)',
    indigo: 'rgba(36, 71, 166, 0.11)',
};

const MetricTile = ({ icon, value, suffix = '', label, wash, loading }) => {
    const shown = loading ? '—' : typeof value === 'number' ? `${value}${suffix}` : value;
    return (
        <div className={styles.metric}>
            <span className={styles.metricIcon} style={{ background: wash }} aria-hidden="true">
                {React.createElement(icon, { size: 16 })}
            </span>
            <span className={styles.metricText}>
                <strong>{shown}</strong>
                <span>{label}</span>
            </span>
        </div>
    );
};

const MODULES = [
    {
        name: 'Habits',
        path: '/habits',
        icon: Layers,
        wash: tone.ember,
        desc: 'Small steps you repeat each day.',
    },
    {
        name: 'Focus',
        path: '/focus',
        icon: Brain,
        wash: tone.cobalt,
        desc: 'Start a timer and stay on one task.',
    },
    {
        name: 'Time',
        path: '/time',
        icon: Clock,
        wash: tone.cool,
        desc: 'Keep a short task list and plan your week.',
    },
    {
        name: 'Mind',
        path: '/mind',
        icon: Activity,
        wash: tone.deep,
        desc: 'Brain dump, relax, and track wins.',
    },
    {
        name: 'Study',
        path: '/study',
        icon: BookOpen,
        wash: tone.indigo,
        desc: 'Flashcards, mind maps, and practice tests.',
    },
];

const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
};

const MainDashboard = () => {
    const [name] = useState(() => {
        const storedName = localStorage.getItem('studybud_username') || 'Student';
        const firstName = storedName.split(' ')[0];
        return firstName.charAt(0).toUpperCase() + firstName.slice(1);
    });
    const [greeting] = useState(getGreeting);
    const [today] = useState(() => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));
    const [now] = useState(() => Date.now());

    const { sessions: focusSessions = [], isActive, isPaused, timeLeft, formatTime, loading: focusLoading = false } = useFocus();
    const { assignments = [], reviews = [], loading: studyLoading = false } = useStudy();
    const { tasks = [], loading: timeLoading = false } = useTime();
    const { atoms = [], getTodayLog, loading: habitsLoading = false } = useHabits();

    const focusToday = summarizeFocusSessions(focusSessions);
    const todayLogs = typeof getTodayLog === 'function' ? getTodayLog() : {};
    const completedHabits = Object.values(todayLogs || {}).filter(log => log?.status === 'completed' || log?.completed).length;
    const openAssignments = assignments.filter(item => String(item?.status || '').toLowerCase() !== 'completed');
    const plannedTasks = tasks.filter(task => task?.status === 'Planned');
    const dueReviewCount = reviews.filter(review => {
        const reviewDate = review?.next_review_date ? new Date(review.next_review_date) : null;
        return reviewDate && !Number.isNaN(reviewDate.getTime()) && reviewDate.getTime() <= now;
    }).length;
    const overviewLoading = focusLoading || studyLoading || timeLoading || habitsLoading;

    const nextAction = isActive
        ? { label: 'Continue your focus session', detail: `${isPaused ? 'Paused' : 'Running'} · ${formatTime(timeLeft)} left`, path: '/focus/active', icon: Clock }
        : dueReviewCount > 0
            ? { label: `Review ${dueReviewCount} due topic${dueReviewCount === 1 ? '' : 's'}`, detail: 'A short review now keeps it fresh.', path: '/study/flashcards', icon: CalendarClock }
            : plannedTasks.length > 0
                ? { label: 'Pick your next task', detail: `${plannedTasks.length} task${plannedTasks.length === 1 ? '' : 's'} on your list.`, path: '/time/tasks', icon: ListTodo }
                : openAssignments.length > 0
                    ? { label: 'Break down your next assignment', detail: 'Turn the next piece of work into clear steps.', path: '/study/assignments', icon: BookOpen }
                    : { label: 'Make a study pack', detail: 'Paste your notes and get cards in one click.', path: '/study/pack', icon: BookOpen };
    const NextIcon = nextAction.icon;

    useEffect(() => {
        if (localStorage.getItem('studybud_first_visit') === 'true') {
            localStorage.removeItem('studybud_first_visit');
        }
    }, []);

    return (
        <div className={styles.container}>
            <header className={styles.head}>
                <span className={styles.date}>{today}</span>
                <h1>{greeting}, {name}</h1>
                <p>Here is your day. Pick one thing to start.</p>
            </header>

            <section className={styles.today} aria-labelledby="today-title">
                <h2 id="today-title" className={styles.todayTitle}>Today</h2>

                <div className={styles.stats}>
                    <MetricTile icon={Clock} value={focusToday.minutesToday} suffix=" min" label="Focus" wash={tone.ember} loading={overviewLoading} />
                    <MetricTile icon={CalendarClock} value={dueReviewCount} label="Reviews due" wash={tone.cobalt} loading={overviewLoading} />
                    <MetricTile icon={ListTodo} value={plannedTasks.length} label="Open tasks" wash={tone.cool} loading={overviewLoading} />
                    <MetricTile icon={Flame} value={`${completedHabits}/${atoms.length}`} label="Habits done" wash={tone.deep} loading={overviewLoading} />
                    <MetricTile icon={BookOpen} value={openAssignments.length} label="Assignments" wash={tone.indigo} loading={overviewLoading} />
                </div>

                <NavLink to={nextAction.path} className={styles.next}>
                    <span className={styles.nextIcon} aria-hidden="true"><NextIcon size={18} /></span>
                    <span className={styles.nextCopy}>
                        <small>Next step</small>
                        <strong>{nextAction.label}</strong>
                        <span>{overviewLoading ? 'Loading your saved work…' : nextAction.detail}</span>
                    </span>
                    <span className={styles.nextGo}>Open <ArrowRight size={15} aria-hidden="true" /></span>
                </NavLink>
            </section>

            <StudyPlanner />

            <section aria-labelledby="tools-title">
                <h2 id="tools-title" className={styles.sectionTitle}>Your tools</h2>
                <div className={styles.tools}>
                    {MODULES.map(m => (
                        <NavLink key={m.name} to={m.path} className={styles.tool}>
                            <span className={styles.toolIcon} style={{ background: m.wash }} aria-hidden="true">
                                <m.icon size={18} />
                            </span>
                            <span className={styles.toolCopy}>
                                <strong>{m.name}</strong>
                                <span>{m.desc}</span>
                            </span>
                            <ArrowRight size={15} className={styles.toolArrow} aria-hidden="true" />
                        </NavLink>
                    ))}
                </div>
            </section>
        </div>
    );
};

export default MainDashboard;
