// Helpers for Gemini "Grounding with Google Search" metadata.
// Pure functions only: no default export, so Vercel never treats this as a route.

const MAX_SOURCES = 10;
const MAX_QUERIES = 10;
const MAX_TITLE_LENGTH = 200;

export const hostnameFromUrl = (rawUrl) => {
    try {
        const url = new URL(rawUrl);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
        return url.hostname.replace(/^www\./i, '');
    } catch {
        return '';
    }
};

export const isSafeHttpUrl = (rawUrl) => {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
    try {
        const url = new URL(rawUrl.trim());
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
};

const cleanTitle = (rawTitle, url) => {
    if (typeof rawTitle === 'string' && rawTitle.trim()) {
        return rawTitle.trim().slice(0, MAX_TITLE_LENGTH);
    }
    return hostnameFromUrl(url) || 'Source';
};

/**
 * Read grounding chunks from one Gemini response (or one streamed chunk).
 * Malformed URLs are dropped, and repeated sources/queries are removed.
 */
export const extractGrounding = (metadata) => {
    const sources = [];
    const seenUrls = new Set();
    const chunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];

    for (const chunk of chunks) {
        const web = chunk?.web;
        const url = typeof web?.uri === 'string' ? web.uri.trim() : '';
        if (!isSafeHttpUrl(url) || seenUrls.has(url)) continue;
        seenUrls.add(url);
        sources.push({ title: cleanTitle(web?.title, url), url });
        if (sources.length >= MAX_SOURCES) break;
    }

    const searchQueries = [];
    const seenQueries = new Set();
    const queries = Array.isArray(metadata?.webSearchQueries) ? metadata.webSearchQueries : [];

    for (const query of queries) {
        if (typeof query !== 'string') continue;
        const trimmed = query.trim().slice(0, MAX_TITLE_LENGTH);
        if (!trimmed || seenQueries.has(trimmed)) continue;
        seenQueries.add(trimmed);
        searchQueries.push(trimmed);
        if (searchQueries.length >= MAX_QUERIES) break;
    }

    return { sources, searchQueries };
};

/**
 * Merge new grounding metadata into the running result from earlier stream
 * chunks. Keeps first-seen order and removes duplicates.
 */
export const mergeGrounding = (current = { sources: [], searchQueries: [] }, metadata) => {
    const next = extractGrounding(metadata);
    if (!next.sources.length && !next.searchQueries.length) {
        return {
            sources: Array.isArray(current.sources) ? current.sources : [],
            searchQueries: Array.isArray(current.searchQueries) ? current.searchQueries : [],
        };
    }

    const sources = Array.isArray(current.sources) ? [...current.sources] : [];
    const seenUrls = new Set(sources.map(source => source.url));
    for (const source of next.sources) {
        if (sources.length >= MAX_SOURCES) break;
        if (seenUrls.has(source.url)) continue;
        seenUrls.add(source.url);
        sources.push(source);
    }

    const searchQueries = Array.isArray(current.searchQueries) ? [...current.searchQueries] : [];
    const seenQueries = new Set(searchQueries);
    for (const query of next.searchQueries) {
        if (searchQueries.length >= MAX_QUERIES) break;
        if (seenQueries.has(query)) continue;
        seenQueries.add(query);
        searchQueries.push(query);
    }

    return { sources, searchQueries };
};
