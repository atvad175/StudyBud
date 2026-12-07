import React, { useEffect, useRef } from 'react';

/**
 * BlueprintReveal
 *
 * A dark technical plate sits over a photograph. The cursor paints a liquid
 * hole through the plate, so the reader is literally looking under the surface
 * of the product. The hole trails the cursor with a critically-damped follow,
 * which is what makes it feel liquid rather than glued to the pointer.
 *
 * No canvas: a masked layer keeps this on the compositor and costs nothing.
 */

const BlueprintReveal = ({ src, eyebrow, title, note, children }) => {
    const stageRef = useRef(null);
    const frameRef = useRef(0);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return undefined;

        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
        if (reduced || !finePointer) {
            stage.dataset.mode = 'open';
            return undefined;
        }

        let targetX = 50;
        let targetY = 50;
        let x = 50;
        let y = 50;

        const tick = () => {
            x += (targetX - x) * 0.14;
            y += (targetY - y) * 0.14;
            stage.style.setProperty('--mx', `${x.toFixed(2)}%`);
            stage.style.setProperty('--my', `${y.toFixed(2)}%`);

            if (Math.abs(targetX - x) > 0.03 || Math.abs(targetY - y) > 0.03) {
                frameRef.current = requestAnimationFrame(tick);
            } else {
                frameRef.current = 0;
            }
        };

        const handleMove = (event) => {
            const rect = stage.getBoundingClientRect();
            targetX = ((event.clientX - rect.left) / rect.width) * 100;
            targetY = ((event.clientY - rect.top) / rect.height) * 100;
            if (!frameRef.current) frameRef.current = requestAnimationFrame(tick);
        };

        const handleLeave = () => {
            targetX = 50;
            targetY = 50;
            if (!frameRef.current) frameRef.current = requestAnimationFrame(tick);
        };

        stage.dataset.mode = 'live';
        stage.addEventListener('pointermove', handleMove, { passive: true });
        stage.addEventListener('pointerleave', handleLeave);

        return () => {
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
            stage.removeEventListener('pointermove', handleMove);
            stage.removeEventListener('pointerleave', handleLeave);
        };
    }, []);

    return (
        <div className="blueprint" ref={stageRef} data-mode="still">
            <div className="blueprint__under">
                <img src={src} alt="" aria-hidden="true" loading="lazy" draggable="false" />
                <div className="blueprint__grid" aria-hidden="true" />
            </div>

            <div className="blueprint__plate" aria-hidden="true">
                {/* The cover is a drawing; the hole reveals the desk it describes. */}
                <svg
                    className="blueprint__diagram"
                    viewBox="0 0 460 300"
                    fill="none"
                    stroke="currentColor"
                    aria-hidden="true"
                >
                    <text x="0" y="10" className="blueprint__diagram-label">
                        SYSTEM MAP / 01
                    </text>
                    <rect x="0" y="30" width="460" height="250" strokeDasharray="2 6" opacity="0.5" />
                    <rect x="28" y="62" width="168" height="80" rx="4" />
                    <rect x="236" y="52" width="196" height="100" rx="4" />
                    <rect x="86" y="192" width="258" height="58" rx="4" />
                    <path d="M196 102 L236 102" />
                    <path d="M334 152 L334 192" />
                    <path d="M28 102 L0 102" opacity="0.5" />
                    <text x="44" y="108" className="blueprint__diagram-label">TODAY</text>
                    <text x="252" y="110" className="blueprint__diagram-label">PRACTICE</text>
                    <text x="100" y="226" className="blueprint__diagram-label">PROGRESS</text>
                    <text x="0" y="292" className="blueprint__diagram-label" opacity="0.6">
                        ONE MEMORY · THREE VIEWS
                    </text>
                </svg>
            </div>

            <div className="blueprint__caption">
                <p className="blueprint__eyebrow">{eyebrow}</p>
                <h2>{title}</h2>
                {children}
                <span className="blueprint__hint">{note}</span>
            </div>
        </div>
    );
};

export default BlueprintReveal;
