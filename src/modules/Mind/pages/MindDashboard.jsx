import React from 'react';
import { NavLink } from 'react-router-dom';
import styles from '../MindShared.module.css';
import { Archive, Smile, Wind, Feather, ArrowRight } from 'lucide-react';
import { useMind } from '../../../context/useMind';

const MindDashboard = () => {
    const { loadError = '' } = useMind();

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <span className={styles.breadcrumb}>Mind</span>
                <h1>Mind space</h1>
                <p style={{ maxWidth: 560, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                    A private place to clear your head, breathe, and notice what went well.
                </p>
            </header>

            {loadError && (
                <div role="alert" style={{ margin: '0 0 1.5rem', padding: '1rem 1.1rem', border: '1px solid #EBD8CF', borderRadius: '12px', background: '#FAF4EC', color: '#8C2F1C' }}>
                    <strong>Saved Mind entries could not be loaded.</strong>
                    <p style={{ margin: '0.35rem 0 0.8rem', lineHeight: 1.5, fontSize: '0.88rem' }}>{loadError}</p>
                    <button type="button" onClick={() => window.location.reload()} style={{ border: '1px solid #C9A899', borderRadius: '8px', padding: '0.5rem 0.7rem', background: '#fff', color: '#8C2F1C', cursor: 'pointer' }}>
                        Try again
                    </button>
                </div>
            )}

            <div className={styles.grid}>
                <NavLink to="offload" className={styles.card}>
                    <div className={styles.iconBox} style={{ background: '#F7EBE6', color: '#9E4A33' }}>
                        <Archive size={24} />
                    </div>
                    <h2>Brain dump</h2>
                    <p>Write down what is on your mind, then let it go.</p>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '1rem', color: '#9E4A33', fontWeight: 600, fontSize: '0.9rem' }}>
                        Open brain dump <ArrowRight size={15} />
                    </span>
                </NavLink>

                <NavLink to="meditation" className={styles.card}>
                    <div className={styles.iconBox} style={{ background: '#F1EBE1', color: '#4C6B7D' }}>
                        <Wind size={24} />
                    </div>
                    <h2>Relax</h2>
                    <p>Breathing exercises and a short pause.</p>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '1rem', color: '#4C6B7D', fontWeight: 600, fontSize: '0.9rem' }}>
                        Take a pause <ArrowRight size={15} />
                    </span>
                </NavLink>

                <NavLink to="growth" className={styles.card}>
                    <div className={styles.iconBox} style={{ background: '#F7EFDD', color: '#9C3418' }}>
                        <Smile size={24} />
                    </div>
                    <h2>Wins</h2>
                    <p>Keep track of good moments and progress.</p>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '1rem', color: '#9C3418', fontWeight: 600, fontSize: '0.9rem' }}>
                        Record a win <ArrowRight size={15} />
                    </span>
                </NavLink>

                <NavLink to="timeline" className={styles.card}>
                    <div className={styles.iconBox} style={{ background: '#F1EBE1', color: '#4C6B7D' }}>
                        <Feather size={24} />
                    </div>
                    <h2>Mood timeline</h2>
                    <p>Look back at how your days have felt.</p>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '1rem', color: '#4C6B7D', fontWeight: 600, fontSize: '0.9rem' }}>
                        See timeline <ArrowRight size={15} />
                    </span>
                </NavLink>
            </div>
        </div>
    );
};

export default MindDashboard;
