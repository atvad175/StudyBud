import { supabase } from '../supabaseClient';

const getAccessToken = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('Your session could not be verified. Please sign in again.');
    const accessToken = data?.session?.access_token;
    if (!accessToken) throw new Error('Sign in to use StudyBud AI.');
    return accessToken;
};

const requestEndpoint = async (url, payload, { timeoutMs = 65_000 } = {}) => {
    const accessToken = await getAccessToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
        response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
        });
    } catch (error) {
        if (error?.name === 'AbortError') {
            throw new Error('StudyBud AI took too long. Please try again.');
        }
        throw new Error('StudyBud AI could not connect. Check your connection and try again.');
    } finally {
        clearTimeout(timer);
    }

    let body;
    try {
        body = await response.json();
    } catch {
        throw new Error('StudyBud AI returned an unexpected response. Please try again.');
    }

    if (!response.ok) {
        if (response.status === 401) throw new Error('Your session expired. Sign in again.');
        if (response.status === 429) throw new Error(body?.error || 'You have made several AI requests. Please wait and try again.');
        throw new Error(body?.error || 'StudyBud AI could not complete that request. Please try again.');
    }

    return body?.result;
};

const requestAI = (payload) => requestEndpoint('/api/ai', payload);

// Streaming chat keeps a single request open and appends NDJSON lines:
// {"delta":"..."} for each new piece of text, then {"done":true}.
const requestStream = async (url, payload, onDelta, { signal, timeoutMs = 60_000 } = {}) => {
    const accessToken = await getAccessToken();
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    const handleExternalAbort = () => controller.abort();
    if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener('abort', handleExternalAbort, { once: true });
    }

    let response;
    try {
        response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/x-ndjson, application/json',
                Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
        });
    } catch (error) {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', handleExternalAbort);
        if (timedOut) throw new Error('StudyBud AI took too long. Please try again.');
        if (error?.name === 'AbortError') throw error;
        throw new Error('StudyBud AI could not connect. Check your connection and try again.');
    }

    if (!response.ok) {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', handleExternalAbort);
        let body = null;
        try { body = await response.json(); } catch { /* non-JSON error */ }
        if (response.status === 401) throw new Error('Your session expired. Sign in again.');
        if (response.status === 429) throw new Error(body?.error || 'You have made several AI requests. Please wait and try again.');
        throw new Error(body?.error || 'StudyBud AI could not complete that request. Please try again.');
    }

    const contentType = response.headers.get('content-type') || '';
    try {
        if (!contentType.includes('ndjson') && !contentType.includes('event-stream')) {
            let body;
            try { body = await response.json(); } catch { throw new Error('StudyBud AI returned an unexpected response. Please try again.'); }
            const result = typeof body?.result === 'string' ? body.result : '';
            if (!result) throw new Error('StudyBud AI returned an empty response. Please try again.');
            if (typeof onDelta === 'function') onDelta(result, result);
            return result;
        }

        if (!response.body) throw new Error('StudyBud AI returned an empty stream. Please try again.');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let full = '';
        let streamError = '';

        const consumeLine = (rawLine) => {
            const line = rawLine.trim();
            if (!line) return;
            let message;
            try {
                message = JSON.parse(line);
            } catch {
                return;
            }
            if (message?.error) {
                streamError = String(message.error);
                return;
            }
            if (typeof message?.delta === 'string' && message.delta) {
                full += message.delta;
                if (typeof onDelta === 'function') onDelta(message.delta, full);
            }
        };

        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let newlineIndex;
            while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
                consumeLine(buffer.slice(0, newlineIndex));
                buffer = buffer.slice(newlineIndex + 1);
            }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
            for (const line of buffer.split('\n')) consumeLine(line);
        }
        if (streamError) throw new Error(streamError);
        if (!full.trim()) throw new Error('StudyBud AI returned an empty response. Please try again.');
        return full;
    } catch (error) {
        if (timedOut) throw new Error('StudyBud AI took too long. Please try again.');
        if (signal?.aborted) throw error;
        if (error?.name === 'AbortError') throw error;
        if (error?.message) throw error;
        throw new Error('StudyBud AI returned an unexpected response. Please try again.');
    } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', handleExternalAbort);
    }
};

