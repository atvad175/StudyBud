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

const sanitizeSources = (sources) => (Array.isArray(sources) ? sources : [])
    .map(source => {
        const url = typeof source?.url === 'string' ? source.url.trim() : '';
        if (!/^https?:\/\//i.test(url)) return null;
        const title = typeof source?.title === 'string' && source.title.trim()
            ? source.title.trim().slice(0, 200)
            : '';
        return { title, url };
    })
    .filter(Boolean)
    .slice(0, 10);

const sanitizeQueries = (queries) => (Array.isArray(queries) ? queries : [])
    .filter(query => typeof query === 'string' && query.trim())
    .map(query => query.trim().slice(0, 200))
    .slice(0, 10);

// Streaming chat keeps a single request open and appends NDJSON lines:
// {"delta":"..."} for each new piece of text, then {"done":true, sources, searchQueries}.
const requestStream = async (url, payload, onDelta, { signal, timeoutMs = 60_000, onMeta } = {}) => {
    let meta = { sources: [], searchQueries: [] };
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
            const rawResult = body?.result;
            const result = typeof rawResult === 'string'
                ? rawResult
                : typeof rawResult?.reply === 'string' ? rawResult.reply : '';
            if (!result) throw new Error('StudyBud AI returned an empty response. Please try again.');
            meta = {
                sources: sanitizeSources(rawResult?.sources),
                searchQueries: sanitizeQueries(rawResult?.searchQueries),
            };
            if (typeof onDelta === 'function') onDelta(result, result);
            if (typeof onMeta === 'function') onMeta(meta);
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
            if (message?.done) {
                if (Array.isArray(message.sources)) meta.sources = sanitizeSources(message.sources);
                if (Array.isArray(message.searchQueries)) meta.searchQueries = sanitizeQueries(message.searchQueries);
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
        if (typeof onMeta === 'function') onMeta(meta);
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

export const chat = async (messages, context = 'general', options = {}) =>
    requestAI({
        operation: 'chat',
        messages,
        context,
        ...(options?.webSearchMode ? { webSearchMode: true } : {}),
    });

export const chatStream = async (messages, context = 'general', onChunk, options = {}) =>
    requestStream(
        '/api/ai',
        { operation: 'chatStream', stream: true, messages, context, webSearchMode: Boolean(options?.webSearchMode) },
        (delta, full) => { if (typeof onChunk === 'function') onChunk(delta, full); },
        options
    );

export const getCompanionWelcome = async (profile, persona = 'candid') =>
    requestAI({ operation: 'companionWelcome', profile, persona });

export const chatCompanion = async (messages, persona = 'candid', profile = {}, options = {}) =>
    requestAI({
        operation: 'companionChat',
        messages,
        persona,
        profile,
        ...(options?.webSearchMode ? { webSearchMode: true } : {}),
    });

export const chatCompanionStream = async (messages, persona = 'candid', profile = {}, onDelta, options = {}) =>
    requestStream(
        '/api/ai',
        { operation: 'companionChat', stream: true, messages, persona, profile, webSearchMode: Boolean(options?.webSearchMode) },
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

export const generateStudyPack = async ({ notes, subject = '', board = '', grade = '', role = '' }) => {
    if (typeof notes !== 'string' || notes.trim().length < 3) {
        throw new Error('Type a topic or paste your notes first.');
    }
    return requestEndpoint('/api/study-pack', {
        notes: notes.slice(0, 12000),
        subject: subject.slice(0, 80),
        board,
        grade,
        role: String(role || '').slice(0, 80),
    }, { timeoutMs: 70_000 });
};

export const generateStudyPlan = async ({ subject, examDate = '', today = '', minutesPerSession = 25, profile = {} }) => {
    if (typeof subject !== 'string' || !subject.trim()) {
        throw new Error('Type a subject first.');
    }
    return requestEndpoint('/api/ai', {
        operation: 'studyPlan',
        subject: subject.trim().slice(0, 120),
        examDate: String(examDate || '').slice(0, 10),
        today: String(today || '').slice(0, 10),
        minutesPerSession,
        profile,
    }, { timeoutMs: 60_000 });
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
    generateStudyPlan,
    generateMindMap,
    getSocraticHint,
};
