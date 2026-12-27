import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
    Activity, BookOpen, Brain, CalendarDays, CheckSquare, ChevronDown, ChevronRight, Clock, Compass, Feather,
    FileText, Flame, Globe, Home, Layers, Lightbulb, ListTodo, Map, Plus, Search, Settings, Smile,
    Sparkles, Target, Wind, Archive,
} from 'lucide-react';
import StudyBudLogo from '../brand/StudyBudLogo';
import styles from './Sidebar.module.css';

const PRIMARY_ITEMS = [
    { name: 'Home', path: '/', exact: true, icon: Home },
    { name: 'Study pack', path: '/study/pack', icon: Sparkles },
    { name: 'Flashcards', path: '/study/flashcards', icon: Layers },
    { name: 'Mind map', path: '/study/mindmap', icon: Map },
    { name: 'Focus timer', path: '/focus/timer', icon: Clock },
    { name: 'Streaks', path: '/habits/streaks', icon: Flame },
];

const GROUPS = [
    {
        id: 'habits',
        name: 'Habits',
        path: '/habits',
        children: [
            { name: 'My habits', path: '/habits', exact: true, icon: Layers },
            { name: 'Add a habit', path: '/habits/add', icon: Plus },
            { name: 'Done today', path: '/habits/track', icon: Target },
            { name: 'Habit steps', path: '/habits/fission', icon: BookOpen },
        ],
    },
    {
        id: 'focus',
        name: 'Focus',
        path: '/focus',
        children: [
            { name: 'Focus home', path: '/focus', exact: true, icon: Brain },
            { name: 'Focus music', path: '/focus/beats', icon: Activity },
        ],
    },
    {
        id: 'time',
        name: 'Time',
        path: '/time',
        children: [
            { name: 'Plan your day', path: '/time', exact: true, icon: Clock },
            { name: 'Calendar', path: '/time/calendar', icon: CalendarDays },
            { name: 'Task list', path: '/time/tasks', icon: ListTodo },
            { name: 'Weekly review', path: '/time/weekly', icon: CheckSquare },
        ],
    },
    {
        id: 'mind',
        name: 'Mind',
        path: '/mind',
        children: [
            { name: 'Mind space', path: '/mind', exact: true, icon: Activity },
            { name: 'Brain dump', path: '/mind/offload', icon: Archive },
            { name: 'Relax', path: '/mind/meditation', icon: Wind },
            { name: 'Wins', path: '/mind/growth', icon: Smile },
            { name: 'Mood timeline', path: '/mind/timeline', icon: Feather },
        ],
    },
    {
        id: 'study',
        name: 'Study',
        path: '/study',
        children: [
            { name: 'Study library', path: '/study', exact: true, icon: BookOpen },
            { name: 'Practice tests', path: '/study/exams', icon: Target },
            { name: 'Explain it back', path: '/study/feynman', icon: Lightbulb },
            { name: 'Break it down', path: '/study/assignments', icon: FileText },
        ],
    },
];

const Sidebar = ({ open = false, onNavigate }) => {
    const location = useLocation();
    const [openGroups, setOpenGroups] = useState({});

    const activeGroup = GROUPS.find(group =>
        location.pathname === group.path || location.pathname.startsWith(`${group.path}/`)
    );

    const isGroupOpen = (id) => openGroups[id] ?? Boolean(activeGroup && activeGroup.id === id);

    const toggleGroup = (id) => {
        setOpenGroups(previous => ({
            ...previous,
            [id]: !(previous[id] ?? Boolean(activeGroup && activeGroup.id === id)),
        }));
    };

    const openQuickBar = () => {
        window.dispatchEvent(new CustomEvent('studybud-open-quickbar'));
    };

    return (
        <aside className={`${styles.sidebar} ${open ? styles.open : ''}`}>
            <div className={styles.top}>
                <div className={styles.brandRow}>
                    <StudyBudLogo variant="onLight" size="sm" showTagline={false} />
                </div>

                <button
                    type="button"
                    className={styles.quickTrigger}
                    onClick={openQuickBar}
                    aria-label="Open quick actions and search"
                >
                    <Search size={15} aria-hidden="true" />
                    <span>Search or jump to…</span>
                    <kbd>⌘K</kbd>
                </button>
            </div>

            <nav className={styles.nav} aria-label="Main navigation">
                {PRIMARY_ITEMS.map(item => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.exact}
                        className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
                        onClick={onNavigate}
                    >
                        <item.icon size={17} className={styles.icon} aria-hidden="true" />
                        <span className={styles.label}>{item.name}</span>
                    </NavLink>
                ))}

                <div className={styles.divider} role="presentation" />

                {GROUPS.map(group => {
                    const expanded = isGroupOpen(group.id);
                    return (
                        <div key={group.id} className={styles.group}>
                            <button
                                type="button"
                                className={styles.groupToggle}
                                onClick={() => toggleGroup(group.id)}
                                aria-expanded={expanded}
                            >
                                {expanded
                                    ? <ChevronDown size={14} aria-hidden="true" />
                                    : <ChevronRight size={14} aria-hidden="true" />}
                                <span>{group.name}</span>
                            </button>

                            {expanded && (
                                <div className={styles.subNav}>
                                    {group.children.map(child => (
                                        <NavLink
                                            key={child.path}
                                            to={child.path}
                                            end={child.exact}
                                            className={({ isActive }) => `${styles.subItem} ${isActive ? styles.active : ''}`}
                                            onClick={onNavigate}
                                        >
                                            <child.icon size={15} className={styles.icon} aria-hidden="true" />
                                            <span className={styles.label}>{child.name}</span>
                                        </NavLink>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </nav>

            <div className={styles.footer}>
                <NavLink
                    to="/guides"
                    className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
                    onClick={onNavigate}
                >
                    <Compass size={17} className={styles.icon} aria-hidden="true" />
                    <span className={styles.label}>Guides</span>
                </NavLink>
                <NavLink
                    to="/landing"
                    className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
                    onClick={onNavigate}
                >
                    <Globe size={17} className={styles.icon} aria-hidden="true" />
                    <span className={styles.label}>Welcome page</span>
                </NavLink>
                <NavLink
                    to="/settings"
                    className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}
                    onClick={onNavigate}
                >
                    <Settings size={17} className={styles.icon} aria-hidden="true" />
                    <span className={styles.label}>Settings</span>
                </NavLink>
            </div>
        </aside>
    );
};

export default Sidebar;
