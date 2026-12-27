import test from 'node:test';
import assert from 'node:assert/strict';
import { extractGrounding, hostnameFromUrl, isSafeHttpUrl, mergeGrounding } from '../api/grounding.js';

test('extracts web sources and search queries from grounding metadata', () => {
    const result = extractGrounding({
        groundingChunks: [
            { web: { uri: 'https://www.nasa.gov/mars', title: 'NASA Mars' } },
            { web: { uri: 'https://en.wikipedia.org/wiki/Mars', title: 'Mars - Wikipedia' } },
        ],
        webSearchQueries: ['Mars facts 2026', 'Mars surface temperature'],
    });

    assert.deepEqual(result.sources, [
        { title: 'NASA Mars', url: 'https://www.nasa.gov/mars' },
        { title: 'Mars - Wikipedia', url: 'https://en.wikipedia.org/wiki/Mars' },
    ]);
    assert.deepEqual(result.searchQueries, ['Mars facts 2026', 'Mars surface temperature']);
});

test('deduplicates repeated sources and queries', () => {
    const result = extractGrounding({
        groundingChunks: [
            { web: { uri: 'https://example.com/a', title: 'A' } },
            { web: { uri: 'https://example.com/a', title: 'A again' } },
            { web: { uri: 'https://example.com/b', title: 'B' } },
        ],
        webSearchQueries: ['same query', 'same query', 'other query'],
    });

    assert.equal(result.sources.length, 2);
    assert.deepEqual(result.searchQueries, ['same query', 'other query']);
});

test('falls back to hostname when the source title is missing', () => {
    const result = extractGrounding({
        groundingChunks: [{ web: { uri: 'https://www.example.org/page' } }],
    });
    assert.deepEqual(result.sources, [{ title: 'example.org', url: 'https://www.example.org/page' }]);
});

test('drops malformed and unsafe URLs', () => {
    const result = extractGrounding({
        groundingChunks: [
            { web: { uri: 'not a url', title: 'Bad' } },
            { web: { uri: 'javascript:alert(1)', title: 'Bad script' } },
            { web: { uri: 'https://ok.example.com/good', title: 'Good' } },
            { web: null },
            {},
        ],
        webSearchQueries: ['', null, 42, 'valid'],
    });

    assert.deepEqual(result.sources, [{ title: 'Good', url: 'https://ok.example.com/good' }]);
    assert.deepEqual(result.searchQueries, ['valid']);
});

test('returns empty arrays when grounding metadata is empty or missing', () => {
    assert.deepEqual(extractGrounding(undefined), { sources: [], searchQueries: [] });
    assert.deepEqual(extractGrounding({}), { sources: [], searchQueries: [] });
    assert.deepEqual(extractGrounding({ groundingChunks: [], webSearchQueries: [] }), { sources: [], searchQueries: [] });
});

test('merges grounding metadata across stream chunks without duplicates', () => {
    const first = mergeGrounding({ sources: [], searchQueries: [] }, {
        groundingChunks: [{ web: { uri: 'https://example.com/a', title: 'A' } }],
        webSearchQueries: ['first'],
    });
    const second = mergeGrounding(first, {
        groundingChunks: [
            { web: { uri: 'https://example.com/a', title: 'A' } },
            { web: { uri: 'https://example.com/b', title: 'B' } },
        ],
        webSearchQueries: ['first', 'second'],
    });

    assert.deepEqual(second.sources.map(source => source.url), [
        'https://example.com/a',
        'https://example.com/b',
    ]);
    assert.deepEqual(second.searchQueries, ['first', 'second']);
    assert.deepEqual(mergeGrounding(second, {}), second);
});

test('hostname and URL helpers handle edge cases', () => {
    assert.equal(hostnameFromUrl('https://www.example.com/x'), 'example.com');
    assert.equal(hostnameFromUrl('not a url'), '');
    assert.equal(isSafeHttpUrl('http://example.com'), true);
    assert.equal(isSafeHttpUrl('ftp://example.com'), false);
    assert.equal(isSafeHttpUrl(''), false);
});
