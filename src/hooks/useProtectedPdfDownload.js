import { useCallback, useState } from 'react';
import {
    encryptPdfBytes,
    ensurePdfFilename,
    resolvePdfBytes,
    triggerPdfBlobDownload,
    triggerUrlFileDownload,
} from '../lib/pdfProtection';

/**
 * Shared React hook connecting any existing PDF download button to the
 * reusable DownloadDocumentModal.
 */
export function useProtectedPdfDownload() {
    const [pendingRequest, setPendingRequest] = useState(null);

    const requestPdfDownload = useCallback((requestConfig) => {
        if (!requestConfig) return;
        setPendingRequest({
            filename: ensurePdfFilename(requestConfig.filename || 'document.pdf'),
            source: requestConfig.source,
            onNormalDownload: requestConfig.onNormalDownload || null,
        });
    }, []);

    const closeModal = useCallback(() => {
        setPendingRequest(null);
    }, []);

    const executeDownload = useCallback(async ({ mode, password }) => {
        if (!pendingRequest) return;

        if (mode === 'normal') {
            if (typeof pendingRequest.onNormalDownload === 'function') {
                await pendingRequest.onNormalDownload();
            } else if (typeof pendingRequest.source === 'string') {
                triggerUrlFileDownload(pendingRequest.source, pendingRequest.filename);
            } else {
                const bytes = await resolvePdfBytes(pendingRequest.source);
                triggerPdfBlobDownload(bytes, pendingRequest.filename);
            }
            return;
        }

        // Password Protected Download: resolve binary PDF -> encrypt AES-256 -> download
        const pdfBytes = await resolvePdfBytes(pendingRequest.source);
        const encryptedBytes = await encryptPdfBytes(pdfBytes, password);
        triggerPdfBlobDownload(encryptedBytes, pendingRequest.filename);
    }, [pendingRequest]);

    return {
        requestPdfDownload,
        downloadModalProps: {
            isOpen: Boolean(pendingRequest),
            filename: pendingRequest?.filename || 'document.pdf',
            onClose: closeModal,
            onDownload: executeDownload,
        },
    };
}

export default useProtectedPdfDownload;