// AI availability now depends on authenticated access to the server endpoint.
// The provider API key is deliberately not read by the frontend.
export const isAIAvailable = () => Boolean(
    import.meta.env.VITE_SUPABASE_URL &&
    import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const getStudyRecommendation = async (subject, topic, currentLevel = 'beginner') =>
    requestAI({ operation: 'studyRecommendation', subject, topic, currentLevel });

export const getHabitCoaching = async (habitName, struggle = null) =>
    requestAI({ operation: 'habitCoaching', habitName, struggle });

export const getSupportiveGuidance = async (emotion, situation, nickname = 'friend') =>
    requestAI({ operation: 'supportiveGuidance', emotion, situation, nickname });

export const chat = async (messages, context = 'general') =>
    requestAI({ operation: 'chat', messages, context });

export const chatStream = async (messages, context = 'general', onChunk, options = {}) =>
    requestStream(
        '/api/ai',
        { operation: 'chatStream', stream: true, messages, context },
        (delta, full) => { if (typeof onChunk === 'function') onChunk(delta, full); },
        options
    );

export const getCompanionWelcome = async (profile, persona = 'candid') =>
    requestAI({ operation: 'companionWelcome', profile, persona });

export const chatCompanion = async (messages, persona = 'candid', profile = {}) =>
    requestAI({ operation: 'companionChat', messages, persona, profile });

export const chatCompanionStream = async (messages, persona = 'candid', profile = {}, onDelta, options = {}) =>
    requestStream(
        '/api/ai',
        { operation: 'companionChat', stream: true, messages, persona, profile },
        onDelta,
        options
    );

export const getMockExam = async (topic, numQuestions = 5, curriculum = {}) => {
    if (typeof topic !== 'string' || !topic.trim()) {
        throw new Error('Add a subject, topic, or study extract to generate a practice exam.');
    }
    if (!Number.isInteger(numQuestions) || numQuestions < 1 || numQuestions > 20) {
        throw new Error('Choose between 1 and 20 questions per practice exam.');
    }
    return requestAI({
        operation: 'mockExam',
        topic: topic.slice(0, 12000),
        numQuestions,
        board: curriculum?.board || '',
        grade: curriculum?.grade || '',
    });
};

export const generateStudyPack = async ({ notes, subject = '', board = '', grade = '' }) => {
    if (typeof notes !== 'string' || notes.trim().length < 20) {
        throw new Error('Add a few more lines of notes so there is enough to work with.');
    }
    return requestEndpoint('/api/study-pack', {
        notes: notes.slice(0, 12000),
        subject: subject.slice(0, 80),
        board,
        grade,
    }, { timeoutMs: 70_000 });
};

export const generateMindMap = async ({ notes, subject = '' }) => {
    if (typeof notes !== 'string' || notes.trim().length < 3) {
        throw new Error('Type a topic or paste your notes first.');
    }
    return requestEndpoint('/api/mind-map', {
        notes: notes.slice(0, 12000),
        subject: subject.slice(0, 80),
    }, { timeoutMs: 55_000 });
};

export const getSocraticHint = async ({ question, answer, priorHints = [] }) => {
    if (!question || !answer) throw new Error('This card needs a question and an answer first.');
    return requestEndpoint('/api/socratic-hint', {
        question: String(question).slice(0, 600),
        answer: String(answer).slice(0, 600),
        priorHints: (Array.isArray(priorHints) ? priorHints : []).slice(0, 3).map(hint => String(hint).slice(0, 320)),
    }, { timeoutMs: 22_000 });
};

export default {
    isAIAvailable,
    getStudyRecommendation,
    getHabitCoaching,
    getSupportiveGuidance,
    getCompanionWelcome,
    chatCompanion,
    chatCompanionStream,
    chat,
    chatStream,
    getMockExam,
    generateStudyPack,
    generateMindMap,
    getSocraticHint,
};
