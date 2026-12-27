import { FAST_MODEL_LIST, generateWithFallback, guardAiRequest, parseJsonLoose, safeProviderMessage, sendError } from './geminiShared.js';
import { buildMindMapPrompt, normalizeMindMap, readMindMapInput } from './mindMapLogic.js';

const SYSTEM_INSTRUCTION = 'You are Bud, an expert tutor. Turn notes into a clear, accurate, printable mind map. Use simple words and short sentences. Return valid JSON only.';

export default async function handler(req, res) {
    const guard = await guardAiRequest(req, res, { bucket: 'mind-map', maxRequests: 10 });
    if (!guard) return;
    const { apiKey, body } = guard;

    try {
        const notes = readMindMapInput(body.notes);
        const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : '';
        const basePrompt = buildMindMapPrompt({ notes, subject });

        let lastValidationError;
        for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
                const prompt = attempt === 0
                    ? basePrompt
                    : `${basePrompt}\n\nYour previous answer was rejected: ${lastValidationError?.message || 'Invalid JSON'}. Return complete valid JSON that follows every rule.`;
                const responseText = await generateWithFallback(apiKey, prompt, {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    maxOutputTokens: 3500,
                    timeoutMs: 18_000,
                    budgetMs: 26_000,
                    modelList: FAST_MODEL_LIST,
                });
                const map = normalizeMindMap(parseJsonLoose(responseText), { topic: subject || notes.slice(0, 70) });
                return res.status(200).json({ result: map });
            } catch (error) {
                if (error?.code !== 'BAD_INPUT') throw error;
                lastValidationError = error;
            }
        }
        throw lastValidationError || new Error('The mind map could not be drawn.');
    } catch (error) {
        console.error('[Mind Map API] Request failed:', { status: error?.status || error?.httpErrorCode || error?.code || 'unknown' });
        const isInputError = error?.code === 'BAD_INPUT';
        return sendError(res, isInputError ? 400 : 502, isInputError ? error.message : safeProviderMessage(error));
    }
}
