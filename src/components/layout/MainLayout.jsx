import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import AmbientField from './AmbientField';
import StudyBudLogo from '../brand/StudyBudLogo';
import AICompanion from '../AICompanion/AICompanion';
import FocusOverlay from './FocusOverlay';
import styles from './MainLayout.module.css';

const MainLayout = () => {
    const [navOpen, setNavOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        document.body.style.overflow = navOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [navOpen]);

    return (
        <div className={styles.shell}>
            <AmbientField />
            <Sidebar open={navOpen} onNavigate={() => setNavOpen(false)} />

            {navOpen && (
                <button
                    type="button"
                    className={styles.scrim}
                    aria-label="Close navigation"
                    onClick={() => setNavOpen(false)}
                />
            )}

            <main className={styles.main}>
                <header className={styles.mobileBar}>
                    <button
                        type="button"
                        className={styles.menuButton}
                        aria-label="Open navigation"
                        aria-expanded={navOpen}
                        onClick={() => setNavOpen(true)}
                    >
                        <Menu size={20} strokeWidth={1.8} />
                    </button>
                    <StudyBudLogo variant="onLight" size="sm" />
                </header>

                <div className="app-page" key={location.pathname}>
                    <Outlet />
                </div>
            </main>

            <AICompanion />
            <FocusOverlay />
        </div>
    );
};

export default MainLayout;
