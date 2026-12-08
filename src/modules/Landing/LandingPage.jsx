import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, Brain, Flame, Activity, Layers } from 'lucide-react';
import LandingLayout from './LandingLayout';
import BlueprintReveal from '../../components/landing/BlueprintReveal';
import ExplodedView from '../../components/landing/ExplodedView';
import './landingEffects.css';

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

const LandingPage = () => {
    const navigate = useNavigate();
    const jellyRef = useRef(null);

    useJellyScroll(jellyRef);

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
    const toBento = () => document.getElementById('bento')?.scrollIntoView({ behavior: 'smooth' });

    return (
        <LandingLayout>
            <section className="landing-hero">
                <div className="hero-copy">
                    <p className="hero-eyebrow">Student OS · Spaced recall</p>

                    <h1 className="hero-title">
                        Study once.
                        <br />
                        <span className="hero-title__quiet">Remember it for good.</span>
                    </h1>

                    <p className="hero-lede">
                        StudyBud turns your notes into a plan it can defend: what to review today, how long to
                        focus, and which habit is quietly slipping. One workspace instead of six apps.
                    </p>

                    <div className="hero-actions">
                        <button type="button" onClick={signUp} className="btn-primary large-btn">
                            Start free <ArrowRight size={16} aria-hidden />
                        </button>
                        <button type="button" onClick={toBento} className="hero-quiet">
                            See what is inside <ArrowDown size={15} aria-hidden />
                        </button>
                    </div>

                    <ul className="hero-spec">
                        <li>Spaced recall</li>
                        <li>Focus timer</li>
                        <li>Exam practice</li>
                        <li>Free in beta</li>
                    </ul>
                </div>

                {/* Product panel: the actual object the page is selling. */}
                <div className="hero-panel-wrap">
                    <div className="hero-panel" aria-hidden="true">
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
                                        <span>25</span>
                                    </span>
                                    <div>
                                        <span className="panel-focus__label">Focus block</span>
                                        <span className="panel-focus__time">
                                            17:42 <span>of 25 min</span>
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
                    <p className="hero-figure">The Today card — one next step, drawn from your own history.</p>
                </div>
            </section>

            <section id="bento" ref={jellyRef} className="reveal-section land-section bento-section">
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
                    <article className="bento-box" data-jelly style={{ '--jelly-depth': 0.6 }}>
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

                    <article className="bento-box" data-jelly style={{ '--jelly-depth': 1.1 }}>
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
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </article>

                    <article className="bento-box" data-jelly style={{ '--jelly-depth': 0.8 }}>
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
                                        style={{ height: `${bar.h}%` }}
                                    />
                                ))}
                            </div>
                        </div>
                    </article>

                    <article className="bento-box" data-jelly style={{ '--jelly-depth': 0.95 }}>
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
                            <div className="recall-mock">
                                <span className="recall-mock__tag">Flashcard · Biochemistry</span>
                                <p className="recall-mock__q">
                                    Which enzyme phosphorylates glucose in glycolysis?
                                </p>
                                <p className="recall-mock__a">Hexokinase — glucokinase in the liver.</p>
                                <div className="recall-mock__next">
                                    <span>Again · Hard · Good</span>
                                    <span>Due in 4 days</span>
                                </div>
                            </div>
                        </div>
                    </article>
                </div>
            </section>

            <section className="reveal-section motion-section" aria-labelledby="surface-title">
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

            <section className="reveal-section land-section">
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

            <section className="cta-band">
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
