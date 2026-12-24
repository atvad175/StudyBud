import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, Brain, Flame, Activity, Layers } from 'lucide-react';
import LandingLayout from './LandingLayout';
import BlueprintReveal from '../../components/landing/BlueprintReveal';
import ExplodedView from '../../components/landing/ExplodedView';
import MemoryCore from '../../components/landing/MemoryCore';
import './landingEffects.css';

const DOCK_SECTIONS = [
    { id: 'today', label: 'Today' },
    { id: 'system', label: 'System' },
    { id: 'core', label: 'Memory' },
    { id: 'surface', label: 'Under the surface' },
    { id: 'layers', label: 'Layers' },
    { id: 'start', label: 'Start' },
];

const FOCUS_TOTAL = 25 * 60;

/**
 * Jelly scroll: cards lean a fraction of a degree into the direction of
 * travel, then settle. One shared rAF writes a single custom property.
 */
const useJellyScroll = (rootRef) => {
    useEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;

        const items = Array.from(root.querySelectorAll('[data-jelly]'));
        if (!items.length) return undefined;

        let last = window.scrollY;
        let current = 0;
        let frame = 0;

        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

        const tick = () => {
            frame = 0;
            const now = window.scrollY;
            const delta = now - last;
            last = now;

            const target = clamp(delta * 0.035, -0.9, 0.9);
            current += (target - current) * 0.18;
            if (Math.abs(current) < 0.006) current = 0;

            for (const item of items) {
                item.style.setProperty('--jelly', `${current.toFixed(3)}deg`);
            }

            if (current !== 0) frame = requestAnimationFrame(tick);
        };

        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(tick);
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (frame) cancelAnimationFrame(frame);
            for (const item of items) item.style.removeProperty('--jelly');
        };
    }, [rootRef]);
};

/**
 * Pointer tilt: the panel leans toward the cursor and writes the cursor
 * position as --gx / --gy so a glass sheen can follow it.
 */
