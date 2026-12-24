import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, BookOpen, Layers, ListTodo } from 'lucide-react';
import styles from './MomentumCore.module.css';

/**
 * MomentumCore — a hand-built orbital gizmo for the dashboard.
 *
 * - The ember core carries today's focus ring (one full ring = 60 minutes).
 * - A thin dashed orbit and a small comet keep the stage alive without
 *   heavy animation.
 * - Four glass nodes sit on the ring and jump to a module on click.
 */
const VIEW = 320;
const CENTER = VIEW / 2;
const RING_RADIUS = 116;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const GOAL_MINUTES = 60;
const NODE_AT = 20; // percent from each edge

const NODES = [
    { label: 'Habits', path: '/habits', icon: Layers, x: NODE_AT, y: NODE_AT, tone: 'var(--ember)' },
    { label: 'Focus', path: '/focus', icon: Clock, x: 100 - NODE_AT, y: NODE_AT, tone: 'var(--cobalt)' },
    { label: 'Time', path: '/time', icon: ListTodo, x: NODE_AT, y: 100 - NODE_AT, tone: 'var(--cool-ink)' },
    { label: 'Study', path: '/study', icon: BookOpen, x: 100 - NODE_AT, y: 100 - NODE_AT, tone: 'var(--cobalt-ink)' },
];

const MomentumCore = ({ minutesToday = 0, loading = false }) => {
    const navigate = useNavigate();
    const minutes = Math.max(0, Number(minutesToday) || 0);
    const ratio = Math.min(1, minutes / GOAL_MINUTES);
    const offset = CIRCUMFERENCE * (1 - ratio);

    return (
        <div className={styles.panel} role="group" aria-label="Today's momentum">
            <div className={styles.head}>
                <span className={styles.eyebrow}>Today&apos;s momentum</span>
                <span className={styles.live}>
                    <i aria-hidden="true" />
                    live
                </span>
            </div>

            <div className={styles.stage}>
                <svg className={styles.svg} viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
                    <defs>
                        <linearGradient id="mcRing" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#E4572E" />
                            <stop offset="52%" stopColor="#F2A27E" />
                            <stop offset="100%" stopColor="#2D5BD0" />
                        </linearGradient>
                        <radialGradient id="mcCore" cx="34%" cy="26%" r="86%">
                            <stop offset="0%" stopColor="#FFFFFF" />
                            <stop offset="30%" stopColor="#F8C0A8" />
                            <stop offset="68%" stopColor="#E4572E" />
                            <stop offset="100%" stopColor="#A93A1A" />
                        </radialGradient>
                        <radialGradient id="mcHalo" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="rgba(45, 91, 208, 0.2)" />
                            <stop offset="55%" stopColor="rgba(228, 87, 46, 0.08)" />
                            <stop offset="100%" stopColor="rgba(45, 91, 208, 0)" />
                        </radialGradient>
                    </defs>

                    {/* Outer dashed orbit */}
                    <circle cx={CENTER} cy={CENTER} r={152} className={styles.orbit} />

                    {/* Comet that travels around the orbit */}
                    <g className={styles.comet}>
                        <circle cx={CENTER} cy={8} r="4" fill="var(--cobalt)" />
                        <circle cx={CENTER} cy="8" r="9" fill="rgba(45, 91, 208, 0.18)" />
                    </g>

                    {/* Focus ring */}
                    <circle cx={CENTER} cy={CENTER} r={RING_RADIUS} className={styles.track} />
                    <circle
                        cx={CENTER}
                        cy={CENTER}
                        r={RING_RADIUS}
                        className={styles.progress}
                        stroke="url(#mcRing)"
                        style={{
                            '--mc-circ': CIRCUMFERENCE,
                            '--mc-offset': offset,
                            opacity: ratio > 0 ? 1 : 0,
                        }}
                    />

                    {/* Core */}
                    <circle cx={CENTER} cy={CENTER} r="78" fill="url(#mcHalo)" className={styles.halo} />
                    <circle cx={CENTER} cy={CENTER} r="46" fill="url(#mcCore)" className={styles.core} />
                    <path
                        d="M160 144 l4.5 11 11 4.5 -11 4.5 -4.5 11 -4.5 -11 -11 -4.5 11 -4.5 z"
                        fill="rgba(255, 255, 255, 0.94)"
                        className={styles.spark}
                    />
                </svg>

                <div className={styles.centerText}>
                    <strong>{loading ? '—' : minutes}</strong>
                    <span>{minutes === 1 ? 'min focused today' : 'min focused today'}</span>
                </div>

                {NODES.map((node, index) => {
                    const Icon = node.icon;
                    return (
                        <button
                            key={node.label}
                            type="button"
                            className={styles.node}
                            style={{ '--x': `${node.x}%`, '--y': `${node.y}%`, '--tone': node.tone, '--i': index }}
                            onClick={() => navigate(node.path)}
                            aria-label={`Open ${node.label}`}
                        >
                            <Icon size={13} aria-hidden="true" />
                            <span>{node.label}</span>
                        </button>
                    );
                })}
            </div>

            <p className={styles.caption}>
                Every focus minute fills the ring. Tap a node to jump in.
            </p>
        </div>
    );
};

export default MomentumCore;
