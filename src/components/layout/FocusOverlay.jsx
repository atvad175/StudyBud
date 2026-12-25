import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    CheckCircle2, Headphones, Maximize2, Minimize2, Music, Pause, Play, Timer, X,
} from 'lucide-react';
import { useFocus } from '../../context/useFocus';
import { useMusic } from '../../context/useMusic';
import styles from './FocusOverlay.module.css';

const FocusOverlay = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const {
        isActive, completed, timeLeft, formatTime, isPaused,
        resumeSession, pauseSession, category, sessions = [], pendingSession,
    } = useFocus();
    const { activePlaylist, isPlaying, togglePlay, stopMusic, playbackError } = useMusic();
    // On phones the expanded panel can cover page actions, so start as a small pill.
    const [isMinimized, setIsMinimized] = useState(() => (
        typeof window !== 'undefined' && window.innerWidth < 720
    ));
    const [dismissedSessionKey, setDismissedSessionKey] = useState(null);

    const onFocusScreen = location.pathname === '/focus/active';
    if (onFocusScreen) return null;

    const onMusicScreen = location.pathname === '/focus/beats';
    const latestSessionKey = sessions[0]?.id ?? sessions[0]?.created_at ?? pendingSession?.created_at ?? 'completed';
    const showTimer = isActive;
    const showCompletion = completed && !isActive && dismissedSessionKey !== latestSessionKey;
    // The music page shows its own Now Playing controls, so no second panel is needed there.
    const showMusic = Boolean(activePlaylist) && !onMusicScreen;
    const isVisible = showTimer || showCompletion || showMusic;

    if (!isVisible) return null;

    const isLive = (showTimer && !isPaused) || (showMusic && isPlaying);

    if (isMinimized) {
        return (
            <button
                type="button"
                className={styles.minimized}
                onClick={() => setIsMinimized(false)}
                aria-label="Open focus controls"
                title="Open focus controls"
            >
                {showTimer ? (
                    <>
                        <Timer size={16} aria-hidden="true" />
                        <span>{formatTime(timeLeft)}</span>
                    </>
                ) : showCompletion ? (
                    <>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>Session done</span>
                    </>
                ) : (
                    <>
                        <Music size={16} aria-hidden="true" />
                        <span>Focus music</span>
                    </>
                )}
                <span className={`${styles.dot} ${isLive ? '' : styles.dotPaused}`} aria-hidden="true" />
            </button>
        );
    }

    const headerLabel = showTimer ? 'Focus timer' : showCompletion ? 'Session complete' : 'Focus music';

    return (
        <aside className={styles.overlay} aria-label="Focus controls">
            <div className={styles.header}>
                <span className={styles.headerIcon} aria-hidden="true">
                    {showTimer
                        ? <Timer size={15} />
                        : showCompletion
                            ? <CheckCircle2 size={15} />
                            : <Headphones size={15} />}
                </span>
                <span className={styles.headerTitle}>{headerLabel}</span>
                <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => setIsMinimized(true)}
                    title="Minimize"
                    aria-label="Minimize focus controls"
                >
                    <Minimize2 size={16} aria-hidden="true" />
                </button>
            </div>

            {showTimer && (
                <div className={styles.timerBlock}>
                    <div className={styles.timerCopy}>
                        <span className={styles.category}>{category || 'Focusing'}</span>
                        <span className={styles.time}>{formatTime(timeLeft)}</span>
                    </div>
                    <div className={styles.timerActions}>
                        <button
                            type="button"
                            className={styles.primaryButton}
                            onClick={isPaused ? resumeSession : pauseSession}
                            title={isPaused ? 'Resume timer' : 'Pause timer'}
                            aria-label={isPaused ? 'Resume timer' : 'Pause timer'}
                        >
                            {isPaused
                                ? <Play size={18} fill="currentColor" aria-hidden="true" />
                                : <Pause size={18} fill="currentColor" aria-hidden="true" />}
                        </button>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => navigate('/focus/active')}
                            title="Open the full screen focus view"
                        >
                            <Maximize2 size={13} aria-hidden="true" />
                            Focus view
                        </button>
                    </div>
                </div>
            )}

            {showCompletion && (
                <div className={styles.completionBlock} role="status">
                    <span>Nice work. Your session is complete.</span>
                    <div className={styles.completionActions}>
                        <button type="button" onClick={() => navigate('/focus/active')}>
                            View
                        </button>
                        <button type="button" onClick={() => setDismissedSessionKey(latestSessionKey)}>
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {showMusic && (
                <div className={styles.musicBlock}>
                    <span
                        className={styles.playlistArt}
                        style={{ background: activePlaylist.gradient }}
                        aria-hidden="true"
                    >
                        {activePlaylist.icon}
                    </span>
                    <span className={styles.musicCopy}>
                        <strong>{activePlaylist.title}</strong>
                        <span>{isPlaying ? 'Playing' : 'Paused'} · keeps playing on other pages</span>
                    </span>
                    <button
                        type="button"
                        className={styles.musicButton}
                        onClick={() => { void togglePlay(activePlaylist); }}
                        title={isPlaying ? 'Pause music' : 'Play music'}
                        aria-label={isPlaying ? 'Pause music' : 'Play music'}
                    >
                        {isPlaying
                            ? <Pause size={15} fill="currentColor" aria-hidden="true" />
                            : <Play size={15} fill="currentColor" aria-hidden="true" />}
                    </button>
                    <button
                        type="button"
                        className={styles.musicButton}
                        onClick={stopMusic}
                        title="Stop music"
                        aria-label="Stop music"
                    >
                        <X size={15} aria-hidden="true" />
                    </button>
                </div>
            )}

            {playbackError && <p className={styles.error} role="alert">{playbackError}</p>}
        </aside>
    );
};

export default FocusOverlay;
