import React, { useEffect, useRef, useState } from 'react';
import styles from './ParticleField.module.css';

/**
 * ParticleField
 *
 * Turns the hero photograph into ~90,000 points that a cursor can push
 * through, after which they settle back into the image.
 *
 * Everything that matters happens on the GPU: the photo is sampled once into
 * vertex attributes, and the push is a uniform-driven displacement in the
 * vertex shader. No per-frame buffer uploads, no garbage, one draw call.
 *
 * Tiers:
 *   live  — desktop-class device, WebGL available, motion allowed
 *   still — phones, reduced-motion, low-core or low-memory devices, or no WebGL
 *
 * The still image is rendered in both tiers, so the fallback is never a blank
 * box: it is the same photograph the particles are made of.
 */

const POINT_BUDGET = 90000;
const SAMPLE_WIDTH = 620;

const VERTEX_SHADER = `
    uniform vec2  uPlane;
    uniform float uFocus;
    uniform vec2  uCursor;
    uniform float uForce;
    uniform float uRadius;
    uniform float uTime;
    uniform float uSize;
    uniform float uDpr;

    attribute vec3  aColor;
    attribute float aSeed;
    attribute float aTone;

    varying vec3  vColor;
    varying float vAlpha;

    void main() {
        vec3 p;
        p.xy = (position.xy - 0.5) * uPlane;
        // The plate is always cover-cropped in a narrow column, so the frame
        // is steered to the lit half of the photograph instead of dead centre.
        p.x -= (uFocus - 0.5) * uPlane.x;
        p.y  = -p.y;
        p.z  = position.z;

        // Idle breathing so a resting hero still feels alive.
        p.x += sin(uTime * 0.40 + aSeed * 31.4) * 1.3;
        p.y += cos(uTime * 0.34 + aSeed * 24.7) * 1.3;

        vec2  d    = p.xy - uCursor;
        float dist = length(d);
        float fall = 1.0 - smoothstep(0.0, uRadius, dist);
        fall *= fall;

        vec2  dir  = dist > 0.0001 ? d / dist : vec2(1.0, 0.0);
        float push = fall * uForce * (0.55 + aSeed * 0.9);

        p.xy += dir * push;
        p.z  += push * 0.85;

        // Tone drives opacity so the photograph's shadows stay holes and its
        // lit surfaces draw. Additive blending would turn this into static;
        // normal blending keeps the dots as dots and the image legible.
        vAlpha = aTone * (0.82 + 0.18 * fall) + 0.05 * sin(uTime * 1.1 + aSeed * 18.0);
        vColor = aColor;

        gl_Position  = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.5 + aSeed * 1.1) * (1.0 + fall * 1.2) * uDpr;
    }
`;

const FRAGMENT_SHADER = `
    varying vec3  vColor;
    varying float vAlpha;

    void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.18, d) * clamp(vAlpha, 0.0, 1.0);
        gl_FragColor = vec4(vColor, a);
    }
`;

function pickTier() {
    if (typeof window === 'undefined') return 'still';

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return 'still';

    // Phones get the photograph. 90k points is a desktop gesture.
    const compact = window.matchMedia?.('(max-width: 860px)')?.matches;
    if (compact) return 'still';

    const cores = navigator.hardwareConcurrency || 4;
    const memory = navigator.deviceMemory || 4;
    if (cores <= 4 || memory <= 4) return 'still';

    return 'live';
}

