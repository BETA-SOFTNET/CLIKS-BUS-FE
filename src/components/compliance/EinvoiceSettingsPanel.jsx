import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Plus,
  Trash2,
  HelpCircle,
  KeyRound,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import { complianceService } from '../../services';

const TURNOVER_BANDS = [
  { value: 'unknown', label: '-- Select Annual Turnover Band --' },
  { value: 'under_5cr', label: 'Below ₹5 Crore (Voluntary / Exempt from mandate)' },
  { value: '5cr_to_10cr', label: '₹5 Crore to ₹10 Crore (e-Invoicing Mandatory)' },
  { value: '10cr_and_above', label: '₹10 Crore & Above (30-Day IRP Reporting Limit Applies)' }
];

const EXEMPT_CLASS_OPTIONS = [
  { value: '', label: 'None (Standard Taxable Business)' },
  { value: 'SEZ_UNIT', label: 'SEZ Unit (Exempt from e-Invoicing)' },
  { value: 'BANKING_INSURANCE_NBFC', label: 'Banking / Insurance / NBFC' },
  { value: 'GTA', label: 'Goods Transport Agency (GTA)' },
  { value: 'PASSENGER_TRANSPORT', label: 'Passenger Transportation Service' },
  { value: 'CINEMA_EXHIBITION', label: 'Multiplex Cinema Exhibition' },
  { value: 'GOVT_DEPT_LOCAL_AUTH', label: 'Government Department / Local Authority' },
  { value: 'OTHER_EXEMPT', label: 'Other Notified Exempt Class' }
];

const EMPTY_FORM = {
  gstin: '',
  einvoice_enabled: false,
  ewaybill_enabled: false,
  legal_name: '',
  trade_name: '',
  address1: '',
  address2: '',
  location: '',
  pincode: '',
  generate_from_date: '',
  turnover_band: 'unknown',
  taxpayer_type: 'REG',
  is_exempt_entity: false,
  exempt_reason: '',
  einvoice_api_username: '',
  einvoice_api_password: '',
  ewaybill_api_username: '',
  ewaybill_api_password: ''
};

