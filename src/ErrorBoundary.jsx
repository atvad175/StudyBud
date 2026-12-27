import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ error, errorInfo });
        console.error('Uncaught error:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div
                    style={{
                        minHeight: '100vh',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.5rem',
                        background: '#FBFAF7',
                        color: '#16181B',
                        fontFamily: "'Instrument Sans', 'Inter', system-ui, sans-serif",
                    }}
                >
                    <section
                        role="alert"
                        style={{
                            width: '100%',
                            maxWidth: '540px',
                            padding: '2rem',
                            border: '1px solid #E8E3D9',
                            borderRadius: '20px',
                            background: '#FFFFFF',
                            boxShadow: '0 12px 36px rgba(20, 20, 20, 0.06)',
                        }}
                    >
                        <p style={{ margin: '0 0 0.5rem', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#B8411F' }}>
                            Something went wrong
                        </p>
                        <h1 style={{ margin: '0 0 0.75rem', fontSize: '1.5rem', fontFamily: "'Newsreader', Georgia, serif", fontWeight: 500, color: '#16181B' }}>
                            StudyBud hit an unexpected error
                        </h1>
                        <p style={{ margin: '0 0 1.5rem', color: '#57595D', lineHeight: 1.65, fontSize: '0.98rem' }}>
                            Your saved work is safe. Reload the page to continue. If this keeps happening,
                            check your connection and try again.
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                                style={{ padding: '0.75rem 1.1rem', border: 'none', borderRadius: '10px', background: '#16181B', color: '#FBFAF7', fontWeight: 600, fontSize: '0.92rem', cursor: 'pointer' }}
                            >
                                Reload StudyBud
                            </button>
                            <a
                                href="/"
                                style={{ padding: '0.75rem 1.1rem', border: '1px solid #D8D1C4', borderRadius: '10px', background: '#FFFFFF', color: '#16181B', fontWeight: 600, fontSize: '0.92rem', textDecoration: 'none' }}
                            >
                                Go to home
                            </a>
                        </div>
                        {import.meta.env.DEV && this.state.error && (
                            <details style={{ marginTop: '1.25rem', color: '#57595D', fontSize: '0.85rem' }}>
                                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Error details (development only)</summary>
                                <pre style={{ marginTop: '0.75rem', whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
                                    {this.state.error.toString()}
                                    {this.state.errorInfo?.componentStack}
                                </pre>
                            </details>
                        )}
                    </section>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
