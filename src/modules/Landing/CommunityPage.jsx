import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Users, MessagesSquare, Bell, ArrowRight, Clock, Sparkles } from 'lucide-react';
import LandingLayout from './LandingLayout';

const CommunityPage = () => {
    const navigate = useNavigate();
    const [dots, setDots] = useState(0);

    // Animated counting dots for the "building" effect
    useEffect(() => {
        const interval = setInterval(() => setDots(d => (d + 1) % 4), 600);
        return () => clearInterval(interval);
    }, []);


    const PANELS = [
        {
            icon: <Users size={28} color="var(--ember-ink)" />,
            title: 'Virtual Study Rooms',
            body: 'Join a room, start a focus session, and feel the quiet energy of others working alongside you. No pressure to chat — just shared momentum.',
            status: 'live',
        },
        {
            icon: <MessagesSquare size={28} color="var(--ember-ink)" />,
            title: 'Study Tips & Method Sharing',
            body: 'A space to swap proven techniques, flashcard strategies, and weekly plan breakdowns — peer wisdom at scale.',
            status: 'soon',
        },
        {
            icon: <Globe size={28} color="var(--ember-ink)" />,
            title: 'Discord Community',
            body: 'A dedicated Discord server for announcements, accountability check-ins, study sprints, and friendly help.',
            status: 'soon',
        },
        {
            icon: <Sparkles size={28} color="var(--ember-ink)" />,
            title: 'AI Group Sessions',
            body: 'Study alongside others with Bud acting as a shared tutor — group inquiry-based sessions, collaborative mock exams.',
            status: 'soon',
        },
        {
            icon: <Clock size={28} color="var(--ember-ink)" />,
            title: 'StudyBud Calendar & Day Planner',
            body: 'A comprehensive calendar and day planner to help you map out your long-term goals and daily actions in one beautiful interface.',
            status: 'soon',
        },
    ];

    return (
        <LandingLayout>
            {/* Construction Banner */}
            <section style={{ padding: 'clamp(7.5rem,14vh,11rem) 1.5rem 3rem', maxWidth: 860, margin: '0 auto', textAlign: 'center' }}>

                {/* Pulsing status pill */}
                <div className="fade-in-up" style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.75rem',
                    padding: '0.65rem 1.5rem',
                    background: 'var(--ember-wash)',
                    border: '1px solid var(--ember-line)',
                    borderRadius: 100, marginBottom: '2rem',
                    animationDelay: '0.1s',
                }}>
                    <span style={{ position: 'relative', display: 'inline-flex' }}>
                        <span style={{
                            width: 8, height: 8, borderRadius: '50%', background: 'var(--ember-ink)', display: 'block',
                        }} />
                        <span style={{
                            position: 'absolute', top: 0, left: 0,
                            width: 8, height: 8, borderRadius: '50%', background: 'var(--ember-ink)',
                            animation: 'communityPing 1.5s infinite',
                        }} />
                    </span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ember-ink)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                        Under Construction
                    </span>
                    <Clock size={13} color="var(--ember-ink)" />
                </div>

                {/* Globe icon */}
                <div className="fade-in-up" style={{
                    width: 80, height: 80, borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--ember-line), rgba(228,87,46,0))',
                    border: '1px solid var(--ember-line)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                    animationDelay: '0.15s',
                }}>
                    <Globe size={38} color="var(--ember-ink)" />
                </div>

                <p className="landing-inner__eyebrow fade-in-up" style={{ animationDelay: '0.2s' }}>Community</p>
                <h1 className="fade-in-up" style={{
                    fontFamily: "var(--font-serif), serif",
                    fontSize: 'clamp(2.75rem,6vw,4.5rem)',
                    color: 'var(--ink)', lineHeight: 1.1, margin: '0 auto 1.25rem',
                    animationDelay: '0.3s',
                }}>
                    Coming shortly
                    <span style={{ color: 'var(--ember-ink)' }}>
                        {'...'.slice(0, dots)}
                    </span>
                </h1>
                <p className="fade-in-up landing-inner__lead" style={{
                    margin: '0 auto 2.5rem', maxWidth: 520, animationDelay: '0.4s',
                }}>
                    Community is our next big venture. We're building spaces where students can study together, share wins, and support each other. Watch this space.
                </p>

                {/* Notification signup stays closed until a real service can deliver the promised updates. */}
                <div
                    className="fade-in-up"
                    role="status"
                    aria-live="polite"
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        maxWidth: 560,
                        margin: '0 auto 1.25rem',
                        padding: '0.95rem 1.25rem',
                        textAlign: 'left',
                        background: 'var(--paper-2)',
                        border: '1px solid var(--line)',
                        borderRadius: 18,
                        animationDelay: '0.5s',
                    }}
                >
                    <Bell size={18} color="var(--ember-ink)" style={{ flexShrink: 0 }} />
                    <p style={{ color: 'var(--ink-2)', lineHeight: 1.55, margin: 0, fontSize: '0.92rem' }}>
                        Launch notifications aren't open yet. We won't collect your email until we can actually send updates.
                    </p>
                </div>
                <button
                    type="button"
                    className="btn-primary fade-in-up"
                    onClick={() => navigate('/login', { state: { mode: 'signup' } })}
                    style={{ animationDelay: '0.6s' }}
                >
                    Get started with StudyBud <ArrowRight size={14} style={{ display: 'inline', marginLeft: 4 }} />
                </button>
            </section>

            {/* Feature cards */}
            <section style={{ maxWidth: 960, margin: '0 auto', padding: '1rem 1.5rem 5rem' }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '1.25rem',
                }}>
                    {PANELS.map((panel) => {
                        const isLive = panel.status === 'live';
                        return (
                            <div
                                key={panel.title}
                                style={{
                                    position: 'relative',
                                    background: 'var(--paper-2)',
                                    border: '1px solid var(--line)',
                                    borderRadius: 24, padding: '2rem',
                                    backdropFilter: 'blur(12px)',
                                    overflow: 'hidden',
                                    opacity: isLive ? 1 : 0.6,
                                    transition: 'opacity 0.3s',
                                }}
                            >
                                {!isLive && (
                                    <div style={{
                                        position: 'absolute', inset: 0,
                                        background: 'rgba(251,250,247,0.72)',
                                        backdropFilter: 'blur(1px)',
                                        borderRadius: 24,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        zIndex: 2,
                                    }}>
                                        <span style={{
                                            fontSize: '0.72rem', fontWeight: 700,
                                            color: 'var(--ember-ink)',
                                            background: 'var(--ember-wash)',
                                            border: '1px solid var(--ember-line)',
                                            padding: '4px 14px', borderRadius: 100,
                                            textTransform: 'uppercase', letterSpacing: '0.1em',
                                        }}>
                                            Coming Soon
                                        </span>
                                    </div>
                                )}
                                <div style={{ marginBottom: '0.75rem' }}>{panel.icon}</div>
                                <h3 style={{
                                    fontFamily: "var(--font-serif), serif",
                                    fontSize: '1.4rem', color: 'var(--ink)', marginBottom: '0.6rem',
                                }}>
                                    {panel.title}
                                </h3>
                                <p style={{ color: 'var(--ink-2)', lineHeight: 1.65, margin: 0, fontSize: '0.95rem' }}>
                                    {panel.body}
                                </p>
                                {isLive && (
                                    <button
                                        type="button"
                                        onClick={() => navigate('/')}
                                        className="btn-secondary"
                                        style={{ marginTop: '1.25rem', fontSize: '0.875rem', padding: '0.6rem 1.25rem' }}
                                    >
                                        Try in app <ArrowRight size={14} style={{ display: 'inline', marginLeft: 4 }} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            <p className="landing-footer-note">
                Thank you for being early — your feedback shapes every feature we build next.
            </p>

            <style>{`
                @keyframes communityPing {
                    0% { transform: scale(1); opacity: 1; }
                    75%, 100% { transform: scale(2.2); opacity: 0; }
                }
            `}</style>
        </LandingLayout>
    );
};

export default CommunityPage;
