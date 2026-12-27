import { generateMindMap, generateStudyPack, getSocraticHint } from './aiService';

const readContext = () => ({
    board: localStorage.getItem('studybud_board') || '',
    grade: localStorage.getItem('studybud_grade') || '',
    role: localStorage.getItem('studybud_role') || '',
});

/**
 * Make a study pack with AI. No local templates: if AI fails, the student sees
 * an honest error and can try again instead of getting filler content.
 */
export const makeStudyPack = async ({ notes, subject = '' }) => {
    const { board, grade, role } = readContext();
    const pack = await generateStudyPack({ notes, subject, board, grade, role });
    return { pack, source: 'ai', notice: '' };
};

/**
 * Make a mind map with AI. No local fallback map.
 */
export const makeMindMap = async ({ notes, subject = '' }) => {
    const map = await generateMindMap({ notes, subject });
    if (!map?.branches || map.branches.length < 3) {
        throw new Error('Bud could not draw a complete mind map right now. Please try again.');
    }
    return { map, source: 'ai', notice: '' };
};

/**
 * Ask Bud for the next Socratic clue. No local generic hints.
 */
export const getClue = async ({ question, answer, priorHints = [] }) => {
    if (priorHints.length >= 3) return null;
    const result = await getSocraticHint({ question, answer, priorHints });
    const hint = typeof result === 'string' ? result : result?.hint;
    if (typeof hint !== 'string' || !hint.trim()) {
        throw new Error('Bud could not make a clue right now. Please try again.');
    }
    return { hint: hint.trim(), source: 'ai' };
};
