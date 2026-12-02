import { create } from 'zustand';

/**
 * How many blocking operations are in flight — what `GlobalBusyOverlay` draws.
 *
 * A COUNTER, not a boolean: two saves that overlap (a form save and the file uploads that
 * follow it) must not let the first to finish lift the overlay over the second.
 *
 * Nothing calls `begin` by hand in the normal case — `installBusyOverlay` (utils/busyOverlay)
 * does it for every mutating request on a portal's axios instance. `begin` is exported for the
 * rare blocking job that is not an HTTP call (see `runWithBusyOverlay`).
 */
interface BusyOverlayState {
    count: number;
    /** The label of the most recent operation still running; the overlay's default when absent. */
    label?: string;
    /** Start one operation. Returns its `end`, which is safe to call more than once. */
    begin: (label?: string) => () => void;
}

export const useBusyOverlayStore = create<BusyOverlayState>()((set) => ({
    count: 0,
    label: undefined,
    begin: (label) => {
        set((s) => ({ count: s.count + 1, label: label ?? s.label }));
        let ended = false;
        return () => {
            if (ended) return;
            ended = true;
            set((s) => {
                const count = Math.max(0, s.count - 1);
                return { count, label: count === 0 ? undefined : s.label };
            });
        };
    },
}));

/** Hold the overlay for the life of a promise — for a blocking job that is not an API call. */
export async function runWithBusyOverlay<T>(work: Promise<T> | (() => Promise<T>), label?: string): Promise<T> {
    const end = useBusyOverlayStore.getState().begin(label);
    try {
        return await (typeof work === 'function' ? work() : work);
    } finally {
        end();
    }
}
