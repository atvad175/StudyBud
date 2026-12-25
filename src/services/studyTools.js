import { generateMindMap, generateStudyPack, getSocraticHint } from './aiService';
import { buildLocalStudyPack } from '../modules/Study/studyPackFallback';
import { buildLocalMindMap } from '../modules/Study/mindMapFallback';
import { buildLocalHint } from '../modules/Study/hintFallback';

/**
 * Make a study pack with AI. If the AI endpoint is missing or busy, build a
 * starter pack straight from the notes so the student is never left empty.
 */
export const makeStudyPack = async ({ notes, subject = '' }) => {
    const board = localStorage.getItem('studybud_board') || '';
    const grade = localStorage.getItem('studybud_grade') || '';
    try {
        const pack = await generateStudyPack({ notes, subject, board, grade });
        return { pack, source: 'ai', notice: '' };
    } catch {
        const pack = buildLocalStudyPack(notes, subject);
        const thin = pack.flashcards.length < 3;
        return {
            pack,
            source: 'local',
            notice: thin
                ? 'Bud could not use AI right now, and these notes are short. Paste a few more lines of notes, then press “Make my study pack” again for a full pack.'
                : 'Bud could not use AI right now, so this starter pack is made straight from your notes. Try again in a moment for a richer pack.',
        };
    }
};

/**
 * Make a mind map with AI. If AI is not reachable, draw one straight from the notes.
 */
export const makeMindMap = async ({ notes, subject = '' }) => {
    try {
        const map = await generateMindMap({ notes, subject });
        if (map?.branches?.length >= 3) return { map, source: 'ai', notice: '' };
        throw new Error('Thin map');
    } catch {
        const map = buildLocalMindMap(notes, subject);
        return {
            map,
            source: 'local',
            notice: 'Bud could not use AI right now, so this map is a starter drawn from your words. Try again in a moment for a fuller map.',
        };
    }
};

/**
 * Ask for the next Socratic clue. Falls back to local, non-spoiling clues.
 */
export const getClue = async ({ question, answer, priorHints = [] }) => {
    if (priorHints.length >= 3) return null;
    try {
        const result = await getSocraticHint({ question, answer, priorHints });
        const hint = typeof result === 'string' ? result : result?.hint;
        if (typeof hint === 'string' && hint.trim()) {
            return { hint: hint.trim(), source: 'ai' };
        }
        throw new Error('Empty hint');
    } catch {
        return {
            hint: buildLocalHint({ answer, hintNumber: priorHints.length + 1 }),
            source: 'local',
        };
    }
};
