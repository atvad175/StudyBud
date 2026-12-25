import { FAST_MODEL_LIST, generateWithFallback, guardAiRequest, parseJsonLoose, safeProviderMessage, sendError } from './geminiShared.js';
import { buildMindMapPrompt, normalizeMindMap, readMindMapInput } from './mindMapLogic.js';

const SYSTEM_INSTRUCTION = 'You are a friendly study helper for school students. Turn notes into a simple, printable mind map. Use simple words and short sentences. Return valid JSON only.';

export default async function handler(req, res) {
    const guard = await guardAiRequest(req, res, { bucket: 'mind-map', maxRequests: 10 });
    if (!guard) return;
    const { apiKey, body } = guard;

    try {
        const notes = readMindMapInput(body.notes);
        const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : '';
        const prompt = buildMindMapPrompt({ notes, subject });
        const responseText = await generateWithFallback(apiKey, prompt, {
            systemInstruction: SYSTEM_INSTRUCTION,
            maxOutputTokens: 1600,
            timeoutMs: 24_000,
            budgetMs: 46_000,
            modelList: FAST_MODEL_LIST,
        });
        const map = normalizeMindMap(parseJsonLoose(responseText), { topic: subject || notes.slice(0, 70) });
        return res.status(200).json({ result: map });
    } catch (error) {
        console.error('[Mind Map API] Request failed:', { status: error?.status || error?.httpErrorCode || error?.code || 'unknown' });
        const isInputError = error?.code === 'BAD_INPUT';
        return sendError(res, isInputError ? 400 : 502, isInputError ? error.message : safeProviderMessage(error));
    }
}
