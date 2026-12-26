import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MusicContext } from './MusicContextCore.js';

const SPOTIFY_API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';
let spotifyApiPromise = null;

const loadSpotifyApi = () => {
    if (typeof window === 'undefined') {
        return Promise.reject(new Error('Music needs a browser window.'));
    }
    if (window.__studybudSpotifyApi) return Promise.resolve(window.__studybudSpotifyApi);
    if (spotifyApiPromise) return spotifyApiPromise;

    spotifyApiPromise = new Promise((resolve, reject) => {
        const previousReady = window.onSpotifyIframeApiReady;
        window.onSpotifyIframeApiReady = (api) => {
            window.__studybudSpotifyApi = api;
            if (typeof previousReady === 'function') previousReady(api);
            resolve(api);
        };

        // A script left by an earlier hot reload will not call the ready hook again.
        const stale = document.querySelector('script[data-studybud-spotify-api]');
        if (stale) stale.remove();

        const script = document.createElement('script');
        script.src = SPOTIFY_API_SRC;
        script.async = true;
        script.dataset.studybudSpotifyApi = 'true';
        script.onerror = () => {
            spotifyApiPromise = null;
            reject(new Error('The music player could not load. Check your connection and try again.'));
        };
        document.body.appendChild(script);
    });

    return spotifyApiPromise;
};

export const MusicProvider = ({ children }) => {
    const [activePlaylist, setActivePlaylist] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackError, setPlaybackError] = useState('');

    const hostRef = useRef(null);
    const controllerRef = useRef(null);
    const loadedUriRef = useRef(null);
    const requestRef = useRef(0);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        // Start loading the Spotify player early so the first playlist click can play at once.
        loadSpotifyApi().catch(() => {});
        return () => {
            mountedRef.current = false;
            requestRef.current += 1;
            if (controllerRef.current?.destroy) {
                try { controllerRef.current.destroy(); } catch { /* already gone */ }
            }
            controllerRef.current = null;
        };
    }, []);

    const ensureController = useCallback(async (uri) => {
        if (controllerRef.current) return controllerRef.current;
        if (!hostRef.current) throw new Error('The music player is not ready.');

        const api = await loadSpotifyApi();
        if (!hostRef.current) throw new Error('The music player is not ready.');
        if (controllerRef.current) return controllerRef.current;

        // The API replaces this child with its iframe. Keeping it inside our own
        // ref'd container means React never loses track of the element it rendered.
        const mount = document.createElement('div');
        hostRef.current.replaceChildren(mount);

        return new Promise((resolve) => {
            api.createController(mount, { uri, width: 320, height: 80 }, (controller) => {
                if (!mountedRef.current) {
                    controller.destroy?.();
                    return;
                }
                controllerRef.current = controller;
                loadedUriRef.current = uri;

                // The Spotify API creates its iframe with loading="lazy". Ask for
                // an eager load too, so the first click starts audio right away.
                const iframe = hostRef.current?.querySelector('iframe');
                if (iframe) {
                    iframe.loading = 'eager';
                    iframe.setAttribute('tabindex', '-1');
                }

                controller.addListener('playback_update', (event) => {
                    const paused = event?.data?.isPaused;
                    if (typeof paused === 'boolean' && mountedRef.current) {
                        setIsPlaying(previous => previous === !paused ? previous : !paused);
                    }
                });

                let settled = false;
                const finish = () => {
                    if (settled) return;
                    settled = true;
                    resolve(controller);
                };
                controller.addListener('ready', finish);
                // Fallback: let the caller continue even if the ready event is slow.
                window.setTimeout(finish, 6000);
            });
        });
    }, []);

    const togglePlay = useCallback(async (playlist) => {
        if (!playlist?.spotifyId) return;
        setPlaybackError('');

        if (activePlaylist?.id === playlist.id) {
            const nextPlaying = !isPlaying;
            setIsPlaying(nextPlaying);
            const controller = controllerRef.current;
            if (controller) {
                if (nextPlaying) controller.play();
                else controller.pause();
            }
            return;
        }

        const uri = `spotify:playlist:${playlist.spotifyId}`;
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;
        setActivePlaylist(playlist);
        setIsPlaying(true);

        try {
            const controller = await ensureController(uri);
            if (requestRef.current !== requestId || !mountedRef.current) return;
            if (loadedUriRef.current !== uri) {
                loadedUriRef.current = uri;
                controller.loadEntity(uri);
            }
            controller.play();
        } catch (error) {
            if (requestRef.current !== requestId || !mountedRef.current) return;
            console.error('Unable to start focus music:', error);
            setActivePlaylist(null);
            setIsPlaying(false);
            setPlaybackError(error?.message || 'Music could not start. Please try again.');
        }
    }, [activePlaylist, ensureController, isPlaying]);

    const stopMusic = useCallback(() => {
        requestRef.current += 1;
        try {
            controllerRef.current?.pause();
        } catch {
            // The player may not be created yet.
        }
        setActivePlaylist(null);
        setIsPlaying(false);
        setPlaybackError('');
    }, []);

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
