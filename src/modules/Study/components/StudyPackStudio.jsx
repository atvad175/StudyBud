import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Lightbulb, Save, Loader2, ArrowRight, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { supabase } from '../../../supabaseClient';
import { useToast } from '../../../context/useToast';
import { makeStudyPack, getClue } from '../../../services/studyTools';
import styles from './StudyPackStudio.module.css';

const normalizeAnswer = (text) => String(text || '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isShortAnswerCorrect = (given, expected) => {
    const a = normalizeAnswer(given);
    const b = normalizeAnswer(expected);
    if (!a || !b) return false;
    if (a === b) return true;
    // Accept an answer that gives the key part of a longer expected answer.
    return b.length >= 4 && (a.includes(b) || b.includes(a)) && Math.abs(a.length - b.length) <= Math.max(6, b.length * 0.4);
};

const StudyPackStudio = ({ initialText = '', initialSubject = '', autoStart = false, onSaved = null }) => {
    const { toast } = useToast();
    const navigate = useNavigate();
    const [notes, setNotes] = useState(initialText || '');
    const [subject, setSubject] = useState(initialSubject || '');
    const [pack, setPack] = useState(null);
    const [source, setSource] = useState('ai');
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [savedDeckId, setSavedDeckId] = useState(null);
    const [answers, setAnswers] = useState({});
    const [hints, setHints] = useState({});
    const autoRanRef = useRef(false);

    const generate = useCallback(async (inputNotes, inputSubject) => {
        const trimmed = String(inputNotes || '').trim();
        if (trimmed.length < 3) {
            setError('Paste your notes or type a topic first. Even one line works.');
            return;
        }
        setIsLoading(true);
        setError('');
        setNotice('');
        setPack(null);
        setSavedDeckId(null);
        setAnswers({});
        setHints({});
        try {
            const result = await makeStudyPack({ notes: trimmed, subject: inputSubject || '' });
            setPack(result.pack);
            setSource(result.source);
            setNotice(result.notice || '');
            toast.success('Bud made your study pack.');
        } catch (err) {
            setError(err?.message || 'Bud could not make a study pack right now. Please try again.');
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        if (!autoStart || autoRanRef.current) return;
        const text = (initialText || '').trim();
        if (text.length < 3) return;
        autoRanRef.current = true;
        setNotes(text);
        void generate(text, initialSubject || '');
    }, [autoStart, initialText, initialSubject, generate]);

    const handleSubmit = (event) => {
        event.preventDefault();
        if (isLoading) return;
        void generate(notes, subject);
    };

    const savePack = async () => {
        if (!pack || isSaving || savedDeckId) return;
        const cards = Array.isArray(pack.flashcards) ? pack.flashcards : [];
        if (cards.length === 0) {
            toast.error('This pack has no flashcards to save yet.');
            return;
        }
        setIsSaving(true);
        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser();
            if (authError || !user) throw new Error('Sign in to save flashcards.');
            const deckName = (pack.title || 'My study pack').slice(0, 80);
            const deckSubject = (subject.trim() || pack.title || 'General').slice(0, 80);
            const { data: deck, error: deckError } = await supabase
                .from('flashcard_decks')
                .insert({ user_id: user.id, name: deckName, subject: deckSubject })
                .select()
                .single();
            if (deckError) throw deckError;

            const nowIso = new Date().toISOString();
            const rows = cards.map(card => ({
                user_id: user.id,
                deck_id: deck.id,
                front: String(card.front || '').slice(0, 1000),
                back: String(card.back || '').slice(0, 2000),
                next_review_date: nowIso,
            }));
            const { error: cardsError } = await supabase.from('flashcards').insert(rows);
            if (cardsError) throw cardsError;

            setSavedDeckId(deck.id);
            toast.success(`Saved ${rows.length} cards to your flashcards.`);
            if (typeof onSaved === 'function') onSaved(deck.id);
        } catch (saveError) {
            toast.error(saveError?.message || 'The cards could not be saved. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const setAnswer = (index, patch) => {
        setAnswers(previous => ({
            ...previous,
            [index]: { ...(previous[index] || {}), ...patch },
        }));
    };

    const askForClue = async (index, item) => {
        const current = hints[index] || { list: [], loading: false };
        if (current.loading || current.list.length >= 3) return;
        setHints(previous => ({
            ...previous,
            [index]: { list: current.list, loading: true },
        }));
        try {
            const clue = await getClue({
                question: item.question,
                answer: item.answer,
                priorHints: current.list,
            });
            setHints(previous => {
                const list = previous[index]?.list || current.list;
                if (!clue) return { ...previous, [index]: { list, loading: false } };
                return { ...previous, [index]: { list: [...list, clue.hint], loading: false } };
            });
        } catch (clueError) {
            setHints(previous => ({
                ...previous,
                [index]: { list: previous[index]?.list || current.list, loading: false },
            }));
            toast.error(clueError?.message || 'Bud could not make a clue right now. Please try again.');
        }
    };

    return (
        <div className={styles.studio}>
            <form className={`${styles.panel} app-glass`} onSubmit={handleSubmit}>
                <div className={styles.panelHead}>
                    <div className={styles.badge}><Sparkles size={14} aria-hidden="true" /> One box, one click</div>
                    <h2>Paste your notes. Get a study pack.</h2>
                    <p>Messy class notes or a topic name both work. You get key ideas, flashcards, and a quick quiz.</p>
                </div>

                <label className={styles.label} htmlFor="study-pack-notes">Your notes or topic</label>
                <textarea
                    id="study-pack-notes"
                    className={styles.notesInput}
                    rows={6}
                    maxLength={12000}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Paste your notes here, or type a topic like 'Photosynthesis'."
                />

                <div className={styles.row}>
                    <div className={styles.subjectField}>
                        <label className={styles.label} htmlFor="study-pack-subject">Subject (optional)</label>
                        <input
                            id="study-pack-subject"
                            type="text"
                            maxLength={60}
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                            placeholder="e.g. Biology"
                        />
                    </div>
                    <button type="submit" className={styles.primaryBtn} disabled={isLoading || notes.trim().length < 3}>
                        {isLoading ? <Loader2 size={17} className={styles.spin} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
                        {isLoading ? 'Making your pack…' : 'Make my study pack'}
                    </button>
                </div>

                {error && <p className={styles.error} role="alert">{error}</p>}
            </form>

            {isLoading && (
                <div className={`${styles.loadingCard} app-glass`} role="status">
                    <Loader2 size={22} className={styles.spin} aria-hidden="true" />
                    <div>
                        <strong>Reading your notes and making cards…</strong>
                        <p>This takes a few seconds.</p>
                    </div>
                </div>
            )}

            {pack && (
                <div className={styles.results}>
                    {notice && <p className={styles.notice}>{notice}</p>}

                    <header className={styles.resultHead}>
                        <div>
                            <span className={styles.eyebrow}>{source === 'ai' ? 'AI study pack' : 'Starter study pack'}</span>
                            <h2>{pack.title}</h2>
                        </div>
                        <div className={styles.resultActions}>
                            <button
                                type="button"
                                className={styles.saveBtn}
                                onClick={() => { void savePack(); }}
                                disabled={isSaving || Boolean(savedDeckId)}
                            >
                                {isSaving ? <Loader2 size={16} className={styles.spin} aria-hidden="true" /> : savedDeckId ? <CheckCircle2 size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                                {isSaving ? 'Saving…' : savedDeckId ? 'Saved to flashcards' : `Save ${pack.flashcards.length} ${pack.flashcards.length === 1 ? 'card' : 'cards'} to my flashcards`}
                            </button>
                            {savedDeckId && (
                                <button type="button" className={styles.ghostBtn} onClick={() => navigate('/study/flashcards')}>
                                    Open my flashcards <ArrowRight size={14} aria-hidden="true" />
                                </button>
                            )}
                            <button
                                type="button"
                                className={styles.ghostBtn}
                                onClick={() => { document.getElementById('study-pack-notes')?.focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                            >
                                <RotateCcw size={14} aria-hidden="true" /> Make another
                            </button>
                        </div>
                    </header>

                    <section className={`${styles.section} app-glass`} aria-labelledby="pack-summary">
                        <h3 id="pack-summary">Key takeaways</h3>
                        <ul className={styles.bullets}>
                            {pack.summary.map((item, index) => <li key={index}>{item}</li>)}
                        </ul>
                    </section>

                    {pack.terms.length > 0 && (
                        <section className={`${styles.section} app-glass`} aria-labelledby="pack-terms">
                            <h3 id="pack-terms">Quick terms</h3>
                            <div className={styles.termsGrid}>
                                {pack.terms.map((item, index) => (
                                    <div key={index} className={styles.termCard}>
                                        <strong>{item.term}</strong>
                                        <span>{item.meaning}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    <section className={`${styles.section} app-glass`} aria-labelledby="pack-cards">
                        <h3 id="pack-cards">Flashcards ({pack.flashcards.length})</h3>
                        <div className={styles.flashGrid}>
                            {pack.flashcards.map((card, index) => (
                                <div key={index} className={styles.flashCard}>
                                    <span className={styles.cardLabel}>Front</span>
                                    <p className={styles.cardFront}>{card.front}</p>
                                    <span className={styles.cardLabel}>Back</span>
                                    <p className={styles.cardBack}>{card.back}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className={`${styles.section} app-glass`} aria-labelledby="pack-quiz">
                        <h3 id="pack-quiz">Quick quiz ({pack.quiz.length})</h3>
                        <p className={styles.sectionHint}>Try it first. If you get stuck, ask for a clue. Clues never tell you the answer.</p>
                        <ol className={styles.quizList}>
                            {pack.quiz.map((item, index) => {
                                const state = answers[index] || {};
                                const hintState = hints[index] || { list: [], loading: false };
                                const checked = Boolean(state.checked);
                                const isCorrect = checked && (
                                    item.type === 'mcq'
                                        ? state.selected === item.answer
                                        : isShortAnswerCorrect(state.text, item.answer)
                                );
                                return (
                                    <li key={index} className={styles.quizCard}>
                                        <div className={styles.quizQuestion}>
                                            <span>{index + 1}.</span>
                                            <p>{item.question}</p>
                                        </div>

                                        {item.type === 'mcq' ? (
                                            <div className={styles.options} role="group" aria-label={`Answer options for question ${index + 1}`}>
                                                {item.options.map((option, optionIndex) => {
                                                    const selected = state.selected === option;
                                                    const isRightOption = checked && option === item.answer;
                                                    const isWrongPick = checked && selected && option !== item.answer;
                                                    return (
                                                        <button
                                                            key={optionIndex}
                                                            type="button"
                                                            className={`${styles.optionBtn} ${selected && !checked ? styles.optionSelected : ''} ${isRightOption ? styles.optionCorrect : ''} ${isWrongPick ? styles.optionWrong : ''}`}
                                                            onClick={() => { if (!checked) setAnswer(index, { selected: option }); }}
                                                            disabled={checked}
                                                            aria-pressed={selected}
                                                        >
                                                            <span className={styles.optionLetter}>{String.fromCharCode(65 + optionIndex)}</span>
                                                            <span>{option}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <input
                                                type="text"
                                                className={styles.shortInput}
                                                value={state.text || ''}
                                                onChange={(event) => setAnswer(index, { text: event.target.value })}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter' && !checked && (state.text || '').trim()) {
                                                        event.preventDefault();
                                                        setAnswer(index, { checked: true });
                                                    }
                                                }}
                                                disabled={checked}
                                                placeholder="Type your answer"
                                                aria-label={`Your answer for question ${index + 1}`}
                                            />
                                        )}

                                        {hintState.list.length > 0 && (
                                            <div className={styles.hintBox} aria-live="polite">
                                                <span className={styles.hintTitle}><Lightbulb size={14} aria-hidden="true" /> Clues</span>
                                                {hintState.list.map((hint, hintIndex) => (
                                                    <p key={hintIndex}><strong>Clue {hintIndex + 1}.</strong> {hint}</p>
                                                ))}
                                            </div>
                                        )}

                                        {checked && (
                                            <div className={`${styles.feedback} ${isCorrect ? styles.feedbackGood : styles.feedbackBad}`} role="status">
                                                <span className={styles.feedbackHead}>
                                                    {isCorrect ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
                                                    {isCorrect ? 'Correct!' : 'Not quite.'}
                                                </span>
                                                {!isCorrect && <p><strong>Answer:</strong> {item.answer}</p>}
                                                {item.explanation && <p>{item.explanation}</p>}
                                            </div>
                                        )}

                                        <div className={styles.quizActions}>
                                            {!checked && (
                                                <button
                                                    type="button"
                                                    className={styles.clueBtn}
                                                    onClick={() => { void askForClue(index, item); }}
                                                    disabled={hintState.loading || hintState.list.length >= 3}
                                                >
                                                    {hintState.loading ? <Loader2 size={15} className={styles.spin} aria-hidden="true" /> : <Lightbulb size={15} aria-hidden="true" />}
                                                    {hintState.loading
                                                        ? 'Thinking of a clue…'
                                                        : hintState.list.length >= 3
                                                            ? 'All 3 clues used'
                                                            : hintState.list.length === 0
                                                                ? 'Give me a clue'
                                                                : `Another clue (${hintState.list.length + 1} of 3)`}
                                                </button>
                                            )}
                                            {!checked && (
                                                <button
                                                    type="button"
                                                    className={styles.checkBtn}
                                                    onClick={() => setAnswer(index, { checked: true })}
                                                    disabled={item.type === 'mcq' ? !state.selected : !(state.text || '').trim()}
                                                >
                                                    Check my answer
                                                </button>
                                            )}
                                            {checked && (
                                                <button
                                                    type="button"
                                                    className={styles.clueBtn}
                                                    onClick={() => {
                                                        setAnswer(index, { checked: false, selected: undefined, text: '' });
                                                        setHints(previous => ({ ...previous, [index]: { list: [], loading: false } }));
                                                    }}
                                                >
                                                    <RotateCcw size={14} aria-hidden="true" /> Try again
                                                </button>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    </section>
                </div>
            )}
        </div>
    );
};

export default StudyPackStudio;
