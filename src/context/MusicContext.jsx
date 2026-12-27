import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MusicContext } from './MusicContextCore.js';

// Focus music uses Spotify's ordinary embed iframe directly. Spotify's iframe
// API script is deliberately NOT loaded: it is a webpack development build
// that calls eval(), which our strict Content-Security-Policy blocks. The
// player iframe accepts simple postMessage commands instead:
//   player -> page: { type: 'ready' }
//   page -> player: { command: 'load_complete_ack' }, then { command: 'play' }
//   player -> page: { type: 'playback_update', payload: { isPaused, ... } }
// Every message is checked for Spotify's exact origin and our own frame.
const SPOTIFY_ORIGIN = 'https://open.spotify.com';
const SPOTIFY_EMBED_BASE = `${SPOTIFY_ORIGIN}/embed/playlist`;
const SPOTIFY_READY_TIMEOUT_MS = 20_000;
const IFRAME_ALLOW = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';

const embedUrlFor = (spotifyId) => `${SPOTIFY_EMBED_BASE}/${encodeURIComponent(spotifyId)}?utm_source=iframe-api`;

const sendToFrame = (iframe, command) => {
    if (!iframe?.contentWindow) return false;
    iframe.contentWindow.postMessage({ command }, SPOTIFY_ORIGIN);
    return true;
};

export const MusicProvider = ({ children }) => {
    const [activePlaylist, setActivePlaylist] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackError, setPlaybackError] = useState('');

    const hostRef = useRef(null);
    const iframeRef = useRef(null);
    const readyRef = useRef(false);
    const pendingCommandRef = useRef(null);
    const readyTimerRef = useRef(null);
    const requestRef = useRef(0);
    const mountedRef = useRef(true);

    const clearReadyTimer = useCallback(() => {
        if (readyTimerRef.current) {
            window.clearTimeout(readyTimerRef.current);
            readyTimerRef.current = null;
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;

        const handleMessage = (event) => {
            const iframe = iframeRef.current;
            // Accept only messages from this page's player frame, sent by Spotify.
            if (!iframe || event.source !== iframe.contentWindow || event.origin !== SPOTIFY_ORIGIN) return;
            const data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.type === 'ready') {
                readyRef.current = true;
                clearReadyTimer();
                // Tell the player it can accept commands, then run the command
                // that was queued while the frame loaded (for example "play").
                sendToFrame(iframe, 'load_complete_ack');
                const pending = pendingCommandRef.current;
                pendingCommandRef.current = null;
                if (pending) sendToFrame(iframe, pending);
                return;
            }

            if (data.type === 'playback_update') {
                const state = data.payload || data;
                const paused = state?.isPaused ?? state?.data?.isPaused;
                if (typeof paused === 'boolean' && mountedRef.current) {
                    setIsPlaying(previous => previous === !paused ? previous : !paused);
                }
            }
        };

        window.addEventListener('message', handleMessage);
        return () => {
            mountedRef.current = false;
            window.removeEventListener('message', handleMessage);
            clearReadyTimer();
            requestRef.current += 1;
            iframeRef.current?.remove();
            iframeRef.current = null;
            readyRef.current = false;
        };
    }, [clearReadyTimer]);

    const ensureIframe = useCallback(() => {
        const host = hostRef.current;
        if (!host) return null;
        if (iframeRef.current) return iframeRef.current;

        const iframe = document.createElement('iframe');
        iframe.title = 'StudyBud focus music player';
        iframe.setAttribute('allow', IFRAME_ALLOW);
        iframe.setAttribute('frameborder', '0');
        iframe.setAttribute('tabindex', '-1');
        iframe.setAttribute('aria-hidden', 'true');
        iframe.width = '320';
        iframe.height = '80';
        iframe.loading = 'eager';
        host.replaceChildren(iframe);
        iframeRef.current = iframe;
        return iframe;
    }, []);

    const togglePlay = useCallback((playlist) => {
        if (!playlist?.spotifyId) return;
        setPlaybackError('');

        if (activePlaylist?.id === playlist.id) {
            const nextPlaying = !isPlaying;
            setIsPlaying(nextPlaying);
            const command = nextPlaying ? 'play' : 'pause';
            if (readyRef.current) sendToFrame(iframeRef.current, command);
            else pendingCommandRef.current = command;
            return;
        }

        const iframe = ensureIframe();
        if (!iframe) {
            setPlaybackError('The music player is not ready. Please refresh and try again.');
            return;
        }

        const requestId = requestRef.current + 1;
        requestRef.current = requestId;
        readyRef.current = false;
        pendingCommandRef.current = 'play';
        clearReadyTimer();

        setActivePlaylist(playlist);
        setIsPlaying(true);
        iframe.src = embedUrlFor(playlist.spotifyId);

        readyTimerRef.current = window.setTimeout(() => {
            if (requestRef.current !== requestId || readyRef.current || !mountedRef.current) return;
            setActivePlaylist(null);
            setIsPlaying(false);
            setPlaybackError('The music player did not start. Check your connection and try again.');
        }, SPOTIFY_READY_TIMEOUT_MS);
    }, [activePlaylist, clearReadyTimer, ensureIframe, isPlaying]);

    const stopMusic = useCallback(() => {
        requestRef.current += 1;
        pendingCommandRef.current = null;
        clearReadyTimer();
        if (readyRef.current) sendToFrame(iframeRef.current, 'pause');
        setActivePlaylist(null);
        setIsPlaying(false);
        setPlaybackError('');
    }, [clearReadyTimer]);

    const dismissPlaybackError = useCallback(() => setPlaybackError(''), []);

    return (
        <MusicContext.Provider value={{
            activePlaylist,
            isPlaying,
            togglePlay,
            stopMusic,
            setIsPlaying,
            playbackError,
            dismissPlaybackError,
        }}>
            {children}
            {/* One persistent player lives here for the whole app. It stays mounted
                when routes change or the overlay is minimized, so music keeps playing. */}
            <div ref={hostRef} className="spotify-global-player" aria-hidden="true" />
        </MusicContext.Provider>
    );
};
