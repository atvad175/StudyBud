import React from 'react';
import { Headphones, Music2, Pause, Play, Square } from 'lucide-react';
import { useMusic } from '../../../context/useMusic';
import styles from './Beats.module.css';

const SPOTIFY_PLAYLISTS = [
    {
        id: 'lofi',
        title: 'Lo-fi Study Beats',
        subtitle: 'Chill beats · Coffee & focus',
        description: 'Soft, relaxing beats to help you stay calm and focused while you work.',
        icon: '☕',
        mood: 'Calm & Focused',
        spotifyId: '37i9dQZF1DWWQRwui0ExPn',
        gradient: 'linear-gradient(135deg, #1a2a4a 0%, #0d1b35 100%)',
    },
    {
        id: 'classical',
        title: 'Classical Focus',
        subtitle: 'Mozart · Bach · Beethoven',
        description: 'Classic piano and violin music that helps your brain think more clearly.',
        icon: '🎹',
        mood: 'Deep Work',
        spotifyId: '37i9dQZF1DWZeKCadgRdKQ',
        gradient: 'linear-gradient(135deg, #2a1a4a 0%, #1b0d35 100%)',
    },
    {
        id: 'ambient',
        title: 'Ambient Space',
        subtitle: 'Zero distraction · Pure focus',
        description: 'Quiet, space-like sounds that fade into the background so you can focus.',
        icon: '🌌',
        mood: 'Flow State',
        spotifyId: '37i9dQZF1DX3Ogo9pFvBkY',
        gradient: 'linear-gradient(135deg, #0a1a3a 0%, #050d1e 100%)',
    },
    {
        id: 'nature',
        title: 'Nature Sounds',
        subtitle: 'Rain · Forest · Streams',
        description: 'Sounds of rain and birds to make you feel relaxed and less stressed.',
        icon: '🌿',
        mood: 'Stress Relief',
        spotifyId: '37i9dQZF1DX4PP3DA4J0N8',
        gradient: 'linear-gradient(135deg, #0a2a1a 0%, #051a0d 100%)',
    },
    {
        id: 'jazz',
        title: 'Study Jazz',
        subtitle: 'Cool jazz · Late nights',
        description: 'Smooth and slow jazz music to keep you feeling creative and awake.',
        icon: '🎷',
        mood: 'Creative',
        spotifyId: '37i9dQZF1DX0SM0LYsmbMT',
        gradient: 'linear-gradient(135deg, #2a1a0a 0%, #1a0d05 100%)',
    },
];

const Beats = () => {
    const { activePlaylist, isPlaying, togglePlay, stopMusic, playbackError } = useMusic();

    return (
        <div className="page-container" style={{ maxWidth: 1000, margin: '0 auto', paddingBottom: '80px' }}>
            <header className={styles.header}>
                <span className={styles.eyebrow}>Focus / Music</span>
                <h1>Focus music</h1>
                <p>
                    Pick a playlist and press play. The music keeps playing while you move
                    between pages or switch browser tabs.
                </p>
            </header>

            {playbackError && <p className={styles.error} role="alert">{playbackError}</p>}

            <div className={styles.grid} role="group" aria-label="Focus playlists">
                {SPOTIFY_PLAYLISTS.map(playlist => {
                    const isActive = activePlaylist?.id === playlist.id;
                    const isThisPlaying = isActive && isPlaying;

                    return (
                        <button
                            key={playlist.id}
                            type="button"
                            className={`${styles.card} ${isActive ? styles.cardActive : ''}`}
                            onClick={() => { void togglePlay(playlist); }}
                            aria-pressed={isThisPlaying}
                            title={isThisPlaying ? `Pause ${playlist.title}` : `Play ${playlist.title}`}
                        >
                            <span className={styles.cardTop}>
                                <span
                                    className={styles.art}
                                    style={{ background: playlist.gradient }}
                                    aria-hidden="true"
                                >
                                    {playlist.icon}
                                </span>
                                <span className={styles.playMark} aria-hidden="true">
                                    {isThisPlaying
                                        ? <Pause size={15} fill="currentColor" />
                                        : <Play size={15} fill="currentColor" />}
                                </span>
                            </span>
                            <span className={styles.cardTitle}>{playlist.title}</span>
                            <span className={styles.cardSubtitle}>{playlist.subtitle}</span>
                            <span className={styles.cardDesc}>{playlist.description}</span>
                            <span className={styles.mood}>{playlist.mood}</span>
                        </button>
                    );
                })}
            </div>

            {activePlaylist ? (
                <section className={styles.nowPlaying} aria-label="Now playing">
                    <span
                        className={styles.nowArt}
                        style={{ background: activePlaylist.gradient }}
                        aria-hidden="true"
                    >
                        {activePlaylist.icon}
                    </span>
                    <span className={styles.nowCopy}>
                        <strong>{activePlaylist.title}</strong>
                        <span>{isPlaying ? 'Now playing' : 'Paused'} · {activePlaylist.subtitle}</span>
                    </span>
                    <span className={styles.nowActions}>
                        <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={() => { void togglePlay(activePlaylist); }}
                        >
                            {isPlaying
                                ? <Pause size={15} fill="currentColor" aria-hidden="true" />
                                : <Play size={15} fill="currentColor" aria-hidden="true" />}
                            {isPlaying ? 'Pause' : 'Play'}
                        </button>
                        <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={stopMusic}
                            title="Stop music"
                            aria-label="Stop music"
                        >
                            <Square size={13} fill="currentColor" aria-hidden="true" />
                        </button>
                    </span>
                    <p className={styles.note}>
                        <Headphones size={13} aria-hidden="true" style={{ display: 'inline', marginRight: 5, verticalAlign: '-2px' }} />
                        Playback continues while you use other StudyBud tools or switch tabs.
                        {' '}
                        <a
                            href={`https://open.spotify.com/playlist/${activePlaylist.spotifyId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--ink)', fontWeight: 650, textDecoration: 'underline', textUnderlineOffset: '2px' }}
                        >
                            Open in Spotify
                        </a>
                    </p>
                </section>
            ) : (
                <div className={styles.empty}>
                    <Music2 size={18} aria-hidden="true" />
                    Pick a playlist above to start listening.
                </div>
            )}
        </div>
    );
};

export default Beats;
