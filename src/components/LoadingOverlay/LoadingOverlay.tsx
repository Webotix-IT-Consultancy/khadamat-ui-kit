import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import '../Loader/Loader.css';
import './LoadingOverlay.css';

/**
 * A translucent screen with the house spinner — "wait, something is happening; don't touch".
 *
 * ```tsx
 * <LoadingOverlay open={saving} />                    // covers the whole viewport (portalled)
 * <LoadingOverlay open={loading} scope="section" />   // covers its nearest positioned parent
 * ```
 *
 * You rarely mount this yourself:
 * - **Submit** is automatic. Every POST / PUT / PATCH / DELETE on the portal's axios instance
 *   raises `GlobalBusyOverlay` (see `utils/busyOverlay` → `installBusyOverlay`).
 * - **A page's first load** is `<PageLoader />`, which replaces the old
 *   `<div className="flex justify-center py-16"><Loader /></div>` early return.
 *
 * - **No flicker.** Nothing is drawn until `delayMs` (a fast response shows nothing at all), and
 *   once drawn it stays for at least `minVisibleMs` so it never blinks.
 * - **Viewport scope sits ABOVE MUI dialogs** (z 1500 vs 1300) so a popup's submit is covered
 *   too, and BELOW the toasts (9999) so a failure message is never hidden behind it.
 * - It swallows clicks and keystrokes while visible, so a second Save, a sidebar click or a
 *   field edit cannot happen mid-request.
 */
export interface LoadingOverlayProps {
    open: boolean;
    /** Text under the spinner. Defaults to `common:messages.pleaseWait`. */
    label?: string;
    /** `'viewport'` = fixed over everything; `'section'` = absolute over the positioned parent. */
    scope?: 'viewport' | 'section';
    delayMs?: number;
    minVisibleMs?: number;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
    open,
    label,
    scope = 'viewport',
    delayMs = 250,
    minVisibleMs = 400,
}) => {
    const { t } = useTranslation('common');
    const [visible, setVisible] = useState(false);
    const shownAt = useRef(0);

    useEffect(() => {
        let timer: number | undefined;
        if (open) {
            timer = window.setTimeout(() => {
                shownAt.current = Date.now();
                setVisible(true);
            }, delayMs);
        } else if (visible) {
            const left = Math.max(0, minVisibleMs - (Date.now() - shownAt.current));
            timer = window.setTimeout(() => setVisible(false), left);
        }
        return () => window.clearTimeout(timer);
        // `visible` deliberately omitted: only a change of `open` re-schedules.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, delayMs, minVisibleMs]);

    /* Keep focus out of the page underneath while blocked — Enter on a focused Save would
       otherwise submit a second time straight through the overlay. */
    useEffect(() => {
        if (!visible || scope !== 'viewport') return;
        const active = document.activeElement as HTMLElement | null;
        active?.blur?.();
        const swallow = (event: KeyboardEvent) => {
            event.preventDefault();
            event.stopPropagation();
        };
        window.addEventListener('keydown', swallow, true);
        return () => window.removeEventListener('keydown', swallow, true);
    }, [visible, scope]);

    if (!visible) return null;

    const text = label || t('messages.pleaseWait');
    const overlay = (
        <div
            className={`loading-overlay loading-overlay--${scope}`}
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div className="loading-overlay__card">
                <div className="loader loader-medium">
                    <div className="loader-spinner" />
                </div>
                <span className="loading-overlay__label">{text}</span>
            </div>
        </div>
    );

    return scope === 'viewport' && typeof document !== 'undefined'
        ? createPortal(overlay, document.body)
        : overlay;
};

export default LoadingOverlay;
