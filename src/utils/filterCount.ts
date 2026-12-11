/**
 * How many filters a list currently has APPLIED — the number on the Filter button's badge.
 *
 * The count is computed by the PAGE, from its applied filter state, not by `FilterPanel`: the
 * panel is mounted only while it is open, and the badge has to be right while it is closed.
 * Each portal's `XFilters.tsx` wrapper exports the pure `toPanelValues(filters)` it already
 * feeds the panel as `initialValues`, and the page counts THAT — so the badge and the panel's
 * highlighted fields read one set of values and cannot disagree.
 *
 * Rules:
 * - **Blank and `'all'` are "not set".** Screens disagree on the "All" sentinel (most use `''`,
 *   contracts uses `'all'`), so both are treated as no filter.
 * - **A From/To date range is ONE filter**, whichever side is set (`ranges`, default
 *   `fromDate`/`toDate` — the panel's own keys).
 * - **`exclude` drops the keys a TAB row also drives** (contract status/type, …): the tab
 *   already shows that selection, so counting it again would double-report. The panel still
 *   highlights those fields — they are applied.
 */
export interface CountFiltersOptions {
    /** Keys that never count — tab-driven dimensions, the search box, paging. */
    exclude?: string[];
    /** Pairs that count once between them. Default: `[['fromDate', 'toDate']]`. */
    ranges?: Array<[string, string]>;
}

const DEFAULT_RANGES: Array<[string, string]> = [['fromDate', 'toDate']];

/** Whether one filter value is actually narrowing the list. */
export const isFilterValueSet = (value: unknown): boolean => {
    if (value == null) return false;
    if (Array.isArray(value)) return value.some(isFilterValueSet);
    const text = String(value).trim();
    return text !== '' && text.toLowerCase() !== 'all';
};

export function countAppliedFilters(
    values: Record<string, unknown> | null | undefined,
    { exclude = [], ranges = DEFAULT_RANGES }: CountFiltersOptions = {},
): number {
    if (!values) return 0;
    const skip = new Set(exclude);
    const inRange = new Set(ranges.flat());

    let count = 0;
    for (const [from, to] of ranges) {
        if (skip.has(from) && skip.has(to)) continue;
        if (isFilterValueSet(values[from]) || isFilterValueSet(values[to])) count += 1;
    }
    for (const [key, value] of Object.entries(values)) {
        if (skip.has(key) || inRange.has(key)) continue;
        if (isFilterValueSet(value)) count += 1;
    }
    return count;
}
