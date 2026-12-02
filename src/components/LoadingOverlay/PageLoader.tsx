import React from 'react';
import { useTranslation } from 'react-i18next';
import LoadingOverlay from './LoadingOverlay';

/**
 * What a detail / edit / view page renders while its record loads — the content area held
 * open, with the busy overlay over it.
 *
 * ```tsx
 * if (loading) return <PageLoader />;
 * ```
 *
 * It replaces the hand-rolled `<div className="flex justify-center py-16"><Loader /></div>`
 * that ~60 pages carried. **Lists do not use it**: `TablePrimary loading` draws skeleton rows and
 * keeps the table mounted on a refetch (KP1-I280), which an overlay would undo.
 */
const PageLoader: React.FC<{ label?: string }> = ({ label }) => {
    const { t } = useTranslation('common');
    return (
        <div className="page-loader">
            <LoadingOverlay open scope="section" delayMs={150} label={label || t('messages.loading')} />
        </div>
    );
};

export default PageLoader;
