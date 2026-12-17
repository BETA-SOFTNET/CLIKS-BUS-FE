import React from 'react';
import { FileText, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function TermsAndConditions() {
    const navigate = useNavigate();

    return (
        <div style={{ minHeight: '100vh', background: '#F8FAFC', padding: '2.5rem 1.25rem', fontFamily: "'Inter', sans-serif", color: '#1E293B' }}>
            <div style={{ maxWidth: '880px', margin: '0 auto', background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.05)' }}>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', padding: '0.45rem 0.85rem', fontSize: '0.82rem', fontWeight: '700', color: '#475569', cursor: 'pointer', marginBottom: '1.5rem' }}
                >
                    <ArrowLeft size={15} /> Back
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
                    <FileText size={28} color="#1B6B3A" />
                    <h1 style={{ fontSize: '1.85rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Terms &amp; Conditions</h1>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '2rem' }}>
                    Last Updated: December 2026 &bull; <strong>Cliks Business</strong> by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore)
                </p>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>1. Acceptance of Terms</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        By accessing or using <strong>Cliks Business</strong>, operated by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore), you agree to be bound by these Terms &amp; Conditions. If you do not agree, please discontinue use of the platform.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>2. Account &amp; Eligibility</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You are responsible for maintaining the confidentiality of your BNXMail / B2Auth login credentials, Sub-IDs, and role permissions, as well as all activities conducted under your organization account.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>3. Subscriptions, Billing &amp; Add-Ons</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        Subscription plans (Starter, Micro, Standard, Growth, Elite) and optional add-ons are billed monthly or annually as selected. Plan quotas (such as invoices, purchase bills, E-Invoicing, E-Way Bills, and storage) apply according to your active tier. Payments are processed securely through Cashfree Payments.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>4. Acceptable Use &amp; Compliance</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You agree to use Cliks Business solely for lawful business accounting, invoicing, GST filing, inventory, HR/payroll, and payment operations. You are responsible for the accuracy of tax, GSTIN, and financial records submitted through the platform.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>5. Intellectual Property</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        All software, trademarks, UI designs, and branding of Cliks Business remain the exclusive property of <strong>BETA Softnet Pvt. Ltd.</strong> Your business data remains your own property.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>6. Limitation of Liability</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        To the maximum extent permitted by law, BETA Softnet Pvt. Ltd. shall not be liable for indirect, incidental, or consequential damages arising from service interruptions, third-party portal downtime (such as GST/NIC), or user-entered data errors.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>7. Governing Law</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        These Terms &amp; Conditions are governed by the laws of India, with jurisdiction in Tiruvallur / Vellore, Tamil Nadu.
                    </p>
                </section>

                <section>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>8. Contact</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        For questions regarding these Terms, contact <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore) via Help &amp; Support in your dashboard.
                    </p>
                </section>
            </div>
        </div>
    );
}
