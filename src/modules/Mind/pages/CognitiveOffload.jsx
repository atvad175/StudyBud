import React, { useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import { useMind } from '../../../context/useMind';
import { useToast } from '../../../context/useToast';

const CognitiveOffload = () => {
    const { offloadItems = [], addOffloadItem, deleteOffloadItem, loadError = '' } = useMind();
    const { toast } = useToast();
    const [newItem, setNewItem] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [deletingItemId, setDeletingItemId] = useState(null);

    const handleDelete = async (itemId) => {
        if (!deleteOffloadItem || deletingItemId !== null) return;
        if (!window.confirm('Delete this thought? It cannot be undone.')) return;
        setDeletingItemId(itemId);
        try {
            await deleteOffloadItem(itemId);
            toast.success('Thought deleted.');
        } catch (error) {
            toast.error(error?.message || 'The thought could not be deleted. Please try again.');
        } finally {
            setDeletingItemId(null);
        }
    };

    const handleOffload = async (e) => {
        e.preventDefault();
        const content = newItem.trim();
        if (!content || isSaving) return;

        setIsSaving(true);
        try {
            await addOffloadItem({ content, bucket_category: 'Inbox' });
            setNewItem('');
            toast.success('Thought saved.');
        } catch (error) {
            toast.error(error?.message || 'Your thought could not be saved. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="page-container" style={{ maxWidth: 820, margin: '0 auto' }}>
            <header style={{ marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-3)' }}>Mind / Brain dump</span>
                <h1 style={{ marginTop: '0.3rem' }}>Brain dump</h1>
                <p style={{ marginTop: '0.4rem', color: 'var(--ink-2)', lineHeight: 1.6, maxWidth: 620 }}>
                    Write down what is on your mind. Once it is written, you can stop holding it in your head.
                </p>
            </header>

            {loadError && (
                <div role="alert" style={{ margin: '0 0 1.25rem', padding: '0.9rem 1rem', border: '1px solid #EBD8CF', borderRadius: '12px', background: '#FAF4EC', color: '#8C2F1C' }}>
                    {loadError}
                    <button type="button" onClick={() => window.location.reload()} style={{ display: 'block', marginTop: '0.55rem', border: '1px solid #C9A899', borderRadius: '7px', padding: '0.4rem 0.65rem', background: '#fff', color: '#8C2F1C', cursor: 'pointer' }}>
                        Try again
                    </button>
                </div>
            )}

            <form onSubmit={handleOffload} className="app-glass" style={{ padding: '1.25rem', borderRadius: 14, marginBottom: '1.75rem' }}>
                <label htmlFor="brain-dump-input" style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink)' }}>
                    What is on your mind?
                </label>
                <textarea
                    id="brain-dump-input"
                    rows={5}
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    placeholder="Type anything that is bothering you or that you need to remember later…"
                    style={{ width: '100%', padding: '0.8rem', resize: 'vertical', lineHeight: 1.55 }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                    <button
                        type="submit"
                        disabled={isSaving || !newItem.trim()}
                        style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1rem',
                            borderRadius: 9, border: 'none', background: 'var(--ink)', color: '#fff',
                            fontWeight: 600, fontSize: '0.88rem', opacity: isSaving || !newItem.trim() ? 0.5 : 1,
                            cursor: isSaving ? 'wait' : 'pointer',
                        }}
                    >
                        <Archive size={15} aria-hidden="true" />
                        {isSaving ? 'Saving…' : 'Save thought'}
                    </button>
                </div>
            </form>

            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem', fontFamily: 'var(--font-display)', color: 'var(--ink)' }}>Saved thoughts</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {offloadItems.length === 0 && (
                    <div className="app-glass" style={{ padding: '2rem 1rem', borderRadius: 12, textAlign: 'center', color: 'var(--ink-3)', fontSize: '0.9rem' }}>
                        Nothing saved yet. Your thoughts will appear here.
                    </div>
                )}
                {offloadItems.map(item => (
                    <div key={item.id} className="app-glass" style={{ padding: '0.85rem 1rem', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <p style={{ fontSize: '0.92rem', color: 'var(--ink)', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', minWidth: 0 }}>
                            {item.content}
                        </p>
                        <button
                            type="button"
                            onClick={() => { void handleDelete(item.id); }}
                            disabled={deletingItemId !== null}
                            aria-label="Delete saved thought"
                            title={deletingItemId === item.id ? 'Deleting…' : 'Delete saved thought'}
                            style={{ background: 'none', border: 'none', color: '#A39E95', cursor: 'pointer', padding: '4px', flexShrink: 0 }}
                        >
                            <Trash2 size={17} />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default CognitiveOffload;
