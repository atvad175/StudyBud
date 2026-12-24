import React, { useEffect, useRef } from 'react';

/**
 * MemoryCore
 *
 * A small custom 3D model drawn on a 2D canvas: a glass core with three
 * tilted rings (habits, focus, recall) and a sphere of memory points.
 * It turns by itself and leans toward the cursor. No library, about 4 kB,
 * paused when off screen, and a single still frame when motion is reduced.
 */

const FOV = 3.4;
const TAU = Math.PI * 2;

const seeded = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
};

const POINTS = Array.from({ length: 132 }, (_, i) => {
    const y = 1 - (i / 131) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963229728653;
    const k = seeded(i + 1);
    const kind = k > 0.9 ? 'ember' : k > 0.8 ? 'cobalt' : 'ink';
    return { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, kind };
});

const RINGS = [
    { radius: 1.32, tiltX: 0.42, tiltZ: 0.18, speed: 0.34, phase: 0.4, color: 'ember', beads: 3 },
    { radius: 1.5, tiltX: -0.55, tiltZ: -0.38, speed: -0.24, phase: 2.1, color: 'cobalt', beads: 2 },
    { radius: 1.14, tiltX: 1.02, tiltZ: 0.5, speed: 0.18, phase: 4.4, color: 'ink', beads: 1 },
];

const COLORS = {
    ember: [228, 87, 46],
    cobalt: [45, 91, 208],
    ink: [22, 24, 27],
};

const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

