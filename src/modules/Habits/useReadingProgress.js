import { useEffect, useState } from 'react';

const findScrollParent = (node) => {
    let current = node?.parentElement;
    while (current && current !== document.body && current !== document.documentElement) {
        const overflowY = window.getComputedStyle(current).overflowY;
        if (/(auto|scroll)/.test(overflowY)) return current;
        current = current.parentElement;
    }
    return null;
};

/**
 * Returns 0–100 for how far the reader has scrolled through the reading target.
 * Works with the app shell, where <main> is the scroll container, and with window scrolling.
 */
export const useReadingProgress = (targetRef, resetKey) => {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        if (!resetKey) return undefined;

        const target = targetRef.current;
        if (!target) return undefined;

        const scroller = findScrollParent(target);
        const listener = scroller || window;

        const update = () => {
            const rect = target.getBoundingClientRect();
            const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0;
            const viewportHeight = scroller ? scroller.clientHeight : window.innerHeight;
            const scrollableDistance = rect.height - viewportHeight;
            const scrolled = viewportTop - rect.top;

            if (scrollableDistance <= 0) {
                setProgress(scrolled >= -8 ? 100 : 0);
                return;
            }
            const percent = Math.round((scrolled / scrollableDistance) * 100);
            setProgress(Math.min(100, Math.max(0, percent)));
        };

        update();
        listener.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            listener.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, [targetRef, resetKey]);

    return progress;
};
