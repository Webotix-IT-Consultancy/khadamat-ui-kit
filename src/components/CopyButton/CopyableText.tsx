import React from 'react';
import CopyButton from './CopyButton';
import './CopyButton.css';

export interface CopyableTextProps {
    /** The value copied. */
    value?: string | number | null;
    /** What is drawn; defaults to `value`. */
    children?: React.ReactNode;
    /** What is being copied, for the button's accessible name ("Contract No."). */
    label?: string;
    size?: number;
    className?: string;
}

/**
 * An identifier followed by its copy button — for a reference shown OUTSIDE a table cell or a
 * `DetailField` (a card, a page header, a popup). In a table use `copyable` on the column; in a
 * field use `DetailField copyable`.
 */
const CopyableText: React.FC<CopyableTextProps> = ({ value, children, label, size, className }) => (
    <span className={`copyable-text${className ? ` ${className}` : ''}`}>
        <span>{children ?? value}</span>
        <CopyButton value={value} label={label} size={size} />
    </span>
);

export default CopyableText;
