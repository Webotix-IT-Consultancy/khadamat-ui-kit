import React from 'react';
import LoadingOverlay from './LoadingOverlay';
import { useBusyOverlayStore } from '../../store/useBusyOverlayStore';

/**
 * The ONE viewport overlay for "a submit is in flight". Mount it once per portal (both
 * `DashboardLayout`s do); it shows whenever `useBusyOverlayStore` counts a running operation,
 * which `installBusyOverlay` feeds from every mutating API request.
 */
const GlobalBusyOverlay: React.FC = () => {
    const busy = useBusyOverlayStore((s) => s.count > 0);
    const label = useBusyOverlayStore((s) => s.label);
    return <LoadingOverlay open={busy} label={label} />;
};

export default GlobalBusyOverlay;
