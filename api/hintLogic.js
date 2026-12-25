import { badInput } from './geminiShared.js';

const MAX_HINTS = 3;

const toWords = (text) => String(text || '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

export const buildHintPrompt = ({ question, answer, priorHints = [], hintNumber }) => `You are a patient tutor. Give ONE clue at a time to a 12-year-old student.
Question: ${question}
Correct answer (keep it secret; never write it in your clue): ${answer}
${priorHints.length ? `Clues already given:\n${priorHints.map((hint, index) => `${index + 1}. ${hint}`).join('\n')}` : 'No clues have been given yet.'}
This is clue number ${hintNumber} of ${MAX_HINTS}.

Rules:
- Write ONE clue in simple English. Use at most 25 words. Use at most two short sentences.
- Do NOT write the final answer, and do not copy most of it.
- Clue 1: point to the main idea or the first step only. Do not spoil the answer.
- Clue 2: narrow it down. Name the key idea or the word to think about.
- Clue 3: give a strong scaffold, such as a fill-in-the-blank sentence or the first letter, so the student can finish it themselves.
- Do not repeat an earlier clue.
- Return ONLY valid JSON in this shape: {"hint": "your clue here"}`;

export const normalizeHint = (raw, hintNumber) => {
    const text = typeof raw === 'string'
        ? raw
        : typeof raw?.hint === 'string'
            ? raw.hint
            : typeof raw?.clue === 'string'
                ? raw.clue
                : '';
    const cleaned = text
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/^["'`]|["'`]$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 320);
    if (!cleaned) throw badInput(`Clue ${hintNumber} could not be made. Please try again.`);
    return cleaned;
};

/**
 * True when a clue gives away the whole answer. Clues 1 and 2 must never leak
 * the answer. Clue 3 may show a fill-in-the-blank, so it must not contain the
 * full answer as one phrase either.
 */
export const hintLeaksAnswer = (hint, answer) => {
    const answerText = String(answer || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    if (!answerText || answerText.length < 3) return false;
    const hintText = String(hint || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    if (!hintText) return false;
    if (hintText.includes(answerText)) return true;

    const answerWords = toWords(answerText);
    if (answerWords.length === 0 || answerWords.length > 4) return false;
    const hintWords = new Set(toWords(hintText));
    const insideWords = answerWords.filter(word => word.length > 2);
    if (insideWords.length < 2) return false;
    return insideWords.every(word => hintWords.has(word));
};

export const readHintInput = (body) => {
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
    const priorHints = Array.isArray(body.priorHints)
        ? body.priorHints
            .filter(hint => typeof hint === 'string' && hint.trim())
            .map(hint => hint.trim().slice(0, 320))
            .slice(0, MAX_HINTS)
        : [];
    if (!question || question.length > 600) throw badInput('The question is missing or too long.');
    if (!answer || answer.length > 600) throw badInput('The answer is missing or too long.');
    if (priorHints.length >= MAX_HINTS) throw badInput('You already used all 3 clues for this question.');
    return { question, answer, priorHints, hintNumber: priorHints.length + 1 };
};

export const MAX_SOCRATIC_HINTS = MAX_HINTS;

export default function notFound(_req, res) {
    res.status(404).json({ error: 'Not found.' });
}
