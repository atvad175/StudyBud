import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import StudyPackStudio from '../components/StudyPackStudio';

const StudyPackPage = () => {
    const [params] = useSearchParams();
    const topic = (params.get('topic') || '').trim().slice(0, 120);
    const go = params.get('go') === '1';

    return (
        <div className="page-container" style={{ paddingBottom: '80px', maxWidth: '900px', margin: '0 auto' }}>
            <header style={{ marginBottom: '2rem' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Study / Study pack
                </span>
                <h1 style={{ fontSize: 'clamp(2rem, 7vw, 3.5rem)', fontFamily: 'var(--font-serif)', marginTop: '0.5rem', color: 'var(--color-soft-black)' }}>
                    Make a study pack
                </h1>
                <p style={{ fontSize: '1.2rem', color: 'var(--color-text-secondary)' }}>
                    Paste messy notes or type a topic. Get key ideas, flashcards, and a quick quiz in one go.
                </p>
            </header>

            <StudyPackStudio
                key={`${topic}-${go ? 'go' : 'idle'}`}
                initialText={topic}
                initialSubject={topic}
                autoStart={go && Boolean(topic)}
            />

            <p style={{ marginTop: '1.25rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                Already have cards?{' '}
                <Link to="/study/flashcards" style={{ color: 'var(--color-soft-black)', fontWeight: 600 }}>
                    Open my flashcards
                </Link>
            </p>
        </div>
    );
};

export default StudyPackPage;
