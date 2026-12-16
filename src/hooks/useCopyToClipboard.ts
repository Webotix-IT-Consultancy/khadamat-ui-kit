import { useCallback, useEffect, useRef, useState } from 'react';

/** How long the "copied" / "failed" state is shown before the control resets. */
export const COPY_FEEDBACK_MS = 1500;

export type CopyState = 'idle' | 'copied' | 'failed';

/**
 * The fallback for a page the async Clipboard API refuses.
 *
 * `navigator.clipboard` exists only in a SECURE context (HTTPS or localhost). A test server
 * reached over plain `http://` has no `navigator.clipboard` at all, so a copy built on it alone
 * silently does nothing there. `execCommand('copy')` is deprecated but still implemented by
 * every browser, and works off a user gesture on an insecure origin — which a click is.
 */
const legacyCopy = (text: string): boolean => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    // Off-screen but still selectable; `display: none` cannot be selected.
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    const previousFocus = document.activeElement as HTMLElement | null;
    area.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    }
    document.body.removeChild(area);
    previousFocus?.focus?.();
    return ok;
};

/** Writes `text` to the clipboard. Resolves `true` on success, never throws. */
export const copyText = async (text: string): Promise<boolean> => {
    if (!text) return false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // A denied permission — try the old route before giving up.
        }
    }
    return legacyCopy(text);
};

/**
 * Copy-to-clipboard with a short-lived state for feedback.
 *
 * ```ts
 * const { copy, state } = useCopyToClipboard();
 * <button onClick={() => copy(code)}>{state === 'copied' ? <Check/> : <Copy/>}</button>
 * ```
 *
 * The state returns to `idle` after `COPY_FEEDBACK_MS`; a second copy restarts the timer.
 */
export const useCopyToClipboard = (feedbackMs: number = COPY_FEEDBACK_MS) => {
    const [state, setState] = useState<CopyState>('idle');
    const timer = useRef<number>();

    useEffect(() => () => window.clearTimeout(timer.current), []);

    const copy = useCallback(
        async (text: string): Promise<boolean> => {
            const ok = await copyText(text);
            setState(ok ? 'copied' : 'failed');
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setState('idle'), feedbackMs);
            return ok;
        },
        [feedbackMs],
    );

    return { copy, state, copied: state === 'copied' };
};
