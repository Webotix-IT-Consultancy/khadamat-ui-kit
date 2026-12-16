import React from 'react';
import { Check, Copy, X as XIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { useOptionalToast } from '../../context/ToastContext';
import { stripBidiMarks } from '../../utils/bidi';
import './CopyButton.css';

export interface CopyButtonProps {
    /** The exact text placed on the clipboard. Blank renders nothing. */
    value?: string | number | null;
    /**
     * What is being copied, for the accessible name — "Copy Contract No.". Omitted, the button
     * is called plain "Copy".
     */
    label?: string;
    /** Icon size in px. */
    size?: number;
    /** Layout only — margins, visibility hooks. Never colour. */
    className?: string;
}

/**
 * The ONE copy-to-clipboard control, both portals.
 *
 * - **Feedback is the icon itself** (Copy → Check for 1.5 s, announced politely). A success
 *   toast after every copy would be noise on a list, and a toast cannot reach a map popup.
 * - **A failure is a toast** where one is available, else the icon shows ✕ — the value is
 *   still on screen to copy by hand.
 * - **The click stops here.** A row, a card or a map popup under the button must not also act.
 * - **The copied text is the CANONICAL value**: bidi marks stripped and trimmed, so what lands
 *   on the clipboard is what the API stores, never the zero-width plumbing of KP1-I200.
 */
const CopyButton: React.FC<CopyButtonProps> = ({ value, label, size = 14, className }) => {
    const { t } = useTranslation('common');
    const toast = useOptionalToast();
    const { copy, state } = useCopyToClipboard();

    const text = value === null || value === undefined ? '' : stripBidiMarks(String(value)).trim();
    // `-` / `--` are the placeholders screens draw for an absent value — nothing to copy.
    if (!text || /^-+$/.test(text)) return null;

    const name =
        state === 'copied'
            ? t('copy.copied')
            : label
              ? t('copy.copyThis', { label })
              : t('copy.copy');

    const handleClick = async (event: React.MouseEvent) => {
        event.stopPropagation();
        event.preventDefault();
        const ok = await copy(text);
        if (!ok) toast?.showToast(t('copy.failed'), 'error');
    };

    return (
        <button
            type="button"
            className={`copy-button${state === 'copied' ? ' copy-button--copied' : ''}${
                className ? ` ${className}` : ''
            }`}
            onClick={handleClick}
            // A mousedown inside a disabled field / a row must not steal focus or start a drag.
            onMouseDown={(event) => event.stopPropagation()}
            title={name}
            aria-label={name}
        >
            {state === 'copied' ? (
                <Check size={size} aria-hidden="true" />
            ) : state === 'failed' && !toast ? (
                <XIcon size={size} aria-hidden="true" />
            ) : (
                <Copy size={size} aria-hidden="true" />
            )}
            <span className="copy-button-live" aria-live="polite">
                {state === 'copied' ? t('copy.copied') : ''}
            </span>
        </button>
    );
};

export default CopyButton;
