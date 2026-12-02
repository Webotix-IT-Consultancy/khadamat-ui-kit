import { useBusyOverlayStore } from '../store/useBusyOverlayStore';

/**
 * Raise the busy overlay for every SUBMIT a portal makes — automatically, from its axios
 * instance, so no screen has to remember to.
 *
 * ```ts
 * export const adminApi = axios.create({ … });
 * installBusyOverlay(adminApi);          // FIRST, before the refresh / error interceptors
 * ```
 *
 * - **Mutating methods only** — POST, PUT, PATCH, DELETE. A GET never blocks: lists have their
 *   own skeleton (KP1-I280), dropdowns their own spinner, and polling must stay invisible.
 * - **Opt out per request** with `{ busyOverlay: false }` in the axios config, or per URL with
 *   `exclude`. Built-in exclusions: sign-in (`/auth/`, `/customer-auth/` — the form has its own
 *   spinner and no layout is mounted yet) and notifications (marking read is background work).
 * - **Install it FIRST.** Response interceptors run in registration order; the portals' own
 *   handler turns the AxiosError into an `ApiError`, which no longer carries the request config,
 *   so a handler registered after it could not tell WHICH request ended. Each attempt gets its
 *   own token, so the 401 → refresh → replay path opens a fresh one for the replay.
 * - It has no axios import: ui-kit does not depend on axios, so the instance is typed by shape.
 */
type AnyConfig = { method?: string; url?: string; busyOverlay?: boolean; [key: string]: unknown };

interface Interceptable {
    interceptors: {
        request: { use: (onFulfilled: (config: any) => any) => number };
        response: { use: (onFulfilled: (res: any) => any, onRejected: (err: any) => any) => number };
    };
}

const MUTATING = new Set(['post', 'put', 'patch', 'delete']);
const DEFAULT_EXCLUDE: RegExp[] = [/\/auth\//, /\/customer-auth\//, /\/notifications(\/|$|\?)/];
const TOKEN = '__busyOverlayEnd';

export interface BusyOverlayOptions {
    /** URL patterns that never raise the overlay, on top of the built-in ones. */
    exclude?: RegExp[];
}

export function installBusyOverlay(api: Interceptable, options: BusyOverlayOptions = {}): void {
    const exclude = [...DEFAULT_EXCLUDE, ...(options.exclude ?? [])];

    const wants = (config: AnyConfig | undefined): boolean => {
        if (!config || config.busyOverlay === false) return false;
        if (!MUTATING.has(String(config.method ?? 'get').toLowerCase())) return false;
        const url = String(config.url ?? '');
        return !exclude.some((re) => re.test(url));
    };

    const finish = (config: AnyConfig | undefined) => {
        const end = config?.[TOKEN];
        if (typeof end === 'function') {
            end();
            delete config![TOKEN];
        }
    };

    api.interceptors.request.use((config: AnyConfig) => {
        if (wants(config)) {
            finish(config); // a replayed config: close the previous attempt's token first
            config[TOKEN] = useBusyOverlayStore.getState().begin();
        }
        return config;
    });

    api.interceptors.response.use(
        (res: { config?: AnyConfig }) => {
            finish(res?.config);
            return res;
        },
        (err: { config?: AnyConfig }) => {
            finish(err?.config);
            return Promise.reject(err);
        },
    );
}
