import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import StudyBudLogo from '../../components/brand/StudyBudLogo';
import './landingShared.css';

const LandingLayout = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const [scrolled, setScrolled] = useState(false);
    const progressRef = useRef(null);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 8);
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        let frame = 0;
        const update = () => {
            frame = 0;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            progressRef.current?.style.setProperty('--p', progress.toFixed(4));
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            if (frame) cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, [location.pathname]);

    const go = (path) => () => navigate(path);

    const navClass = (path) =>
        location.pathname === path ? 'nav-link is-active' : 'nav-link';

    const LINKS = [
        { path: '/features', label: 'Features' },
        { path: '/mission', label: 'Mission' },
        { path: '/about', label: 'Story' },
        { path: '/community', label: 'Community' },
    ];

    return (
        <div className="landing-root">
            <div className="noise-overlay" aria-hidden />
            <div className="scroll-progress" ref={progressRef} aria-hidden />

            <nav className={`landing-nav ${scrolled ? 'is-scrolled' : ''}`}>
                <div className="landing-nav__left">
                    <StudyBudLogo variant="onLight" size="xs" onClick={go('/landing')} />
                </div>

                <div className="landing-nav__center landing-nav__links">
                    {LINKS.map((link) => (
                        <button
                            key={link.path}
                            type="button"
                            className={navClass(link.path)}
                            onClick={go(link.path)}
                        >
                            {link.label}
                        </button>
                    ))}
                </div>

                <div className="landing-nav__right landing-nav__actions">
                    <button type="button" className="btn-secondary" onClick={go('/login')}>
                        Sign in
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={() => navigate('/login', { state: { mode: 'signup' } })}
                    >
                        Get started
                    </button>
                </div>
            </nav>

            <div className="landing-main">{children}</div>

            <footer className="landing-footer">
                <div className="landing-footer__inner">
                    <StudyBudLogo variant="onLight" size="xs" onClick={go('/landing')} />
                    <div className="landing-footer__links">
                        {LINKS.map((link) => (
                            <button key={link.path} type="button" onClick={go(link.path)}>
                                {link.label}
                            </button>
                        ))}
                        <button type="button" onClick={go('/login')}>
                            Sign in
                        </button>
                    </div>
                    <span className="landing-footer__note">© 2026 StudyBud</span>
                </div>
            </footer>
        </div>
    );
};

export default LandingLayout;