const useTilt = (ref, max = 5) => {
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
        if (reduced || !fine) return undefined;

        let frame = 0;
        let tx = 0;
        let ty = 0;
        let x = 0;
        let y = 0;

        const tick = () => {
            frame = 0;
            x += (tx - x) * 0.12;
            y += (ty - y) * 0.12;
            el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${(x * max).toFixed(2)}deg`);
            if (Math.abs(tx - x) > 0.002 || Math.abs(ty - y) > 0.002) {
                frame = requestAnimationFrame(tick);
            }
        };

        const move = (event) => {
            const rect = el.getBoundingClientRect();
            tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
            el.style.setProperty('--gx', `${((tx + 1) / 2 * 100).toFixed(1)}%`);
            el.style.setProperty('--gy', `${((ty + 1) / 2 * 100).toFixed(1)}%`);
            if (!frame) frame = requestAnimationFrame(tick);
        };

        const leave = () => {
            tx = 0;
            ty = 0;
            if (!frame) frame = requestAnimationFrame(tick);
        };

        el.addEventListener('pointermove', move, { passive: true });
        el.addEventListener('pointerleave', leave);

        return () => {
            if (frame) cancelAnimationFrame(frame);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerleave', leave);
            el.style.removeProperty('--rx');
            el.style.removeProperty('--ry');
        };
    }, [ref, max]);
};

/** Highlights the dock dot for the section that sits in the middle of the screen. */
const useSectionSpy = (sections) => {
    const [active, setActive] = useState(sections[0]?.id ?? '');

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return undefined;
        const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean);
        if (!els.length) return undefined;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) setActive(entry.target.id);
                });
            },
            { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
        );
        els.forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, [sections]);

    return active;
};

const RecallMock = () => {
    const [flipped, setFlipped] = useState(false);

    return (
        <button
            type="button"
            className={`recall-mock ${flipped ? 'is-flipped' : ''}`}
            onClick={() => setFlipped((value) => !value)}
            aria-pressed={flipped}
            aria-label="Flip the flashcard to see the answer"
        >
            <span className="recall-mock__tag">
                Flashcard · Biochemistry <em>{flipped ? 'Tap to hide' : 'Tap to flip'}</em>
            </span>
            <span className="recall-mock__body">
                <span className="recall-mock__face recall-mock__face--front">
                    Which enzyme phosphorylates glucose in glycolysis?
                </span>
                <span className="recall-mock__face recall-mock__face--back">
                    Hexokinase — glucokinase in the liver.
                </span>
            </span>
            <span className="recall-mock__next">
                <span>Again · Hard · Good</span>
                <span>Due in 4 days</span>
            </span>
        </button>
    );
};

const LandingPage = () => {
    const navigate = useNavigate();
    const jellyRef = useRef(null);
    const panelRef = useRef(null);
    const activeSection = useSectionSpy(DOCK_SECTIONS);
    const [focusLeft, setFocusLeft] = useState(17 * 60 + 42);

    useJellyScroll(jellyRef);
    useTilt(panelRef);

    useEffect(() => {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (reduced) return undefined;
        const id = window.setInterval(() => {
            setFocusLeft((value) => (value <= 1 ? FOCUS_TOTAL : value - 1));
        }, 1000);
        return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('visible');
                    entry.target.querySelectorAll('.stagger-item').forEach((child, idx) => {
                        setTimeout(() => child.classList.add('visible'), idx * 90);
                    });
                });
            },
            { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
        );

        document.querySelectorAll('.reveal-section').forEach((el) => observer.observe(el));

        return () => observer.disconnect();
    }, []);

    const signUp = () => navigate('/login', { state: { mode: 'signup' } });
    const toBento = () => document.getElementById('system')?.scrollIntoView({ behavior: 'smooth' });
    const jumpTo = (id) => () =>
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const handleCardGlow = (event) => {
        const el = event.currentTarget;
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
    };

    const focusMinutes = String(Math.floor(focusLeft / 60)).padStart(2, '0');
    const focusSeconds = String(focusLeft % 60).padStart(2, '0');
    const ringOffset = (100 - (focusLeft / FOCUS_TOTAL) * 100).toFixed(1);

    return (
        <LandingLayout>
            <nav className="page-dock" aria-label="Page sections">
                {DOCK_SECTIONS.map((section) => (
                    <button
                        key={section.id}
                        type="button"
                        className={`page-dock__dot ${activeSection === section.id ? 'is-active' : ''}`}
                        aria-label={section.label}
                        aria-current={activeSection === section.id ? 'true' : undefined}
                        onClick={jumpTo(section.id)}
                    >
                        <span className="page-dock__tip">{section.label}</span>
                    </button>
                ))}
            </nav>

            <section id="today" className="landing-hero">
                <div className="hero-ambient" aria-hidden="true">
                    <span className="hero-glow hero-glow--ember" />
                    <span className="hero-glow hero-glow--cobalt" />
                    <span className="hero-dots" />
                </div>

                <div className="hero-copy">
                    <p
                        className="hero-eyebrow hero-rise"
                        style={{ '--d': '0.05s' }}
                    >
                        Student OS · Spaced recall
                    </p>

                    <h1 className="hero-title">
                        <span className="hero-line">
                            <span style={{ '--d': '0.14s' }}>Study once.</span>
                        </span>
                        <span className="hero-line hero-title__quiet">
                            <span style={{ '--d': '0.26s' }}>Remember it for good.</span>
                        </span>
                    </h1>

                    <p className="hero-lede hero-rise" style={{ '--d': '0.42s' }}>
                        StudyBud turns your notes into a plan it can defend: what to review today, how long to
                        focus, and which habit is quietly slipping. One workspace instead of six apps.
                    </p>

                    <div className="hero-actions hero-rise" style={{ '--d': '0.54s' }}>
                        <button type="button" onClick={signUp} className="btn-primary large-btn">
                            Start free <ArrowRight size={16} aria-hidden />
                        </button>
                        <button type="button" onClick={toBento} className="hero-quiet">
                            See what is inside <ArrowDown size={15} aria-hidden />
                        </button>
                    </div>

                    <ul className="hero-spec hero-rise" style={{ '--d': '0.68s' }}>
                        <li>Spaced recall</li>
                        <li>Focus timer</li>
                        <li>Exam practice</li>
                        <li>Free in beta</li>
                    </ul>
                </div>

                {/* Product panel: the actual object the page is selling. */}
                <div className="hero-panel-wrap">
                    <div className="hero-panel-entrance">
                        <div className="hero-panel" ref={panelRef} aria-hidden="true">
                            <div className="panel-bar">
                                <span className="panel-dots">
                                    <span />
                                    <span />
                                    <span />
                                </span>
                                <span className="panel-url">studybud.app / today</span>
                                <span className="panel-synced">Synced</span>
                            </div>

                            <div className="panel-body">
                                <div className="panel-rail">
                                    <span className="panel-rail__title">Workspace</span>
                                    <span className="panel-nav is-active">
                                        <em />
                                        Today
                                    </span>
                                    <span className="panel-nav">
                                        <em />
                                        Habits
                                    </span>
                                    <span className="panel-nav">
                                        <em />
                                        Focus
                                    </span>
                                    <span className="panel-nav">
                                        <em />
                                        Recall
                                    </span>
                                    <span className="panel-nav">
                                        <em />
                                        Mind
                                    </span>
                                    <span className="panel-rail__foot">Beta · local first</span>
                                </div>

                                <div className="panel-main">
                                    <div>
                                        <p className="panel-date">Monday, 8 December</p>
                                        <h2 className="panel-title">One thing first.</h2>
                                    </div>

                                    <div className="panel-focus">
                                        <span className="panel-ring">
                                            <svg viewBox="0 0 44 44" aria-hidden="true">
                                                <circle className="panel-ring__track" cx="22" cy="22" r="18" />
                                                <circle
                                                    className="panel-ring__value"
                                                    cx="22"
                                                    cy="22"
                                                    r="18"
                                                    pathLength="100"
                                                    style={{ strokeDashoffset: ringOffset }}
                                                />
                                            </svg>
                                            <span>25</span>
                                        </span>
                                        <div>
                                            <span className="panel-focus__label">Focus block</span>
                                            <span className="panel-focus__time">
                                                {focusMinutes}:{focusSeconds} <span>of 25 min</span>
                                            </span>
                                        </div>
                                        <span className="panel-focus__resume">Resume</span>
                                    </div>

                                    <ul className="panel-list">
                                        <li className="panel-item is-done">
                                            <span className="panel-check is-done" />
                                            <span className="panel-item__text">
                                                <span className="panel-item__title">Habit · Read ten pages</span>
                                                <span className="panel-item__meta">done at 07:20</span>
                                            </span>
                                            <span className="panel-tag">habit</span>
                                        </li>
                                        <li className="panel-item">
                                            <span className="panel-check" />
                                            <span className="panel-item__text">
                                                <span className="panel-item__title">Recall · Cell respiration</span>
                                                <span className="panel-item__meta">12 cards due · 6 min</span>
                                            </span>
                                            <span className="panel-tag is-hot">now</span>
                                        </li>
                                        <li className="panel-item">
                                            <span className="panel-check" />
                                            <span className="panel-item__text">
                                                <span className="panel-item__title">Practice · Kinematics set B</span>
                                                <span className="panel-item__meta">18 questions · 25 min</span>
                                            </span>
                                            <span className="panel-tag">exam</span>
                                        </li>
                                    </ul>

                                    <div className="panel-foot">
                                        <span className="panel-stat">
                                            <strong>42</strong>
                                            <span>day streak</span>
                                        </span>
                                        <span className="panel-stat">
                                            <strong>3h 10m</strong>
                                            <span>focus this week</span>
                                        </span>
                                        <span className="panel-stat">
                                            <strong>86%</strong>
                                            <span>retention</span>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="hero-chip hero-chip--a" aria-hidden="true">
                        <div className="hero-chip__inner">
                            <span className="hero-chip__dot is-ember" />
                            <span>
                                <strong>12 cards</strong> due now
                            </span>
                        </div>
                    </div>
                    <div className="hero-chip hero-chip--b" aria-hidden="true">
                        <div className="hero-chip__inner">
                            <span className="hero-chip__dot is-cobalt" />
                            <span>
                                <strong>86%</strong> retention
                            </span>
                        </div>
                    </div>
                    <div className="hero-chip hero-chip--c" aria-hidden="true">
                        <div className="hero-chip__inner">
                            <span className="hero-chip__dot is-ink" />
                            <span>
                                <strong>3h 10m</strong> focused
                            </span>
                        </div>
                    </div>

                    <p className="hero-figure hero-rise" style={{ '--d': '0.95s' }}>
                        The Today card — one next step, drawn from your own history.
                    </p>
                </div>
            </section>

            <section id="system" ref={jellyRef} className="reveal-section land-section bento-section">
                <div className="bento-head stagger-item">
                    <div>
                        <p className="eyebrow section-head__label">The system</p>
                        <h2>Everything in one place.</h2>
                    </div>
                    <p>
                        Habits, focus, schedule, mood and subjects share one memory of you — so you spend less
                        time juggling apps and more time learning.
                    </p>
                </div>

                <div className="bento-grid stagger-item">
                    <article
                        className="bento-box"
                        data-jelly
                        style={{
                            '--jelly-depth': 0.6,
                            '--card-accent': 'var(--ember)',
                            '--card-glow': 'rgba(228, 87, 46, 0.42)',
                        }}
                        onPointerMove={handleCardGlow}
                    >
                        <div className="bento-label">
                            <span>01 — Coach</span>
                            <Brain size={17} strokeWidth={1.6} aria-hidden />
                        </div>
                        <h3 className="bento-title">Bud asks the question back.</h3>
                        <p className="bento-desc">
                            Instead of handing you an answer, the AI coach makes you retrieve it. Then it adapts:
                            candid, ruthless, or warm, depending on the day you are having.
                        </p>
                        <div className="bento-visual">
                            <div className="ai-chat-mock">
                                <div className="chat-bubble ai">
                                    Say the main idea of what you just read, without looking at the book.
                                </div>
                                <div className="chat-bubble user">
                                    Speed changes over time, so acceleration is the rate of that change.
                                </div>
                            </div>
                        </div>
                    </article>

                    <article
                        className="bento-box"
                        data-jelly
                        style={{
                            '--jelly-depth': 1.1,
                            '--card-accent': 'var(--ember)',
                            '--card-glow': 'rgba(228, 87, 46, 0.42)',
                        }}
                        onPointerMove={handleCardGlow}
                    >
                        <div className="bento-label">
                            <span>02 — Habits</span>
                            <Flame size={17} strokeWidth={1.6} aria-hidden />
                        </div>
                        <h3 className="bento-title">Small wins you can actually see.</h3>
                        <p className="bento-desc">
                            Pick one habit small enough to start today. Mark it done. The streak is the proof —
                            and a missed day adjusts the plan instead of shaming you.
                        </p>
                        <div className="bento-visual">
                            <div className="streak-mock">
                                <div className="streak-mock__count">
                                    42<span>days</span>
                                </div>
                                <div className="streak-mock__week">
                                    {[1, 1, 1, 1, 1, 1, 0].map((done, i) => (
                                        <span
                                            key={i}
                                            className={
                                                done
                                                    ? 'streak-mock__day'
                                                    : 'streak-mock__day is-empty'
                                            }
                                            style={{ '--i': i }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </article>

                    <article
                        className="bento-box"
                        data-jelly
                        style={{
                            '--jelly-depth': 0.8,
                            '--card-accent': 'var(--cobalt)',
                            '--card-glow': 'rgba(45, 91, 208, 0.4)',
                        }}
                        onPointerMove={handleCardGlow}
                    >
                        <div className="bento-label">
                            <span>03 — Time</span>
                            <Activity size={17} strokeWidth={1.6} aria-hidden />
                        </div>
                        <h3 className="bento-title">Plan around your real energy.</h3>
                        <p className="bento-desc">
                            Note when you actually focus well, then put the hard work there. StudyBud matches
                            tasks to those hours instead of a perfect schedule you cannot keep.
                        </p>
                        <div className="bento-visual">
                            <div className="energy-mock">
                                {[
                                    { h: 38, state: '' },
                                    { h: 74, state: 'is-peak' },
                                    { h: 88, state: 'is-peak' },
                                    { h: 46, state: '' },
                                    { h: 34, state: '' },
                                    { h: 64, state: 'is-now' },
                                    { h: 28, state: '' },
                                ].map((bar, i) => (
                                    <span
                                        key={i}
                                        className={`energy-mock__bar ${bar.state}`.trim()}
                                        style={{ height: `${bar.h}%`, '--i': i }}
                                    />
                                ))}
                            </div>
                        </div>
                    </article>

                    <article
                        className="bento-box"
                        data-jelly
                        style={{
                            '--jelly-depth': 0.95,
                            '--card-accent': 'var(--cobalt)',
                            '--card-glow': 'rgba(45, 91, 208, 0.4)',
                        }}
                        onPointerMove={handleCardGlow}
                    >
                        <div className="bento-label">
                            <span>04 — Recall</span>
                            <Layers size={17} strokeWidth={1.6} aria-hidden />
                        </div>
                        <h3 className="bento-title">Revision lands before you forget.</h3>
                        <p className="bento-desc">
                            Cards and exam questions reschedule themselves by how close you are to forgetting,
                            so the review happens on the day it changes the outcome.
                        </p>
                        <div className="bento-visual">
                            <RecallMock />
                        </div>
                    </article>
                </div>
            </section>

            <section id="core" className="reveal-section land-section core-section" aria-labelledby="core-title">
                <div className="section-head">
                    <div>
                        <p className="eyebrow section-head__label">The memory core</p>
                        <h2 id="core-title">Three signals. One model of you.</h2>
                    </div>
                    <p>
                        Every habit you tick, every focus block you finish and every card you recall feeds the
                        same small model. Move your cursor across it and watch the rings turn.
                    </p>
                </div>

                <div className="core-grid stagger-item">
                    <div className="core-stage" data-jelly style={{ '--jelly-depth': 0.55 }}>
                        <MemoryCore />
                        <span className="core-float core-float--ember">
                            <i className="core-dot" />
                            Habits <strong>42d</strong>
                        </span>
                        <span className="core-float core-float--cobalt">
                            <i className="core-dot" />
                            Recall <strong>86%</strong>
                        </span>
                        <span className="core-float core-float--ink">
                            <i className="core-dot" />
                            Focus <strong>3h 10m</strong>
                        </span>
                        <span className="core-stage__hint">Move to turn the model</span>
                    </div>

                    <div className="core-side">
                        <ol className="core-list">
                            <li className="core-row is-ember" style={{ '--w': '72%', '--d': '0.05s' }}>
                                <span className="core-row__dot" />
                                <div>
                                    <strong>Habits</strong>
                                    <p>What you did today, and how long you have kept it going.</p>
                                </div>
                                <span className="core-row__meter"><i /></span>
                            </li>
                            <li className="core-row is-cobalt" style={{ '--w': '86%', '--d': '0.18s' }}>
                                <span className="core-row__dot" />
                                <div>
                                    <strong>Recall</strong>
                                    <p>How well each idea held up the last time it was tested.</p>
                                </div>
                                <span className="core-row__meter"><i /></span>
                            </li>
                            <li className="core-row is-ink" style={{ '--w': '64%', '--d': '0.31s' }}>
                                <span className="core-row__dot" />
                                <div>
                                    <strong>Focus</strong>
                                    <p>When your attention actually works, so hard work lands there.</p>
                                </div>
                                <span className="core-row__meter"><i /></span>
                            </li>
                        </ol>
                        <p className="core-note">
                            One shared memory means the app never asks you to plan what it already knows you
                            should do next.
                        </p>
                    </div>
                </div>
            </section>

            <section id="surface" className="reveal-section motion-section" aria-labelledby="surface-title">
                <div className="section-head">
                    <div>
                        <p className="eyebrow section-head__label">Under the surface</p>
                        <h2 id="surface-title">Look underneath.</h2>
                    </div>
                    <p>
                        The interface is the surface of a system that already knows what you should do next.
                        Move the cursor across the desk to see what it is sitting on.
                    </p>
                </div>

                <BlueprintReveal
                    src="/media/desk-flatlay.jpg"
                    eyebrow="One memory"
                    title="Every tool reads the same history of you."
                    note="Move your cursor to look underneath"
                >
                    <p>
                        Your streak, your focus minutes and your recall history are the same data, read three
                        ways. That is why the app can pick the next task instead of handing you a blank planner.
                    </p>
                </BlueprintReveal>
            </section>

            <ExplodedView />

            <section id="story" className="reveal-section land-section">
                <div className="editorial stagger-item">
                    <div>
                        <p className="eyebrow">Who it is for</p>
                        <h2>Tired of starting over every Monday.</h2>
                    </div>
                    <div className="editorial__body">
                        <p>
                            StudyBud is for students and lifelong learners who want a calmer way to plan their
                            work, practise what they learn, and build routines that last. Start with one task,
                            use the tools that help, and grow the system as you go.
                        </p>
                        <p>
                            Create an account to keep your profile and study progress across sessions. Free
                            while we are in beta, and no credit card at any point.
                        </p>
                        <p className="editorial__note">
                            Currently email-and-password sign-in. Google and Microsoft sign-in are not available
                            yet.
                        </p>
                    </div>
                </div>
            </section>

            <section id="start" className="cta-band">
                <div className="cta-band__glow cta-band__glow--a" aria-hidden="true" />
                <div className="cta-band__glow cta-band__glow--b" aria-hidden="true" />
                <span className="cta-band__ring" aria-hidden="true" />
                <div className="cta-band__inner">
                    <p className="eyebrow">Free while in beta</p>
                    <h2>Start with one thing today.</h2>
                    <p className="cta-band__lede">
                        Set up your profile in a few short steps, then let the app carry the remembering.
                    </p>
                    <button type="button" onClick={signUp} className="btn-primary large-btn">
                        Create your free account <ArrowRight size={16} aria-hidden />
                    </button>
                    <p className="cta-band__foot">Email and password · No card · Leave whenever</p>
                </div>
            </section>
        </LandingLayout>
    );
};

export default LandingPage;