const MemoryCore = () => {
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);

    useEffect(() => {
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!wrap || !canvas || !ctx) return undefined;

        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        let w = 0;
        let h = 0;
        let frame = 0;
        let visible = true;
        let time = 0.8;
        let targetPX = 0;
        let targetPY = 0;
        let px = 0;
        let py = 0;

        const sizeCanvas = () => {
            const rect = wrap.getBoundingClientRect();
            if (!rect.width || !rect.height) return false;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = rect.width;
            h = rect.height;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            return true;
        };

        const draw = () => {
            if (!w || !h) return;
            const cx = w / 2;
            const cy = h / 2;
            const R = Math.min(w, h) * 0.295;

            const rotY = -0.6 + time * 0.18 + px * 0.85;
            const rotX = -0.16 + py * 0.4;
            const cosY = Math.cos(rotY);
            const sinY = Math.sin(rotY);
            const cosX = Math.cos(rotX);
            const sinX = Math.sin(rotX);

            const project = (x, y, z) => {
                const x1 = x * cosY + z * sinY;
                const z1 = -x * sinY + z * cosY;
                const y1 = y * cosX - z1 * sinX;
                const z2 = y * sinX + z1 * cosX;
                const persp = FOV / (FOV + z2);
                return { sx: cx + x1 * persp * R, sy: cy + y1 * persp * R, z: z2, persp };
            };

            ctx.clearRect(0, 0, w, h);

            // Soft light plate under the model.
            const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.75);
            halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
            halo.addColorStop(0.45, 'rgba(255, 255, 255, 0.3)');
            halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(cx, cy, R * 1.75, 0, TAU);
            ctx.fill();

            // Tilted orbit rings with orbiting beads.
            for (const ring of RINGS) {
                const col = COLORS[ring.color];
                const cz = Math.cos(ring.tiltZ);
                const sz = Math.sin(ring.tiltZ);
                const cxk = Math.cos(ring.tiltX);
                const sxk = Math.sin(ring.tiltX);

                const place = (t, radius) => {
                    const rx = Math.cos(t) * radius;
                    const rz = Math.sin(t) * radius;
                    const x2 = rx * cz;
                    const y2 = rx * sz;
                    const y3 = y2 * cxk - rz * sxk;
                    const z3 = y2 * sxk + rz * cxk;
                    return project(x2, y3, z3);
                };

                const pts = [];
                for (let i = 0; i <= 96; i += 1) {
                    pts.push(place((i / 96) * TAU, ring.radius));
                }

                ctx.lineWidth = 1.1;
                for (let i = 0; i < pts.length - 1; i += 1) {
                    const a = pts[i];
                    const b = pts[i + 1];
                    const depth = (a.z + b.z) / 2;
                    const alpha = 0.12 + Math.max(0, Math.min(1, (1 - depth) / 2)) * 0.3;
                    ctx.strokeStyle = rgba(col, alpha);
                    ctx.beginPath();
                    ctx.moveTo(a.sx, a.sy);
                    ctx.lineTo(b.sx, b.sy);
                    ctx.stroke();
                }

                const spin = time * ring.speed + ring.phase;
                for (let b = 0; b < ring.beads; b += 1) {
                    const t = spin + b * (TAU / ring.beads);
                    const p = place(t, ring.radius);
                    const size = 3.4 * p.persp + 1.4;
                    ctx.fillStyle = rgba(col, 0.16);
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, size * 2.6, 0, TAU);
                    ctx.fill();
                    ctx.fillStyle = rgba(col, 0.95);
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, size, 0, TAU);
                    ctx.fill();
                }
            }

            // Glass core.
            const coreR = R * 0.42;
            const core = ctx.createRadialGradient(
                cx - coreR * 0.35,
                cy - coreR * 0.4,
                coreR * 0.08,
                cx,
                cy,
                coreR
            );
            core.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            core.addColorStop(0.55, 'rgba(255, 255, 255, 0.55)');
            core.addColorStop(0.86, 'rgba(228, 87, 46, 0.18)');
            core.addColorStop(1, 'rgba(45, 91, 208, 0.18)');
            ctx.fillStyle = core;
            ctx.beginPath();
            ctx.arc(cx, cy, coreR, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(22, 24, 27, 0.1)';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.beginPath();
            ctx.ellipse(
                cx - coreR * 0.34,
                cy - coreR * 0.4,
                coreR * 0.26,
                coreR * 0.14,
                -0.6,
                0,
                TAU
            );
            ctx.fill();

            // Sphere points and short links between neighbours.
            const projected = POINTS.map((p) => project(p.x, p.y, p.z));

            ctx.lineWidth = 0.7;
            for (let i = 0; i < projected.length; i += 1) {
                const a = projected[i];
                const b = projected[(i + 1) % projected.length];
                const dx = a.sx - b.sx;
                const dy = a.sy - b.sy;
                if (dx * dx + dy * dy > (R * 0.55) ** 2) continue;
                ctx.strokeStyle = 'rgba(22, 24, 27, 0.07)';
                ctx.beginPath();
                ctx.moveTo(a.sx, a.sy);
                ctx.lineTo(b.sx, b.sy);
                ctx.stroke();
            }

            for (let i = 0; i < projected.length; i += 1) {
                const p = projected[i];
                const col = COLORS[POINTS[i].kind];
                const front = Math.max(0, Math.min(1, (1 - p.z) / 2));
                const size = (1.1 + front * 2.2) * p.persp;
                ctx.fillStyle = rgba(col, 0.28 + front * 0.55);
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, size, 0, TAU);
                ctx.fill();
            }
        };

        const tick = () => {
            frame = 0;
            if (!visible) return;
            px += (targetPX - px) * 0.08;
            py += (targetPY - py) * 0.08;
            time += 0.016;
            draw();
            frame = requestAnimationFrame(tick);
        };

        const start = () => {
            if (reduced || frame || !visible) return;
            frame = requestAnimationFrame(tick);
        };

        const stop = () => {
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
        };

        const onMove = (event) => {
            const rect = wrap.getBoundingClientRect();
            targetPX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            targetPY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        };

        const onLeave = () => {
            targetPX = 0;
            targetPY = 0;
        };

        const resizeObserver = new ResizeObserver(() => {
            if (sizeCanvas()) {
                if (reduced) draw();
            }
        });
        resizeObserver.observe(wrap);
        sizeCanvas();

        if (reduced) {
            draw();
            return () => resizeObserver.disconnect();
        }

        const visibility = new IntersectionObserver(
            (entries) => {
                visible = entries[0]?.isIntersecting ?? true;
                if (visible) start();
                else stop();
            },
            { threshold: 0.05 }
        );
        visibility.observe(wrap);

        wrap.addEventListener('pointermove', onMove, { passive: true });
        wrap.addEventListener('pointerleave', onLeave);
        start();

        return () => {
            stop();
            resizeObserver.disconnect();
            visibility.disconnect();
            wrap.removeEventListener('pointermove', onMove);
            wrap.removeEventListener('pointerleave', onLeave);
        };
    }, []);

    return (
        <div className="memory-core" ref={wrapRef}>
            <canvas ref={canvasRef} className="memory-core__canvas" aria-hidden="true" />
        </div>
    );
};

export default MemoryCore;
