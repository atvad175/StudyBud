import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowLeft, ArrowRight, Atom, BookOpen, Check, CheckCircle2, ChevronLeft, ChevronRight,
    Clock, Compass, Fingerprint, HeartHandshake, HelpCircle, Hourglass, LayoutGrid, Lightbulb, ListChecks,
    Loader2, MessageCircle, PenLine, Repeat, Sparkles, Target, Undo2, Zap,
} from 'lucide-react';
import { useHabits } from '../../../context/useHabits';
import { useStudy } from '../../../context/useStudy';
import { useMind } from '../../../context/useMind';
import { useToast } from '../../../context/useToast';
import { FISSION_LEVELS } from '../data/fissionContent';
import {
    FISSION_FAQ, FISSION_GUIDE_STEPS, LESSON_META, LEVEL_META,
    getLessonParagraphs, getLessonReadMinutes,
} from '../data/fissionMeta';
import { useFissionProgress } from '../useFissionProgress';
import { useReadingProgress } from '../useReadingProgress';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';

const LESSON_ICONS = {
    1: Sparkles,
    2: Atom,
    3: LayoutGrid,
    4: HeartHandshake,
    5: Repeat,
    6: Lightbulb,
    7: Fingerprint,
    8: Hourglass,
};

const GUIDE_STEP_ICONS = {
    read: BookOpen,
    reflect: PenLine,
    act: Target,
    log: Zap,
};

const prettyLevelTitle = (title = '') => title.charAt(0) + title.slice(1).toLowerCase();

const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const scrollPageTop = (behavior = 'smooth') => {
    const options = { top: 0, behavior: prefersReducedMotion() ? 'auto' : behavior };
    const main = document.querySelector('main');
    if (main) main.scrollTo(options);
    window.scrollTo(options);
};

const FissionOrbitVisual = ({ completed, total }) => {
    const ratio = total ? completed / total : 0;
    const radius = 54;
    const circumference = 2 * Math.PI * radius;

    return (
        <div className="relative mx-auto flex size-[228px] items-center justify-center" aria-hidden="true">
            <div className="absolute inset-3 animate-orbit rounded-full border border-dashed border-line-2" />
            <div className="absolute inset-9 animate-orbit-reverse rounded-full border border-line">
                <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-ember shadow-[0_0_0_4px_rgba(228,87,46,0.14)]" />
                <span className="absolute -bottom-1 left-1/4 size-2 rounded-full bg-cobalt" />
            </div>
            <div className="absolute inset-0 animate-pulse-soft rounded-full bg-[radial-gradient(circle,rgba(228,87,46,0.16),transparent_68%)]" />
            <svg viewBox="0 0 128 128" className="relative size-[136px] -rotate-90">
                <circle cx="64" cy="64" r={radius} fill="white" stroke="#F0EBE1" strokeWidth="8" />
                <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="var(--ember)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - ratio)}
                    className="transition-[stroke-dashoffset] duration-700 ease-out"
                />
            </svg>
            <div className="absolute flex flex-col items-center text-center">
                <span className="font-display text-[2.35rem] font-medium leading-none text-ink">
                    {completed}
                    <span className="text-xl text-ink-3">/{total}</span>
                </span>
                <span className="mt-1.5 text-[0.8rem] font-medium text-ink-2">lessons done</span>
            </div>
        </div>
    );
};

