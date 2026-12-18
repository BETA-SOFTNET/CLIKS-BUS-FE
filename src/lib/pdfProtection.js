/**
 * Client-side AES-256 PDF Password Protection & Secure Download Utilities.
 *
 * Uses @pdfsmaller/pdf-encrypt (Web Crypto API, PDF 2.0 AES-256 V=5 R=6)
 * so original PDF content, fonts, and layout are preserved locally in the browser
 * without sending sensitive documents or passwords over the network.
 */

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
const MAX_AES256_PASSWORD_BYTES = 127;

/**
 * Determine whether a file path, URL, filename, or MIME type represents a PDF document.
 */
export function isPdfDocument(urlOrName = '', mimeType = '') {
    const type = String(mimeType || '').toLowerCase();
    if (['pdf', 'application/pdf'].includes(type.split(';')[0].trim())) return true;
    const raw = String(urlOrName || '').trim();
    if (!raw) return false;
    if (/^data:application\/pdf/i.test(raw)) return true;
    return /\.pdf([?#].*)?$/i.test(raw);
}

/**
 * Ensure filename ends with .pdf while keeping the original name intact.
 */
export function ensurePdfFilename(filename = 'document.pdf', fallback = 'document.pdf') {
    const cleaned = String(filename || '').trim() || fallback;
    const baseName = cleaned.includes('/')
        ? cleaned.split(/[?#]/)[0].split('/').pop() || fallback
        : cleaned;
    if (/\.pdf$/i.test(baseName)) {
        return baseName;
    }
    return `${baseName}.pdf`;
}

/**
 * Validate user password & confirmation input for AES-256 PDF encryption.
 */
export function validatePdfPassword(password, confirmPassword) {
    if (!password || !String(password).trim()) {
        return { valid: false, error: 'Please enter a password.' };
    }
    if (String(password).length < 4) {
        return { valid: false, error: 'Password must be at least 4 characters long.' };
    }
    const byteLength = typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(String(password)).length
        : String(password).length;
    if (byteLength > MAX_AES256_PASSWORD_BYTES) {
        return { valid: false, error: 'Password exceeds the 127-byte PDF limit.' };
    }
    if (String(password) !== String(confirmPassword || '')) {
        return { valid: false, error: 'Passwords do not match.' };
    }
    return { valid: true, error: '' };
}

function asUint8Array(value) {
    if (!value) return null;
    if (value instanceof Uint8Array) return value;
    if (ArrayBuffer.isView(value)) {
        return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    }
    if (value instanceof ArrayBuffer || Object.prototype.toString.call(value) === '[object ArrayBuffer]') {
        return new Uint8Array(value);
    }
    return null;
}

/**
 * Verify that binary data starts with the PDF header "%PDF-".
 */
export function hasPdfHeader(bytes) {
    const u8 = asUint8Array(bytes);
    if (!u8 || u8.length < PDF_MAGIC.length) {
        return false;
    }
    // Some producers prepend whitespace or BOM before %PDF-
    const searchLimit = Math.min(u8.length - PDF_MAGIC.length, 64);
    for (let offset = 0; offset <= searchLimit; offset += 1) {
        let matched = true;
        for (let i = 0; i < PDF_MAGIC.length; i += 1) {
            if (u8[offset + i] !== PDF_MAGIC[i]) {
                matched = false;
                break;
            }
        }
        if (matched) return true;
    }
    return false;
}

function generateRandomOwnerPassword() {
    const bytes = new Uint8Array(24);
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
        globalThis.crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    throw new Error('Secure cryptographic random generator is unavailable in this environment.');
}

/**
 * Encrypt raw PDF bytes with AES-256 password protection.
 * Never falls back to returning unencrypted bytes on failure.
 */
export async function encryptPdfBytes(inputBytes, userPassword) {
    const bytes = asUint8Array(inputBytes);

    if (!bytes || !hasPdfHeader(bytes)) {
        throw new Error('The source file is not a valid PDF document and could not be encrypted.');
    }

    const validation = validatePdfPassword(userPassword, userPassword);
    if (!validation.valid) throw new Error(validation.error);

    if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
        throw new Error('AES-256 encryption requires a secure browser context (HTTPS or localhost with Web Crypto API).');
    }

    const { encryptPDF, AlreadyEncryptedError, PasswordEncodingError } = await import('@pdfsmaller/pdf-encrypt');

    try {
        const encrypted = await encryptPDF(bytes, String(userPassword), {
            algorithm: 'AES-256',
            ownerPassword: generateRandomOwnerPassword(),
            allowPrinting: true,
            allowHighQualityPrint: true,
            allowCopying: true,
            allowModifying: true,
            allowAnnotating: true,
            allowFillingForms: true,
            allowExtraction: true,
            allowAssembly: true,
        });
        if (!(encrypted instanceof Uint8Array) || !hasPdfHeader(encrypted)) {
            throw new Error('PDF encryption produced invalid output.');
        }
        return encrypted;
    } catch (err) {
        if (err instanceof AlreadyEncryptedError || err?.code === 'ALREADY_ENCRYPTED') {
            throw new Error('This PDF is already password protected or encrypted.');
        }
        if (err instanceof PasswordEncodingError || err?.name === 'PasswordEncodingError') {
            throw new Error('Password contains unsupported characters. Please try another password.');
        }
        throw new Error('Unable to encrypt this PDF. No file was downloaded.');
    }
}

/**
 * Resolve PDF bytes from a Uint8Array, ArrayBuffer, Blob, data/blob URL, HTTP URL,
 * or async getter function.
 */
export async function resolvePdfBytes(source) {
    let resolved = typeof source === 'function' ? await source() : source;

    if (typeof resolved === 'string' && resolved.trim()) {
        let response;
        try {
            response = await fetch(resolved, { signal: AbortSignal.timeout(30_000) });
        } catch {
            throw new Error('The browser could not read this PDF from its source. No file was downloaded.');
        }
        if (!response.ok) {
            throw new Error(`Unable to fetch PDF from server (HTTP ${response.status}).`);
        }
        resolved = await response.blob();
    }

    const isBlob = typeof resolved?.arrayBuffer === 'function';
    const bytes = isBlob ? new Uint8Array(await resolved.arrayBuffer()) : asUint8Array(resolved);
    if (hasPdfHeader(bytes)) return bytes;

    if (isBlob && String(resolved.type || '').toLowerCase().includes('text/html')) {
        throw new Error('This source returned an HTML preview rather than a PDF file. Password protection requires a PDF file.');
    }
    throw new Error('The source did not provide a valid PDF. No file was downloaded.');
}

/**
 * Trigger a browser file download from raw PDF bytes or a Blob.
 */
export function triggerPdfBlobDownload(bytesOrBlob, filename = 'document.pdf') {
    const safeName = ensurePdfFilename(filename);
    const blob = typeof Blob !== 'undefined' && bytesOrBlob instanceof Blob
        ? bytesOrBlob
        : new Blob([bytesOrBlob], { type: 'application/pdf' });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // ignore revoke errors
        }
    }, 1000);
}

/**
 * Replay a normal file link with its original download name and target.
 */
export function triggerUrlFileDownload(url, filename = 'document.pdf', target) {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    if (target) link.target = target;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
