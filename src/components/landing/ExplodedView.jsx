import React, { useEffect, useRef } from 'react';

/**
 * ExplodedView
 *
 * Three layers of the product sit stacked as one object. As the section passes
 * the middle of the viewport they separate along Z with labels appearing, then
 * they close back into a single slab as you leave. Driven by one scroll value
 * written to a CSS custom property, so the movement stays on the compositor.
 */

const LAYERS = [
    {
        tag: '01',
        name: 'Today',
        title: 'One card. One next step.',
        body: 'The dashboard reads your schedule, mood and streak, then names the single thing worth doing right now — not twelve tabs of it.',
    },
    {
        tag: '02',
        name: 'Practice',
        title: 'Recall before review.',
        body: 'Flashcards and exam questions reschedule themselves by how close you are to forgetting, so revision lands on the day it changes the outcome.',
    },
    {
        tag: '03',
        name: 'Progress',
        title: 'Evidence, not vibes.',
        body: 'Focus minutes, retention and consistency tracked over weeks. Effort stops being a feeling and starts being something you can see.',
    },
];

const ExplodedView = () => {
    const rootRef = useRef(null);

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

    return (
        <section className="explode" ref={rootRef} aria-labelledby="explode-title">
            <div className="explode__intro">
                <p className="explode__eyebrow">The architecture</p>
                <h2 id="explode-title">Three layers, one system.</h2>
                <p className="explode__lede">
                    StudyBud is not a folder of features. Each layer decides what the next one should do,
                    which is why the app can tell you what to study instead of asking you to plan it.
                </p>
            </div>

            <div className="explode__stage">
                {LAYERS.map((layer, index) => (
                    <article
                        className="explode__layer"
                        key={layer.tag}
                        style={{ '--i': index }}
                        aria-label={`${layer.name}: ${layer.title}`}
                    >
                        <header>
                            <span className="explode__tag">{layer.tag}</span>
                            <span className="explode__name">{layer.name}</span>
                        </header>
                        <h3>{layer.title}</h3>
                        <p>{layer.body}</p>
                    </article>
                ))}
                <div className="explode__shadow" aria-hidden="true" />
            </div>
        </section>
    );
};

export default ExplodedView;