function sampleImage(img) {
    const width = SAMPLE_WIDTH;
    const height = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(img, 0, 0, width, height);

    let pixels;
    try {
        pixels = context.getImageData(0, 0, width, height).data;
    } catch {
        return null;
    }

    const candidates = [];
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const i = (y * width + x) * 4;
            const r = pixels[i] / 255;
            const g = pixels[i + 1] / 255;
            const b = pixels[i + 2] / 255;
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

            // Tone-map the photograph before it becomes points. A night shot is
            // mostly midtone, and midtone dots at 90k add up to fog. This curve
            // keeps the shadows empty and spends the budget on the lamp, the
            // paper and the notebook edge — so the cloud still reads as a photo.
            const normalised = Math.max(0, Math.min(1, (lum - 0.045) / 0.5));
            const tone = Math.pow(normalised, 1.3);
            if (tone < 0.02) continue;

            candidates.push(x, y, r, g, b, tone);
        }
    }

    if (!candidates.length) return null;

    const candidateCount = candidates.length / 6;
    const count = POINT_BUDGET;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tones = new Float32Array(count);
    const seeds = new Float32Array(count);

    let out = 0;

    const write = (index, jitter) => {
        const c = index * 6;
        const x = candidates[c];
        const y = candidates[c + 1];
        const r = candidates[c + 2];
        const g = candidates[c + 3];
        const b = candidates[c + 4];
        const tone = candidates[c + 5];

        positions[out * 3] = (x + Math.random() * jitter) / width;
        positions[out * 3 + 1] = 1 - (y + Math.random() * jitter) / height;
        positions[out * 3 + 2] = (Math.random() - 0.5) * 26;

        // Keep the photograph's own colour, pulled a little toward bone so the
        // night shot sits on the palette instead of turning orange.
        const warmth = 0.28;
        colors[out * 3] = (r * (1 - warmth) + 0.957 * warmth) * (0.8 + tone * 0.4);
        colors[out * 3 + 1] = (g * (1 - warmth) + 0.941 * warmth) * (0.8 + tone * 0.4);
        colors[out * 3 + 2] = (b * (1 - warmth) + 0.91 * warmth) * (0.8 + tone * 0.4);

        tones[out] = tone;
        seeds[out] = Math.random();
        out += 1;
    };

    // Pass one: even coverage of every lit pixel.
    const stride = Math.max(1, Math.ceil(candidateCount / count));
    for (let index = 0; index < candidateCount && out < count; index += stride) {
        write(index, 1);
    }

    // Pass two: on a photo with few lit pixels, fill the budget with jittered
    // repeats so the field is genuinely 90,000 points, not "up to".
    let guard = 0;
    while (out < count && guard < count * 4) {
        write(Math.floor(Math.random() * candidateCount), 1.6);
        guard += 1;
    }

    return {
        positions: positions.subarray(0, out * 3),
        colors: colors.subarray(0, out * 3),
        tones: tones.subarray(0, out),
        seeds: seeds.subarray(0, out),
        count: out,
    };
}

