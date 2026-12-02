/**
 * How much of a reason a HOVER shows — a preview, not the record.
 *
 * A tooltip long enough to need scrolling is a worse popup rather than a better hint, so the
 * text is cut on a word boundary (never mid-word) and ends with an ellipsis. Shared by both
 * portals so a rejection, a bounce or an ERP refusal is shortened the same way everywhere.
 */
export const REASON_PREVIEW_LIMIT = 140;

export const reasonPreview = (text?: string | null, limit = REASON_PREVIEW_LIMIT): string => {
    const value = (text ?? '').trim();
    if (value.length <= limit) return value;
    const cut = value.slice(0, limit);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
};
