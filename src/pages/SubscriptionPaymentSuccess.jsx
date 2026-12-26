import React, { useEffect, useState } from 'react';
import { CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCurrency } from '../context';

const SubscriptionPaymentSuccess = () => {
    const { formatCurrency } = useCurrency();
    const [secondsLeft, setSecondsLeft] = useState(3);
    const [summary] = useState(() => {
        try {
            const raw = sessionStorage.getItem('cliks_payment_success');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    useEffect(() => {
        const interval = setInterval(() => {
            setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
        }, 1000);

        const timeout = setTimeout(() => {
            try {
                sessionStorage.removeItem('cliks_payment_success');
            } catch {}
            window.location.href = '/dashboard';
        }, 3000);

        return () => {
            clearInterval(interval);
            clearTimeout(timeout);
        };
    }, []);

    const handleGoNow = () => {
        try {
            sessionStorage.removeItem('cliks_payment_success');
        } catch {}
        window.location.href = '/dashboard';
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'linear-gradient(135deg, #ECFDF5 0%, #F8FAFC 50%, #F0FDF4 100%)',
            fontFamily: "'Inter', sans-serif"
        }}>
            <div style={{
                width: '100%',
                maxWidth: '480px',
                background: '#FFFFFF',
                borderRadius: '28px',
                padding: '2.5rem 2rem',
                border: '1px solid #D1FAE5',
                boxShadow: '0 24px 50px -12px rgba(6, 78, 59, 0.16)',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1.1rem'
            }}>
                <div style={{
                    width: '76px',
                    height: '76px',
                    borderRadius: '24px',
                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 12px 24px rgba(16, 185, 129, 0.3)'
                }}>
                    <CheckCircle2 size={42} />
                </div>

                <div>
                    <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '0.72rem',
                        fontWeight: '800',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        padding: '4px 12px',
                        borderRadius: '999px',
                        background: '#DCFCE7',
                        color: '#166534',
                        marginBottom: '0.6rem'
                    }}>
                        <ShieldCheck size={13} /> Payment Verified
                    </span>
                    <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: '900', color: '#064E3B' }}>
                        Payment Successful!
                    </h1>
                    <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.9rem', color: '#475569', fontWeight: '500' }}>
                        Your subscription has been activated and your workspace is ready.
                    </p>
                </div>

                {summary && (
                    <div style={{
                        width: '100%',
                        background: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: '16px',
                        padding: '1rem 1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem',
                        fontSize: '0.84rem',
                        textAlign: 'left'
                    }}>
                        {summary.planName && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontWeight: '700' }}>
                                <span>Activated Plan</span>
                                <span style={{ color: '#064E3B', fontWeight: '850' }}>{summary.planName}</span>
                            </div>
                        )}
                        {summary.amountPaid !== undefined && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontWeight: '700' }}>
                                <span>Amount Paid</span>
                                <span style={{ color: '#059669', fontWeight: '850' }}>{formatCurrency(summary.amountPaid)}</span>
                            </div>
                        )}
                        {summary.orderId && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.78rem', fontWeight: '600' }}>
                                <span>Order Reference</span>
                                <span>{summary.orderId}</span>
                            </div>
                        )}
                    </div>
                )}

                <div style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: '12px',
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    color: '#065F46',
                    fontSize: '0.84rem',
                    fontWeight: '750'
                }}>
                    Redirecting to Dashboard in {secondsLeft} second{secondsLeft === 1 ? '' : 's'}...
                </div>

                <button
                    type="button"
                    onClick={handleGoNow}
                    style={{
                        width: '100%',
                        padding: '0.85rem 1.25rem',
                        borderRadius: '14px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                        color: '#FFFFFF',
                        fontWeight: '850',
                        fontSize: '0.92rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        boxShadow: '0 8px 20px rgba(5, 150, 105, 0.25)'
                    }}
                >
                    <span>Go to Dashboard Now</span>
                    <ArrowRight size={17} />
                </button>
            </div>
        </div>
    );
};

export default SubscriptionPaymentSuccess;
