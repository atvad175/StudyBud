import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BookOpen,
    Target,
    ArrowRight,
    BrainCircuit,
    Library,
    Search,
    Layers,
    ClipboardList,
    CalendarClock,
    Sparkles,
    Map,
    Lightbulb,
} from 'lucide-react';
import styles from '../StudyShared.module.css';
import { useStudy } from '../../../context/useStudy';

const QUICK_ACTIONS = [
    {
        id: 'pack',
        title: 'Make a study pack',
        description: 'Paste notes or a topic. Get key ideas, cards, and a quiz.',
        label: 'Open study pack',
        path: '/study/pack',
        icon: Sparkles,
        tone: 'blue',
    },
    {
        id: 'flashcards',
        title: 'Flashcards',
        description: 'Review cards that are due and keep them fresh.',
        label: 'Open flashcards',
        path: '/study/flashcards',
        icon: Layers,
        tone: 'green',
    },
    {
        id: 'mindmap',
        title: 'Mind map',
        description: 'Turn a topic into a one-page map you can print.',
        label: 'Make a mind map',
        path: '/study/mindmap',
        icon: Map,
        tone: 'purple',
    },
    {
        id: 'exams',
        title: 'Practice tests',
        description: 'Build a short quiz from your study material.',
        label: 'Start practice',
        path: '/study/exams',
        icon: Target,
        tone: 'gold',
    },
    {
        id: 'feynman',
        title: 'Explain it back',
        description: 'Teach the idea in plain words to find gaps.',
        label: 'Try explaining',
        path: '/study/feynman',
        icon: Lightbulb,
        tone: 'blue',
    },
    {
        id: 'assignments',
        title: 'Break it down',
        description: 'Turn a big assignment into clear next steps.',
        label: 'Plan work',
        path: '/study/assignments',
        icon: ClipboardList,
        tone: 'green',
    },
];

const DEFAULT_FRAMEWORKS = [
    {
        name: 'Active recall',
        description: 'Close your notes and pull the idea from memory. Check what you missed, then try again.',
        bestFor: 'Definitions, processes, formulas and key facts',
    },
    {
        name: 'Spaced repetition',
        description: 'Come back to the material over several short sessions instead of one long sitting.',
        bestFor: 'Keeping older chapters fresh while learning new ones',
    },
    {
        name: 'The Feynman technique',
        description: 'Explain the idea in plain words. Every vague spot shows a gap worth revisiting.',
        bestFor: 'Topics that feel memorised but are not clear yet',
    },
];

const KNOWN_BOARDS = ['ICSE', 'IGCSE', 'ISC', 'CBSE', 'IB', 'Other'];