export default function EinvoiceSettingsPanel({ defaultGstin = '' }) {
  const queryClient = useQueryClient();
  const [environment, setEnvironment] = useState('');
  const [selectedGstin, setSelectedGstin] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);
  const [isFetchingGstin, setIsFetchingGstin] = useState(false);
  const [fetchCountOverride, setFetchCountOverride] = useState(null);
  const lastFetchedGstinRef = React.useRef('');

  const { data, isLoading } = useQuery({
    queryKey: ['einvoice-settings', environment || 'auto'],
    queryFn: () => complianceService.getEinvoiceSettings(environment || undefined),
    staleTime: 60 * 1000
  });

  const activeEnv = environment || data?.environment || '';
  const fetchLimit = data?.gstin_fetch_limit ?? 2;
  const fetchCount = fetchCountOverride !== null ? fetchCountOverride : (data?.gstin_fetch_count ?? 0);
  const isFetchLimitReached = fetchCount >= fetchLimit;

  const handleFetchGstinDetails = async (gstinInput) => {
    const clean = String(gstinInput || form.gstin || '').trim().toUpperCase();
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean)) {
      setStatusFeedback({ type: 'error', message: 'Please enter a valid 15-character GSTIN before fetching.' });
      return;
    }
    if (isFetchLimitReached) {
      setStatusFeedback({ type: 'error', message: `GSTIN fetch limit reached (${fetchLimit}/${fetchLimit} used). 3rd fetch is not allowed.` });
      return;
    }
    setStatusFeedback(null);
    setIsFetchingGstin(true);
    try {
      const details = await complianceService.verifyGstin(clean, activeEnv);
      lastFetchedGstinRef.current = `${activeEnv}:${clean}`;
      if (typeof details?.fetchCount === 'number') {
        setFetchCountOverride(details.fetchCount);
      } else {
        setFetchCountOverride((prev) => (prev !== null ? prev + 1 : fetchCount + 1));
      }
      setForm((prev) => ({
        ...prev,
        gstin: clean,
        legal_name: details.legalName || prev.legal_name,
        trade_name: details.tradeName || prev.trade_name,
        address1: details.address || prev.address1,
        location: details.city || prev.location,
        pincode: details.pincode ? String(details.pincode).replace(/\D/g, '').slice(0, 6) : prev.pincode,
        taxpayer_type: details.registrationType || prev.taxpayer_type
      }));
    } catch (err) {
      if (err?.response?.status === 429) {
        setFetchCountOverride(fetchLimit);
      }
      const msg = err?.response?.data?.error?.message || err?.response?.data?.message || err.message;
      setStatusFeedback({ type: 'error', message: `GSTIN lookup failed: ${msg}` });
    } finally {
      setIsFetchingGstin(false);
    }
  };

  const savedList = data?.settings || [];
  const prefill = data?.prefill || {};
  const branchGstins = data?.branch_gstins || [];

  useEffect(() => {
    if (!data) return;
    if (selectedGstin && savedList.some((s) => s.gstin === selectedGstin)) {
      const match = savedList.find((s) => s.gstin === selectedGstin);
      hydrateFormFromSaved(match);
      return;
    }
    if (savedList.length > 0 && !selectedGstin) {
      setSelectedGstin(savedList[0].gstin);
      hydrateFormFromSaved(savedList[0]);
      return;
    }
    if (savedList.length === 0) {
      setForm((prev) => ({
        ...prev,
        gstin: prev.gstin || defaultGstin || prefill.gstin || '',
        legal_name: prev.legal_name || prefill.legal_name || '',
        address1: prev.address1 || prefill.address1 || '',
        location: prev.location || prefill.location || '',
        pincode: prev.pincode || prefill.pincode || ''
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, environment]);

  function hydrateFormFromSaved(item) {
    if (!item) return;
    setForm({
      gstin: item.gstin || '',
      einvoice_enabled: Boolean(item.einvoice_enabled),
      ewaybill_enabled: Boolean(item.ewaybill_enabled),
      legal_name: item.legal_name || '',
      trade_name: item.trade_name || '',
      address1: item.address1 || '',
      address2: item.address2 || '',
      location: item.location || '',
      pincode: item.pincode || '',
      generate_from_date: item.generate_from_date || '',
      turnover_band: item.turnover_band || 'unknown',
      taxpayer_type: item.taxpayer_type || 'REG',
      is_exempt_entity: Boolean(item.is_exempt_entity),
      exempt_reason: item.exempt_reason || '',
      einvoice_api_username: '',
      einvoice_api_password: '',
      ewaybill_api_username: '',
      ewaybill_api_password: ''
    });
  }

  const saveMutation = useMutation({
    mutationFn: (payload) => complianceService.saveAndVerifyEinvoiceSettings(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['einvoice-settings', activeEnv] });
      const saved = res?.setting;
      if (saved?.gstin) {
        setSelectedGstin(saved.gstin);
        hydrateFormFromSaved(saved);
      }
      setStatusFeedback({
        type: saved?.connection_status === 'PENDING_VERIFICATION' ? 'info' : 'success',
        message:
          saved?.connection_status === 'CONNECTED'
            ? `Connected & verified GSTIN ${saved.gstin} with Masters India (${activeEnv}).`
            : saved?.connection_status === 'PENDING_VERIFICATION'
            ? `GSTIN ${saved.gstin} is Active on the GST portal (e-Invoicing enablement unconfirmed). Status is Pending verification; IRN generation is disabled until portal credential linking is confirmed.`
            : 'Compliance settings saved.'
      });
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: ['einvoice-settings', activeEnv] });
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Verification failed';
      setStatusFeedback({ type: 'error', message: msg });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: ({ gstin }) => complianceService.deleteEinvoiceSetting(gstin, activeEnv),
    onSuccess: () => {
      setSelectedGstin('');
      setForm({ ...EMPTY_FORM, gstin: defaultGstin || prefill.gstin || '' });
      setStatusFeedback({ type: 'info', message: 'GSTIN compliance profile removed.' });
      queryClient.invalidateQueries({ queryKey: ['einvoice-settings', activeEnv] });
    }
  });

  const currentSaved = savedList.find((s) => s.gstin === form.gstin.trim().toUpperCase());
  const connStatus = currentSaved?.connection_status || 'NOT_CONNECTED';

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatusFeedback(null);
    saveMutation.mutate({
      ...form,
      gstin: form.gstin.trim().toUpperCase(),
      environment: activeEnv
    });
  };

  const renderStatusBadge = () => {
    if (connStatus === 'CONNECTED') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: '#DCFCE7', color: '#166534', fontSize: '0.78rem', fontWeight: '800' }}>
          <CheckCircle2 size={15} /> Connected
        </span>
      );
    }
    if (connStatus === 'PENDING_VERIFICATION') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: '#DBEAFE', color: '#1E40AF', fontSize: '0.78rem', fontWeight: '800' }}>
          <Info size={15} /> Pending verification
        </span>
      );
    }
    if (connStatus === 'ACTION_REQUIRED') {
      return (
        <a
          href="#einvoice-credentials-section"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: '#FEF3C7', color: '#92400E', fontSize: '0.78rem', fontWeight: '800', textDecoration: 'none', border: '1px solid #FDE68A' }}
        >
          <AlertTriangle size={15} /> Action Required — Update Credentials
        </a>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '999px', background: '#F1F5F9', color: '#475569', fontSize: '0.78rem', fontWeight: '800' }}>
        <XCircle size={15} /> Not Connected
      </span>
    );
  };

  return (
    <div style={{ marginTop: '1.5rem', background: 'white', borderRadius: '18px', border: '1px solid #E2E8F0', padding: '1.5rem', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingBottom: '1rem', borderBottom: '1px solid #F1F5F9' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>
              GST e-Invoicing &amp; e-Way Bill (Masters India GSP)
            </h3>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748B' }}>
              Configure per-GSTIN compliance settings, portal API user credentials, and verify connection.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {renderStatusBadge()}
        </div>
      </div>

      {/* Multi-GSTIN Selector Bar */}
      {/* <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem', padding: '0.75rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>
          Configured GSTINs:
        </span>
        {savedList.map((item) => (
            <button
              key={item.gstin}
              type="button"
              onClick={() => {
                setSelectedGstin(item.gstin);
                hydrateFormFromSaved(item);
                setStatusFeedback(null);
              }}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: form.gstin === item.gstin ? '1.5px solid #2563EB' : '1px solid #CBD5E1',
                background: form.gstin === item.gstin ? '#EFF6FF' : 'white',
                color: form.gstin === item.gstin ? '#1D4ED8' : '#334155',
                fontSize: '0.78rem',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              {item.gstin} {item.connection_status === 'CONNECTED' ? '✓' : item.connection_status === 'PENDING_VERIFICATION' ? '⏳' : item.connection_status === 'ACTION_REQUIRED' ? '!' : ''}
            </button>
        ))}

        {branchGstins
          .filter((b) => !savedList.some((s) => s.gstin === b.gstin))
          .map((b) => (
            <button
              key={b.gstin}
              type="button"
              onClick={() => {
                setSelectedGstin('');
                setForm({
                  ...EMPTY_FORM,
                  gstin: b.gstin,
                  legal_name: prefill.legal_name || b.branch_name || '',
                  address1: b.address1 || prefill.address1 || '',
                  location: b.location || prefill.location || '',
                  pincode: b.pincode || prefill.pincode || ''
                });
                setStatusFeedback(null);
              }}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: '1px dashed #94A3B8',
                background: 'white',
                color: '#475569',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              + Add Branch ({b.gstin})
            </button>
          ))}

        <button
          type="button"
          onClick={() => {
            setSelectedGstin('');
            setForm({ ...EMPTY_FORM });
            setStatusFeedback(null);
          }}
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '0.35rem 0.75rem',
            borderRadius: '8px',
            border: '1px solid #CBD5E1',
            background: 'white',
            color: '#0F172A',
            fontSize: '0.78rem',
            fontWeight: '750',
            cursor: 'pointer'
          }}
        >
          <Plus size={14} /> Add Another GSTIN
        </button>
      </div> */}

      {/* Collapsible Government Portal Setup Guide */}
      <div style={{ marginTop: '1rem', border: '1px solid #DBEAFE', borderRadius: '12px', background: '#EFF6FF' }}>
        <button
          type="button"
          onClick={() => setShowSetupGuide((v) => !v)}
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'transparent', border: 'none', cursor: 'pointer', color: '#1E3A8A', fontWeight: '800', fontSize: '0.84rem' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <HelpCircle size={16} /> How to Create API User on e-Invoice (IRP) &amp; e-Way Bill (NIC) Portals
          </span>
          {showSetupGuide ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showSetupGuide && (
          <div style={{ padding: '0 1rem 1rem 1rem', fontSize: '0.8rem', color: '#1E293B', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div style={{ background: 'white', padding: '0.85rem', borderRadius: '10px', border: '1px solid #BFDBFE' }}>
              <div style={{ fontWeight: '850', color: '#1D4ED8', marginBottom: '0.4rem' }}>1. e-Invoice Portal (IRP) Setup</div>
              <ol style={{ margin: 0, paddingLeft: '1.1rem', lineHeight: 1.55 }}>
                <li>Log into <strong>einvoice1.gst.gov.in</strong> with your main GST login.</li>
                <li>Go to <strong>API Registration → User Credentials → Create API User</strong>.</li>
                <li>Verify via <strong>OTP</strong> sent to your GST-registered mobile.</li>
                <li>Select <strong>&ldquo;Through GSP&rdquo;</strong> and choose <strong>Masters India Private Limited</strong>.</li>
                <li>Create a dedicated API Username &amp; Password and enter them below.</li>
              </ol>
            </div>
            <div style={{ background: 'white', padding: '0.85rem', borderRadius: '10px', border: '1px solid #BFDBFE' }}>
              <div style={{ fontWeight: '850', color: '#1D4ED8', marginBottom: '0.4rem' }}>2. e-Way Bill Portal (NIC) Setup</div>
              <ol style={{ margin: 0, paddingLeft: '1.1rem', lineHeight: 1.55 }}>
                <li>Log into <strong>ewaybillgst.gov.in</strong> (separate from IRP).</li>
                <li>Go to <strong>Registration → For GSP</strong> and verify via <strong>OTP</strong>.</li>
                <li>Click <strong>Add / New</strong>, select <strong>Masters India Private Limited</strong> as GSP.</li>
                <li>Create your e-Way Bill API Username &amp; Password and enter them below.</li>
                <li>Ensure your GSTIN is enabled for e-Invoicing on the IRP portal.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {(statusFeedback || currentSaved?.last_error) && (
        <div
          style={{
            marginTop: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background:
              statusFeedback?.type === 'success'
                ? '#F0FDF4'
                : statusFeedback?.type === 'info'
                ? '#EFF6FF'
                : '#FEF2F2',
            border:
              statusFeedback?.type === 'success'
                ? '1px solid #BBF7D0'
                : statusFeedback?.type === 'info'
                ? '1px solid #BFDBFE'
                : '1px solid #FECACA',
            color:
              statusFeedback?.type === 'success'
                ? '#166534'
                : statusFeedback?.type === 'info'
                ? '#1E40AF'
                : '#991B1B',
            fontSize: '0.82rem',
            fontWeight: '700'
          }}
        >
          {statusFeedback?.message || currentSaved?.last_error}
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Toggles */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: form.einvoice_enabled ? '#EFF6FF' : '#F8FAFC', cursor: 'pointer' }}>
            <div>
              <div style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0F172A' }}>Enable e-Invoicing (IRN)</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Generate IRN &amp; Signed QR for B2B, SEZ, Export &amp; Deemed Export</div>
            </div>
            <input
              type="checkbox"
              checked={form.einvoice_enabled}
              onChange={(e) => setForm((p) => ({ ...p, einvoice_enabled: e.target.checked }))}
              style={{ width: '18px', height: '18px', accentColor: '#2563EB' }}
            />
          </label>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: form.ewaybill_enabled ? '#EFF6FF' : '#F8FAFC', cursor: 'pointer' }}>
            <div>
              <div style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0F172A' }}>Enable e-Way Bill (EWB)</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Generate EWB with IRN or by IRN via Masters India</div>
            </div>
            <input
              type="checkbox"
              checked={form.ewaybill_enabled}
              onChange={(e) => setForm((p) => ({ ...p, ewaybill_enabled: e.target.checked }))}
              style={{ width: '18px', height: '18px', accentColor: '#2563EB' }}
            />
          </label>
        </div>

        {/* Company & GSTIN Profile */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label style={{ fontSize: '0.74rem', fontWeight: '800', color: '#475569' }}>
                GSTIN *
              </label>
              <button
                type="button"
                disabled={isFetchingGstin || isFetchLimitReached || form.gstin.trim().length !== 15}
                onClick={() => handleFetchGstinDetails(form.gstin)}
                style={{
                  border: '1px solid',
                  borderColor: isFetchLimitReached
                    ? '#FCA5A5'
                    : form.gstin.trim().length === 15
                    ? '#2563EB'
                    : '#CBD5E1',
                  borderRadius: '6px',
                  background: isFetchLimitReached
                    ? '#FEF2F2'
                    : form.gstin.trim().length === 15
                    ? '#EFF6FF'
                    : '#F8FAFC',
                  color: isFetchLimitReached
                    ? '#B91C1C'
                    : form.gstin.trim().length === 15
                    ? '#1D4ED8'
                    : '#94A3B8',
                  fontSize: '0.72rem',
                  fontWeight: '800',
                  cursor:
                    !isFetchingGstin && !isFetchLimitReached && form.gstin.trim().length === 15
                      ? 'pointer'
                      : 'not-allowed',
                  padding: '2px 8px'
                }}
              >
                {isFetchingGstin
                  ? 'Fetching...'
                  : isFetchLimitReached
                  ? `Limit Reached (${fetchLimit}/${fetchLimit})`
                  : `Fetch (${Math.max(0, fetchLimit - fetchCount)}/${fetchLimit} left)`}
              </button>
            </div>
            <input
              type="text"
              maxLength={15}
              required
              value={form.gstin}
              onChange={(e) => {
                const next = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
                if (!next) {
                  lastFetchedGstinRef.current = '';
                  setStatusFeedback(null);
                  setForm((p) => ({
                    ...p,
                    gstin: '',
                    legal_name: '',
                    trade_name: '',
                    address1: '',
                    address2: '',
                    location: '',
                    pincode: '',
                    taxpayer_type: 'REG',
                    is_exempt_entity: false,
                    exempt_reason: ''
                  }));
                  return;
                }
                setForm((p) => ({ ...p, gstin: next }));
              }}
              placeholder="29ABCDE1234F1Z5"
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              Legal Name *
            </label>
            <input
              type="text"
              required
              value={form.legal_name}
              onChange={(e) => setForm((p) => ({ ...p, legal_name: e.target.value }))}
              placeholder="Registered Legal Name"
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              6-Digit Pincode *
            </label>
            <input
              type="text"
              maxLength={6}
              required
              value={form.pincode}
              onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
              placeholder="560001"
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              Registered Address *
            </label>
            <input
              type="text"
              required
              value={form.address1}
              onChange={(e) => setForm((p) => ({ ...p, address1: e.target.value }))}
              placeholder="Building, Street, Area"
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              City / Location
            </label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="Bengaluru"
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              Generate e-Invoices From (Optional)
            </label>
            <input
              type="date"
              value={form.generate_from_date}
              onChange={(e) => setForm((p) => ({ ...p, generate_from_date: e.target.value }))}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
            />
          </div>
        </div>

        {/* Turnover Band & Exempt Class */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              Annual Aggregate Turnover Band
            </label>
            <select
              value={form.turnover_band}
              onChange={(e) => setForm((p) => ({ ...p, turnover_band: e.target.value }))}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white' }}
            >
              {TURNOVER_BANDS.map((b) => (
                <option key={b.value} value={b.value}>{b.label}</option>
              ))}
            </select>
            {form.turnover_band === '10cr_and_above' && (
              <div style={{ marginTop: '4px', fontSize: '0.73rem', color: '#B45309', fontWeight: '700' }}>
                ⚠️ Documents older than 30 days are blocked from IRN generation for ₹10 Cr+ turnover.
              </div>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              Exempt Taxpayer Class (If Applicable)
            </label>
            <select
              value={form.is_exempt_entity ? (form.exempt_reason || 'OTHER_EXEMPT') : ''}
              onChange={(e) => {
                const val = e.target.value;
                setForm((p) => ({
                  ...p,
                  is_exempt_entity: Boolean(val),
                  exempt_reason: val
                }));
              }}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white' }}
            >
              {EXEMPT_CLASS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Portal API User Credentials */}
        <div id="einvoice-credentials-section" style={{ padding: '1rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '850', fontSize: '0.88rem', color: '#0F172A' }}>
              <KeyRound size={16} color="#2563EB" /> Portal API User Credentials (Encrypted at Rest)
            </div>
            <span style={{ fontSize: '0.73rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Info size={13} /> Never enter your main GST portal login. Update here if changed on IRP/NIC.
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            {/* IRP Credentials */}
            <div style={{ background: 'white', padding: '0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ fontWeight: '800', fontSize: '0.8rem', color: '#1E293B' }}>
                e-Invoice (IRP) API User
                {currentSaved?.has_einvoice_credentials && (
                  <span style={{ marginLeft: '6px', fontSize: '0.72rem', color: '#16A34A' }}>
                    (Saved: {currentSaved.einvoice_api_username_masked})
                  </span>
                )}
              </div>
              <input
                type="text"
                autoComplete="off"
                value={form.einvoice_api_username}
                onChange={(e) => setForm((p) => ({ ...p, einvoice_api_username: e.target.value }))}
                placeholder={currentSaved?.has_einvoice_credentials ? 'Leave blank to keep saved username' : 'IRP API Username'}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
              <input
                type="password"
                autoComplete="new-password"
                value={form.einvoice_api_password}
                onChange={(e) => setForm((p) => ({ ...p, einvoice_api_password: e.target.value }))}
                placeholder={currentSaved?.has_einvoice_credentials ? '•••••••• (Leave blank to keep saved)' : 'IRP API Password'}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
            </div>

            {/* NIC EWB Credentials */}
            <div style={{ background: 'white', padding: '0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ fontWeight: '800', fontSize: '0.8rem', color: '#1E293B' }}>
                e-Way Bill (NIC) API User
                {currentSaved?.has_ewaybill_credentials && (
                  <span style={{ marginLeft: '6px', fontSize: '0.72rem', color: '#16A34A' }}>
                    (Saved: {currentSaved.ewaybill_api_username_masked})
                  </span>
                )}
              </div>
              <input
                type="text"
                autoComplete="off"
                value={form.ewaybill_api_username}
                onChange={(e) => setForm((p) => ({ ...p, ewaybill_api_username: e.target.value }))}
                placeholder={currentSaved?.has_ewaybill_credentials ? 'Leave blank to keep saved username' : 'NIC EWB API Username'}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
              <input
                type="password"
                autoComplete="new-password"
                value={form.ewaybill_api_password}
                onChange={(e) => setForm((p) => ({ ...p, ewaybill_api_password: e.target.value }))}
                placeholder={currentSaved?.has_ewaybill_credentials ? '•••••••• (Leave blank to keep saved)' : 'NIC EWB API Password'}
                style={{ width: '100%', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          {currentSaved ? (
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (window.confirm(`Remove compliance settings for GSTIN ${currentSaved.gstin}?`)) {
                  deleteMutation.mutate({ gstin: currentSaved.gstin });
                }
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0.6rem 1rem', borderRadius: '10px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}
            >
              <Trash2 size={15} /> Remove GSTIN
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={saveMutation.isPending || isLoading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0.7rem 1.4rem',
              borderRadius: '12px',
              border: 'none',
              background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              color: 'white',
              fontWeight: '800',
              fontSize: '0.88rem',
              cursor: saveMutation.isPending ? 'wait' : 'pointer',
              opacity: saveMutation.isPending ? 0.75 : 1
            }}
          >
            <RefreshCw size={16} />
            {saveMutation.isPending ? 'Verifying with Masters India...' : 'Save & Verify'}
          </button>
        </div>
      </form>
    </div>
  );
}
