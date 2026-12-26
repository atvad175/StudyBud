import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft, CheckCircle2, Clock, Images, Maximize2, Minimize2, Pause, Play,
    RotateCcw, Timer, X,
} from 'lucide-react';
import { useFocus } from '../../../context/useFocus';
import styles from './FocusSession.module.css';

const BACKDROPS = [
    {
        id: 'city',
        src: '/focus/city.jpg',
        alt: 'A dark city skyline under heavy clouds',
        quote: 'Focus.',
        quoteStyle: 'serif',
    },
    {
        id: 'track',
        src: '/focus/track.jpg',
        alt: 'A runner on a blue track seen from above',
        quote: 'Again. Again. Again.',
        quoteStyle: 'bold',
    },
    {
        id: 'mountain',
        src: '/focus/mountain.jpg',
        alt: 'A lone figure above a misty mountain valley',
        quote: 'Never give up.',
        quoteStyle: 'wide',
    },
    {
        id: 'statue',
        src: '/focus/statue.jpg',
        alt: 'A black and white classical marble statue in a dark gallery',
        quote: 'Stay focused.',
        quoteStyle: 'wide',
    },
    {
        id: 'desk',
        src: '/focus/desk.jpg',
        alt: 'A warm sunset study desk with an open book and a golden lamp',
        quote: 'I can and I will.',
        quoteStyle: 'serif',
    },
];

const QUOTE_CLASS = {
    serif: styles.quoteSerif,
    bold: styles.quoteBold,
    wide: styles.quoteWide,
};

const readBackdropIndex = () => {
    try {
        const stored = Number(localStorage.getItem('studybud_focus_backdrop'));
        return Number.isInteger(stored) && stored >= 0 && stored < BACKDROPS.length ? stored : 0;
    } catch {
        return 0;
    }
};

