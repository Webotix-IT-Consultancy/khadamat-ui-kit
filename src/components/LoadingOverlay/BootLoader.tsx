import React from 'react';
import { useTranslation } from 'react-i18next';
import LoadingOverlay from './LoadingOverlay';

/**
 * The screen-centred "Loading..." shown while the app itself is starting — the session being
 * restored after a refresh (`ProtectedRoute`) and a route chunk downloading (`Suspense`).
 *
 * Both used to be something else: admin printed a bare "Loading..." line at the TOP of a white
 * page, the customer portal rendered nothing, and the chunk fallback was a spinner with no
 * label — three looks in the first second of every reload. This is the same overlay the pages
 * and submits use, drawn immediately (there is nothing underneath to protect from a flash).
 */
/** `delayMs`: 0 for the session restore (nothing to show yet); the route fallback passes a delay so a fast in-app navigation does not flash it over the sidebar. */
const BootLoader: React.FC<{ delayMs?: number }> = ({ delayMs = 0 }) => {
    const { t } = useTranslation('common');
    return <LoadingOverlay open delayMs={delayMs} minVisibleMs={0} label={t('messages.loading')} />;
};

export default BootLoader;
