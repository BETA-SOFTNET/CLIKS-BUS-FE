import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function ReferralCodeButton({ code, showCode = false }) {
    const [message, setMessage] = useState('');
    const timer = useRef();
    useEffect(() => () => clearTimeout(timer.current), []);

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(code);
            setMessage('Copied!');
        } catch {
            setMessage('Copy failed');
        }
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setMessage(''), 2000);
    }

    return (
        <button type="button" disabled={!code} onClick={copyCode} aria-label="Copy Code" title="Copy Code"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem', border: 0, cursor: 'pointer',
                background: '#F1F5F9', color: showCode ? '#334155' : '#1B6B3A', padding: '.4rem .68rem',
                borderRadius: '8px', fontSize: '.72rem', fontWeight: 800 }}>
            {showCode && <span>Code: {code}</span>}
            {message === 'Copied!' ? <Check size={14}/> : <Copy size={14}/>}
            <span aria-live="polite">{message || (!showCode && 'Copy Code')}</span>
        </button>
    );
}
