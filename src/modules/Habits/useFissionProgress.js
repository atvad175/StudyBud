import { useCallback, useMemo, useState } from 'react';

const STORAGE_PREFIX = 'studybud_fission_progress_';

const getOwnerId = () => {
    try {
        return localStorage.getItem('studybud_active_user_id') || 'guest';
    } catch {
        return 'guest';
    }
};

const getStorageKey = () => `${STORAGE_PREFIX}${getOwnerId()}`;

const readProgress = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(getStorageKey()) || '{}');
        const completed = Array.isArray(parsed.completed)
            ? parsed.completed.map(Number).filter((id) => Number.isFinite(id))
            : [];
        const lastLessonId = Number.isFinite(Number(parsed.lastLessonId)) && parsed.lastLessonId !== null
            ? Number(parsed.lastLessonId)
            : null;
        return { completed, lastLessonId };
    } catch {
        return { completed: [], lastLessonId: null };
    }
};

const writeProgress = (progress) => {
    try {
        localStorage.setItem(getStorageKey(), JSON.stringify(progress));
    } catch {
        // The guide still works when browser storage is blocked.
    }
};

/**
 * Lesson completion and "last opened lesson" are device-local and scoped to
 * the signed-in account, so one account's guide progress never shows for another.
 */
export const useFissionProgress = () => {
    const [progress, setProgress] = useState(readProgress);

    const toggleComplete = useCallback((lessonId) => {
        setProgress((previous) => {
            const isDone = previous.completed.includes(lessonId);
            const completed = isDone
                ? previous.completed.filter((id) => id !== lessonId)
                : [...previous.completed, lessonId];
            const next = { ...previous, completed };
            writeProgress(next);
            return next;
        });
    }, []);

    const markVisited = useCallback((lessonId) => {
        setProgress((previous) => {
            if (previous.lastLessonId === lessonId) return previous;
            const next = { ...previous, lastLessonId: lessonId };
            writeProgress(next);
            return next;
        });
    }, []);

    const completedSet = useMemo(() => new Set(progress.completed), [progress.completed]);

    return {
        completedIds: progress.completed,
        completedSet,
        lastLessonId: progress.lastLessonId,
        toggleComplete,
        markVisited,
    };
};
