import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Sparkles, X, Send, ChevronDown, Maximize2, Minimize2, Square, Globe,
} from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { chatCompanionStream, getCompanionWelcome } from '../../services/aiService';
import MarkdownMessage from './MarkdownMessage';
import styles from './AICompanion.module.css';

const PERSONAS = [
    { id: 'candid', emoji: '🤝', label: 'Candid Buddy', desc: 'Direct, honest, gets to the point' },
    { id: 'ruthless', emoji: '🔥', label: 'Ruthless Mentor', desc: 'High standards, pushes you constructively' },
    { id: 'warm', emoji: '🌸', label: 'Warm Guide', desc: 'Nurturing, patient, encouraging' },
];

const readStoredList = (key) => {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed)
            ? parsed.filter(item => typeof item === 'string').slice(0, 8)
            : [];
    } catch {
        return [];
    }
};

const getCompanionProfile = () => ({
    name: localStorage.getItem('studybud_username') || 'Student',
    role: localStorage.getItem('studybud_role') || 'student',
    topics: readStoredList('studybud_fav_subjects'),
    struggles: readStoredList('studybud_struggles'),
    intention: localStorage.getItem('studybud_intention') || '',
    motivation: localStorage.getItem('studybud_motivation') || '',
});

const normalizeMessages = (messages) => {
    const normalized = [];

    for (const message of messages.slice(-12)) {
        if (typeof message?.content !== 'string') continue;
        const content = message.content.trim().slice(0, 3000);
        if (!content) continue;

        const role = message.role === 'user' ? 'user' : 'assistant';
        const last = normalized[normalized.length - 1];
        if (last && last.role === role) {
            last.content = `${last.content}\n\n${content}`.slice(0, 3000);
        } else {
            normalized.push({ role, content });
        }
    }

    while (normalized.length && normalized[0].role !== 'user') normalized.shift();
    return normalized.slice(-12);
};

