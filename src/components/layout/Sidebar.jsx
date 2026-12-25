import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Brain, Clock, Activity, BookOpen, Layers, ChevronDown, ChevronRight, Plus, Target, Headphones, Zap, Feather, Wind, Smile, Archive, Lightbulb, FileText, Flame, CheckSquare, Settings, Globe, Users, Search, Sparkles, Home, ListTodo } from 'lucide-react';
import StudyBudLogo from '../brand/StudyBudLogo';
import styles from './Sidebar.module.css';

const PRIMARY_ITEMS = [
    { name: 'Home', path: '/', exact: true, icon: Home, subtitle: 'Your day at a glance' },
    { name: 'Make a study pack', path: '/study/pack', icon: Sparkles, subtitle: 'Notes to cards in a click' },
    { name: 'Flashcards', path: '/study/flashcards', icon: Layers, subtitle: 'Review and practice' },
    { name: 'Focus timer', path: '/focus/timer', icon: Clock, subtitle: 'Start a 25-minute block' },
    { name: 'Streaks', path: '/habits/streaks', icon: Flame, subtitle: 'See your progress' },
];

const MORE_GROUPS = [
    {
        id: 'habits',
        name: 'Habits',
        path: '/habits',
        icon: Layers,
        subtitle: 'Small steps, one day at a time',
        children: [
            { name: 'My habits', path: '/habits', exact: true, icon: Layers },
            { name: 'Add a habit', path: '/habits/add', icon: Plus },
            { name: 'Done today', path: '/habits/track', icon: Target },
            { name: 'Habit steps', path: '/habits/fission', icon: BookOpen },
            { name: 'Streak board', path: '/habits/streaks', icon: Flame },
        ],
    },
    {
        id: 'focus',
        name: 'Focus',
        path: '/focus',
        icon: Brain,
        subtitle: 'Deep work tools',
        children: [
            { name: 'Focus home', path: '/focus', exact: true, icon: Brain },
            { name: 'Focus timer', path: '/focus/timer', icon: Clock },
            { name: 'Study rooms', path: '/focus/rooms', icon: Users },
            { name: 'Focus music', path: '/focus/beats', icon: Headphones },
        ],
    },
    {
        id: 'time',
        name: 'Time',
        path: '/time',
        icon: Clock,
        subtitle: 'Plan your day',
        children: [
            { name: 'Daily schedule', path: '/time', exact: true, icon: Clock },
            { name: 'Task list', path: '/time/tasks', icon: ListTodo },
            { name: 'Energy planner', path: '/time/energy', icon: Zap },
            { name: 'Daily reflection', path: '/time/reflection', icon: Activity },
            { name: 'Weekly review', path: '/time/weekly', icon: CheckSquare },
        ],
    },
    {
        id: 'mind',
        name: 'Mind',
        path: '/mind',
        icon: Activity,
        subtitle: 'Calm and clear',
        children: [
            { name: 'Mind space', path: '/mind', exact: true, icon: Activity },
            { name: 'Brain dump', path: '/mind/offload', icon: Archive },
            { name: 'Relaxation tools', path: '/mind/meditation', icon: Wind },
            { name: 'Daily wins', path: '/mind/growth', icon: Smile },
            { name: 'Mood timeline', path: '/mind/timeline', icon: Target },
            { name: 'Talk it out', path: '/mind/reflection', icon: Feather },
        ],
    },
    {
        id: 'study',
        name: 'Study',
        path: '/study',
        icon: BookOpen,
        subtitle: 'Learn and remember',
        children: [
            { name: 'Study library', path: '/study', exact: true, icon: BookOpen },
            { name: 'Make a study pack', path: '/study/pack', icon: Sparkles },
            { name: 'Flashcards', path: '/study/flashcards', icon: Layers },
            { name: 'Practice tests', path: '/study/exams', icon: Target },
            { name: 'Explain it back', path: '/study/feynman', icon: Lightbulb },
            { name: 'Break it down', path: '/study/assignments', icon: FileText },
        ],
    },
];

