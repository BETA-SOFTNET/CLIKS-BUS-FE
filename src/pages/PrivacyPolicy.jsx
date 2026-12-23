import React from 'react';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PrivacyPolicy() {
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
                    <ShieldCheck size={28} color="#1B6B3A" />
                    <h1 style={{ fontSize: '1.85rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Privacy Policy</h1>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '2rem' }}>
                    Last Updated: December 2026 &bull; <strong>Cliks Business</strong> by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore)
                </p>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>1. Introduction</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        <strong>BETA Softnet Pvt. Ltd.</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;), operating from Tiruvallur and Vellore, respects your privacy and is committed to protecting the business, financial, and personal data you entrust to <strong>Cliks Business</strong>. This Privacy Policy explains how we collect, use, store, and safeguard your information when you use our web and mobile applications.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>2. Information We Collect</h2>
                    <ul style={{ fontSize: '0.92rem', lineHeight: 1.75, color: '#334155', paddingLeft: '1.25rem' }}>
                        <li><strong>Account &amp; Identity Data</strong>: Name, email address, BNXMail ID, phone number, GSTIN, PAN, and business profile details.</li>
                        <li><strong>Financial &amp; Operational Records</strong>: Sales invoices, purchase bills, POS transactions, inventory/warehouse stock, HR/payroll records, banking/ledger entries, and uploaded supporting documents.</li>
                        <li><strong>Customer &amp; Supplier Data</strong>: Contact details, GSTINs, and transaction histories you record for your business operations.</li>
                        <li><strong>Technical &amp; Usage Data</strong>: Device type, browser, IP address, session tokens, and audit logs required for secure authentication and multi-branch sync.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>3. How We Use Your Information</h2>
                    <ul style={{ fontSize: '0.92rem', lineHeight: 1.75, color: '#334155', paddingLeft: '1.25rem' }}>
                        <li>Provide accounting, invoicing, POS billing, GST compliance (E-Invoicing &amp; E-Way Bills), inventory, HR/payroll, and payment tracking services.</li>
                        <li>Process subscription payments, renewals, and add-on quotas.</li>
                        <li>Maintain security, prevent unauthorized access, and troubleshoot technical issues.</li>
                        <li>We <strong>never sell</strong> your business, customer, or financial data to third parties.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>4. Third-Party Services, Payment Gateway &amp; Billing</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155', marginBottom: '0.5rem' }}>
                        To deliver core features, Cliks Business integrates with trusted third-party providers including <strong>BNXMail / B2Auth</strong> (for Single Sign-On), <strong>Cashfree Payments</strong> (for subscription and payment processing), authorized <strong>GST/NIC portals</strong> (for E-Invoicing and E-Way Bills), and encrypted cloud object storage. Each provider processes data strictly as needed to perform its service.
                    </p>
                    <ul style={{ paddingLeft: '1.25rem', fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        <li><strong>Payment Gateway Security:</strong> All subscription and add-on payments are processed securely through Cashfree Payments under PCI-DSS compliant standards. Cliks Business does <strong>not</strong> store your full debit/credit card numbers, CVV, UPI PINs, or net-banking credentials on our servers; we only retain transaction reference IDs, payment status, and GST billing records.</li>
                        <li><strong>Non-Refundable Payments:</strong> All subscription, renewal, and add-on amounts processed through the payment gateway are final and <strong>strictly non-refundable</strong> once the payment is completed.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>5. Cookies &amp; Local Storage</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We use essential browser storage (`localStorage` and session tokens) to keep you signed in, remember your active branch, and preserve your workspace preferences.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>6. Data Retention &amp; Security</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We retain your business and accounting records for as long as your account is active or as required by applicable tax and statutory laws. All communications are encrypted in transit (HTTPS/TLS), and uploaded documents and media are stored securely in encrypted cloud storage with role-based access controls.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>7. Your Rights</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You may access, export (CSV/PDF/JSON), update, or request deletion of your account data at any time through your account settings or by contacting our support team.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>8. Changes to This Policy</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We may update this Privacy Policy periodically to reflect product or regulatory changes. Any updates will be posted on this page with an updated revision date.
                    </p>
                </section>

                <section>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>9. Contact Us</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        For privacy inquiries, compliance questions, or data requests, please contact <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore) through the Help &amp; Support section in your dashboard.
                    </p>
                </section>
            </div>
        </div>
    );
}
