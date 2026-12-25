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

export const chatStream = async (messages, context = 'general', onChunk) => {
    // The endpoint currently returns the complete response. Keep the existing
    // callback contract so current screens work; true server-sent streaming can
    // be introduced separately when it is tested end to end.
    const result = await requestAI({ operation: 'chatStream', messages, context });
    if (typeof onChunk === 'function') onChunk(result, result);
    return result;
};

export const getCompanionWelcome = async (profile, persona = 'candid') =>
    requestAI({ operation: 'companionWelcome', profile, persona });

export const chatCompanion = async (messages, persona = 'candid', profile = {}) =>
    requestAI({ operation: 'companionChat', messages, persona, profile });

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
    chat,
    chatStream,
    getMockExam,
    generateStudyPack,
    generateMindMap,
    getSocraticHint,
};
