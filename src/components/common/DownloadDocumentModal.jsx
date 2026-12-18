import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    AlertCircle,
    CheckCircle2,
    Download,
    Eye,
    EyeOff,
    FileText,
    Loader2,
    Lock,
    ShieldCheck,
    X,
} from 'lucide-react';
import { validatePdfPassword } from '../../lib/pdfProtection';
import '../../styles/modals.css';

export default function DownloadDocumentModal({ isOpen, ...props }) {
    return isOpen ? <DownloadDocumentDialog {...props} /> : null;
}

function DownloadDocumentDialog({
    filename = 'document.pdf',
    onClose,
    onDownload,
}) {
    const dialogRef = useRef(null);
    const [mode, setMode] = useState('normal');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (typeof dialog.showModal !== 'function') {
            dialog.setAttribute('open', '');
            return;
        }
        dialog.showModal();
        return () => dialog.close();
    }, []);

    const handleClose = () => {
        if (!isProcessing) onClose();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (isProcessing || successMsg) return;

        if (mode === 'protected') {
            const check = validatePdfPassword(password, confirmPassword);
            if (!check.valid) {
                setError(check.error);
                return;
            }
        }

        setIsProcessing(true);
        try {
            await onDownload({ mode, password: mode === 'protected' ? password : '' });
            setPassword('');
            setConfirmPassword('');
            setShowPassword(false);
            setShowConfirmPassword(false);
            setSuccessMsg(
                mode === 'protected'
                    ? 'Encrypted PDF sent to your browser for download.'
                    : 'Download requested.'
            );
        } catch (err) {
            setPassword('');
            setConfirmPassword('');
            setShowPassword(false);
            setShowConfirmPassword(false);
            setError(err?.message || 'Unable to complete download. No unprotected file was saved.');
        } finally {
            setIsProcessing(false);
        }
    };

    const passwordMismatch = Boolean(confirmPassword) && password !== confirmPassword;

    return createPortal(
        <dialog
            ref={dialogRef}
            className="modal-card pdf-download-modal-card"
            aria-modal="true"
            aria-labelledby="download-doc-modal-title"
            onCancel={(event) => {
                event.preventDefault();
                handleClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) handleClose();
            }}
        >
            <div className="modal-header pdf-download-modal-header">
                <div className="pdf-download-title-wrap">
                    <div className="pdf-download-icon-badge" aria-hidden="true">
                        <FileText size={18} />
                    </div>
                    <div className="pdf-download-title-text">
                        <h2 id="download-doc-modal-title" className="modal-title">Download Document</h2>
                        <p className="pdf-download-filename" title={filename}>{filename}</p>
                    </div>
                </div>
                <button
                    type="button"
                    className="modal-close-btn"
                    aria-label="Close download options"
                    disabled={isProcessing}
                    onClick={handleClose}
                >
                    <X size={16} />
                </button>
            </div>

            <form className="modal-form" onSubmit={handleSubmit} noValidate>
                <div className="pdf-download-body">
                    {!successMsg && (
                        <div className="pdf-download-fields">
                            <div className="pdf-download-options" role="radiogroup" aria-label="Download format options">
                                <label className={`pdf-download-option ${mode === 'normal' ? 'is-selected' : ''}`}>
                                    <input
                                        type="radio"
                                        name="pdf-download-mode"
                                        value="normal"
                                        checked={mode === 'normal'}
                                        disabled={isProcessing}
                                        onChange={() => {
                                            setMode('normal');
                                            setPassword('');
                                            setConfirmPassword('');
                                            setShowPassword(false);
                                            setShowConfirmPassword(false);
                                            setError('');
                                        }}
                                    />
                                    <div className="pdf-download-option-body">
                                        <div className="pdf-download-option-head">
                                            <Download size={15} aria-hidden="true" />
                                            <span>Normal Download</span>
                                        </div>
                                        <p>Download the original document.</p>
                                    </div>
                                </label>

                                <label className={`pdf-download-option ${mode === 'protected' ? 'is-selected' : ''}`}>
                                    <input
                                        type="radio"
                                        name="pdf-download-mode"
                                        value="protected"
                                        checked={mode === 'protected'}
                                        disabled={isProcessing}
                                        onChange={() => {
                                            setMode('protected');
                                            setError('');
                                        }}
                                    />
                                    <div className="pdf-download-option-body">
                                        <div className="pdf-download-option-head">
                                            <Lock size={15} aria-hidden="true" />
                                            <span>Password Protected Download</span>
                                        </div>
                                        <p>Encrypt locally in your browser. Requires this password to open.</p>
                                    </div>
                                </label>
                            </div>

                            {mode === 'protected' && (
                                <div className="pdf-password-panel">
                                    <div className="modal-field">
                                        <label htmlFor="pdf-protect-password" className="modal-label">Set Password *</label>
                                        <div className="pdf-password-input-wrap">
                                            <input
                                                id="pdf-protect-password"
                                                type={showPassword ? 'text' : 'password'}
                                                autoComplete="new-password"
                                                className="modal-input"
                                                placeholder="Enter at least 4 characters"
                                                value={password}
                                                disabled={isProcessing}
                                                onChange={(e) => {
                                                    setPassword(e.target.value);
                                                    if (error) setError('');
                                                }}
                                                required
                                            />
                                            <button
                                                type="button"
                                                disabled={isProcessing}
                                                className="pdf-password-toggle"
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                onClick={() => setShowPassword((prev) => !prev)}
                                            >
                                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="modal-field">
                                        <label htmlFor="pdf-protect-confirm" className="modal-label">Confirm Password *</label>
                                        <div className="pdf-password-input-wrap">
                                            <input
                                                id="pdf-protect-confirm"
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                autoComplete="new-password"
                                                className="modal-input"
                                                placeholder="Re-enter password"
                                                value={confirmPassword}
                                                disabled={isProcessing}
                                                onChange={(e) => {
                                                    setConfirmPassword(e.target.value);
                                                    if (error) setError('');
                                                }}
                                                required
                                            />
                                            <button
                                                type="button"
                                                disabled={isProcessing}
                                                className="pdf-password-toggle"
                                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                            >
                                                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        </div>
                                        {passwordMismatch && (
                                            <span className="pdf-password-hint-error">Passwords do not match.</span>
                                        )}
                                    </div>

                                    <div className="pdf-privacy-notice">
                                        <ShieldCheck size={14} aria-hidden="true" />
                                        <span>Encrypted locally with AES-256. Passwords are never saved or sent to any server.</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {error && (
                        <div className="pdf-download-alert pdf-download-error" role="alert">
                            <AlertCircle size={15} aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="pdf-download-alert pdf-download-success" role="status">
                            <CheckCircle2 size={15} aria-hidden="true" />
                            <span>{successMsg}</span>
                        </div>
                    )}
                </div>
                <div className="modal-footer">
                    {!successMsg && (
                        <button
                            type="button"
                            className="modal-btn-cancel"
                            disabled={isProcessing}
                            onClick={handleClose}
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        type={successMsg ? 'button' : 'submit'}
                        className="modal-btn-submit pdf-download-submit-btn"
                        disabled={isProcessing}
                        onClick={successMsg ? handleClose : undefined}
                    >
                        {successMsg ? 'Done' : isProcessing ? (
                            <>
                                <Loader2 size={15} className="animate-spin" />
                                <span>{mode === 'protected' ? 'Encrypting PDF...' : 'Downloading...'}</span>
                            </>
                        ) : mode === 'protected' ? (
                            <>
                                <Lock size={15} />
                                <span>Secure Download</span>
                            </>
                        ) : (
                            <>
                                <Download size={15} />
                                <span>Download PDF</span>
                            </>
                        )}
                    </button>
                </div>
            </form>
        </dialog>,
        document.body
    );
}
