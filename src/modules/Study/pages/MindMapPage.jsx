import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Map, Loader2, Download, RotateCcw } from 'lucide-react';
import { useToast } from '../../../context/useToast';
import { makeMindMap } from '../../../services/studyTools';
import { buildMindMapLayout } from '../mindMapLayout';
import { downloadMindMapPdf } from '../../../utils/pdfSimple';
import styles from './MindMapPage.module.css';

const MindMapSvg = ({ map }) => {
    const layout = useMemo(() => buildMindMapLayout(map), [map]);
    return (
        <svg
            className={styles.svg}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="img"
            aria-label={`Mind map: ${map.title}`}
            style={{ fontFamily: "'Instrument Sans', sans-serif" }}
        >
            {layout.branches.map((branch, branchIndex) => (
                <g key={branchIndex}>
                    <line
                        x1={branch.connector.x1}
                        y1={branch.connector.y1}
                        x2={branch.connector.x2}
                        y2={branch.connector.y2}
                        stroke={branch.color}
                        strokeWidth="1.6"
                    />
                    <rect x={branch.x} y={branch.y} width={branch.w} height={branch.h} rx="9" fill="#FFFFFF" stroke="#E4DFD5" />
                    <rect x={branch.x} y={branch.y + 1} width="4" height={branch.h - 2} rx="2" fill={branch.color} />
                    {branch.labelLines.map((line, lineIndex) => (
                        <text
                            key={lineIndex}
                            x={branch.x + branch.boxPadX + 4}
                            y={branch.y + branch.labelTop + branch.fontSize + lineIndex * branch.labelLineHeight - 1}
                            fontSize={branch.fontSize}
                            fontWeight="600"
                            fill="#16181B"
                        >
                            {line}
                        </text>
                    ))}
                    {branch.leafBlocks.map((block, blockIndex) => block.lines.map((line, lineIndex) => (
                        <text
                            key={`${blockIndex}-${lineIndex}`}
                            x={branch.x + branch.boxPadX + 4}
                            y={branch.y + block.top + branch.leafFontSize + lineIndex * branch.leafLineHeight}
                            fontSize={branch.leafFontSize}
                            fill="#4B4F55"
                        >
                            {lineIndex === 0 ? `\u2022 ${line}` : line}
                        </text>
                    )))}
                </g>
            ))}
            <rect x={layout.center.x} y={layout.center.y} width={layout.center.w} height={layout.center.h} rx="12" fill="#16181B" />
            {layout.center.lines.map((line, lineIndex) => (
                <text
                    key={lineIndex}
                    x={layout.center.x + layout.center.w / 2}
                    y={layout.center.y + layout.center.top + layout.center.fontSize + lineIndex * layout.center.lineHeight - 1}
                    fontSize={layout.center.fontSize}
                    fontWeight="600"
                    fill="#FFFFFF"
                    textAnchor="middle"
                >
                    {line}
                </text>
            ))}
        </svg>
    );
};

const MindMapPage = () => {
    const { toast } = useToast();
    const [params] = useSearchParams();
    const initialTopic = (params.get('topic') || '').trim().slice(0, 120);
    const shouldAutoStart = params.get('go') === '1' && Boolean(initialTopic);

    const [notes, setNotes] = useState(initialTopic);
    const [subject, setSubject] = useState(initialTopic);
    const [map, setMap] = useState(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const autoRanRef = useRef(false);
    const notesRef = useRef(null);

    const generate = useCallback(async (inputNotes, inputSubject) => {
        const trimmed = String(inputNotes || '').trim();
        if (trimmed.length < 3) {
            setError('Type a topic or paste your notes first.');
            return;
        }
        setIsLoading(true);
        setError('');
        setNotice('');
        setMap(null);
        try {
            const result = await makeMindMap({ notes: trimmed, subject: inputSubject || '' });
            setMap(result.map);
            setNotice(result.notice || '');
            toast.success('Bud drew your mind map.');
        } catch (err) {
            setError(err?.message || 'Bud could not draw a mind map right now. Please try again.');
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        if (!shouldAutoStart || autoRanRef.current) return;
        autoRanRef.current = true;
        setNotes(initialTopic);
        setSubject(initialTopic);
        void generate(initialTopic, initialTopic);
    }, [shouldAutoStart, initialTopic, generate]);

    const handleSubmit = (event) => {
        event.preventDefault();
        if (isLoading) return;
        void generate(notes, subject);
    };

    const handleDownload = () => {
        if (!map) return;
        downloadMindMapPdf(buildMindMapLayout(map), map.title);
        toast.success('PDF downloaded. Open it to print your map.');
    };

    return (
        <div className="page-container" style={{ maxWidth: 1080, margin: '0 auto', paddingBottom: '80px' }}>
            <header style={{ marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-3)' }}>Study / Mind map</span>
                <h1 style={{ marginTop: '0.3rem' }}>Mind map</h1>
                <p style={{ marginTop: '0.4rem', fontSize: '1rem', color: 'var(--ink-2)', maxWidth: 620, lineHeight: 1.55 }}>
                    Type a topic or paste your notes. We draw a simple map you can print for your wall.
                </p>
            </header>

            <form className={`${styles.panel} app-glass`} onSubmit={handleSubmit}>
                <label className={styles.label} htmlFor="mind-map-notes">Your notes or topic</label>
                <textarea
                    id="mind-map-notes"
                    ref={notesRef}
                    className={styles.input}
                    rows={4}
                    maxLength={12000}
                    value={notes}
                    onChange={event => setNotes(event.target.value)}
                    placeholder="Paste your notes, or type a topic like 'Photosynthesis'."
                />
                <div className={styles.row}>
                    <div className={styles.subjectField}>
                        <label className={styles.label} htmlFor="mind-map-subject">Subject (optional)</label>
                        <input
                            id="mind-map-subject"
                            type="text"
                            maxLength={60}
                            value={subject}
                            onChange={event => setSubject(event.target.value)}
                            placeholder="e.g. Biology"
                        />
                    </div>
                    <button type="submit" className={styles.primaryBtn} disabled={isLoading || notes.trim().length < 3}>
                        {isLoading ? <Loader2 size={17} className={styles.spin} aria-hidden="true" /> : <Map size={17} aria-hidden="true" />}
                        {isLoading ? 'Drawing your map…' : 'Make my mind map'}
                    </button>
                </div>
                {error && <p className={styles.error} role="alert">{error}</p>}
            </form>

            {isLoading && (
                <div className={`${styles.status} app-glass`} role="status">
                    <Loader2 size={20} className={styles.spin} aria-hidden="true" />
                    <span>Reading your notes and drawing the map…</span>
                </div>
            )}

            {map && (
                <section className={styles.result} aria-label="Your mind map">
                    {notice && <p className={styles.notice}>{notice}</p>}
                    <div className={styles.resultHead}>
                        <div>
                            <span className={styles.eyebrow}>Your mind map</span>
                            <h2>{map.title}</h2>
                        </div>
                        <div className={styles.actions}>
                            <button type="button" className={styles.downloadBtn} onClick={handleDownload}>
                                <Download size={16} aria-hidden="true" /> Download PDF
                            </button>
                            <button
                                type="button"
                                className={styles.ghostBtn}
                                onClick={() => {
                                    notesRef.current?.focus();
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                            >
                                <RotateCcw size={14} aria-hidden="true" /> Make another
                            </button>
                        </div>
                    </div>
                    <div className={`${styles.canvas} app-glass`}>
                        <MindMapSvg map={map} />
                    </div>
                </section>
            )}
        </div>
    );
};

export default MindMapPage;
