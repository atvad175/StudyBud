import { generateWithFallback, guardAiRequest, parseJsonLoose, safeProviderMessage, sendError } from './geminiShared.js';
import { buildStudyPackPrompt, normalizeStudyPack, readNotes } from './studyPackLogic.js';

const SYSTEM_INSTRUCTION = 'You are a friendly study helper for school students. Turn notes into a clear, accurate study pack. Use simple words and short sentences. Return valid JSON only.';

export default async function handler(req, res) {
    const guard = await guardAiRequest(req, res, { bucket: 'study-pack', maxRequests: 10 });
    if (!guard) return;
    const { apiKey, body } = guard;

    try {
        const notes = readNotes(body.notes);
        const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : '';
        const prompt = buildStudyPackPrompt({
            notes,
            subject,
            board: typeof body.board === 'string' ? body.board : '',
            grade: body.grade ?? '',
        });
        const responseText = await generateWithFallback(apiKey, prompt, {
            systemInstruction: SYSTEM_INSTRUCTION,
            maxOutputTokens: 4096,
            timeoutMs: 28_000,
            budgetMs: 52_000,
        });
        const pack = normalizeStudyPack(parseJsonLoose(responseText), { topic: subject || notes.slice(0, 80) });
        return res.status(200).json({ result: pack });
    } catch (error) {
        console.error('[Study Pack API] Request failed:', { status: error?.status || error?.httpErrorCode || error?.code || 'unknown' });
        const isInputError = error?.code === 'BAD_INPUT';
        return sendError(res, isInputError ? 400 : 502, isInputError ? error.message : safeProviderMessage(error));
    }
}