const FocusSession = () => {
    const navigate = useNavigate();
    const {
        isActive,
        isPaused,
        mode,
        duration,
        timeLeft,
        category,
        stopSession,
        pauseSession,
        resumeSession,
        formatTime,
        saveError,
        completed,
        pendingSession,
        isSavingSession,
        retryPendingSessionSave,
        discardPendingSession,
    } = useFocus();

    const [currentTime, setCurrentTime] = useState(() => new Date());
    const [backdropIndex, setBackdropIndex] = useState(readBackdropIndex);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const stageRef = useRef(null);

    useEffect(() => {
        const interval = window.setInterval(() => setCurrentTime(new Date()), 1000);
        return () => window.clearInterval(interval);
    }, []);

    // A direct reload of this route resumes a recoverable session; otherwise go back
    // to the Focus screen instead of showing a misleading idle timer.
    useEffect(() => {
        if (!isActive && !completed && !pendingSession) {
            navigate('/focus', { replace: true });
        }
    }, [completed, isActive, navigate, pendingSession]);

    useEffect(() => {
        const handleFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        const stage = stageRef.current;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
            if (document.fullscreenElement && stage === document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
            }
        };
    }, []);

    const canFullscreen = typeof document !== 'undefined'
        && typeof document.documentElement.requestFullscreen === 'function';

    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await stageRef.current?.requestFullscreen?.();
        } catch (error) {
            console.error('Unable to change full screen mode:', error);
        }
    };

    // Rotate the backdrop only when the user asks. A still image is calmer to study with.
    const cycleBackdrop = () => {
        setBackdropIndex(previous => {
            const next = (previous + 1) % BACKDROPS.length;
            try {
                localStorage.setItem('studybud_focus_backdrop', String(next));
            } catch {
                // The backdrop still changes for this session.
            }
            return next;
        });
    };

    const exitFullscreenIfNeeded = () => {
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    };

    const handleExit = async () => {
        if (isSavingSession || pendingSession) return;
        exitFullscreenIfNeeded();
        if (completed || !isActive) {
            navigate('/focus');
            return;
        }
        const saved = await stopSession();
        if (saved) navigate('/focus');
    };

    const handleDiscard = () => {
        const confirmed = window.confirm(
            'Discard this unsaved focus session? It will be removed from this tab and cannot be added to your saved history.'
        );
        if (confirmed && discardPendingSession()) {
            exitFullscreenIfNeeded();
            navigate('/focus');
        }
    };

    const handleLeaveRunning = () => {
        if (!isActive || pendingSession || isSavingSession) return;
        exitFullscreenIfNeeded();
        navigate('/');
    };

    const statusMessage = pendingSession
        ? (pendingSession.reason === 'completed' ? 'Session complete · Save pending' : 'Session stopped · Save pending')
        : completed
            ? 'Session complete!'
            : isPaused ? 'Paused' : 'Focusing…';

    const backdrop = BACKDROPS[backdropIndex];
    const quoteClassName = QUOTE_CLASS[backdrop.quoteStyle] || styles.quoteSerif;
    const canLeaveRunning = isActive && !pendingSession && !isSavingSession;

    // Render at the top level so the stage covers the sidebar and every page layer.
    return createPortal(
        <div ref={stageRef} className={styles.stage}>
            <div className={styles.backdrop} aria-hidden="true">
                {BACKDROPS.map((item, index) => (item.src ? (
                    <img
                        key={item.id}
                        src={item.src}
                        alt=""
                        className={`${styles.backdropImage} ${index === backdropIndex ? styles.backdropOn : ''}`}
                        draggable="false"
                    />
                ) : (
                    <div
                        key={item.id}
                        className={`${styles.backdropImage} ${styles.backdropGradient} ${index === backdropIndex ? styles.backdropOn : ''}`}
                        style={{ backgroundImage: item.gradient }}
                    />
                )))}
                <div className={styles.scrim} />
            </div>

            <header className={styles.topBar}>
                <div className={styles.categoryBadge}>{category}</div>
                <div className={styles.controls}>
                    <button
                        type="button"
                        onClick={cycleBackdrop}
                        className={styles.iconBtn}
                        title="Change background"
                        aria-label="Change background"
                    >
                        <Images size={19} aria-hidden="true" />
                    </button>
                    {canFullscreen && (
                        <button
                            type="button"
                            onClick={() => { void toggleFullscreen(); }}
                            className={styles.iconBtn}
                            title={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                        >
                            {isFullscreen
                                ? <Minimize2 size={19} aria-hidden="true" />
                                : <Maximize2 size={19} aria-hidden="true" />}
                        </button>
                    )}
                    {canLeaveRunning && (
                        <button
                            type="button"
                            onClick={handleLeaveRunning}
                            className={styles.leaveBtn}
                            title="Keep the timer running and go back to StudyBud"
                            aria-label="Keep the timer running and go back to StudyBud"
                        >
                            <ArrowLeft size={16} aria-hidden="true" />
                            <span>Keep running</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => { void handleExit(); }}
                        className={styles.iconBtn}
                        title={pendingSession ? 'Save or discard this session first' : 'End focus session'}
                        aria-label="End focus session"
                        disabled={isSavingSession || Boolean(pendingSession)}
                    >
                        <X size={21} aria-hidden="true" />
                    </button>
                </div>
            </header>

            {saveError && pendingSession && (
                <div role="alert" aria-live="polite" className={styles.saveError}>
                    <p>{saveError}</p>
                    <div className={styles.saveErrorActions}>
                        <button
                            type="button"
                            onClick={() => { void retryPendingSessionSave(); }}
                            disabled={isSavingSession}
                        >
                            <RotateCcw size={14} aria-hidden="true" />
                            {isSavingSession ? 'Saving…' : 'Retry saving session'}
                        </button>
                        <button
                            type="button"
                            onClick={handleDiscard}
                            disabled={isSavingSession}
                        >
                            Discard unsaved session
                        </button>
                    </div>
                </div>
            )}

            <div className={styles.centerStage}>
                <p className={`${styles.quote} ${quoteClassName}`} aria-hidden="true">
                    {backdrop.quote}
                </p>
                <div className={styles.mainTimer} role="timer" aria-live="off">
                    {formatTime(timeLeft)}
                </div>
                <div className={styles.statusText} role="status" aria-live="polite">
                    {statusMessage}
                </div>

                {isActive && (
                    <button
                        type="button"
                        className={styles.toggleBtn}
                        onClick={isPaused ? resumeSession : pauseSession}
                        aria-pressed={!isPaused}
                    >
                        {isPaused
                            ? <Play size={15} fill="currentColor" aria-hidden="true" />
                            : <Pause size={15} fill="currentColor" aria-hidden="true" />}
                        {isPaused ? 'Resume' : 'Pause'}
                    </button>
                )}

                {completed && !pendingSession && (
                    <div className={styles.completionPanel} role="status">
                        <CheckCircle2 size={24} aria-hidden="true" />
                        <span>Your focus session has been recorded.</span>
                        <button type="button" className={styles.toggleBtn} onClick={() => navigate('/focus')}>
                            Back to Focus
                        </button>
                    </div>
                )}
            </div>

            <footer className={styles.widgetsRow}>
                <div className={styles.widget}>
                    <Clock size={15} aria-hidden="true" />
                    <span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className={styles.widget}>
                    <Timer size={15} aria-hidden="true" />
                    <span>{mode === 'TIMER' ? `${Math.round(duration / 60)}-minute timer` : 'Stopwatch session'}</span>
                </div>
            </footer>
        </div>,
        document.body
    );
};

export default FocusSession;
