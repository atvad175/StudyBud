import React from 'react';

/**
 * Decorative background for the signed-in app: soft ember and cobalt
 * light, a dotted grid and a whisper of grain. Purely visual, so it is
 * hidden from assistive tech and never takes pointer events.
 */
const AmbientField = () => (
    <div className="app-ambient" aria-hidden="true">
        <span className="app-ambient__orb app-ambient__orb--ember" />
        <span className="app-ambient__orb app-ambient__orb--cobalt" />
        <span className="app-ambient__orb app-ambient__orb--peach" />
        <span className="app-ambient__grid" />
        <span className="app-ambient__grain" />
    </div>
);

export default AmbientField;