const Sidebar = ({ open = false, onNavigate }) => {
    const location = useLocation();
    const [expanded, setExpanded] = useState({});
    const [moreOpen, setMoreOpen] = useState(null);

    const activeGroup = MORE_GROUPS.find(group => (
        location.pathname === group.path || location.pathname.startsWith(`${group.path}/`)
    ));
    const showMore = moreOpen === null ? Boolean(activeGroup) : moreOpen;

    const toggleGroup = (group) => {
        setExpanded(previous => ({
            ...previous,
            [group]: !(previous[group] ?? Boolean(activeGroup && activeGroup.id === group)),
        }));
    };

    const openQuickBar = () => {
        window.dispatchEvent(new CustomEvent('studybud-open-quickbar'));
    };

    return (
        <aside className={`${styles.sidebar} ${open ? styles.open : ''}`}>
            <div className={styles.brandBlock}>
                <StudyBudLogo variant="onLight" size="sm" showTagline={false} />
                <span className={styles.brandTagline}>Your quiet space</span>
            </div>

            <button
                type="button"
                className={styles.quickTrigger}
                onClick={openQuickBar}
                aria-label="Open quick actions and search"
            >
                <Search size={15} aria-hidden="true" />
                <span>Ask or jump to…</span>
                <kbd>⌘K</kbd>
            </button>

            <nav className={styles.nav} aria-label="Main navigation">
                {PRIMARY_ITEMS.map(item => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.exact}
                        className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
                        onClick={onNavigate}
                    >
                        <item.icon size={20} className={styles.icon} />
                        <div className={styles.text}>
                            <span className={styles.title}>{item.name}</span>
                            <span className={styles.subtitle}>{item.subtitle}</span>
                        </div>
                    </NavLink>
                ))}

                <div className={styles.moreBlock}>
                    <button
                        type="button"
                        className={styles.moreToggle}
                        onClick={() => setMoreOpen(!showMore)}
                        aria-expanded={showMore}
                    >
                        <span>More tools</span>
                        {showMore ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                    </button>

                    {showMore && MORE_GROUPS.map(item => {
                        const isExpanded = expanded[item.id] ?? Boolean(activeGroup && activeGroup.id === item.id);
                        const isActiveGroup = activeGroup && activeGroup.id === item.id;

                        return (
                            <div key={item.id} className={styles.navGroup}>
                                <div
                                    className={`${styles.navItem} ${styles.groupHeader} ${isActiveGroup ? styles.activeGroup : ''}`}
                                    onClick={() => toggleGroup(item.id)}
                                    role="button"
                                    tabIndex={0}
                                    aria-expanded={isExpanded}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            toggleGroup(item.id);
                                        }
                                    }}
                                >
                                    <item.icon size={20} className={styles.icon} />
                                    <div className={styles.text}>
                                        <span className={styles.title}>{item.name}</span>
                                        <span className={styles.subtitle}>{item.subtitle}</span>
                                    </div>
                                    {isExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                                </div>

                                {isExpanded && (
                                    <div className={styles.subNav}>
                                        {item.children.map(child => (
                                            <NavLink
                                                key={child.path}
                                                to={child.path}
                                                className={({ isActive }) => `${styles.subNavItem} ${isActive ? styles.active : ''}`}
                                                end={child.exact}
                                                onClick={onNavigate}
                                            >
                                                <child.icon size={16} className={styles.subIcon} />
                                                <span>{child.name}</span>
                                            </NavLink>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <NavLink
                    to="/landing"
                    className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
                    style={{ marginTop: '1rem', borderTop: '1px solid rgba(0,0,0,0.05)', paddingTop: '1rem' }}
                    onClick={onNavigate}
                >
                    <Globe size={20} className={styles.icon} />
                    <div className={styles.text}>
                        <span className={styles.title}>Welcome page</span>
                        <span className={styles.subtitle}>Back to the website</span>
                    </div>
                </NavLink>

                <NavLink
                    to="/settings"
                    className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
                    onClick={onNavigate}
                >
                    <Settings size={20} className={styles.icon} />
                    <div className={styles.text}>
                        <span className={styles.title}>Settings</span>
                        <span className={styles.subtitle}>Preferences & data</span>
                    </div>
                </NavLink>
            </nav>

            <div className={styles.quoteContainer}>
                <h4>Today's Focus</h4>
                <p>Build one habit at a time. Progress over perfection.</p>
            </div>
        </aside>
    );
};

export default Sidebar;
