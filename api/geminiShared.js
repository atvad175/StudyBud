import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { isQuotaError, shouldTryNextModel } from './aiFallback.js';
import { applyApiSecurityHeaders, createRateLimiter, getClientIp, isAllowedOrigin, readJsonBody } from './security.js';

// Current free-tier Gemini models. Gemini 4 Hydrogen is the best free-tier
// Flash model; Flash-Lite is the fast backup. Older 3.8/3.6 Flash models were
// slow enough to hit the serverless timeout on the live project, so they are
// no longer in the chain.
const MODELS = [
    { name: 'gemini-4-hydrogen', thinkingLevel: 'low' },
    { name: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
    { name: 'gemma-4-31b-it', thinkingLevel: 'minimal' },
];
// Short clues do not need a slow "thinking" model. Fast backups first keeps
// a "Give me a clue" tap under a few seconds with plenty of daily quota.
const FAST_MODELS = [
    { name: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
    { name: 'gemma-4-31b-it', thinkingLevel: 'minimal' },
    { name: 'gemini-4-hydrogen', thinkingLevel: 'low' },
];
export const FAST_MODEL_LIST = FAST_MODELS;
const MIN_OUTPUT_TOKENS = 2048;
const WINDOW_MS = 60_000;
const REQUEST_TIMEOUT_MS = 25_000;
const rateLimit = createRateLimiter({ maxKeys: 5000 });
const ipRateLimit = createRateLimiter({ maxKeys: 5000 });

export const sendError = (res, status, message) => res.status(status).json({ error: message });

export const badInput = (message) => {
    const error = new Error(message);
    error.code = 'BAD_INPUT';
    return error;
};

export const safeProviderMessage = (error) => {
    if (error?.code === 'TIMEOUT') return 'StudyBud AI took too long to answer. Please try again.';
    if (isQuotaError(error)) return 'Bud is busy right now. Please wait a little and try again.';
    const status = error?.status || error?.httpErrorCode || 0;
    if (status === 401 || status === 403) return 'The AI service is not authorised. Please contact the StudyBud team.';
    if (status >= 500) return 'The AI service is temporarily unavailable. Please try again shortly.';
    return 'The AI request could not be completed. Please try again.';
};

export const requireText = (text, modelName) => {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed) {
        const error = new Error(`${modelName} returned an empty response.`);
        error.httpErrorCode = 503;
        throw error;
    }
    return trimmed;
};

const withTimeout = (promise, ms) => {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const error = new Error('The AI request timed out.');
            error.code = 'TIMEOUT';
            error.httpErrorCode = 504;
            reject(error);
        }, ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

export const generateWithFallback = async (apiKey, prompt, {
    systemInstruction,
    maxOutputTokens = 1200,
    timeoutMs = REQUEST_TIMEOUT_MS,
    budgetMs = 45_000,
    modelList = MODELS,
} = {}) => {
    const client = new GoogleGenerativeAI(apiKey);
    const startedAt = Date.now();
    let lastError;

    for (const [index, entry] of modelList.entries()) {
        // Keep every backup attempt inside the serverless time limit.
        const remaining = budgetMs - (Date.now() - startedAt);
        if (remaining < 3000) break;
        try {
            const model = client.getGenerativeModel({
                model: entry.name,
                ...(systemInstruction ? { systemInstruction } : {}),
                generationConfig: {
                    maxOutputTokens: Math.max(maxOutputTokens || 0, MIN_OUTPUT_TOKENS),
                    thinkingConfig: { thinkingLevel: entry.thinkingLevel },
                },
            });
            const result = await withTimeout(model.generateContent(prompt), Math.min(timeoutMs, remaining));
            return requireText(result.response.text(), entry.name);
        } catch (error) {
            lastError = error;
            if (shouldTryNextModel(error, index < modelList.length - 1)) continue;
            throw error;
        }
    }
    if (lastError) throw lastError;
    const timeout = new Error('The AI request took too long.');
    timeout.code = 'TIMEOUT';
    timeout.httpErrorCode = 504;
    throw timeout;
};

// Models sometimes wrap JSON in code fences or add a short sentence around it.
export const parseJsonLoose = (text) => {
    if (typeof text !== 'string' || !text.trim()) {
        throw new Error('The AI response was empty.');
    }
    const cleaned = text.trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
    try {
        return JSON.parse(cleaned);
    } catch {
        const objectStart = cleaned.indexOf('{');
        const objectEnd = cleaned.lastIndexOf('}');
        const arrayStart = cleaned.indexOf('[');
        const arrayEnd = cleaned.lastIndexOf(']');
        const candidates = [];
        if (objectStart >= 0 && objectEnd > objectStart) candidates.push(cleaned.slice(objectStart, objectEnd + 1));
        if (arrayStart >= 0 && arrayEnd > arrayStart) candidates.push(cleaned.slice(arrayStart, arrayEnd + 1));
        for (const candidate of candidates) {
            try {
                return JSON.parse(candidate);
            } catch {
                // try the next candidate
            }
        }
        throw new Error('The AI response was not valid JSON.');
    }
};

/**
 * Shared guard for the new AI endpoints: method check, body size limit, sign-in
 * check through Supabase, environment variable check and a small in-memory
 * rate limit per user and endpoint.
 */
export const guardAiRequest = async (req, res, { bucket, maxRequests = 15, maxBodyLength = 24_000 } = {}) => {
    applyApiSecurityHeaders(res);

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendError(res, 405, 'Method not allowed.');
        return null;
    }

    // Browsers always send Origin on POST. Reject other sites so a stolen page
    // or cross-site form cannot trigger AI work from a visitor's session.
    const origin = req.headers?.origin;
    if (origin && !isAllowedOrigin(origin, req.headers?.host, process.env.STUDYBUD_ALLOWED_ORIGINS)) {
        sendError(res, 403, 'This request is not allowed.');
        return null;
    }

    const parsedBody = readJsonBody(req, maxBodyLength);
    if (parsedBody.error) {
        sendError(res, parsedBody.status, parsedBody.error);
        return null;
    }
    const body = parsedBody.body;

    const authorization = req.headers.authorization || '';
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch || tokenMatch[1].length > 4096) {
        sendError(res, 401, 'Sign in to use StudyBud AI.');
        return null;
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
    const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY;
    if (!supabaseUrl || !supabaseAnonKey || !geminiApiKey) {
        // Log names only. Never log values or keys.
        const missing = [
            !supabaseUrl && 'SUPABASE_URL',
            !supabaseAnonKey && 'SUPABASE_ANON_KEY',
            !geminiApiKey && 'GEMINI_API_KEY',
        ].filter(Boolean);
        console.error('[StudyBud AI] Missing server environment variables:', missing.join(', '));
        sendError(res, 503, 'AI is not configured on the server yet.');
        return null;
    }

    let user;
    try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey, {
            auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await supabase.auth.getUser(tokenMatch[1]);
        if (error || !data?.user) {
            sendError(res, 401, 'Your session expired. Sign in again.');
            return null;
        }
        user = data.user;
    } catch {
        sendError(res, 401, 'Your session expired. Sign in again.');
        return null;
    }

    const now = Date.now();
    const ipCheck = ipRateLimit.consume(`ip:${bucket || 'general'}:${getClientIp(req)}`, {
        limit: Math.max(maxRequests * 3, 30),
        windowMs: WINDOW_MS,
        now,
    });
    if (!ipCheck.allowed) {
        res.setHeader('Retry-After', String(ipCheck.retryAfterSeconds));
        sendError(res, 429, 'Too many AI requests from this network. Please wait a minute and try again.');
        return null;
    }

    const userCheck = rateLimit.consume(`${bucket || 'general'}:${user.id}`, {
        limit: maxRequests,
        windowMs: WINDOW_MS,
        now,
    });
    if (!userCheck.allowed) {
        res.setHeader('Retry-After', String(userCheck.retryAfterSeconds));
        sendError(res, 429, 'You have made several AI requests. Please wait a minute and try again.');
        return null;
    }

    return { apiKey: geminiApiKey, body, user };
};

// Underscore-free helper modules in /api must never run as a route.
export default function notFound(_req, res) {
    res.status(404).json({ error: 'Not found.' });
}
