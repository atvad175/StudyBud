import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Brain, Flame, Activity } from 'lucide-react';
import LandingLayout from './LandingLayout';
import ParticleField from '../../components/landing/ParticleField';
import BlueprintReveal from '../../components/landing/BlueprintReveal';
import ExplodedView from '../../components/landing/ExplodedView';
import './landingEffects.css';

/**
 * Jelly scroll: cards lean into the direction of travel, then settle.
 * One shared rAF writes a single custom property; CSS does the rest.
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

            const target = clamp(delta * 0.055, -2.2, 2.2);
            current += (target - current) * 0.2;
            if (Math.abs(current) < 0.008) current = 0;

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
        const observerOptions = {
            threshold: 0.15,
            rootMargin: '0px 0px -50px 0px',
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    const staggerChildren = entry.target.querySelectorAll('.stagger-item');
                    staggerChildren.forEach((child, idx) => {
                        setTimeout(() => child.classList.add('visible'), idx * 100);
                    });
                }
            });
        }, observerOptions);

        document.querySelectorAll('.reveal-section').forEach((el) => observer.observe(el));

        return () => observer.disconnect();
    }, []);

    const signUp = () => navigate('/login', { state: { mode: 'signup' } });
    const toBento = () => document.getElementById('bento')?.scrollIntoView({ behavior: 'smooth' });

    return (
        <LandingLayout>
            <section className="landing-hero">
                <div className="hero-copy">
                    <p className="hero-eyebrow">Student OS · Spaced repetition</p>

                    <h1 className="hero-title">
                        Learn it <span className="hero-title__haze">once.</span>
                        <br />
                        Keep it <span className="hero-title__ember">forever.</span>
                    </h1>

                    <p className="hero-lede">
                        One calm dashboard for your habits, focus sessions, flashcards and exam practice —
                        built on spaced repetition, so what you study on Monday is still there on Friday.
                    </p>

                    <div className="hero-actions">
                        <button type="button" onClick={signUp} className="btn-primary large-btn">
                            Start free <ArrowRight size={18} aria-hidden />
                        </button>
                        <button type="button" onClick={toBento} className="hero-quiet">
                            See what is inside
                        </button>
                    </div>

                    <ul className="hero-spec">
                        <li>Focus timer</li>
                        <li>Spaced recall</li>
                        <li>Exam practice</li>
                        <li>Free in beta</li>
                    </ul>
                </div>

                <div className="hero-stage">
                    <ParticleField src="/media/hero-desk.jpg" />
                    <span className="hero-stage__note">90,000 points — move your cursor</span>
                </div>

                <span className="hero-scroll" aria-hidden="true">
                    Scroll
                </span>
            </section>

            <section
                id="bento"
                ref={jellyRef}
                className="reveal-section bento-section"
            >
                <div className="text-center stagger-item bento-head">
                    <h2>Everything in one calm dashboard</h2>
                    <p>
                        Each part of StudyBud works together: your habits, your focus timer, your schedule,
                        your mood, and your subjects — so you spend less time juggling apps and more time
                        learning.
                    </p>
                </div>

                <div className="bento-grid stagger-item">
                    <div className="bento-box bento-large" data-jelly style={{ '--jelly-depth': 0.7 }}>
                        <div className="bento-content">
                            <Brain color="#e4572e" size={40} strokeWidth={1.5} style={{ marginBottom: '1.25rem' }} />
                            <h3 className="bento-title">AI Life &amp; Skill Coach (Gemini)</h3>
                            <p className="bento-desc">
                                Chat with an AI that coaches you on discipline, habits, and skill mastery. It asks
                                the right questions so you cultivate a growth mindset and overcome your limits.
                            </p>
                        </div>
                        <div className="bento-visual">
                            <div className="ai-chat-mock">
                                <div className="chat-bubble ai">
                                    Can you say back the main idea of what you just read — without looking at
                                    the book?
                                </div>
                                <div className="chat-bubble user">
                                    It is about how speed changes over time, so acceleration is the rate of that
                                    change.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bento-box bento-medium" data-jelly style={{ '--jelly-depth': 1.4 }}>
                        <div className="bento-content">
                            <Flame color="#f0a184" size={32} strokeWidth={1.5} style={{ marginBottom: '1rem' }} />
                            <h3 className="bento-title">Tiny habits, clear streaks</h3>
                            <p className="bento-desc">
                                Pick one small habit. Mark it done. Watch your streak grow. Small steps beat big
                                plans you never start.
                            </p>
                        </div>
                        <div className="bento-visual">
                            <div className="streak-mock">
                                <div className="streak-mock__count">
                                    42<span> days</span>
                                </div>
                                <div className="streak-mock__week">
                                    {[1, 1, 1, 1, 1, 1, 0.5].map((val, i) => (
                                        <span
                                            key={i}
                                            className="streak-mock__day"
                                            style={{ opacity: val === 1 ? 1 : 0.28 }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bento-box bento-panoramic" data-jelly style={{ '--jelly-depth': 0.9 }}>
                        <div className="bento-content" style={{ maxWidth: '520px' }}>
                            <Activity color="#c6d8e6" size={32} strokeWidth={1.5} style={{ marginBottom: '1rem' }} />
                            <h3 className="bento-title">Time and energy that fit you</h3>
                            <p className="bento-desc">
                                Note when you focus best. Plan harder work for those hours. StudyBud helps you
                                match tasks to your real energy — not a perfect schedule you cannot keep.
                            </p>
                        </div>
                        <div className="bento-visual bento-visual--chart">
                            <svg viewBox="0 0 200 100" style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
                                <path
                                    d="M0,80 Q20,20 50,20 T100,50 T150,10 T200,80"
                                    fill="none"
                                    stroke="#c6d8e6"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    className="svg-draw"
                                />
                                <circle cx="150" cy="10" r="5" fill="#e4572e" />
                            </svg>
                        </div>
                    </div>
                </div>
            </section>

            <section className="reveal-section motion-section" aria-labelledby="surface-title">
                <div className="motion-section__head">
                    <h2 id="surface-title">Look underneath.</h2>
                    <p>
                        The interface is the surface of a system that already knows what you should do next.
                        Move the cursor across the desk to see what it is sitting on.
                    </p>
                </div>

                <BlueprintReveal
                    src="/media/desk-flatlay.jpg"
                    eyebrow="Under the surface"
                    title="Every tool shares one memory of you."
                    note="Move your cursor to look underneath"
                >
                    <p>
                        Your streak, your focus minutes and your recall history are the same data, read three
                        ways. That is why the app can pick the next task instead of handing you a blank planner.
                    </p>
                </BlueprintReveal>
            </section>

            <ExplodedView />

            <section className="reveal-section motion-section" style={{ paddingBottom: 'clamp(2rem, 6vh, 4rem)' }}>
                <div className="landing-glass-panel stagger-item">
                    <h2>Who is StudyBud for?</h2>
                    <p style={{ marginBottom: '1rem' }}>
                        StudyBud is for students and lifelong learners who want a calmer way to plan their work,
                        practise what they learn, and build routines that last. Start with one task, use the tools
                        that help, and grow your system as you go.
                    </p>
                    <p style={{ margin: 0 }}>
                        Create an account to save your profile and study progress across sessions. StudyBud
                        currently uses email-and-password sign-in; Google and Microsoft sign-in are not available yet.
                    </p>
                </div>
            </section>

            <section className="reveal-section" style={{ padding: '2rem 1.5rem 6rem', textAlign: 'center' }}>
                <div className="stagger-item cta-glass">
                    <div className="glow-behind" aria-hidden />
                    <h2>Ready to design your dream life?</h2>
                    <p className="cta-glass__lede">
                        Set up your profile in a few short steps. No credit card. Free while we are in beta.
                    </p>
                    <button
                        type="button"
                        onClick={signUp}
                        className="btn-primary large-btn"
                        style={{ fontSize: '1.05rem', padding: '1.05rem 2.5rem' }}
                    >
                        Create your free account
                    </button>
                    <p className="cta-glass__foot">
                        Use your email to join the community — no complex setup required.
                    </p>
                </div>
            </section>
        </LandingLayout>
    );
};

export default LandingPage;