const ParticleField = ({ src, className = '' }) => {
    const hostRef = useRef(null);
    const canvasRef = useRef(null);
    const readyRef = useRef(false);
    const [mode, setMode] = useState('still');
    const [ready, setReady] = useState(false);

    useEffect(() => {
        setMode(pickTier());
    }, []);

    useEffect(() => {
        if (mode !== 'live') return undefined;

        const host = hostRef.current;
        const canvas = canvasRef.current;
        if (!host || !canvas) return undefined;

        let disposed = false;
        let teardown = () => {};

        const boot = async () => {
            let THREE;
            try {
                THREE = await import('three');
            } catch {
                return;
            }
            if (disposed || !hostRef.current || !canvasRef.current) return;

            let renderer;
            try {
                renderer = new THREE.WebGLRenderer({
                    canvas,
                    alpha: true,
                    antialias: false,
                    powerPreference: 'high-performance',
                });
            } catch {
                return;
            }

            const image = new Image();
            image.src = src;
            image.decoding = 'async';

            try {
                if (image.decode) await image.decode();
                else await new Promise((resolve, reject) => {
                    image.onload = resolve;
                    image.onerror = reject;
                });
            } catch {
                return;
            }
            if (disposed) return;

            const sampled = sampleImage(image);
            if (!sampled) return;

            renderer.setClearColor(0x000000, 0);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

            const scene = new THREE.Scene();
            const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -4000, 4000);

            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(sampled.positions, 3));
            geometry.setAttribute('aColor', new THREE.BufferAttribute(sampled.colors, 3));
            geometry.setAttribute('aTone', new THREE.BufferAttribute(sampled.tones, 1));
            geometry.setAttribute('aSeed', new THREE.BufferAttribute(sampled.seeds, 1));

            const uniforms = {
                uPlane: { value: new THREE.Vector2(1, 1) },
                uFocus: { value: 0.66 },
                uCursor: { value: new THREE.Vector2(1e6, 1e6) },
                uForce: { value: 0 },
                uRadius: { value: 150 },
                uTime: { value: 0 },
                uSize: { value: 3.0 },
                uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
            };

            const material = new THREE.ShaderMaterial({
                uniforms,
                vertexShader: VERTEX_SHADER,
                fragmentShader: FRAGMENT_SHADER,
                transparent: true,
                depthTest: false,
                depthWrite: false,
            });

            const points = new THREE.Points(geometry, material);
            scene.add(points);

            const imageAspect = (image.naturalWidth || 16) / (image.naturalHeight || 9);
            let width = 1;
            let height = 1;

            const fit = () => {
                const rect = host.getBoundingClientRect();
                width = Math.max(1, rect.width);
                height = Math.max(1, rect.height);

                renderer.setSize(width, height, false);
                camera.left = -width / 2;
                camera.right = width / 2;
                camera.top = height / 2;
                camera.bottom = -height / 2;
                camera.updateProjectionMatrix();

                // Cover-fit the sampled plate to the container.
                const viewAspect = width / height;
                let planeW;
                let planeH;
                if (viewAspect > imageAspect) {
                    planeW = width;
                    planeH = width / imageAspect;
                } else {
                    planeH = height;
                    planeW = height * imageAspect;
                }

                uniforms.uPlane.value.set(planeW, planeH);
                uniforms.uRadius.value = Math.max(140, Math.min(230, width * 0.2));
                uniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
                renderer.setPixelRatio(uniforms.uDpr.value);
            };

            fit();

            const resizeObserver = new ResizeObserver(fit);
            resizeObserver.observe(host);

            // ----- pointer -------------------------------------------------
            const cursor = { x: 0, y: 0, inside: false };
            let targetForce = 0;
            let force = 0;
            let lastMove = 0;
            let lastX = 0;
            let lastY = 0;

            const handleMove = (event) => {
                const rect = host.getBoundingClientRect();
                const inside =
                    event.clientX > rect.left - 60 &&
                    event.clientX < rect.right + 60 &&
                    event.clientY > rect.top - 60 &&
                    event.clientY < rect.bottom + 60;

                cursor.inside = inside;
                if (!inside) return;

                cursor.x = event.clientX - rect.left - width / 2;
                cursor.y = -(event.clientY - rect.top - height / 2);

                const now = performance.now();
                const speed = Math.min(90, Math.hypot(event.clientX - lastX, event.clientY - lastY));
                lastX = event.clientX;
                lastY = event.clientY;
                lastMove = now;
                targetForce = Math.min(1, 0.55 + speed / 110);
            };

            const handleLeave = () => {
                cursor.inside = false;
            };

            window.addEventListener('pointermove', handleMove, { passive: true });
            window.addEventListener('pointerleave', handleLeave, { passive: true });
            window.addEventListener('blur', handleLeave);

            // ----- visibility ----------------------------------------------
            let visible = true;
            const visibilityObserver = new IntersectionObserver(
                (entries) => {
                    visible = entries.some((entry) => entry.isIntersecting);
                },
                { threshold: 0 }
            );
            visibilityObserver.observe(host);

            // ----- loop -----------------------------------------------------
            let frame = 0;
            const clock = new THREE.Clock();

            const render = () => {
                frame = requestAnimationFrame(render);
                if (!visible) return;

                const elapsed = clock.getElapsedTime();
                const now = performance.now();

                const active = cursor.inside && now - lastMove < 260;
                const wanted = active ? targetForce : 0;
                // Fast push, slow elastic return.
                force += (wanted - force) * (wanted > force ? 0.16 : 0.055);
                if (force < 0.002) force = 0;

                uniforms.uForce.value = force * 72;
                uniforms.uTime.value = elapsed;
                if (cursor.inside) {
                    uniforms.uCursor.value.set(cursor.x, cursor.y);
                } else {
                    uniforms.uCursor.value.set(1e6, 1e6);
                }

                renderer.render(scene, camera);

                if (!readyRef.current) {
                    readyRef.current = true;
                    setReady(true);
                    host.dataset.mode = 'live';
                }
            };

            render();

            teardown = () => {
                cancelAnimationFrame(frame);
                resizeObserver.disconnect();
                visibilityObserver.disconnect();
                window.removeEventListener('pointermove', handleMove);
                window.removeEventListener('pointerleave', handleLeave);
                window.removeEventListener('blur', handleLeave);
                geometry.dispose();
                material.dispose();
                renderer.dispose();
                renderer.forceContextLoss?.();
            };
        };

        boot();

        return () => {
            disposed = true;
            teardown();
        };
    }, [mode, src]);

    return (
        <div
            ref={hostRef}
            className={`${styles.field} ${className}`.trim()}
            data-mode={ready ? 'live' : 'still'}
        >
            <img
                className={styles.still}
                src={src}
                alt=""
                aria-hidden="true"
                draggable="false"
                fetchPriority="high"
            />
            <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        </div>
    );
};

export default ParticleField;