const UnifiedStudy = () => {
    const navigate = useNavigate();
    const {
        subjects = [],
        boards = [],
        techniques = [],
        assignments = [],
        reviews = [],
        loading = false,
        loadError = '',
    } = useStudy();

    const [activeTab, setActiveTab] = useState('subjects');
    const [now] = useState(() => Date.now());
    const [subjectQuery, setSubjectQuery] = useState('');
    const [selectedBoard, setSelectedBoard] = useState(() => {
        const savedBoard = localStorage.getItem('studybud_board') || 'all';
        return KNOWN_BOARDS.includes(savedBoard) ? savedBoard : 'all';
    });

    const boardOptions = useMemo(() => {
        const fromContext = boards
            .map(board => board?.name)
            .filter(name => typeof name === 'string' && name.trim());
        return ['all', ...new Set([...KNOWN_BOARDS, ...fromContext])];
    }, [boards]);

    const visibleSubjects = useMemo(() => {
        const query = subjectQuery.trim().toLocaleLowerCase();
        return subjects.filter(subject => {
            const matchesQuery = !query || String(subject.name || '').toLocaleLowerCase().includes(query);
            const subjectBoards = Array.isArray(subject.boards) ? subject.boards : [];
            const matchesBoard = selectedBoard === 'all' || subjectBoards.length === 0 || subjectBoards.includes(selectedBoard);
            return matchesQuery && matchesBoard;
        });
    }, [subjects, subjectQuery, selectedBoard]);

    const frameworks = techniques.length
        ? techniques.map(technique => ({
            name: technique.name,
            description: technique.description || technique.why_it_works || 'A practical method for your next study session.',
            bestFor: technique.when_to_use || technique.category || 'General revision',
        }))
        : DEFAULT_FRAMEWORKS;

    const dueReviewItems = useMemo(() => reviews
        .filter(review => {
            if (!review?.next_review_date) return false;
            const timestamp = new Date(review.next_review_date).getTime();
            return Number.isFinite(timestamp) && timestamp <= now;
        })
        .sort((a, b) => new Date(a.next_review_date) - new Date(b.next_review_date)), [reviews, now]);

    const dueReviewCount = dueReviewItems.length;
    const openAssignments = useMemo(() => assignments
        .filter(assignment => String(assignment?.status || '').toLowerCase() !== 'completed')
        .sort((a, b) => {
            const dateFor = assignment => {
                const raw = assignment?.due_date || assignment?.due_at || assignment?.deadline;
                const parsed = raw ? Date.parse(raw) : NaN;
                return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
            };
            return dateFor(a) - dateFor(b);
        }), [assignments]);

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <div>
                    <span className={styles.breadcrumb}>Study</span>
                    <h1>Study</h1>
                    <p style={{ marginTop: '0.4rem', color: 'var(--ink-2)', lineHeight: 1.55, maxWidth: 620 }}>
                        Make something to practise with, then come back to what needs review.
                    </p>
                </div>
            </header>

            {loadError && (
                <div className={styles.hubDataWarning} role="alert">
                    <div>
                        <strong>Saved Study data is unavailable</strong>
                        <p>{loadError}</p>
                    </div>
                    <button type="button" onClick={() => window.location.reload()}>Retry</button>
                </div>
            )}

            <section className={styles.hubQuickSection} aria-labelledby="quick-actions-title">
                <h2 id="quick-actions-title" className={styles.hubSectionTitle}>Start here</h2>
                <div className={styles.hubActionGrid}>
                    {QUICK_ACTIONS.map(action => {
                        const Icon = action.icon;
                        return (
                            <button
                                key={action.id}
                                type="button"
                                className={`${styles.hubActionCard} ${styles[`hubTone_${action.tone}`]}`}
                                onClick={() => navigate(action.path)}
                            >
                                <span className={styles.hubActionIcon}>
                                    <Icon size={19} aria-hidden="true" />
                                </span>
                                <span className={styles.hubActionTitle}>{action.title}</span>
                                <span className={styles.hubActionDescription}>{action.description}</span>
                                <span className={styles.hubActionLink}>
                                    {action.label} <ArrowRight size={14} aria-hidden="true" />
                                </span>
                            </button>
                        );
                    })}
                </div>
            </section>

            <section className={styles.hubPriorityGrid} aria-label="What needs attention next">
                <article className={styles.hubPriorityCard}>
                    <div className={styles.hubPriorityTop}>
                        <h2>Review queue</h2>
                        <span className={dueReviewCount ? styles.hubPriorityBadge : styles.hubPriorityBadgeQuiet}>
                            {loading ? 'Loading' : dueReviewCount ? `${dueReviewCount} due` : 'Clear'}
                        </span>
                    </div>
                    <p>
                        {loading
                            ? 'Loading your review dates…'
                            : dueReviewCount
                                ? `${dueReviewCount} review${dueReviewCount === 1 ? ' is' : 's are'} ready. Do a short recall pass before moving on.`
                                : 'Nothing is due. A short flashcard round keeps older topics fresh.'}
                    </p>
                    {dueReviewItems[0] && (
                        <div className={styles.hubPriorityDetail}>
                            <strong>Next up</strong>
                            <span>{dueReviewItems[0].title || dueReviewItems[0].topic || dueReviewItems[0].subject || 'Scheduled review'}</span>
                        </div>
                    )}
                    <button type="button" className={styles.hubPriorityAction} onClick={() => navigate('/study/flashcards')}>
                        Open flashcards <ArrowRight size={14} aria-hidden="true" />
                    </button>
                </article>

                <article className={styles.hubPriorityCard}>
                    <div className={styles.hubPriorityTop}>
                        <h2>Assignments</h2>
                        <span className={styles.hubPriorityBadgeQuiet}>
                            {loading ? 'Loading' : `${openAssignments.length} open`}
                        </span>
                    </div>
                    <p>
                        {loading
                            ? 'Loading your assignments…'
                            : openAssignments.length
                                ? 'Start with the next deadline, or pick the first open assignment.'
                                : 'No open assignments. Add the next piece of work before it becomes urgent.'}
                    </p>
                    {openAssignments[0] && (
                        <div className={styles.hubPriorityDetail}>
                            <strong>Suggested next</strong>
                            <span>{openAssignments[0].title || openAssignments[0].name || 'Untitled assignment'}</span>
                        </div>
                    )}
                    <button type="button" className={styles.hubPriorityAction} onClick={() => navigate('/study/assignments')}>
                        Plan work <ArrowRight size={14} aria-hidden="true" />
                    </button>
                </article>
            </section>

            <section className={styles.hubLibrarySection} aria-labelledby="study-library-title">
                <div className={styles.hubSectionHeading}>
                    <div>
                        <h2 id="study-library-title" className={styles.hubSectionTitle}>Study library</h2>
                        <p className={styles.hubSectionDescription}>
                            Find a subject tip or pick a study method.
                        </p>
                    </div>
                </div>

                <div className={styles.hubLibraryToolbar}>
                    <div className={styles.hubTabs} role="tablist" aria-label="Study library">
                        <button
                            id="study-tab-subjects"
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'subjects'}
                            aria-controls="study-panel-subjects"
                            className={activeTab === 'subjects' ? styles.hubTabActive : styles.hubTab}
                            onClick={() => setActiveTab('subjects')}
                        >
                            <Library size={16} aria-hidden="true" /> Subjects
                        </button>
                        <button
                            id="study-tab-frameworks"
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'frameworks'}
                            aria-controls="study-panel-frameworks"
                            className={activeTab === 'frameworks' ? styles.hubTabActive : styles.hubTab}
                            onClick={() => setActiveTab('frameworks')}
                        >
                            <BrainCircuit size={16} aria-hidden="true" /> Study methods
                        </button>
                    </div>

                    {activeTab === 'subjects' && (
                        <div className={styles.hubFilters}>
                            <label className={styles.hubSearch}>
                                <Search size={16} aria-hidden="true" />
                                <span className={styles.visuallyHidden}>Search subjects</span>
                                <input
                                    type="search"
                                    value={subjectQuery}
                                    onChange={event => setSubjectQuery(event.target.value)}
                                    placeholder="Find a subject…"
                                />
                            </label>
                            <label className={styles.hubBoardFilter}>
                                <span className={styles.visuallyHidden}>Filter subjects by curriculum</span>
                                <select value={selectedBoard} onChange={event => setSelectedBoard(event.target.value)}>
                                    <option value="all">All curricula</option>
                                    {boardOptions.filter(board => board !== 'all').map(board => (
                                        <option key={board} value={board}>{board}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    )}
                </div>

                {activeTab === 'subjects' && (
                    <div id="study-panel-subjects" role="tabpanel" aria-labelledby="study-tab-subjects">
                        {loading && <div className={styles.hubNotice} role="status">Loading your study library…</div>}

                        {!loading && visibleSubjects.length > 0 && (
                            <div className={styles.hubSubjectGrid}>
                                {visibleSubjects.map(subject => (
                                    <article key={subject.id || subject.name} className={styles.hubSubjectCard}>
                                        <div className={styles.hubSubjectHead}>
                                            <span className={styles.hubSubjectIcon} aria-hidden="true">{subject.icon || '📘'}</span>
                                            <div>
                                                <h3>{subject.name}</h3>
                                                <div className={styles.hubBoardTags}>
                                                    {(subject.boards || []).map(board => (
                                                        <span key={board}>{board}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <p className={styles.hubStrategyCopy}>
                                            {subject.strategies?.how_to_study || subject.description || 'Pick one topic, test what you remember, then review the gaps.'}
                                        </p>
                                        <div className={styles.hubStuckTip}>
                                            <strong>When you get stuck</strong>
                                            <p>{subject.strategies?.when_stuck || 'Write down the exact part that confuses you, then work through one example step by step.'}</p>
                                        </div>
                                        <button
                                            type="button"
                                            className={styles.hubSubjectAction}
                                            onClick={() => {
                                                localStorage.setItem('studybud_selected_subject', subject.name || '');
                                                navigate('/study/exams');
                                            }}
                                        >
                                            Practise this subject <ArrowRight size={14} aria-hidden="true" />
                                        </button>
                                    </article>
                                ))}
                            </div>
                        )}

                        {!loading && visibleSubjects.length === 0 && (
                            <div className={styles.hubEmptyState}>
                                <div className={styles.hubEmptyIcon}><Search size={20} aria-hidden="true" /></div>
                                <h3>No subjects match that filter.</h3>
                                <p>Clear the search or show all curricula to find another subject.</p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSubjectQuery('');
                                        setSelectedBoard('all');
                                    }}
                                >
                                    Show all subjects
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'frameworks' && (
                    <div id="study-panel-frameworks" role="tabpanel" aria-labelledby="study-tab-frameworks">
                        <div className={styles.hubFrameworkGrid}>
                            {frameworks.map((framework, index) => (
                                <article key={framework.id || framework.name || index} className={styles.hubFrameworkCard}>
                                    <h3>{framework.name}</h3>
                                    <p>{framework.description}</p>
                                    <div className={styles.hubFrameworkBestFor}>
                                        <strong>Useful for</strong>
                                        <span>{framework.bestFor}</span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
};

export default UnifiedStudy;
