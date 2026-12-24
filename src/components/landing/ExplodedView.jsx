import React, { useEffect, useRef } from 'react';

/**
 * ExplodedView
 *
 * Three layers of the product sit stacked as one object. As the section passes
 * the middle of the viewport they separate along Z with labels appearing, then
 * they close back into a single slab as you leave. Driven by one scroll value
 * written to a CSS custom property, so the movement stays on the compositor.
 * The whole rig also leans gently toward the cursor.
 */

const LAYERS = [
    {
        tag: '01',
        name: 'Today',
        accent: 'var(--ember)',
        title: 'One card. One next step.',
        body: 'The dashboard reads your schedule, mood and streak, then names the single thing worth doing right now — not twelve tabs of it.',
    },
    {
        tag: '02',
        name: 'Practice',
        accent: 'var(--cobalt)',
        title: 'Recall before review.',
        body: 'Flashcards and exam questions reschedule themselves by how close you are to forgetting, so revision lands on the day it changes the outcome.',
    },
    {
        tag: '03',
        name: 'Progress',
        accent: 'var(--ink)',
        title: 'Evidence, not vibes.',
        body: 'Focus minutes, retention and consistency tracked over weeks. Effort stops being a feeling and starts being something you can see.',
    },
];

const ExplodedView = () => {
    const rootRef = useRef(null);
    const stageRef = useRef(null);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;

        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (reduced) {
            root.style.setProperty('--open', '0.72');
            return undefined;
        }

        let frame = 0;
        let current = 0;

        const measure = () => {
            frame = 0;
            const rect = root.getBoundingClientRect();
            const total = rect.height + window.innerHeight;
            const passed = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total));
            // 0 at the edges of the journey, 1 halfway through it.
            const open = 1 - Math.abs(passed - 0.5) * 2;
            const eased = open * open * (3 - 2 * open);

            current += (eased - current) * 0.16;
            root.style.setProperty('--open', current.toFixed(4));

            if (Math.abs(eased - current) > 0.001) {
                frame = requestAnimationFrame(measure);
            }
        };

        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(measure);
        };

        measure();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            if (frame) cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, []);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return undefined;
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
        if (reduced || !fine) return undefined;

        let frame = 0;
        let tx = 0;
        let ty = 0;
        let x = 0;
        let y = 0;

        const tick = () => {
            frame = 0;
            x += (tx - x) * 0.1;
            y += (ty - y) * 0.1;
            stage.style.setProperty('--tx', `${(-y * 5).toFixed(2)}deg`);
            stage.style.setProperty('--ty', `${(x * 7).toFixed(2)}deg`);
            if (Math.abs(tx - x) > 0.002 || Math.abs(ty - y) > 0.002) {
                frame = requestAnimationFrame(tick);
            }
        };

        const move = (event) => {
            const rect = stage.getBoundingClientRect();
            tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            ty = ((event.clientY - rect.top) / rect.height) * 2 - 1;
            if (!frame) frame = requestAnimationFrame(tick);
        };

        const leave = () => {
            tx = 0;
            ty = 0;
            if (!frame) frame = requestAnimationFrame(tick);
        };

        stage.addEventListener('pointermove', move, { passive: true });
        stage.addEventListener('pointerleave', leave);

        return () => {
            if (frame) cancelAnimationFrame(frame);
            stage.removeEventListener('pointermove', move);
            stage.removeEventListener('pointerleave', leave);
            stage.style.removeProperty('--tx');
            stage.style.removeProperty('--ty');
        };
    }, []);

    return (
        <section id="layers" className="explode" ref={rootRef} aria-labelledby="explode-title">
            <div className="explode__intro">
                <p className="explode__eyebrow">The architecture</p>
                <h2 id="explode-title">Three layers, one system.</h2>
                <p className="explode__lede">
                    StudyBud is not a folder of features. Each layer decides what the next one should do,
                    which is why the app can tell you what to study instead of asking you to plan it.
                </p>
            </div>

            <div className="explode__stage" ref={stageRef}>
                <div className="explode__rig">
                    {LAYERS.map((layer, index) => (
                        <article
                            className="explode__layer"
                            key={layer.tag}
                            style={{ '--i': index, '--accent': layer.accent }}
                            aria-label={`${layer.name}: ${layer.title}`}
                        >
                            <header>
                                <span className="explode__tag">{layer.tag}</span>
                                <span className="explode__name">{layer.name}</span>
                            </header>
                            <h3>{layer.title}</h3>
                            <p>{layer.body}</p>
                            <div className="explode__bars" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </div>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default ExplodedView;
