import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

/**
 * Renders the official GST e-Invoice IRN metadata & QR code.
 * IMPORTANT: QR code MUST be rendered strictly from the portal's SignedQRCode string.
 */
export default function EinvoiceQrBlock({ irn, ackNo, ackDate, signedQr }) {
  if (!irn && !signedQr) return null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        padding: '0.75rem 1rem',
        border: '1px solid #CBD5E1',
        borderRadius: '8px',
        background: '#F8FAFC',
        marginTop: '0.75rem',
        pageBreakInside: 'avoid'
      }}
    >
      <div style={{ fontSize: '0.75rem', color: '#0F172A', lineHeight: 1.5, minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: '800', fontSize: '0.8rem', color: '#1E3A8A', marginBottom: '2px' }}>
          e-Invoice (IRP) Details
        </div>
        {irn && (
          <div style={{ wordBreak: 'break-all' }}>
            <strong>IRN:</strong> <span style={{ fontFamily: 'monospace' }}>{irn}</span>
          </div>
        )}
        {ackNo && (
          <div>
            <strong>Ack No:</strong> {ackNo}
            {ackDate ? `  |  Ack Date: ${ackDate}` : ''}
          </div>
        )}
      </div>

      {signedQr && (
        <div style={{ flexShrink: 0, background: 'white', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0', textAlign: 'center' }}>
          <QRCodeSVG value={signedQr} size={88} level="M" />
          <div style={{ fontSize: '0.6rem', fontWeight: '700', color: '#475569', marginTop: '2px' }}>
            Signed e-Invoice QR
          </div>
        </div>
      )}
    </div>
  );
}
