import { generateWithFallback, guardAiRequest, parseJsonLoose, safeProviderMessage, sendError } from './geminiShared.js';
import { buildStudyPackPrompt, normalizeStudyPack, readNotes } from './studyPackLogic.js';

const SYSTEM_INSTRUCTION = 'You are Bud, an expert tutor and study coach. Turn notes into a clear, accurate, personal study pack. Use simple words and short sentences. Return valid JSON only.';

export default async function handler(req, res) {
    const guard = await guardAiRequest(req, res, { bucket: 'study-pack', maxRequests: 10 });
    if (!guard) return;
    const { apiKey, body } = guard;

    try {
        const notes = readNotes(body.notes);
        const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 80) : '';
        const board = typeof body.board === 'string' ? body.board : '';
        const grade = body.grade ?? '';
        const role = typeof body.role === 'string' ? body.role : '';
        const basePrompt = buildStudyPackPrompt({ notes, subject, board, grade, role });

        let lastValidationError;
        for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
                const prompt = attempt === 0
                    ? basePrompt
                    : `${basePrompt}\n\nYour previous answer was rejected: ${lastValidationError?.message || 'Invalid JSON'}. Return complete valid JSON that follows every rule.`;
                const responseText = await generateWithFallback(apiKey, prompt, {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    maxOutputTokens: 7000,
                    timeoutMs: 18_000,
                    budgetMs: 26_000,
                });
                const pack = normalizeStudyPack(parseJsonLoose(responseText), { topic: subject || notes.slice(0, 80) });
                return res.status(200).json({ result: pack });
            } catch (error) {
                if (error?.code !== 'BAD_INPUT') throw error;
                lastValidationError = error;
            }
        }
        throw lastValidationError || new Error('The study pack could not be made.');
    } catch (error) {
        console.error('[Study Pack API] Request failed:', { status: error?.status || error?.httpErrorCode || error?.code || 'unknown' });
        const isInputError = error?.code === 'BAD_INPUT';
        return sendError(res, isInputError ? 400 : 502, isInputError ? error.message : safeProviderMessage(error));
    }
}