const QuickFissionList = ({ atoms, todayLog, savingAtomId, onToggle }) => {
    if (!atoms.length) {
        return (
            <div className="rounded-xl border border-dashed border-line-2 bg-paper p-4 text-center">
                <p className="text-[0.92rem] font-medium text-ink">No habit steps yet</p>
                <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-2">
                    Add one tiny two-minute step to a habit, then log it here.
                </p>
                <Button asChild size="sm" className="mt-3">
                    <Link to="/habits/add">Add a habit step</Link>
                </Button>
            </div>
        );
    }

    return (
        <ul className="grid gap-2.5">
            {atoms.map((atom) => {
                const log = todayLog?.[atom.id] || {};
                const isDone = log.status === 'completed' || Boolean(log.completed);
                const isSaving = savingAtomId === atom.id;

                return (
                    <li
                        key={atom.id}
                        className={cn(
                            'rounded-xl border p-3.5 transition-colors',
                            isDone ? 'border-[#C7DAE0] bg-[#F2F7F8]' : 'border-line bg-paper'
                        )}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[0.94rem] font-semibold leading-snug text-ink">{atom.title}</p>
                                <p className="mt-1 flex items-start gap-1.5 text-[0.86rem] leading-relaxed text-ink-2">
                                    <Zap className="mt-0.5 size-3.5 shrink-0 text-ember-ink" aria-hidden="true" />
                                    <span>{atom.fission_entry}</span>
                                </p>
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant={isDone ? 'secondary' : 'default'}
                                className={cn(
                                    'shrink-0',
                                    isDone && 'border-[#C7DAE0] bg-white text-[#2F5566] hover:bg-[#F2F7F8]'
                                )}
                                onClick={() => { void onToggle(atom.id); }}
                                disabled={savingAtomId !== null}
                                aria-pressed={isDone}
                                aria-label={isDone ? `Mark ${atom.title} step as not done today` : `Log ${atom.title} step for today`}
                            >
                                {isSaving ? <Loader2 className="animate-spin" /> : isDone ? <Check /> : null}
                                {isSaving ? 'Saving' : isDone ? 'Done' : 'Log'}
                            </Button>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
};

const ChecklistStep = ({ done, children }) => (
    <li className="flex items-start gap-2.5">
        <span
            className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                done
                    ? 'border-[#C7DAE0] bg-[#E5EEF1] text-[#2F5566]'
                    : 'border-line-2 bg-white text-transparent'
            )}
            aria-hidden="true"
        >
            <Check className="size-3" />
        </span>
        <span className={cn('text-[0.93rem] leading-snug', done ? 'font-medium text-ink' : 'text-ink-2')}>
            {children}
            <span className="sr-only">{done ? ' — done' : ' — not done yet'}</span>
        </span>
    </li>
);

const Fission = () => {
    const { atoms = [], updateLog, getTodayLog, loading: habitsLoading } = useHabits();
    const { addAssignment, assignments = [] } = useStudy();
    const { addLog, logs: mindLogs = [] } = useMind();
    const { toast } = useToast();
    const { completedSet, lastLessonId, toggleComplete, markVisited } = useFissionProgress();

    const [activeLevelId, setActiveLevelId] = useState(String(FISSION_LEVELS[0].id));
    const [selectedLessonId, setSelectedLessonId] = useState(null);
    const [reflections, setReflections] = useState({});
    const [savedLessonIds, setSavedLessonIds] = useState([]);
    const [savingAtomId, setSavingAtomId] = useState(null);
    const [isSavingReflection, setIsSavingReflection] = useState(false);
    const [isAcceptingChallenge, setIsAcceptingChallenge] = useState(false);
    const articleRef = useRef(null);
    const howItWorksRef = useRef(null);

    const todayLog = getTodayLog() || {};

    const allLessons = useMemo(
        () => FISSION_LEVELS.flatMap((level) => level.lessons.map((lesson) => ({ level, lesson }))),
        []
    );

    const fissionAtoms = useMemo(
        () => (Array.isArray(atoms) ? atoms.filter((atom) => typeof atom.fission_entry === 'string' && atom.fission_entry.trim()) : []),
        [atoms]
    );

    const selectedEntry = useMemo(
        () => allLessons.find((entry) => entry.lesson.id === selectedLessonId) || null,
        [allLessons, selectedLessonId]
    );
    const selectedLesson = selectedEntry?.lesson || null;
    const selectedLevel = selectedEntry?.level || null;

    const totalLessons = allLessons.length;
    const readMinutes = allLessons.map(({ lesson }) => getLessonReadMinutes(lesson));
    const minReadMinutes = readMinutes.length ? Math.min(...readMinutes) : 0;
    const maxReadMinutes = readMinutes.length ? Math.max(...readMinutes) : 0;
    const completedCount = useMemo(
        () => allLessons.filter((entry) => completedSet.has(entry.lesson.id)).length,
        [allLessons, completedSet]
    );
    const completionPct = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;
    const nextEntry = allLessons.find((entry) => !completedSet.has(entry.lesson.id)) || allLessons[0];
    const resumeEntry = useMemo(
        () => (lastLessonId ? allLessons.find((entry) => entry.lesson.id === lastLessonId) || null : null),
        [allLessons, lastLessonId]
    );
    const nextActionEntry = resumeEntry && !completedSet.has(resumeEntry.lesson.id) ? resumeEntry : nextEntry;
    const savedReflectionIds = useMemo(() => new Set(
        (Array.isArray(mindLogs) ? mindLogs : [])
            .filter((log) => log?.type === 'reflection' && log?.content?.source === 'fission')
            .map((log) => Number(log.content.lesson_id))
            .filter((id) => Number.isFinite(id))
    ), [mindLogs]);
    const doneToday = fissionAtoms.filter((atom) => {
        const log = todayLog?.[atom.id] || {};
        return log.status === 'completed' || Boolean(log.completed);
    }).length;

    const readingProgress = useReadingProgress(articleRef, selectedLessonId);

    useEffect(() => {
        if (!selectedLessonId) return undefined;
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setSelectedLessonId(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedLessonId]);

    const openLesson = (entry) => {
        if (!entry) return;
        scrollPageTop('auto');
        setSelectedLessonId(entry.lesson.id);
        setActiveLevelId(String(entry.level.id));
        markVisited(entry.lesson.id);
    };

    const backToGuide = useCallback(() => {
        setSelectedLessonId(null);
        requestAnimationFrame(() => scrollPageTop('auto'));
    }, []);

    const scrollToHowItWorks = () => {
        howItWorksRef.current?.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start',
        });
    };

    const handleQuickLog = async (atomId) => {
        if (savingAtomId !== null) return;
        const log = todayLog?.[atomId] || {};
        const isDone = log.status === 'completed' || Boolean(log.completed);
        setSavingAtomId(atomId);
        try {
            await updateLog(atomId, isDone
                ? { status: 'pending', completed: false }
                : { status: 'completed', completed: true });
            toast.success(isDone
                ? 'Step marked as not done.'
                : 'Step logged. That is how a habit starts.');
        } catch (error) {
            toast.error(error?.message || 'Your habit could not be logged. Please try again.');
        } finally {
            setSavingAtomId(null);
        }
    };

    const handleReflectionChange = (lessonId, index, value) => {
        setReflections((previous) => ({
            ...previous,
            [`${lessonId}-${index}`]: value,
        }));
    };

    const saveLessonReflection = async () => {
        if (!selectedLesson || !selectedLevel || isSavingReflection) return;
        const answers = {};
        selectedLesson.reflection.forEach((question, index) => {
            const answer = String(reflections[`${selectedLesson.id}-${index}`] || '').trim();
            if (answer) answers[question] = answer;
        });
        if (Object.keys(answers).length === 0) {
            toast.info('Write at least one reflection before saving.');
            return;
        }

        setIsSavingReflection(true);
        try {
            await addLog({
                type: 'reflection',
                content: {
                    source: 'fission',
                    lesson_id: selectedLesson.id,
                    lesson_title: selectedLesson.title,
                    level_title: selectedLevel.title,
                    answers,
                },
                tags: ['fission', `lesson-${selectedLesson.id}`],
            });
            setSavedLessonIds((previous) => (
                previous.includes(selectedLesson.id) ? previous : [...previous, selectedLesson.id]
            ));
            toast.success('Reflection saved to Mind → Mood timeline.');
        } catch (error) {
            toast.error(error?.message || 'Your reflection could not be saved. Please try again.');
        } finally {
            setIsSavingReflection(false);
        }
    };

    const acceptLessonChallenge = async () => {
        if (!selectedLesson || isAcceptingChallenge) return;
        const title = `Fission Challenge: ${selectedLesson.title}`;
        if (assignments.some((item) => item?.title === title)) return;

        setIsAcceptingChallenge(true);
        try {
            await addAssignment({
                title,
                subject: 'Fission Principle',
                deadline: null,
                notes: selectedLesson.challenge,
                steps: [{ name: selectedLesson.challenge, done: false }],
                status: 'not_started',
            });
            toast.success('Challenge added to Study → Break it down.');
        } catch (error) {
            toast.error(error?.message || 'The challenge could not be saved. Please try again.');
        } finally {
            setIsAcceptingChallenge(false);
        }
    };

    const handleToggleLessonComplete = (lessonId, lessonTitle) => {
        const wasDone = completedSet.has(lessonId);
        toggleComplete(lessonId);
        if (wasDone) {
            toast.info(`“${lessonTitle}” marked as not complete.`);
        } else {
            toast.success(`“${lessonTitle}” marked complete.`);
        }
    };

    // ---------------------------------------------------------------- Reader
    if (selectedLesson && selectedLevel) {
        const meta = LESSON_META[selectedLesson.id] || { summary: '', takeaways: [] };
        const entryIndex = allLessons.findIndex((entry) => entry.lesson.id === selectedLesson.id);
        const entryNumber = entryIndex + 1;
        const prevEntry = entryIndex > 0 ? allLessons[entryIndex - 1] : null;
        const nextEntry = entryIndex >= 0 && entryIndex < allLessons.length - 1 ? allLessons[entryIndex + 1] : null;
        const paragraphs = getLessonParagraphs(selectedLesson);
        const isDone = completedSet.has(selectedLesson.id);
        const reflectionSaved = savedLessonIds.includes(selectedLesson.id) || savedReflectionIds.has(selectedLesson.id);
        const answersCount = selectedLesson.reflection.filter((_, index) => (
            String(reflections[`${selectedLesson.id}-${index}`] || '').trim()
        )).length;
        const challengeTitle = `Fission Challenge: ${selectedLesson.title}`;
        const challengeAdded = assignments.some((item) => item?.title === challengeTitle);
        const checklist = [
            { label: 'Read the chapter', done: readingProgress >= 85 },
            { label: 'Save a reflection', done: reflectionSaved },
            { label: 'Accept the action challenge', done: challengeAdded },
            { label: 'Mark the lesson complete', done: isDone },
        ];
        const LevelIcon = LESSON_ICONS[selectedLesson.id] || BookOpen;

        return (
            <div className="mx-auto w-full max-w-[1180px] px-5 pb-24 pt-4 sm:px-8 sm:pt-6 lg:px-10">
                <div className="sticky top-0 z-20 max-[899px]:top-[62px]">
                    <Progress
                        value={readingProgress}
                        className="h-1.5 shadow-[0_1px_2px_rgba(22,24,27,0.06)]"
                        indicatorClassName="bg-ember"
                        aria-label="Lesson reading progress"
                    />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <Button type="button" variant="ghost" size="sm" onClick={backToGuide} className="-ml-2">
                        <ArrowLeft />
                        Back to guide
                    </Button>
                    <div className="flex items-center gap-2">
                        <Badge variant="muted" className="hidden sm:inline-flex">Lesson {entryNumber} of {totalLessons}</Badge>
                        <Button
                            type="button"
                            variant={isDone ? 'secondary' : 'outline'}
                            size="sm"
                            onClick={() => handleToggleLessonComplete(selectedLesson.id, selectedLesson.title)}
                        >
                            {isDone ? <CheckCircle2 /> : <Check />}
                            {isDone ? 'Completed' : 'Mark complete'}
                        </Button>
                    </div>
                </div>

                <div className="mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                    <div className="min-w-0">
                        <article
                            ref={articleRef}
                            className="rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-soft)] sm:p-9 lg:p-11"
                        >
                            <header>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="ember">Level {selectedLevel.id} · {prettyLevelTitle(selectedLevel.title)}</Badge>
                                    <Badge variant="outline" className="sm:hidden">Lesson {entryNumber} of {totalLessons}</Badge>
                                    <span className="inline-flex items-center gap-1.5 text-[0.85rem] text-ink-2">
                                        <Clock className="size-3.5 text-ink-3" aria-hidden="true" />
                                        {getLessonReadMinutes(selectedLesson)} min read
                                    </span>
                                </div>
                                <h1 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.6rem)] font-medium leading-[1.1] tracking-[-0.02em] text-ink">
                                    {selectedLesson.title}
                                </h1>
                                <p className="mt-3 text-[1.03rem] leading-relaxed text-ink-2">{meta.summary}</p>
                            </header>

                            <Separator className="my-6" />

                            {meta.takeaways?.length > 0 && (
                                <section className="rounded-2xl border border-line bg-paper p-5">
                                    <p className="flex items-center gap-2 text-[0.82rem] font-semibold uppercase tracking-[0.08em] text-ink-2">
                                        <ListChecks className="size-4 text-ember-ink" aria-hidden="true" />
                                        Key takeaways
                                    </p>
                                    <ul className="mt-3 grid gap-2">
                                        {meta.takeaways.map((takeaway) => (
                                            <li key={takeaway} className="flex items-start gap-2.5 text-[0.96rem] leading-relaxed text-ink">
                                                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ember" aria-hidden="true" />
                                                <span>{takeaway}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}

                            <section className="mt-8">
                                <p className="flex items-center gap-2 font-mono text-[0.74rem] font-medium uppercase tracking-[0.12em] text-ink-2">
                                    <BookOpen className="size-4 text-ember-ink" aria-hidden="true" />
                                    Chapter
                                </p>
                                <div className="mt-4 space-y-5 text-[1.04rem] leading-[1.8] text-[#25272B] sm:text-[1.07rem]">
                                    {paragraphs.map((paragraph, index) => (
                                        <p
                                            key={index}
                                            className={cn(
                                                index === 0 && 'first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-[3rem] first-letter:leading-[0.86] first-letter:font-medium first-letter:text-ember-ink'
                                            )}
                                        >
                                            {paragraph}
                                        </p>
                                    ))}
                                </div>
                            </section>

                            <section className="mt-10 rounded-2xl border border-line bg-paper p-5 sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="flex items-center gap-2 font-display text-[1.25rem] font-medium text-ink">
                                        <MessageCircle className="size-5 text-ember-ink" aria-hidden="true" />
                                        Reflection
                                    </h2>
                                    <Badge variant={reflectionSaved ? 'success' : 'muted'}>
                                        {reflectionSaved ? 'Saved to Mood timeline' : 'Saves to Mood timeline'}
                                    </Badge>
                                </div>
                                <p className="mt-1.5 text-[0.93rem] leading-relaxed text-ink-2">
                                    Answer any question. Your words are private and save to Mind → Mood timeline.
                                </p>

                                <div className="mt-5 grid gap-4">
                                    {selectedLesson.reflection.map((question, index) => {
                                        const fieldId = `fission-reflection-${selectedLesson.id}-${index}`;
                                        return (
                                            <div key={question} className="grid gap-2">
                                                <label htmlFor={fieldId} className="text-[0.94rem] font-medium leading-snug text-ink">
                                                    {question}
                                                </label>
                                                <Textarea
                                                    id={fieldId}
                                                    rows={3}
                                                    placeholder="Write your thoughts…"
                                                    value={reflections[`${selectedLesson.id}-${index}`] || ''}
                                                    onChange={(event) => handleReflectionChange(selectedLesson.id, index, event.target.value)}
                                                    disabled={isSavingReflection}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-[0.85rem] text-ink-2">
                                        {answersCount} of {selectedLesson.reflection.length} answered
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ember"
                                        onClick={() => { void saveLessonReflection(); }}
                                        disabled={isSavingReflection}
                                    >
                                        {isSavingReflection ? <Loader2 className="animate-spin" /> : <MessageCircle />}
                                        {isSavingReflection ? 'Saving reflection…' : reflectionSaved ? 'Save reflection again' : 'Save reflection'}
                                    </Button>
                                </div>
                            </section>

                            <section className="mt-6 overflow-hidden rounded-2xl bg-ink p-6 text-paper sm:p-7">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="flex items-center gap-2 font-display text-[1.25rem] font-medium text-paper">
                                        <Target className="size-5 text-[#F0A184]" aria-hidden="true" />
                                        Action challenge
                                    </h2>
                                    <Badge className="border-white/15 bg-white/10 text-[#F4F1EA]">
                                        Saves to Break it down
                                    </Badge>
                                </div>
                                <p className="mt-3 text-[1.06rem] leading-relaxed text-[#F4F1EA]">
                                    {selectedLesson.challenge}
                                </p>
                                <div className="mt-5 flex flex-wrap items-center gap-3">
                                    <Button
                                        type="button"
                                        variant="ember"
                                        onClick={() => { void acceptLessonChallenge(); }}
                                        disabled={isAcceptingChallenge || challengeAdded}
                                    >
                                        {isAcceptingChallenge ? <Loader2 className="animate-spin" /> : challengeAdded ? <Check /> : <Target />}
                                        {isAcceptingChallenge
                                            ? 'Saving challenge…'
                                            : challengeAdded ? 'Challenge added' : 'Accept challenge'}
                                    </Button>
                                    {challengeAdded && (
                                        <Link
                                            to="/study/assignments"
                                            className="inline-flex items-center gap-1 text-[0.9rem] font-medium text-[#F4F1EA] underline decoration-[#F0A184] underline-offset-4 hover:text-white"
                                        >
                                            Open in Break it down
                                            <ArrowRight className="size-3.5" aria-hidden="true" />
                                        </Link>
                                    )}
                                </div>
                            </section>
                        </article>

                        <nav className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Lesson navigation">
                            {prevEntry ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-auto justify-start gap-3 whitespace-normal px-4 py-3.5 text-left"
                                    onClick={() => openLesson(prevEntry)}
                                >
                                    <ChevronLeft className="shrink-0" />
                                    <span className="min-w-0">
                                        <span className="block text-[0.76rem] font-medium text-ink-2">Previous lesson</span>
                                        <span className="mt-0.5 block text-[0.94rem] font-medium leading-snug text-ink">{prevEntry.lesson.title}</span>
                                    </span>
                                </Button>
                            ) : (
                                <span aria-hidden="true" className="hidden sm:block" />
                            )}

                            {nextEntry ? (
                                <Button
                                    type="button"
                                    className="h-auto justify-between gap-3 whitespace-normal px-4 py-3.5 text-left sm:col-start-2"
                                    onClick={() => openLesson(nextEntry)}
                                >
                                    <span className="min-w-0">
                                        <span className="block text-[0.76rem] font-medium text-paper/70">Next lesson</span>
                                        <span className="mt-0.5 block text-[0.94rem] font-medium leading-snug">{nextEntry.lesson.title}</span>
                                    </span>
                                    <ChevronRight className="shrink-0" />
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    className="h-auto justify-between gap-3 px-4 py-3.5 sm:col-start-2"
                                    onClick={backToGuide}
                                >
                                    <span className="text-[0.94rem] font-medium">Finish and return to the guide</span>
                                    <CheckCircle2 className="shrink-0" />
                                </Button>
                            )}
                        </nav>
                    </div>

                    <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-[1.05rem]">
                                    <ListChecks className="size-4 text-ember-ink" aria-hidden="true" />
                                    Lesson checklist
                                </CardTitle>
                                <CardDescription>Tick each step in your own time.</CardDescription>
                            </CardHeader>
                            <CardContent className="pt-3">
                                <ul className="grid gap-3">
                                    {checklist.map((step) => (
                                        <ChecklistStep key={step.label} done={step.done}>{step.label}</ChecklistStep>
                                    ))}
                                </ul>
                                <Button
                                    type="button"
                                    variant={isDone ? 'secondary' : 'default'}
                                    className="mt-4 w-full"
                                    onClick={() => handleToggleLessonComplete(selectedLesson.id, selectedLesson.title)}
                                >
                                    {isDone ? <Undo2 /> : <CheckCircle2 />}
                                    {isDone ? 'Completed — tap to undo' : 'Mark lesson complete'}
                                </Button>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-[1.05rem]">
                                    <Sparkles className="size-4 text-ember-ink" aria-hidden="true" />
                                    Try it now
                                </CardTitle>
                                <CardDescription>Do the two-minute entry point. Nothing else.</CardDescription>
                            </CardHeader>
                            <CardContent className="pt-3">
                                {habitsLoading && fissionAtoms.length === 0 ? (
                                    <p className="flex items-center gap-2 text-[0.9rem] text-ink-2">
                                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                        Loading your habit steps…
                                    </p>
                                ) : (
                                    <QuickFissionList
                                        atoms={fissionAtoms}
                                        todayLog={todayLog}
                                        savingAtomId={savingAtomId}
                                        onToggle={handleQuickLog}
                                    />
                                )}
                            </CardContent>
                        </Card>

                        <Button asChild variant="ghost" size="sm" className="justify-start">
                            <Link to="/guides">
                                <Compass />
                                All StudyBud guides
                            </Link>
                        </Button>
                    </aside>
                </div>
            </div>
        );
    }

    // ---------------------------------------------------------------- Guide home
    return (
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-24 pt-6 sm:px-8 sm:pt-8 lg:px-10">
            <header className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8 lg:p-10">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(228,87,46,0.16),transparent_65%)]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-28 right-36 size-64 rounded-full bg-[radial-gradient(circle,rgba(45,91,208,0.10),transparent_65%)]"
                />
                <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center">
                    <div>
                        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[0.84rem] font-medium text-ink-2">
                            <Link
                                to="/habits"
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-ink-2 transition-colors hover:border-line-2 hover:text-ink"
                            >
                                Habits
                            </Link>
                            <ChevronRight className="size-3.5 text-ink-3" aria-hidden="true" />
                            <span>Fission guide</span>
                        </nav>

                        <h1 className="mt-4 font-display text-[clamp(2.1rem,4.4vw,3.15rem)] font-medium leading-[1.05] tracking-[-0.025em] text-ink">
                            The Fission Principle
                        </h1>
                        <p className="mt-4 max-w-2xl text-[1.06rem] leading-relaxed text-ink-2">
                            Big habits split into tiny steps. Learn the eight lessons behind lasting habits,
                            then log a two-minute step today.
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <Button type="button" size="lg" onClick={() => openLesson(nextActionEntry)}>
                                {completedCount === 0 && !resumeEntry
                                    ? 'Start lesson 1'
                                    : completedCount >= totalLessons
                                        ? 'Review the guide'
                                        : `Continue lesson ${nextActionEntry.lesson.id}`}
                                <ArrowRight />
                            </Button>
                            <Button type="button" variant="outline" size="lg" onClick={scrollToHowItWorks}>
                                <HelpCircle />
                                How this guide works
                            </Button>
                            <Button asChild variant="ghost" size="lg">
                                <Link to="/guides">
                                    <Compass />
                                    All guides
                                </Link>
                            </Button>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9rem] text-ink-2">
                            <span className="inline-flex items-center gap-1.5">
                                <BookOpen className="size-4 text-ink-3" aria-hidden="true" />
                                {totalLessons} lessons
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <ListChecks className="size-4 text-ink-3" aria-hidden="true" />
                                {FISSION_LEVELS.length} levels
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Clock className="size-4 text-ink-3" aria-hidden="true" />
                                {minReadMinutes}–{maxReadMinutes} minutes each
                            </span>
                        </div>
                    </div>

                    <FissionOrbitVisual completed={completedCount} total={totalLessons} />
                </div>
            </header>

            {/* How this guide works */}
            <section ref={howItWorksRef} className="mt-10 scroll-mt-6" aria-labelledby="fission-guide-heading">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="font-mono text-[0.74rem] font-medium uppercase tracking-[0.12em] text-ember-ink">Guide</p>
                        <h2 id="fission-guide-heading" className="mt-1 font-display text-[1.55rem] font-medium text-ink">
                            How this guide works
                        </h2>
                    </div>
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button type="button" variant="outline" size="sm">
                                <HelpCircle />
                                Guide at a glance
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Using the Fission guide</DialogTitle>
                                <DialogDescription>
                                    Four small steps. Do them in any order, and repeat the ones that help.
                                </DialogDescription>
                            </DialogHeader>
                            <ol className="grid gap-3">
                                {FISSION_GUIDE_STEPS.map((step) => (
                                    <li key={step.id} className="flex gap-3 rounded-xl border border-line bg-paper p-3.5">
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-ink font-mono text-[0.72rem] font-medium text-paper">
                                            {step.number}
                                        </span>
                                        <span>
                                            <span className="block text-[0.95rem] font-semibold text-ink">{step.title}</span>
                                            <span className="mt-0.5 block text-[0.9rem] leading-relaxed text-ink-2">{step.detail}</span>
                                        </span>
                                    </li>
                                ))}
                            </ol>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                                <span className="text-[0.85rem] text-ink-2">Need help with another part of StudyBud?</span>
                                <Button asChild variant="outline" size="sm">
                                    <Link to="/guides">Open all guides</Link>
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {FISSION_GUIDE_STEPS.map((step) => {
                        const StepIcon = GUIDE_STEP_ICONS[step.id] || BookOpen;
                        return (
                            <Card key={step.id} className="gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-ember-line hover:shadow-[var(--shadow-medium)]">
                                <div className="flex items-center justify-between">
                                    <span className="flex size-10 items-center justify-center rounded-xl border border-ember-line bg-ember-wash text-ember-ink">
                                        <StepIcon className="size-5" aria-hidden="true" />
                                    </span>
                                    <span className="font-mono text-[0.8rem] font-medium tracking-[0.08em] text-ink-2">{step.number}</span>
                                </div>
                                <div>
                                    <h3 className="font-display text-[1.08rem] font-medium leading-snug text-ink">{step.title}</h3>
                                    <p className="mt-1.5 text-[0.92rem] leading-relaxed text-ink-2">{step.detail}</p>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </section>

            {/* Lessons + Quick Fission */}
            <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
                <section aria-labelledby="fission-lessons-heading">
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <p className="font-mono text-[0.74rem] font-medium uppercase tracking-[0.12em] text-ember-ink">Curriculum</p>
                            <h2 id="fission-lessons-heading" className="mt-1 font-display text-[1.55rem] font-medium text-ink">
                                The lessons
                            </h2>
                        </div>
                        <div className="min-w-[190px] flex-1 sm:max-w-[240px]">
                            <div className="flex items-center justify-between text-[0.84rem] font-medium text-ink-2">
                                <span>Your progress</span>
                                <span>{completedCount} of {totalLessons} done</span>
                            </div>
                            <Progress value={completionPct} className="mt-2" aria-label="Guide completion" />
                        </div>
                    </div>

                    <Tabs value={activeLevelId} onValueChange={setActiveLevelId}>
                        <TabsList aria-label="Choose a Fission level">
                            {FISSION_LEVELS.map((level) => {
                                const levelDone = level.lessons.filter((lesson) => completedSet.has(lesson.id)).length;
                                return (
                                    <TabsTrigger key={level.id} value={String(level.id)}>
                                        <span>Level {level.id}</span>
                                        <span className="font-normal">{prettyLevelTitle(level.title)}</span>
                                        <span className="rounded-full bg-paper-2 px-2 text-[0.72rem] font-medium text-ink-2">
                                            {levelDone}/{level.lessons.length}
                                        </span>
                                    </TabsTrigger>
                                );
                            })}
                        </TabsList>

                        {FISSION_LEVELS.map((level) => (
                            <TabsContent key={level.id} value={String(level.id)}>
                                <p className="mb-4 max-w-2xl text-[0.97rem] leading-relaxed text-ink-2">
                                    {LEVEL_META[level.id]?.description}
                                </p>

                                <div className="grid gap-3">
                                    {level.lessons.map((lesson) => {
                                        const entry = allLessons.find((item) => item.lesson.id === lesson.id);
                                        const entryNumber = allLessons.findIndex((item) => item.lesson.id === lesson.id) + 1;
                                        const meta = LESSON_META[lesson.id] || { summary: '', takeaways: [] };
                                        const isDone = completedSet.has(lesson.id);
                                        const isNext = nextEntry?.lesson.id === lesson.id && !isDone;
                                        const isLastOpened = lastLessonId === lesson.id && !isDone && !isNext;
                                        const LessonIcon = LESSON_ICONS[lesson.id] || BookOpen;

                                        return (
                                            <button
                                                key={lesson.id}
                                                type="button"
                                                onClick={() => openLesson(entry)}
                                                className="group flex w-full flex-col gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-[0_1px_2px_rgba(22,24,27,0.04)] transition-all hover:-translate-y-0.5 hover:border-ember-line hover:shadow-[var(--shadow-medium)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-ink sm:flex-row sm:items-center"
                                            >
                                                <span
                                                    className={cn(
                                                        'flex size-12 shrink-0 items-center justify-center rounded-xl border',
                                                        isDone
                                                            ? 'border-[#C7DAE0] bg-[#E5EEF1] text-[#2F5566]'
                                                            : 'border-ember-line bg-ember-wash text-ember-ink'
                                                    )}
                                                >
                                                    {isDone
                                                        ? <CheckCircle2 className="size-6" aria-hidden="true" />
                                                        : <LessonIcon className="size-5" aria-hidden="true" />}
                                                </span>

                                                <span className="min-w-0 flex-1">
                                                    <span className="flex flex-wrap items-center gap-2">
                                                        <span className="font-mono text-[0.74rem] font-medium tracking-[0.08em] text-ink-2">
                                                            LESSON {String(entryNumber).padStart(2, '0')}
                                                        </span>
                                                        {isDone && <Badge variant="success"><Check /> Done</Badge>}
                                                        {isNext && <Badge variant="ember">Up next</Badge>}
                                                        {isLastOpened && <Badge variant="cobalt">Keep going</Badge>}
                                                    </span>
                                                    <span className="mt-1 block font-display text-[1.2rem] font-medium leading-snug text-ink transition-colors group-hover:text-ember-ink">
                                                        {lesson.title}
                                                    </span>
                                                    <span className="mt-1.5 block text-[0.93rem] leading-relaxed text-ink-2">
                                                        {meta.summary}
                                                    </span>
                                                    <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.85rem] text-ink-2">
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <Clock className="size-3.5 text-ink-3" aria-hidden="true" />
                                                            {getLessonReadMinutes(lesson)} min read
                                                        </span>
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <PenLine className="size-3.5 text-ink-3" aria-hidden="true" />
                                                            {lesson.reflection.length} reflection prompts
                                                        </span>
                                                    </span>
                                                </span>

                                                <span
                                                    aria-hidden="true"
                                                    className="flex size-9 shrink-0 items-center justify-center self-end rounded-full border border-line bg-paper text-ink-2 transition-all group-hover:border-ink group-hover:bg-ink group-hover:text-paper sm:self-center"
                                                >
                                                    <ArrowRight className="size-4" />
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </TabsContent>
                        ))}
                    </Tabs>
                </section>

                <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
                    <Card>
                        <CardHeader>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-[1.15rem]">
                                        <Zap className="size-4 text-ember-ink" aria-hidden="true" />
                                        Quick Fission
                                    </CardTitle>
                                    <CardDescription className="mt-1.5">
                                        Just do the entry point. Nothing else.
                                    </CardDescription>
                                </div>
                                {fissionAtoms.length > 0 && (
                                    <Badge variant={doneToday === fissionAtoms.length ? 'success' : 'ember'}>
                                        {doneToday}/{fissionAtoms.length} today
                                    </Badge>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="pt-3">
                            {habitsLoading && fissionAtoms.length === 0 ? (
                                <p className="flex items-center gap-2 text-[0.9rem] text-ink-2">
                                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                    Loading your habit steps…
                                </p>
                            ) : (
                                <QuickFissionList
                                    atoms={fissionAtoms}
                                    todayLog={todayLog}
                                    savingAtomId={savingAtomId}
                                    onToggle={handleQuickLog}
                                />
                            )}

                            {fissionAtoms.length > 0 && (
                                <p className="mt-3 text-[0.85rem] leading-relaxed text-ink-2">
                                    Logged steps count toward your daily habit streak. Tap <span className="font-medium text-ink">Done</span> to undo.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="bg-paper">
                        <CardContent className="p-5">
                            <p className="font-mono text-[0.74rem] font-medium uppercase tracking-[0.12em] text-ink-2">The Fission recipe</p>
                            <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.92rem] font-medium text-ink">
                                <span className="rounded-lg border border-line bg-white px-2.5 py-1.5">Big habit</span>
                                <ArrowRight className="size-4 text-ember-ink" aria-hidden="true" />
                                <span className="rounded-lg border border-ember-line bg-ember-wash px-2.5 py-1.5 text-ember-ink">2-minute step</span>
                                <ArrowRight className="size-4 text-ember-ink" aria-hidden="true" />
                                <span className="rounded-lg border border-line bg-white px-2.5 py-1.5">Log today</span>
                            </div>
                            <Separator className="my-4" />
                            <div className="grid gap-2.5">
                                <Link
                                    to="/habits"
                                    className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-2.5 text-[0.9rem] font-medium text-ink transition-colors hover:border-ember-line hover:text-ember-ink"
                                >
                                    Manage my habits
                                    <ArrowRight className="size-4" aria-hidden="true" />
                                </Link>
                                <Link
                                    to="/mind/timeline"
                                    className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-2.5 text-[0.9rem] font-medium text-ink transition-colors hover:border-ember-line hover:text-ember-ink"
                                >
                                    Read my reflections
                                    <ArrowRight className="size-4" aria-hidden="true" />
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </aside>
            </div>

            {/* FAQ */}
            <section className="mt-12" aria-labelledby="fission-faq-heading">
                <p className="font-mono text-[0.74rem] font-medium uppercase tracking-[0.12em] text-ember-ink">Questions</p>
                <h2 id="fission-faq-heading" className="mt-1 font-display text-[1.55rem] font-medium text-ink">
                    Fission, explained simply
                </h2>
                <Card className="mt-4 px-5 sm:px-6">
                    <Accordion type="single" collapsible defaultValue={FISSION_FAQ[0].question}>
                        {FISSION_FAQ.map((item) => (
                            <AccordionItem key={item.question} value={item.question}>
                                <AccordionTrigger>{item.question}</AccordionTrigger>
                                <AccordionContent>{item.answer}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </Card>
            </section>
        </div>
    );
};

export default Fission;