const cleanSources = (sources) => (Array.isArray(sources) ? sources : [])
    .map(source => {
        const url = typeof source?.url === 'string' ? source.url.trim() : '';
        if (!/^https?:\/\//i.test(url)) return null;
        return {
            title: typeof source?.title === 'string' ? source.title.trim().slice(0, 200) : '',
            url,
        };
    })
    .filter(Boolean)
    .slice(0, 10);

const getSourceHost = (url) => {
    try {
        return new URL(url).hostname.replace(/^www\./i, '');
    } catch {
        return '';
    }
};

const cleanStoredMessages = (messages) => messages
    .filter(message => message && typeof message.content === 'string' && message.content.trim())
    .map(message => {
        const stored = { role: message.role === 'user' ? 'user' : 'model', content: message.content };
        const sources = message.role === 'user' ? [] : cleanSources(message.sources);
        if (sources.length) stored.sources = sources;
        return stored;
    })
    .slice(-30);

const SourceList = ({ sources }) => {
    const [open, setOpen] = useState(true);
    const clean = cleanSources(sources);
    if (!clean.length) return null;

    return (
        <div className={styles.sourcesBar}>
            <button
                type="button"
                className={styles.sourcesToggle}
                onClick={() => setOpen(previous => !previous)}
                aria-expanded={open}
                aria-label={`${open ? 'Hide' : 'Show'} sources`}
            >
                <span>Sources ({clean.length})</span>
                <ChevronDown
                    size={12}
                    aria-hidden="true"
                    style={{ transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform 0.15s ease' }}
                />
            </button>
            {open && (
                <div className={styles.sourcePills}>
                    {clean.map((source, index) => {
                        const host = getSourceHost(source.url);
                        return (
                            <a
                                key={`${source.url}-${index}`}
                                href={source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.sourcePill}
                                title={source.title || host}
                            >
                                <span className={styles.sourcePillTitle}>{source.title || host || source.url}</span>
                                {host && source.title && <span className={styles.sourcePillHost}>{host}</span>}
                            </a>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const AICompanion = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [persona, setPersona] = useState(null);
    const [webSearchMode, setWebSearchMode] = useState(() => {
        try {
            return localStorage.getItem('studybud_bud_web_research') === 'true';
        } catch {
            return false;
        }
    });
    const [showPersonaPicker, setShowPersonaPicker] = useState(false);
    const [isMinimised, setIsMinimised] = useState(false);
    const [isHistoryHydrating, setIsHistoryHydrating] = useState(true);
    const [canSyncHistory, setCanSyncHistory] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const abortRef = useRef(null);

    const scrollToBottom = useCallback((instant = false) => {
        messagesEndRef.current?.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'end' });
    }, []);

    // The quick bar sends plain-English questions here so Bud opens ready to help.
    useEffect(() => {
        const handleAskBud = (event) => {
            const prompt = event?.detail?.prompt;
            if (typeof prompt !== 'string' || !prompt.trim()) return;
            setIsOpen(true);
            setIsMinimised(false);
            setInput(prompt.trim().slice(0, 2000));
            window.setTimeout(() => inputRef.current?.focus(), 120);
        };
        window.addEventListener('studybud-ask-bud', handleAskBud);
        return () => window.removeEventListener('studybud-ask-bud', handleAskBud);
    }, []);

    // Escape leaves the terminal-style expanded view.
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && isExpanded) {
                event.preventDefault();
                setIsExpanded(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isExpanded]);

    // Stop any open stream if the provider unmounts.
    useEffect(() => () => abortRef.current?.abort(), []);

    const triggerPersonalisedWelcome = useCallback(async (selectedPersona) => {
        const profile = getCompanionProfile();
        const chosenPersona = ['candid', 'ruthless', 'warm'].includes(selectedPersona)
            ? selectedPersona
            : 'candid';

        setIsTyping(true);
        setMessages([]);

        try {
            const welcome = await getCompanionWelcome(profile, chosenPersona);
            setMessages([{ role: 'model', content: welcome }]);
        } catch (error) {
            console.warn('Bud welcome request failed:', error?.status || error?.message || 'unknown');
            setMessages([{
                role: 'model',
                content: `Hey ${profile.name}! I'm Bud, your StudyBud companion. I'm here to help you focus, build momentum, and make studying feel more manageable. How would you like me to help today?`,
            }]);
        } finally {
            setIsTyping(false);
            setShowPersonaPicker(true);
        }
    }, []);

    // Restore local chat first, then hydrate from the signed-in account if this
    // device only has the default greeting. Account switching clears the local key.
    useEffect(() => {
        let active = true;
        let welcomeTimeout = null;
        const savedPersona = localStorage.getItem('studybud_bud_persona') || null;
        const defaultMsg = [{ role: 'model', content: "Hi! I'm Bud. How can I help you today?" }];
        let localMessages = defaultMsg;

        try {
            const stored = localStorage.getItem('studybud_bud_chat');
            const parsed = stored ? JSON.parse(stored) : null;
            if (Array.isArray(parsed) && parsed.length) localMessages = cleanStoredMessages(parsed);
        } catch {
            // Ignore an invalid old local copy and try the signed-in account below.
        }

        setPersona(savedPersona);
        setMessages(localMessages);

        const isFirst = localStorage.getItem('studybud_first_visit') === 'true';
        if (isFirst) localStorage.removeItem('studybud_first_visit');

        const hydrateHistory = async () => {
            let hasExistingConversation = localMessages.some(message => message?.role === 'user');
            let canDecideWelcome = false;

            try {
                const { data: { session }, error: sessionError } = await supabase.auth.getSession();
                if (sessionError) throw sessionError;
                if (!session?.user?.id) return;

                const { data, error } = await supabase
                    .from('chat_history')
                    .select('messages, bud_persona, updated_at')
                    .eq('user_id', session.user.id)
                    .maybeSingle();
                if (error) throw error;
                canDecideWelcome = true;
                if (!active) return;

                // Only permit remote writes after a successful read. A transient
                // read failure must never replace older cloud chat with a greeting.
                if (!data) {
                    setCanSyncHistory(true);
                    return;
                }
                if (!Array.isArray(data.messages)) return;
                setCanSyncHistory(true);

                const remoteMessages = cleanStoredMessages(data.messages);
                const hasRemoteConversation = remoteMessages.some(message => message.role === 'user');
                hasExistingConversation = hasExistingConversation || hasRemoteConversation;

                if (!localMessages.some(message => message?.role === 'user') && hasRemoteConversation) {
                    setMessages(remoteMessages);
                    const remotePersona = data.bud_persona;
                    if (!savedPersona && ['candid', 'ruthless', 'warm'].includes(remotePersona)) {
                        setPersona(remotePersona);
                        localStorage.setItem('studybud_bud_persona', remotePersona);
                    }
                }
            } catch (error) {
                console.warn('Could not restore Bud history:', error?.status || error?.code || 'unknown');
            } finally {
                if (active) {
                    setIsHistoryHydrating(false);
                    if (isFirst && canDecideWelcome && !hasExistingConversation) {
                        welcomeTimeout = window.setTimeout(() => {
                            setIsOpen(true);
                            void triggerPersonalisedWelcome(savedPersona || 'candid');
                        }, 1200);
                    }
                }
            }
        };

        void hydrateHistory();
        return () => {
            active = false;
            if (welcomeTimeout !== null) window.clearTimeout(welcomeTimeout);
        };
    }, [triggerPersonalisedWelcome]);

    // Persist recent messages locally; cap in-memory history at every append below.
    useEffect(() => {
        if (!messages.length) return;
        localStorage.setItem('studybud_bud_chat', JSON.stringify(cleanStoredMessages(messages)));
        scrollToBottom(isTyping);
    }, [messages, isTyping, scrollToBottom]);

    // Persist history to the authenticated account; the local copy remains available if this fails.
    useEffect(() => {
        if (isHistoryHydrating || !canSyncHistory || !messages.length) return undefined;

        const timer = window.setTimeout(async () => {
            try {
                const { data: { session }, error: sessionError } = await supabase.auth.getSession();
                if (sessionError) throw sessionError;
                if (!session?.user?.id) return;

                const { error } = await supabase.from('chat_history').upsert({
                    user_id: session.user.id,
                    messages: cleanStoredMessages(messages),
                    bud_persona: persona || 'candid',
                    updated_at: new Date().toISOString(),
                }, { onConflict: 'user_id' });
                if (error) throw error;
            } catch (error) {
                console.warn('Bud history was not synced:', error?.status || error?.code || 'unknown');
            }
        }, 2000);

        return () => window.clearTimeout(timer);
    }, [messages, persona, isHistoryHydrating, canSyncHistory]);

    // Select persona
    const handleSelectPersona = (selected) => {
        setPersona(selected.id);
        setShowPersonaPicker(false);
        localStorage.setItem('studybud_bud_persona', selected.id);

        const confirmMessages = {
            candid: "Perfect — I'll keep it real with you. No fluff, but always in your corner. What's on your plate?",
            ruthless: "Locked in. I'll hold you to a high standard and challenge you constructively. What are we working on today?",
            warm: "Absolutely. I'll be encouraging and patient while we make progress one step at a time. What would you like to start with?",
        };

        setMessages(previous => [
            ...previous,
            { role: 'model', content: confirmMessages[selected.id] || `Got it! I'll be your ${selected.label} from now on. What's on your mind?` },
        ].slice(-30));
    };

    const finalizeLastMessage = (updater) => {
        setMessages(previous => {
            const next = [...previous];
            const lastIndex = next.length - 1;
            const last = next[lastIndex];
            if (!last || last.role !== 'model' || !last.streaming) return previous;
            next[lastIndex] = updater(last);
            return next;
        });
    };

    // Send a message through the authenticated streaming endpoint.
    const toggleWebSearch = () => {
        setWebSearchMode(previous => {
            const next = !previous;
            try {
                localStorage.setItem('studybud_bud_web_research', String(next));
            } catch {
                // Storage can be blocked; keep the in-memory toggle.
            }
            return next;
        });
    };

    const handleSend = async () => {
        const content = input.trim();
        if (!content || isTyping) return;

        const researchMode = webSearchMode;
        const userMsg = { role: 'user', content: content.slice(0, 3000) };
        const history = normalizeMessages([...messages, userMsg]);
        setMessages(previous => [...previous, userMsg]);
        setInput('');
        setIsTyping(true);
        setMessages(previous => [...previous, { role: 'model', content: '', streaming: true, webSearch: researchMode }].slice(-30));

        const controller = new AbortController();
        abortRef.current = controller;
        let received = '';
        let meta = { sources: [], searchQueries: [] };

        try {
            await chatCompanionStream(
                history,
                persona || 'candid',
                getCompanionProfile(),
                (_delta, full) => {
                    received = full;
                    finalizeLastMessage(last => ({ ...last, content: full }));
                },
                {
                    signal: controller.signal,
                    webSearchMode: researchMode,
                    onMeta: (nextMeta) => {
                        if (nextMeta) meta = nextMeta;
                    },
                }
            );
            finalizeLastMessage(last => {
                const sources = researchMode ? cleanSources(meta.sources) : [];
                return {
                    role: 'model',
                    content: last.content || received,
                    ...(sources.length ? { sources } : {}),
                };
            });
        } catch (error) {
            const aborted = error?.name === 'AbortError' || controller.signal.aborted;
            if (aborted) {
                finalizeLastMessage(last => ({
                    role: 'model',
                    content: last.content ? `${last.content}\n\n*Stopped.*` : '*Stopped.*',
                }));
            } else {
                console.warn('Bud message request failed:', error?.status || error?.message || 'unknown');
                const message = error?.message || 'Bud could not connect right now. Please try again.';
                setMessages(previous => {
                    const next = [...previous];
                    const last = next[next.length - 1];
                    if (last?.streaming) {
                        if (last.content) next[next.length - 1] = { role: 'model', content: last.content };
                        else next.pop();
                    }
                    return [...next, { role: 'model', content: message }].slice(-30);
                });
            }
        } finally {
            abortRef.current = null;
            setIsTyping(false);
            window.setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const handleStop = () => {
        abortRef.current?.abort();
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void handleSend();
        }
    };

    const handleClose = () => {
        abortRef.current?.abort();
        setIsOpen(false);
        setIsExpanded(false);
    };

    const toggleExpanded = () => {
        setIsMinimised(false);
        setIsExpanded(previous => !previous);
    };

    const currentPersonaObj = PERSONAS.find(p => p.id === persona);

    return (
        <div className={styles.root}>
            {isOpen && isExpanded && (
                <button
                    type="button"
                    className={styles.scrim}
                    aria-label="Collapse Bud terminal view"
                    onClick={() => setIsExpanded(false)}
                />
            )}

            {isOpen && (
                <section
                    className={`${styles.panel} ${isExpanded ? styles.panelExpanded : ''} ${isMinimised && !isExpanded ? styles.panelMinimised : ''}`}
                    aria-label="Bud assistant"
                >
                    <header className={styles.header}>
                        <div className={styles.identity}>
                            <span className={styles.mark} aria-hidden="true">
                                {isExpanded ? <span className={styles.termMark}>✳</span> : <Sparkles size={15} fill="currentColor" />}
                            </span>
                            <div className={styles.identityText}>
                                <strong>Bud</strong>
                                <span>
                                    {isExpanded
                                        ? 'study agent · terminal'
                                        : currentPersonaObj
                                            ? `${currentPersonaObj.emoji} ${currentPersonaObj.label}`
                                            : 'StudyBud assistant'}
                                </span>
                            </div>
                        </div>
                        <div className={styles.headerActions}>
                            {!isMinimised && (
                                <button
                                    type="button"
                                    className={styles.headerBtn}
                                    onClick={toggleExpanded}
                                    title={isExpanded ? 'Collapse Bud' : 'Expand Bud'}
                                    aria-label={isExpanded ? 'Collapse Bud' : 'Expand Bud'}
                                    aria-pressed={isExpanded}
                                >
                                    {isExpanded ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
                                    <span className={styles.expandLabel}>{isExpanded ? 'Collapse' : 'Expand'}</span>
                                </button>
                            )}
                            {!isExpanded && (
                                <button
                                    type="button"
                                    className={styles.headerBtn}
                                    onClick={() => setIsMinimised(m => !m)}
                                    title={isMinimised ? 'Open Bud' : 'Minimise Bud'}
                                    aria-label={isMinimised ? 'Open Bud' : 'Minimise Bud'}
                                >
                                    <ChevronDown size={16} aria-hidden="true" style={{ transform: isMinimised ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                                </button>
                            )}
                            <button
                                type="button"
                                className={styles.headerBtn}
                                onClick={handleClose}
                                title="Close Bud"
                                aria-label="Close Bud"
                            >
                                <X size={16} aria-hidden="true" />
                            </button>
                        </div>
                    </header>

                    {(!isMinimised || isExpanded) && (
                        <>
                            <div className={styles.messages} role="log" aria-live="polite" aria-label="Conversation with Bud">
                                {messages.length === 0 && !isTyping && (
                                    <div className={styles.emptyState}>
                                        <span className={styles.emptyMark} aria-hidden="true">✳</span>
                                        <strong>Ask Bud anything.</strong>
                                        <span>Explain a concept, plan revision, check your work, or get a quick answer.</span>
                                    </div>
                                )}

                                {messages.map((msg, index) => (
                                    msg.role === 'user' ? (
                                        <div key={index} className={styles.userRow}>
                                            <span className={styles.promptMark} aria-hidden="true">❯</span>
                                            <div className={styles.userText}>{msg.content}</div>
                                        </div>
                                    ) : (
                                        <div key={index} className={styles.budRow}>
                                            <div className={styles.budRowHead}>
                                                <span className={styles.budDot} aria-hidden="true">●</span>
                                                <span>Bud</span>
                                                {msg.streaming && isTyping && (
                                                    <span className={styles.liveTag}>
                                                        {msg.webSearch ? 'Searching the web & compiling briefing...' : 'streaming'}
                                                    </span>
                                                )}
                                                {msg.streaming && isTyping && <span className={styles.cursor} aria-hidden="true" />}
                                            </div>
                                            <div className={styles.budBody}>
                                                {msg.content ? (
                                                    <MarkdownMessage content={msg.content} classes={styles} className={styles.markdown} />
                                                ) : null}
                                            </div>
                                            {!msg.streaming && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                                                <SourceList sources={msg.sources} />
                                            )}
                                        </div>
                                    )
                                ))}

                                {showPersonaPicker && !isTyping && (
                                    <div className={styles.personaPicker}>
                                        <span className={styles.personaPrompt}>Pick a Bud style</span>
                                        {PERSONAS.map(p => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                className={styles.personaBtn}
                                                onClick={() => handleSelectPersona(p)}
                                            >
                                                <span className={styles.personaEmoji} aria-hidden="true">{p.emoji}</span>
                                                <span className={styles.personaCopy}>
                                                    <strong>{p.label}</strong>
                                                    <span>{p.desc}</span>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>

                            <div className={styles.composer}>
                                <span className={styles.composerPrompt} aria-hidden="true">❯</span>
                                <div className={styles.composerMain}>
                                    <div className={styles.composerRow}>
                                        <textarea
                                            ref={inputRef}
                                            value={input}
                                            onChange={event => setInput(event.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder={webSearchMode
                                                ? 'Ask Bud to research anything…'
                                                : isExpanded ? 'Ask Bud to explain, plan, or solve…' : 'Ask Bud anything…'}
                                            aria-label="Message Bud"
                                            rows={1}
                                            className={styles.textarea}
                                            maxLength={3000}
                                        />
                                        {isTyping ? (
                                            <button
                                                type="button"
                                                className={styles.stopBtn}
                                                onClick={handleStop}
                                                title="Stop response"
                                                aria-label="Stop response"
                                            >
                                                <Square size={13} fill="currentColor" aria-hidden="true" />
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className={styles.sendBtn}
                                                onClick={() => { void handleSend(); }}
                                                disabled={!input.trim()}
                                                title="Send message"
                                                aria-label="Send message"
                                            >
                                                <Send size={15} aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>
                                    <div className={styles.composerTools}>
                                        <button
                                            type="button"
                                            className={`${styles.researchToggle} ${webSearchMode ? styles.researchToggleActive : ''}`}
                                            onClick={toggleWebSearch}
                                            aria-pressed={webSearchMode}
                                            title={webSearchMode
                                                ? 'Web Research is on: Bud searches the web and cites sources'
                                                : 'Turn on Web Research to search the web and cite sources'}
                                        >
                                            <Globe size={12} aria-hidden="true" />
                                            <span>Web Research</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <p className={styles.footnote}>
                                {isExpanded
                                    ? 'Enter to send · Shift+Enter for a new line · Esc to collapse'
                                    : "Bud uses Google's Gemini AI. Chat history and profile preferences are saved to your StudyBud account. Avoid sharing passwords or private details."}
                            </p>
                        </>
                    )}
                </section>
            )}

            {!isExpanded && (
                <button
                    type="button"
                    className={styles.fab}
                    onClick={() => { setIsOpen(open => !open); setIsMinimised(false); }}
                    aria-label={isOpen ? 'Close Bud' : 'Open Bud'}
                    title={isOpen ? 'Close Bud' : 'Open Bud'}
                >
                    {isOpen ? <X size={24} aria-hidden="true" /> : <Sparkles size={25} fill="currentColor" aria-hidden="true" />}
                </button>
            )}
        </div>
    );
};

export default AICompanion;
