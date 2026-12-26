import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2, X } from 'lucide-react';
import { useTime } from '../../../context/useTime';
import { useToast } from '../../../context/useToast';
import {
    BLOCK_CATEGORIES,
    HOUR_HEIGHT,
    addDays,
    addMinutesToTime,
    categoryInfo,
    formatDuration,
    formatHourLabel,
    formatTime12,
    formatTimeRange,
    fromDateKey,
    getDurationMinutes,
    getGridRange,
    getNextDefaultStart,
    getWeekDays,
    isValidDateKey,
    layoutDayBlocks,
    minutesFromTime,
    toDateKey,
} from '../calendarUtils';
import styles from './TimeCalendar.module.css';

const TimeCalendar = () => {
    const { blocks = [], blocksLoading = false, createBlock, updateBlock, deleteBlock } = useTime();
    const { toast } = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [todayKey] = useState(() => toDateKey(new Date()));
    const [now, setNow] = useState(() => new Date());
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [form, setForm] = useState({
        title: '',
        date: todayKey,
        start: '09:00',
        end: '10:00',
        category: 'study',
        notes: '',
    });

    const scrollRef = useRef(null);
    const formCardRef = useRef(null);

    const requestedDate = searchParams.get('date');
    const selectedDateKey = isValidDateKey(requestedDate) ? requestedDate : todayKey;
    const selectedDate = useMemo(() => fromDateKey(selectedDateKey) || new Date(), [selectedDateKey]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(timer);
    }, []);

    const goToDate = useCallback((key) => {
        const safeKey = isValidDateKey(key) ? key : todayKey;
        setSearchParams(previous => {
            const next = new URLSearchParams(previous);
            if (safeKey === todayKey) next.delete('date');
            else next.set('date', safeKey);
            return next;
        }, { replace: true });
        setShowForm(false);
        setEditingId(null);
    }, [setSearchParams, todayKey]);

    const selectDate = (key) => goToDate(key);
    const goToday = () => goToDate(todayKey);
    const goToPrevDay = () => goToDate(toDateKey(addDays(selectedDate, -1)));
    const goToNextDay = () => goToDate(toDateKey(addDays(selectedDate, 1)));

    const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
    const blocksByDate = useMemo(() => {
        const map = new Map();
        for (const block of blocks) {
            if (!block?.date) continue;
            const list = map.get(block.date) || [];
            list.push(block);
            map.set(block.date, list);
        }
        return map;
    }, [blocks]);

    const dayBlocks = useMemo(() => {
        return [...(blocksByDate.get(selectedDateKey) || [])]
            .sort((a, b) => minutesFromTime(a.start) - minutesFromTime(b.start) || minutesFromTime(a.end) - minutesFromTime(b.end));
    }, [blocksByDate, selectedDateKey]);

    const gridRange = useMemo(() => getGridRange(dayBlocks), [dayBlocks]);
    const laidBlocks = useMemo(
        () => layoutDayBlocks(dayBlocks, gridRange.startMinutes, HOUR_HEIGHT),
        [dayBlocks, gridRange.startMinutes]
    );

    const totalMinutes = useMemo(
        () => dayBlocks.reduce((sum, block) => sum + getDurationMinutes(block.start, block.end), 0),
        [dayBlocks]
    );

    // Scroll once per selected day: to the current time for today, or near the
    // first block for another day. Adding a block must not jump the view.
    useEffect(() => {
        const element = scrollRef.current;
        if (!element) return;
        const firstBlock = dayBlocks[0] ? minutesFromTime(dayBlocks[0].start) : null;
        const current = new Date();
        const focusMinutes = selectedDateKey === todayKey
            ? current.getHours() * 60 + current.getMinutes() - 90
            : (firstBlock !== null ? firstBlock - 60 : 8 * 60);
        element.scrollTop = Math.max(0, ((focusMinutes - gridRange.startMinutes) / 60) * HOUR_HEIGHT);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedDateKey]);

    const scrollFormIntoView = () => {
        if (typeof window !== 'undefined' && window.matchMedia('(max-width: 980px)').matches) {
            window.setTimeout(() => formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
        }
    };

    const openNew = (dateKey, startTime) => {
        const safeDate = isValidDateKey(dateKey) ? dateKey : selectedDateKey;
        const start = startTime || (safeDate === todayKey ? getNextDefaultStart(new Date()) : '09:00');
        setForm({
            title: '',
            date: safeDate,
            start,
            end: addMinutesToTime(start, 60),
            category: 'study',
            notes: '',
        });
        setEditingId(null);
        setShowForm(true);
        scrollFormIntoView();
    };

    const openEdit = (block) => {
        setForm({
            title: block.title,
            date: block.date,
            start: block.start,
            end: block.end,
            category: block.category || 'study',
            notes: block.notes || '',
        });
        setEditingId(block.id);
        setShowForm(true);
        scrollFormIntoView();
    };

    const closeForm = () => {
        setShowForm(false);
        setEditingId(null);
    };

    const formDuration = getDurationMinutes(form.start, form.end);
    const overlapsAnotherBlock = showForm && form.start && form.end && form.end > form.start
        ? blocks.some(block => block.id !== editingId
            && block.date === form.date
            && form.start < block.end
            && block.start < form.end)
        : false;

    const handleSave = async (event) => {
        event.preventDefault();
        if (isSaving) return;
        setIsSaving(true);
        try {
            if (editingId) {
                await updateBlock(editingId, { ...form });
                toast.success('Time block updated.');
            } else {
                await createBlock({ ...form });
                toast.success('Time block added.');
            }
            const savedDate = form.date;
            closeForm();
            if (savedDate !== selectedDateKey) goToDate(savedDate);
        } catch (error) {
            toast.error(error?.message || 'The time block could not be saved. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!editingId || isSaving) return;
        if (!window.confirm('Delete this time block?')) return;
        setIsSaving(true);
        try {
            await deleteBlock(editingId);
            toast.success('Time block deleted.');
            closeForm();
        } catch (error) {
            toast.error(error?.message || 'The time block could not be deleted. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const nowTop = selectedDateKey === todayKey && nowMinutes >= gridRange.startMinutes && nowMinutes <= gridRange.endHour * 60
        ? ((nowMinutes - gridRange.startMinutes) / 60) * HOUR_HEIGHT
        : null;

    const selectedLongDate = selectedDate.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
    });
    const monthLabel = selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const dayCountLabel = `${dayBlocks.length} ${dayBlocks.length === 1 ? 'block' : 'blocks'}`;

    return (
        <div className={styles.page}>
            <header className={styles.head}>
                <div className={styles.headCopy}>
                    <span className={styles.breadcrumb}>Time / Calendar</span>
                    <h1>Calendar</h1>
                    <p>Give every hour one job. Add a time block, then protect it.</p>
                </div>
                <div className={styles.headActions}>
                    <button type="button" className={styles.todayBtn} onClick={goToday}>
                        <CalendarDays size={15} aria-hidden="true" />
                        Today
                    </button>
                    <div className={styles.dayNav} role="group" aria-label="Move between days">
                        <button type="button" className={styles.navBtn} onClick={goToPrevDay} aria-label="Previous day">
                            <ChevronLeft size={18} aria-hidden="true" />
                        </button>
                        <button type="button" className={styles.navBtn} onClick={goToNextDay} aria-label="Next day">
                            <ChevronRight size={18} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </header>

            <section className={styles.weekBar} aria-label="Pick a day">
                <div className={styles.monthRow}>
                    <span className={styles.monthLabel}>{monthLabel}</span>
                    <span className={styles.weekHint}>Pick a day in this week</span>
                </div>
                <div className={styles.weekGrid}>
                    {weekDays.map(day => {
                        const key = toDateKey(day);
                        const isSelected = key === selectedDateKey;
                        const isToday = key === todayKey;
                        const hasBlocks = (blocksByDate.get(key) || []).length > 0;
                        return (
                            <button
                                key={key}
                                type="button"
                                className={`${styles.dayBtn} ${isSelected ? styles.dayBtnActive : ''} ${isToday ? styles.dayBtnToday : ''}`}
                                onClick={() => selectDate(key)}
                                aria-pressed={isSelected}
                                aria-label={day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                            >
                                <span className={styles.dayName}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                                <span className={styles.dayNumber}>{day.getDate()}</span>
                                <span className={styles.dayDot} data-visible={hasBlocks ? 'true' : 'false'} aria-hidden="true" />
                            </button>
                        );
                    })}
                </div>
            </section>

            <div className={styles.layout}>
                <section className={styles.calendarCard} aria-label={`Schedule for ${selectedLongDate}`}>
                    <div className={styles.calendarHead}>
                        <div className={styles.calendarTitle}>
                            <h2>{selectedLongDate}</h2>
                            <p>
                                {dayBlocks.length > 0
                                    ? `${dayCountLabel} · ${formatDuration(totalMinutes)} planned`
                                    : 'Nothing planned yet. Click a time to add your first block.'}
                            </p>
                        </div>
                        <button type="button" className={styles.addBtn} onClick={() => openNew(selectedDateKey)}>
                            <Plus size={15} aria-hidden="true" />
                            New block
                        </button>
                    </div>

                    <div className={styles.gridScroll} ref={scrollRef}>
                        <div className={styles.grid} style={{ height: gridRange.totalHeight }}>
                            <div className={styles.timeCol} aria-hidden="true">
                                {gridRange.hours.map(hour => {
                                    const offset = (hour - gridRange.startHour) * HOUR_HEIGHT;
                                    return (
                                        <span
                                            key={hour}
                                            className={styles.timeLabel}
                                            style={{
                                                top: offset,
                                                transform: hour === gridRange.startHour ? 'translateY(4px)' : 'translateY(-50%)',
                                            }}
                                        >
                                            {formatHourLabel(hour)}
                                        </span>
                                    );
                                })}
                            </div>

                            <div className={styles.canvas}>
                                {gridRange.hours.map(hour => {
                                    const label = formatHourLabel(hour);
                                    return (
                                        <button
                                            key={hour}
                                            type="button"
                                            className={styles.hourRow}
                                            style={{ top: (hour - gridRange.startHour) * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                                            onClick={() => openNew(selectedDateKey, `${String(hour).padStart(2, '0')}:00`)}
                                            aria-label={`Add a time block at ${label}`}
                                        />
                                    );
                                })}

                                {nowTop !== null && (
                                    <div className={styles.nowLine} style={{ top: nowTop }} aria-hidden="true">
                                        <span className={styles.nowDot} />
                                        <span className={styles.nowTime}>{formatTime12(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)}</span>
                                    </div>
                                )}

                                {laidBlocks.map(({ block, style }) => {
                                    const info = categoryInfo(block.category);
                                    const isSelectedBlock = String(editingId) === String(block.id);
                                    return (
                                        <button
                                            key={block.id}
                                            type="button"
                                            className={`${styles.block} ${isSelectedBlock ? styles.blockSelected : ''}`}
                                            style={{
                                                ...style,
                                                '--cat-bg': info.bg,
                                                '--cat-border': info.border,
                                                '--cat-text': info.text,
                                                '--cat-accent': info.color,
                                            }}
                                            onClick={() => openEdit(block)}
                                            aria-label={`Edit ${block.title}, ${formatTimeRange(block.start, block.end)}`}
                                        >
                                            <span className={styles.blockTitle}>{block.title}</span>
                                            <span className={styles.blockTime}>
                                                <Clock size={11} aria-hidden="true" />
                                                {formatTimeRange(block.start, block.end)}
                                            </span>
                                            {block.notes && <span className={styles.blockNotes}>{block.notes}</span>}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </section>

                <aside className={styles.side}>
                    <section className={`${styles.sideCard} ${styles.formCard}`} ref={formCardRef} aria-label={editingId ? 'Edit time block' : 'New time block'}>
                        {!showForm ? (
                            <div className={styles.sidePrompt}>
                                <span className={styles.sidePromptIcon} aria-hidden="true"><Plus size={18} /></span>
                                <h2>Plan a block</h2>
                                <p>Choose a start time, name the task, and keep the block small enough to finish.</p>
                                <button type="button" className={styles.addBtn} onClick={() => openNew(selectedDateKey)}>
                                    <Plus size={15} aria-hidden="true" />
                                    Add time block
                                </button>
                            </div>
                        ) : (
                            <form className={styles.form} onSubmit={handleSave}>
                                <div className={styles.formHead}>
                                    <h2>{editingId ? 'Edit block' : 'New block'}</h2>
                                    <button type="button" className={styles.iconBtn} onClick={closeForm} aria-label="Close block form">
                                        <X size={16} aria-hidden="true" />
                                    </button>
                                </div>

                                <label className={styles.field}>
                                    <span>What are you working on?</span>
                                    <input
                                        type="text"
                                        value={form.title}
                                        onChange={(event) => setForm(previous => ({ ...previous, title: event.target.value }))}
                                        maxLength={120}
                                        placeholder="e.g. Biology — photosynthesis"
                                        autoFocus
                                        required
                                    />
                                </label>

                                <label className={styles.field}>
                                    <span>Day</span>
                                    <input
                                        type="date"
                                        value={form.date}
                                        onChange={(event) => setForm(previous => ({ ...previous, date: event.target.value }))}
                                        required
                                    />
                                </label>

                                <div className={styles.twoFields}>
                                    <label className={styles.field}>
                                        <span>Start</span>
                                        <input
                                            type="time"
                                            value={form.start}
                                            onChange={(event) => setForm(previous => ({ ...previous, start: event.target.value }))}
                                            required
                                        />
                                    </label>
                                    <label className={styles.field}>
                                        <span>End</span>
                                        <input
                                            type="time"
                                            value={form.end}
                                            onChange={(event) => setForm(previous => ({ ...previous, end: event.target.value }))}
                                            required
                                        />
                                    </label>
                                </div>

                                {formDuration > 0 && (
                                    <p className={styles.durationHint}>
                                        {formatDuration(formDuration)} block · ends {formatTime12(form.end)}
                                    </p>
                                )}
                                {overlapsAnotherBlock && (
                                    <p className={styles.overlapHint}>This overlaps another block on that day. You can still save it.</p>
                                )}

                                <div className={styles.field}>
                                    <span>Type</span>
                                    <div className={styles.categoryGrid} role="group" aria-label="Block type">
                                        {BLOCK_CATEGORIES.map(category => {
                                            const active = form.category === category.id;
                                            return (
                                                <button
                                                    key={category.id}
                                                    type="button"
                                                    className={`${styles.categoryChip} ${active ? styles.categoryChipActive : ''}`}
                                                    style={{
                                                        '--chip-bg': active ? category.bg : undefined,
                                                        '--chip-border': active ? category.color : undefined,
                                                        '--chip-text': active ? category.text : undefined,
                                                    }}
                                                    onClick={() => setForm(previous => ({ ...previous, category: category.id }))}
                                                    aria-pressed={active}
                                                >
                                                    <span className={styles.categoryDot} style={{ background: category.color }} aria-hidden="true" />
                                                    {category.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <label className={styles.field}>
                                    <span>Notes <em>(optional)</em></span>
                                    <textarea
                                        rows={2}
                                        value={form.notes}
                                        onChange={(event) => setForm(previous => ({ ...previous, notes: event.target.value }))}
                                        maxLength={500}
                                        placeholder="Pages, questions, or a tiny checklist"
                                    />
                                </label>

                                <div className={styles.formActions}>
                                    {editingId && (
                                        <button type="button" className={styles.deleteBtn} onClick={handleDelete} disabled={isSaving}>
                                            <Trash2 size={14} aria-hidden="true" />
                                            Delete
                                        </button>
                                    )}
                                    <button type="submit" className={styles.saveBtn} disabled={isSaving || !form.title.trim()}>
                                        {isSaving ? 'Saving…' : editingId ? 'Save changes' : 'Add block'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>

                    <section className={`${styles.sideCard} ${styles.agendaCard}`} aria-label="Time blocks for this day">
                        <div className={styles.agendaHead}>
                            <h2>This day</h2>
                            <span>{dayCountLabel}</span>
                        </div>
                        {blocksLoading ? (
                            <p className={styles.emptyAgenda}>Loading your blocks…</p>
                        ) : dayBlocks.length === 0 ? (
                            <p className={styles.emptyAgenda}>No blocks yet. Add one to shape your day.</p>
                        ) : (
                            <ul className={styles.agendaList}>
                                {dayBlocks.map(block => {
                                    const info = categoryInfo(block.category);
                                    const isActive = String(editingId) === String(block.id);
                                    return (
                                        <li key={block.id}>
                                            <button
                                                type="button"
                                                className={`${styles.agendaItem} ${isActive ? styles.agendaItemActive : ''}`}
                                                onClick={() => openEdit(block)}
                                            >
                                                <span className={styles.agendaStripe} style={{ background: info.color }} aria-hidden="true" />
                                                <span className={styles.agendaCopy}>
                                                    <strong>{block.title}</strong>
                                                    <span>
                                                        {formatTimeRange(block.start, block.end)} · {formatDuration(getDurationMinutes(block.start, block.end))}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </aside>
            </div>
        </div>
    );
};

export default TimeCalendar;
