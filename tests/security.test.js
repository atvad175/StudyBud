import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createRateLimiter,
    getClientIp,
    isAllowedOrigin,
    readJsonBody,
} from '../api/security.js';

test('allows StudyBud origins and rejects look-alike or foreign sites', () => {
    assert.equal(isAllowedOrigin('https://studybud-five-puce.vercel.app', 'studybud-five-puce.vercel.app'), true);
    assert.equal(isAllowedOrigin('https://studybud-git-feature-team.vercel.app', ''), true);
    assert.equal(isAllowedOrigin('http://localhost:3000', ''), true);
    assert.equal(isAllowedOrigin('http://127.0.0.1:5173', ''), true);
    assert.equal(isAllowedOrigin('https://studybud.example.com', 'studybud.example.com'), true);

    assert.equal(isAllowedOrigin('https://evil.example.com', 'studybud-five-puce.vercel.app'), false);
    assert.equal(isAllowedOrigin('http://localhost.evil.com', ''), false);
    assert.equal(isAllowedOrigin('https://studybud-five-puce.vercel.app.evil.com', ''), false);
    assert.equal(isAllowedOrigin('javascript:alert(1)', ''), false);
    assert.equal(isAllowedOrigin('', ''), false);
});

test('accepts extra HTTPS origins from configuration only', () => {
    assert.equal(
        isAllowedOrigin('https://studybud.example.com', '', 'https://studybud.example.com, https://other.example.com'),
        true
    );
    assert.equal(
        isAllowedOrigin('http://studybud.example.com', '', 'https://studybud.example.com'),
        false
    );
});

test('reads the client IP from trusted platform headers', () => {
    assert.equal(getClientIp({ headers: { 'x-vercel-forwarded-for': '203.0.113.7' } }), '203.0.113.7');
    assert.equal(getClientIp({ headers: { 'x-real-ip': '203.0.113.8' } }), '203.0.113.8');
    assert.equal(getClientIp({ headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }), '203.0.113.9');
    assert.equal(getClientIp({ headers: {} }), 'unknown');
});

test('accepts a valid JSON body and rejects wrong content type, bad JSON and oversized bodies', () => {
    const valid = readJsonBody({
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: { operation: 'chat', messages: [] },
    }, 1000);
    assert.deepEqual(valid.body, { operation: 'chat', messages: [] });

    assert.equal(readJsonBody({ headers: { 'content-type': 'text/plain' }, body: '{}' }).status, 415);
    assert.equal(readJsonBody({ headers: { 'content-type': 'application/json' }, body: '{bad' }).status, 400);
    assert.equal(readJsonBody({ headers: { 'content-type': 'application/json' }, body: '[]' }).status, 400);
    assert.equal(readJsonBody({ headers: { 'content-type': 'application/json' }, body: { text: 'x'.repeat(200) } }, 100).status, 413);
    assert.equal(readJsonBody({
        headers: { 'content-type': 'application/json', 'content-length': '999999' },
        body: {},
    }, 100).status, 413);
});

test('rate limiter blocks after the limit and resets after the window', () => {
    const limiter = createRateLimiter();
    const options = { limit: 2, windowMs: 1000, now: 100 };
    assert.equal(limiter.consume('user:1', options).allowed, true);
    assert.equal(limiter.consume('user:1', options).allowed, true);
    const blocked = limiter.consume('user:1', options);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSeconds, 1);
    assert.equal(limiter.consume('user:2', options).allowed, true);
    assert.equal(limiter.consume('user:1', { ...options, now: 1200 }).allowed, true);
});

test('rate limiter stays bounded when many unique keys arrive', () => {
    const limiter = createRateLimiter({ maxKeys: 10 });
    const options = { limit: 5, windowMs: 1000, now: 100 };
    for (let i = 0; i < 50; i += 1) limiter.consume(`ip:${i}`, options);
    assert.ok(limiter.size <= 10);
});
