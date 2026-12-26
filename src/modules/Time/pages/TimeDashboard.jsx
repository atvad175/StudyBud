import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { CalendarClock, CalendarDays, CheckCircle2, ChevronRight, ListTodo } from 'lucide-react';
import styles from '../TimeShared.module.css';
import { useTime } from '../../../context/useTime';
import { useToast } from '../../../context/useToast';
import { formatDuration, getDurationMinutes, toDateKey } from '../calendarUtils';

const getTaskDueValue = (task) => {
    const raw = task?.due_date || task?.due_at || task?.deadline;
    if (!raw) return null;
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const [year, month, day] = raw.split('-').map(Number);
        return new Date(year, month - 1, day, 23, 59, 59, 999);
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const getTaskDeadlineLabel = (task, now = new Date()) => {
    const due = getTaskDueValue(task);
    if (!due) return 'No deadline';
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const dueDay = new Date(due);
    dueDay.setHours(0, 0, 0, 0);
    const days = Math.round((dueDay.getTime() - today.getTime()) / 86400000);
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `Due in ${days} days`;
};

const getTaskPriorityScore = (task, now = new Date()) => {
    const due = getTaskDueValue(task);
    let score = 0;
    if (due) {
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        const dueDay = new Date(due);
        dueDay.setHours(0, 0, 0, 0);
        const days = Math.round((dueDay.getTime() - today.getTime()) / 86400000);
        score += days < 0 ? 100 : days === 0 ? 80 : days === 1 ? 65 : days <= 3 ? 45 : days <= 7 ? 25 : 5;
    }
    return score + (Number(task?.time_estimate) || 0) / 1000;
};

const TimeDashboard = () => {
    const { tasks, blocks = [], updateTask } = useTime();
    const { toast } = useToast();
    const [savingTaskId, setSavingTaskId] = useState(null);

    const markTaskDone = async (task) => {
        if (savingTaskId !== null) return;
        setSavingTaskId(task.id);
        try {
            await updateTask(task.id, { status: 'Executed' });
            toast.success('Completed: ' + task.title);
        } catch (error) {
            toast.error(error?.message || 'Task could not be updated. Please try again.');
        } finally {
            setSavingTaskId(null);
        }
    };

    const todayKey = toDateKey(new Date());
    const todayBlocks = blocks.filter(block => block.date === todayKey);
    const plannedMinutesToday = todayBlocks.reduce(
        (sum, block) => sum + getDurationMinutes(block.start, block.end),
        0
    );

    const planned = tasks.filter(t => t.status === 'Planned');
    const executed = tasks.filter(t => t.status === 'Executed');
    const reflected = tasks.filter(t => t.status === 'Reflected');
    const completedTasks = executed.length + reflected.length;
    const topTasks = [...planned]
        .sort((a, b) => getTaskPriorityScore(b) - getTaskPriorityScore(a))
        .slice(0, 3);

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <div>
                    <span className={styles.breadcrumb}>Time</span>
                    <h1>Plan your day</h1>
                    <p style={{ marginTop: '0.4rem', color: 'var(--ink-2)', lineHeight: 1.55 }}>
                        Keep a short task list. Then give the important ones a time block on your calendar.
                    </p>
                </div>
                <NavLink
                    to="calendar"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 0.9rem', borderRadius: 10, border: '1px solid #E1DCD3', background: '#fff', color: 'var(--ink)', fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap' }}
                >
                    <CalendarDays size={16} aria-hidden="true" />
                    Open calendar
                    <ChevronRight size={15} aria-hidden="true" />
                </NavLink>
            </header>

            <div className={styles.statGrid}>
                <div className={styles.metricCard}>
                    <span className={styles.metricLabel}>To do</span>
                    <span className={styles.metricValue}>{planned.length}</span>
                </div>
                <div className={styles.metricCard}>
                    <span className={styles.metricLabel}>Done</span>
                    <span className={styles.metricValue}>{completedTasks}</span>
                </div>
                <div className={styles.metricCard}>
                    <span className={styles.metricLabel}>Blocks today</span>
                    <span className={styles.metricValue}>{todayBlocks.length}</span>
                </div>
                <div className={styles.metricCard}>
                    <span className={styles.metricLabel}>Planned today</span>
                    <span className={styles.metricValue}>{plannedMinutesToday > 0 ? formatDuration(plannedMinutesToday) : '0m'}</span>
                </div>
            </div>

            <section className="app-glass" style={{ padding: '1.25rem', borderRadius: 14, marginBottom: '2rem' }} aria-labelledby="next-tasks-title">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
                    <h2 id="next-tasks-title" style={{ fontSize: '1.15rem', fontFamily: 'var(--font-display)', color: 'var(--ink)' }}>Up next</h2>
                    <NavLink to="tasks" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>
                        Open task list <ChevronRight size={15} aria-hidden="true" />
                    </NavLink>
                </div>

                {topTasks.length === 0 ? (
                    <p style={{ color: 'var(--ink-2)', fontSize: '0.9rem', lineHeight: 1.55 }}>
                        No tasks yet. Add one and it will show up here.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {topTasks.map(task => {
                            const deadlineLabel = getTaskDeadlineLabel(task);
                            const isOverdue = deadlineLabel === 'Overdue';
                            return (
                                <div key={task.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', padding: '0.7rem 0.8rem', borderRadius: 10, border: '1px solid #EEEBE4', background: '#FDFCFA' }}>
                                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                        <strong style={{ fontSize: '0.92rem', color: 'var(--ink)', overflowWrap: 'anywhere' }}>{task.title}</strong>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--ink-2)' }}>
                                            {task.time_estimate ? `${task.time_estimate} min` : 'No time set'}
                                            {task.cognitive_type ? ` · ${task.cognitive_type}` : ''}
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: isOverdue ? '#A83A22' : 'var(--ink-3)' }}>
                                                <CalendarClock size={13} aria-hidden="true" /> {deadlineLabel}
                                            </span>
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => markTaskDone(task)}
                                        disabled={savingTaskId !== null}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.4rem 0.7rem', borderRadius: 8, border: '1px solid #E4DFD5', background: '#fff', color: 'var(--ink)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                                    >
                                        <CheckCircle2 size={14} aria-hidden="true" />
                                        {savingTaskId === task.id ? 'Saving…' : 'Done'}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <h2 style={{ margin: '0 0 0.75rem', fontFamily: 'var(--font-display)', fontSize: '1.15rem', color: 'var(--ink)' }}>Tools</h2>
            <div className={styles.grid}>
                <NavLink to="calendar" className={styles.card}>
                    <div className={styles.iconBox}><CalendarDays size={22} aria-hidden="true" /></div>
                    <h2>Calendar</h2>
                    <p>Plan your day in time blocks, hour by hour.</p>
                </NavLink>
                <NavLink to="tasks" className={styles.card}>
                    <div className={styles.iconBox}><ListTodo size={22} aria-hidden="true" /></div>
                    <h2>Task list</h2>
                    <p>Add tasks and mark them done.</p>
                </NavLink>
                <NavLink to="weekly" className={styles.card}>
                    <div className={styles.iconBox}><CalendarClock size={22} aria-hidden="true" /></div>
                    <h2>Weekly review</h2>
                    <p>Four short questions about your week.</p>
                </NavLink>
            </div>
        </div>
    );
};

export default TimeDashboard;
