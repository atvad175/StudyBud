import React, { useState } from 'react';
import { useTime } from '../../../context/useTime';
import { useToast } from '../../../context/useToast';
import { Plus, Trash2 } from 'lucide-react';

const TYPES = ['Study', 'Homework', 'Revision', 'Project', 'Reading', 'Other'];
const DURATIONS = [15, 25, 45, 60, 90, 120];

const chipStyle = (active) => ({
    padding: '0.4rem 0.7rem',
    borderRadius: 8,
    border: `1px solid ${active ? '#16181B' : '#E4DFD5'}`,
    background: active ? '#16181B' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#55524C',
    cursor: 'pointer',
    fontSize: '0.84rem',
    fontWeight: 500,
    fontFamily: 'inherit',
});

const TaskIntelligence = () => {
    const { tasks, createTask, deleteTask } = useTime();
    const { toast } = useToast();
    const [deletingTaskId, setDeletingTaskId] = useState(null);
    const [title, setTitle] = useState('');
    const [minutes, setMinutes] = useState(25);
    const [kind, setKind] = useState('Study');
    const [isSaving, setIsSaving] = useState(false);

    const plannedTasks = tasks.filter(t => t.status === 'Planned');

    const handleDeleteTask = async (task) => {
        if (deletingTaskId !== null) return;
        if (!window.confirm('Delete "' + task.title + '"? This cannot be undone.')) return;
        setDeletingTaskId(task.id);
        try {
            await deleteTask(task.id);
            toast.success('Task deleted.');
        } catch (error) {
            toast.error(error?.message || 'The task could not be deleted. Please try again.');
        } finally {
            setDeletingTaskId(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const cleanTitle = title.trim();
        if (!cleanTitle || isSaving) return;

        setIsSaving(true);
        try {
            await createTask({
                title: cleanTitle.slice(0, 180),
                cognitive_type: kind,
                difficulty: 'Medium',
                emotional_friction: 'Low',
                time_estimate: minutes,
            });
            setTitle('');
            toast.success('Task saved.');
        } catch (error) {
            toast.error(error?.message || 'Task could not be saved. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="page-container" style={{ maxWidth: 1000, margin: '0 auto' }}>
            <header style={{ marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-3)' }}>Time / Task list</span>
                <h1 style={{ marginTop: '0.3rem' }}>Task list</h1>
                <p style={{ marginTop: '0.4rem', color: 'var(--ink-2)', lineHeight: 1.55, maxWidth: 600 }}>
                    Type a task, pick how long it will take, and add it. That is all you need.
                </p>
            </header>

            <div className="app-split--form">
                <form className="app-glass" onSubmit={handleSubmit} style={{ padding: '1.25rem', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontFamily: 'var(--font-display)', color: 'var(--ink)' }}>Add a task</h2>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--ink-2)' }}>What needs to be done?</span>
                        <input
                            required
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            maxLength={180}
                            placeholder="e.g. Finish maths worksheet"
                            style={{ width: '100%', padding: '0.65rem 0.75rem' }}
                        />
                    </label>

                    <div>
                        <span style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.82rem', fontWeight: 500, color: 'var(--ink-2)' }}>How long?</span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            {DURATIONS.map(value => (
                                <button key={value} type="button" onClick={() => setMinutes(value)} style={chipStyle(minutes === value)}>
                                    {value} min
                                </button>
                            ))}
                        </div>
                    </div>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--ink-2)' }}>Type of work (optional)</span>
                        <select value={kind} onChange={e => setKind(e.target.value)} style={{ width: '100%', padding: '0.6rem 0.7rem' }}>
                            {TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                        </select>
                    </label>

                    <button
                        type="submit"
                        disabled={isSaving || !title.trim()}
                        style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                            padding: '0.65rem 1rem', borderRadius: 9, border: 'none', background: 'var(--ink)',
                            color: '#fff', fontWeight: 600, fontSize: '0.9rem', cursor: isSaving ? 'wait' : 'pointer',
                            opacity: isSaving || !title.trim() ? 0.5 : 1,
                        }}
                    >
                        <Plus size={17} aria-hidden="true" /> {isSaving ? 'Saving…' : 'Add task'}
                    </button>
                </form>

                <div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', color: 'var(--ink)', marginBottom: '0.75rem' }}>
                        To do ({plannedTasks.length})
                    </h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {plannedTasks.map(task => (
                            <div key={task.id} className="app-glass" style={{ padding: '0.85rem 0.95rem', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                                <div style={{ minWidth: 0 }}>
                                    <strong style={{ display: 'block', fontSize: '0.94rem', color: 'var(--ink)', lineHeight: 1.4, overflowWrap: 'anywhere' }}>{task.title}</strong>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-3)' }}>
                                        {task.cognitive_type || 'Task'} · {task.time_estimate || 25} min
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { void handleDeleteTask(task); }}
                                    disabled={deletingTaskId !== null}
                                    aria-label={'Delete ' + task.title}
                                    title="Delete task"
                                    style={{ background: 'none', border: 'none', color: '#A39E95', cursor: deletingTaskId !== null ? 'wait' : 'pointer', padding: '4px', flexShrink: 0 }}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ))}
                        {plannedTasks.length === 0 && (
                            <div className="app-glass" style={{ padding: '2rem 1rem', borderRadius: 12, textAlign: 'center', color: 'var(--ink-3)', fontSize: '0.9rem' }}>
                                No tasks yet. Add one on the left.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TaskIntelligence;
