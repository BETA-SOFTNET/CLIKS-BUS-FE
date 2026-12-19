import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, SearchX } from 'lucide-react';

const NotFound = () => {
    const navigate = useNavigate();

    return (
        <div style={{
            minHeight: 'calc(100vh - 96px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            background: '#F8FAFC',
            fontFamily: "'Inter', sans-serif",
            boxSizing: 'border-box'
        }}>
            <div style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '24px',
                padding: '2.75rem 2.25rem',
                maxWidth: '460px',
                width: '100%',
                textAlign: 'center',
                boxShadow: '0 14px 35px -10px rgba(6, 78, 59, 0.08)'
            }}>
                <div style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '20px',
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    color: '#1B6B3A',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1.25rem'
                }}>
                    <SearchX size={32} />
                </div>

                <div style={{
                    display: 'inline-block',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '999px',
                    background: '#DCF2E4',
                    color: '#065F46',
                    fontSize: '0.75rem',
                    fontWeight: '850',
                    letterSpacing: '0.06em',
                    marginBottom: '0.75rem'
                }}>
                    ERROR 404
                </div>

                <h1 style={{
                    margin: '0 0 0.6rem 0',
                    fontSize: '1.65rem',
                    fontWeight: '850',
                    color: '#0F172A',
                    letterSpacing: '-0.02em'
                }}>
                    Page Not Found
                </h1>

                <p style={{
                    margin: '0 0 1.75rem 0',
                    fontSize: '0.92rem',
                    color: '#64748B',
                    lineHeight: 1.6
                }}>
                    The page you&apos;re looking for doesn&apos;t exist, was moved, or the link is incorrect.
                </p>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '0.65rem 1.15rem',
                            borderRadius: '12px',
                            border: '1px solid #CBD5E1',
                            background: '#FFFFFF',
                            color: '#334155',
                            fontSize: '0.85rem',
                            fontWeight: '750',
                            cursor: 'pointer'
                        }}
                    >
                        <ArrowLeft size={16} /> Go Back
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '0.65rem 1.25rem',
                            borderRadius: '12px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                            color: '#FFFFFF',
                            fontSize: '0.85rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            boxShadow: '0 6px 14px rgba(27, 107, 58, 0.25)'
                        }}
                    >
                        <Home size={16} /> Back to Dashboard
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
