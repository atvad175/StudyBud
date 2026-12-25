import { FAST_MODEL_LIST, generateWithFallback, guardAiRequest, parseJsonLoose, safeProviderMessage, sendError } from './geminiShared.js';
import { buildHintPrompt, hintLeaksAnswer, normalizeHint, readHintInput } from './hintLogic.js';

const SYSTEM_INSTRUCTION = 'You are a patient Socratic tutor. Give one short clue at a time in simple English. Never reveal the final answer. Return valid JSON only.';

export default async function handler(req, res) {
    const guard = await guardAiRequest(req, res, { bucket: 'socratic-hint', maxRequests: 30, maxBodyLength: 8000 });
    if (!guard) return;
    const { apiKey, body } = guard;

    try {
        const { question, answer, priorHints, hintNumber } = readHintInput(body);
        let hint = '';

        // Try twice: the first hint must never spoil the answer.
        for (let attempt = 0; attempt < 2; attempt += 1) {
            const prompt = buildHintPrompt({ question, answer, priorHints, hintNumber });
            const responseText = await generateWithFallback(apiKey, prompt, {
                systemInstruction: SYSTEM_INSTRUCTION,
                maxOutputTokens: 600,
                timeoutMs: 20_000,
                budgetMs: 26_000,
                modelList: FAST_MODEL_LIST,
            });
            hint = normalizeHint(parseJsonLoose(responseText), hintNumber);
            if (!hintLeaksAnswer(hint, answer)) break;
            hint = '';
        }

        if (!hint) {
            const leak = new Error('The clue gave away the answer.');
            leak.code = 'LEAK';
            throw leak;
        }

        return res.status(200).json({ result: { hint, hintNumber, hintsLeft: 3 - hintNumber } });
    } catch (error) {
        console.error('[Socratic Hint API] Request failed:', { status: error?.status || error?.httpErrorCode || error?.code || 'unknown' });
        const isInputError = error?.code === 'BAD_INPUT';
        return sendError(res, isInputError ? 400 : 502, isInputError ? error.message : safeProviderMessage(error));
    }
}
