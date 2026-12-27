// Shared security helpers for the StudyBud serverless API routes.
// This module has no side effects, so it can also be unit tested with Node.

export const API_SECURITY_HEADERS = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'Cross-Origin-Resource-Policy': 'same-origin',
};

export const applyApiSecurityHeaders = (res) => {
    if (!res?.setHeader) return;
    for (const [key, value] of Object.entries(API_SECURITY_HEADERS)) {
        res.setHeader(key, value);
    }
};

const parseOrigin = (value) => {
    try {
        const url = new URL(String(value).trim());
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
        return {
            protocol: url.protocol,
            host: url.host.toLowerCase(),
            hostname: url.hostname.toLowerCase(),
        };
    } catch {
        return null;
    }
};

/**
 * Only StudyBud's own origins may call the API from a browser.
 * Allowed: the exact host serving the request (production and previews),
 * Vercel preview hosts for this project, local development, and any extra
 * https origins listed in STUDYBUD_ALLOWED_ORIGINS (comma separated).
 */
export const isAllowedOrigin = (origin, requestHost = '', extraOrigins = '') => {
    if (typeof origin !== 'string' || !origin.trim()) return false;
    const parsed = parseOrigin(origin);
    if (!parsed) return false;

    if (parsed.protocol === 'http:') {
        const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
        return local;
    }

    const host = String(requestHost || '').trim().toLowerCase();
    if (host && parsed.host === host) return true;

    if (parsed.hostname === 'studybud-five-puce.vercel.app') return true;
    if (parsed.hostname.startsWith('studybud-') && parsed.hostname.endsWith('.vercel.app')) return true;

    const extras = String(extraOrigins || '')
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    return extras.some((item) => {
        const allowed = parseOrigin(item);
        return allowed && allowed.protocol === 'https:' && allowed.host === parsed.host;
    });
};

/**
 * Returns the client IP. Vercel overwrites x-forwarded-for, and
 * x-vercel-forwarded-for / x-real-ip are set by the platform as well.
 */
export const getClientIp = (req) => {
    const headers = req?.headers || {};
    const read = (name) => {
        const value = headers[name];
        if (Array.isArray(value)) return value[0] || '';
        return typeof value === 'string' ? value : '';
    };
    const raw = read('x-vercel-forwarded-for') || read('x-real-ip') || read('x-forwarded-for');
    return raw.split(',')[0].trim().slice(0, 64) || 'unknown';
};

/**
 * Reads and validates a JSON request body.
 * Returns { body } on success, or { status, error } on failure.
 */
export const readJsonBody = (req, maxLength = 24_000) => {
    const headers = req?.headers || {};
    const contentType = String(headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
        return { status: 415, error: 'Send JSON with the Content-Type: application/json header.' };
    }

    const declaredLength = Number(headers['content-length'] || 0);
    if (Number.isFinite(declaredLength) && declaredLength > maxLength * 4) {
        return { status: 413, error: 'The request body is too large.' };
    }

    let body = req.body;
    if (typeof body === 'string') {
        try {
            body = JSON.parse(body);
        } catch {
            return { status: 400, error: 'The request body is not valid JSON.' };
        }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { status: 400, error: 'The request body is invalid.' };
    }

    let serialized;
    try {
        serialized = JSON.stringify(body);
    } catch {
        return { status: 400, error: 'The request body is invalid.' };
    }
    if (serialized.length > maxLength) {
        return { status: 413, error: 'The request body is too large.' };
    }

    return { body };
};

/**
 * Small in-memory fixed-window limiter. The map is bounded so a flood of unique
 * keys cannot grow memory without limit. For multi-instance, durable limits,
 * put a shared store in front of it (see docs/SECURITY.md).
 */
export const createRateLimiter = ({ maxKeys = 5000 } = {}) => {
    const buckets = new Map();

    const evict = (now) => {
        for (const [key, state] of buckets) {
            if (now >= state.resetAt) buckets.delete(key);
        }
        while (buckets.size >= maxKeys) {
            const oldestKey = buckets.keys().next().value;
            if (oldestKey === undefined) break;
            buckets.delete(oldestKey);
        }
    };

    return {
        consume(key, { limit, windowMs, now = Date.now() }) {
            if (!Number.isFinite(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs < 1) {
                return { allowed: false, retryAfterSeconds: 1 };
            }
            if (buckets.size >= maxKeys) evict(now);

            let state = buckets.get(key);
            if (!state || now >= state.resetAt) {
                state = { count: 0, resetAt: now + windowMs };
                buckets.set(key, state);
            }
            if (state.count >= limit) {
                return {
                    allowed: false,
                    retryAfterSeconds: Math.max(1, Math.ceil((state.resetAt - now) / 1000)),
                };
            }
            state.count += 1;
            return { allowed: true, retryAfterSeconds: 0 };
        },
        get size() {
            return buckets.size;
        },
        clear() {
            buckets.clear();
        },
    };
};
