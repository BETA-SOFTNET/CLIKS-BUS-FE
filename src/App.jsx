import React, { Suspense, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PERMISSIONS, hasAccess, isInvoiceOnlyUser } from './utils/permissions';
import { ErrorBoundary } from './components/common';
import MainLayout from './layouts/MainLayout';
import BooksLayout from './layouts/BooksLayout';
import PaymentsLayout from './layouts/PaymentsLayout';
import SocialLayout from './layouts/SocialLayout';
import { FeatureGate } from './components/common/FeatureGate';
import Landing from './pages/Landing';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsAndConditions from './pages/TermsAndConditions';

// Standard Imports for critical pathways to prevent chunk load failures
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import FAQ from './pages/FAQ';

// Admin Control Center Moved to CLIKS-ADMIN-FE

// Platform Marketing Reps Section Imports
import SalesLogin from './pages/salesAgent/SalesLogin';
import SalesDashboard from './pages/salesAgent/SalesDashboard';
import SalesLeads from './pages/salesAgent/SalesLeads';

// Customer Support Section Imports
import SupportLogin from './pages/support/SupportLogin';
import SupportDashboard from './pages/support/SupportDashboard';

import BusinessDashboard from './pages/BusinessDashboard';
import BusinessCA from './pages/BusinessCA';
import BusinessPlaceholder from './pages/BusinessPlaceholder';
import BusinessInventory from './pages/BusinessInventory';
import BusinessCategories from './pages/BusinessCategories';
import BusinessBilling from './pages/BusinessBilling';
import BusinessSalesOrders from './pages/BusinessSalesOrders';
import BusinessPurchases from './pages/BusinessPurchases';
import BusinessFinancePurchases from './pages/BusinessFinancePurchases';
import BusinessCRM from './pages/BusinessCRM';
import BusinessLoyalty from './pages/BusinessLoyalty';
import BusinessStaffing from './pages/BusinessStaffing';
import BusinessFinancialPlan from './pages/BusinessFinancialPlan';
import BusinessSegregation from './pages/BusinessSegregation';
import BusinessSplitCollect from './pages/BusinessSplitCollect';
import BusinessCompare from './pages/BusinessCompare';

import BusinessAccounting from './pages/BusinessAccounting';
import BusinessMarketing from './pages/BusinessMarketing';
import BusinessReports from './pages/BusinessReports';
import BusinessSuppliers from './pages/BusinessSuppliers';
import BusinessReturns from './pages/BusinessReturns';
import BusinessStock from './pages/inventory/Stock';
import StockItemDetailView from './pages/inventory/StockItemDetailView';
import BusinessWarehouse from './pages/BusinessWarehouse';
import BusinessPayments from './pages/payments/Transaction';
import BusinessWallet from './pages/BusinessWallet';
import BusinessBankAccounts from './pages/BusinessBankAccounts';
import BusinessExpenses from './pages/BusinessExpenses';
import BusinessGST from './pages/BusinessGST';
import BusinessAttendance from './pages/BusinessAttendance';
import BusinessPayroll from './pages/BusinessPayroll';
import BusinessDelivery from './pages/BusinessDelivery';
import BusinessSubscription from './pages/BusinessSubscription';
import SubscriptionPaymentSuccess from './pages/SubscriptionPaymentSuccess';
import BusinessBarcode from './pages/BusinessBarcode';
import BusinessCustomization from './pages/BusinessCustomization';
import BusinessPOS from './pages/BusinessPOS';
import SimpleBilling from './pages/billing/SimpleBilling';
import BillingRecords from './pages/billing/BillingRecords';
import BusinessPurposeWallet from './pages/BusinessPurposeWallet';
import BusinessReferral from './pages/BusinessReferral';
import BusinessRewards from './pages/BusinessRewards';
import BusinessTrading from './pages/BusinessTrading';
import BusinessPeople from './pages/BusinessPeople';
import BusinessPaymentPlan from './pages/BusinessPaymentPlan';
import BusinessMeetup from './pages/BusinessMeetup';
import BusinessPitches from './pages/BusinessPitches';
import VerifyPass from './pages/VerifyPass';
import PublicInvoiceDetails from './pages/PublicInvoiceDetails';
import BusinessCalculator from './pages/BusinessCalculator';
import FinancialCalculators from './pages/calculators/FinancialCalculators';
import BusinessLauncher from './pages/BusinessLauncher';
import PartnerLaunchDesk from './pages/social/PartnerLaunchDesk';
import NotFound from './pages/NotFound';
import PermissionManager from './components/PermissionManager';
import BusinessBranches from './pages/BusinessBranches';
import Join from './pages/Join';
import Register from './pages/Register';


import './App.css';



const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '200px', color: '#64748B' }}>
    Loading...
  </div>
);

const GlobalAlert = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const originalAlert = window.alert;
    window.alert = (msg) => {
      setMessage(msg);
      setIsOpen(true);
    };
    return () => {
      window.alert = originalAlert;
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', padding: '2rem', animation: 'fadeIn 0.2s ease-out'
    }}>
      <div style={{
        background: 'white', borderRadius: '24px', padding: '2rem', width: '100%', maxWidth: '400px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0',
        transform: 'translateY(0)', animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3B82F6' }}>
             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
        </div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1E293B', textAlign: 'center', marginBottom: '0.75rem', lineHeight: '1.4', whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
          {String(message)}
        </h3>
        <button 
          onClick={() => setIsOpen(false)}
          style={{
            width: '100%', padding: '0.85rem', marginTop: '1.5rem', borderRadius: '14px', border: 'none',
            background: '#3B82F6', color: 'white', fontWeight: '800', fontSize: '1rem', cursor: 'pointer',
            boxShadow: '0 4px 6px -1px rgba(59, 130, 246, 0.2)'
          }}
        >
          Got it
        </button>
      </div>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
    </div>
  );
};

const GlobalConfirm = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [resolvePromise, setResolvePromise] = useState(null);

  useEffect(() => {
    const originalConfirm = window.confirm;
    window.confirm = (msg) => {
      setMessage(msg);
      setIsOpen(true);
      return new Promise((resolve) => {
        setResolvePromise(() => resolve);
      });
    };
    return () => {
      window.confirm = originalConfirm;
    };
  }, []);

  const handleAction = (result) => {
    setIsOpen(false);
    if (resolvePromise) resolvePromise(result);
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', padding: '2rem', animation: 'fadeIn 0.2s ease-out'
    }}>
      <div style={{
        background: 'white', borderRadius: '24px', padding: '2rem', width: '100%', maxWidth: '400px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0',
        transform: 'translateY(0)', animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#FEF2F2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EF4444' }}>
             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
        </div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#1E293B', textAlign: 'center', marginBottom: '1.5rem', lineHeight: '1.4', whiteSpace: 'pre-wrap' }}>
          {String(message)}
        </h3>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button 
            onClick={() => handleAction(false)}
            style={{
              flex: 1, padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0',
              background: '#F8FAFC', color: '#64748B', fontWeight: '800', fontSize: '1rem', cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button 
            onClick={() => handleAction(true)}
            style={{
              flex: 1, padding: '0.85rem', borderRadius: '14px', border: 'none',
              background: '#EF4444', color: 'white', fontWeight: '800', fontSize: '1rem', cursor: 'pointer',
              boxShadow: '0 4px 6px -1px rgba(239, 68, 68, 0.2)'
            }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};

function AuthenticatedApp() {
  const location = useLocation();
  const { user } = useAuth();

  // Strict Restriction: If Sub-ID is configured for "Generate Invoice Only",
  // lock all navigation and redirect any non-invoice route immediately to /generate-invoice
  if (isInvoiceOnlyUser(user)) {
    if (!location.pathname.startsWith('/generate-invoice') && !location.pathname.startsWith('/sales/invoice')) {
      return <Navigate to="/generate-invoice" replace />;
    }
  }

  // Strict Restriction: Showroom branch management is strictly for the business Owner ID
  const isOwner = !user?.is_sub_id && user?.role !== 'sub_id' && user?.role !== 'SUB_ID';
  if (!isOwner) {
    if (location.pathname.startsWith('/inventory/branches') || location.pathname === '/branches' || location.pathname === '/settings/branches') {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return (
    <ProtectedRoute>
      <ErrorBoundary>
        <MainLayout>
          <div key={user?.id || user?.email || 'guest'} className="main-content-wrapper" style={{ height: '100%', width: '100%', minHeight: 0 }}>
            <Suspense fallback={<PageLoader />}>
              <Routes key={location.pathname}>
                {/* Root Redirect */}
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/in" element={<Navigate to="/dashboard" replace />} />
                <Route path="/eu" element={<Navigate to="/dashboard" replace />} />
                <Route path="/uk" element={<Navigate to="/dashboard" replace />} />
                <Route path="/de" element={<Navigate to="/dashboard" replace />} />
                <Route path="/fr" element={<Navigate to="/dashboard" replace />} />
                <Route path="/nl" element={<Navigate to="/dashboard" replace />} />
                <Route path="/es" element={<Navigate to="/dashboard" replace />} />
                <Route path="/it" element={<Navigate to="/dashboard" replace />} />
                <Route path="/books" element={<Navigate to="/dashboard" replace />} />
                <Route path="/social" element={<Navigate to="/social/betaclub" replace />} />

                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/faq" element={<FAQ />} />

                {/* Admin Control Center Moved to CLIKS-ADMIN-FE */}

                {/* Sales Representative Workspaces */}
                <Route path="/sales-portal/*" element={
                  <ProtectedRoute role="sales_agent">
                    <Routes>
                      <Route path="dashboard" element={<SalesDashboard />} />
                      <Route path="leads" element={<SalesLeads />} />
                      <Route path="faq" element={<FAQ />} />
                    </Routes>
                  </ProtectedRoute>
                } />

                {/* Customer Support Representative Workspaces */}
                <Route path="/support-portal/*" element={
                  <ProtectedRoute role="support_agent">
                    <Routes>
                      <Route path="dashboard" element={<SupportDashboard />} />
                      <Route path="faq" element={<FAQ />} />
                    </Routes>
                  </ProtectedRoute>
                } />

                {/* Restructured Business Modules */}
                <Route path="/dashboard" element={
                  hasAccess(user, PERMISSIONS.DASHBOARD) ? (
                    <BusinessDashboard />
                  ) : (
                    <div style={{ padding: '2.5rem', maxWidth: '520px', margin: '3rem auto', background: '#FFFFFF', borderRadius: '20px', border: '1px solid #E2E8F0', textAlign: 'center', boxShadow: '0 10px 25px rgba(15,23,42,0.06)' }}>
                      <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: '850', color: '#0F172A' }}>Dashboard Access Restricted</h2>
                      <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748B', fontWeight: '500' }}>
                        Your account owner has restricted Dashboard access for this Sub-ID. Please use the permitted modules from the sidebar.
                      </p>
                    </div>
                  )
                } />
                <Route path="/manage-subids" element={<FeatureGate feature="sub-ids-roles" requiredPlanName="Starter Plan"><PermissionManager /></FeatureGate>} />
                <Route path="/inventory/products" element={<BusinessInventory />} />
                <Route path="/inventory/categories" element={<BusinessCategories />} />
                <Route path="/categories" element={<Navigate to="/inventory/categories" replace />} />
                <Route path="/barcode" element={<BusinessBarcode />} />
                <Route path="/inventory/barcode" element={<Navigate to="/barcode" replace />} />
                <Route path="/generate-invoice" element={<BusinessBilling standaloneCreateMode={true} />} />
                <Route path="/sales/generate-invoice" element={<Navigate to="/generate-invoice" replace />} />
                <Route path="/sales/invoice" element={<BusinessBilling />} />
                <Route path="/sales/invoices" element={<Navigate to="/sales/invoice" replace />} />
                <Route path="/sales/eway" element={<Navigate to="/sales/invoice?tab=eway" replace />} />
                <Route path="/sales/einvoice" element={<Navigate to="/sales/invoice?tab=einvoice" replace />} />
                <Route path="/sales/orders" element={<FeatureGate feature="sales-orders" requiredPlanName="Starter Plan"><BusinessSalesOrders /></FeatureGate>} />
                <Route path="/purchases/purchases" element={<BusinessPurchases />} />
                <Route path="/purchases/invoice" element={<BusinessPurchases />} />
                <Route path="/finance/purchases/new" element={<BusinessFinancePurchases />} />
                <Route path="/finance/purchases/register" element={<BusinessFinancePurchases />} />
                <Route path="/finance/purchases/vendors" element={<BusinessFinancePurchases />} />
                <Route path="/finance/purchases/bills" element={<BusinessFinancePurchases />} />
                <Route path="/finance/purchases/details" element={<BusinessFinancePurchases />} />
                <Route path="/finance/purchases/reports" element={<BusinessFinancePurchases />} />
                <Route path="/finance/plan" element={<BusinessFinancialPlan />} />
                <Route path="/finance/compare" element={<BusinessCompare />} />
                <Route path="/hr/staff" element={<FeatureGate feature="payroll-attendance" requiredPlanName="Starter Plan"><BusinessStaffing /></FeatureGate>} />
                <Route path="/hr/attendance" element={<FeatureGate feature="payroll-attendance" requiredPlanName="Starter Plan"><BusinessAttendance /></FeatureGate>} />
                <Route path="/hr/payroll" element={<FeatureGate feature="payroll-attendance" requiredPlanName="Starter Plan"><BusinessPayroll /></FeatureGate>} />
                <Route path="/payments/split-collect" element={<BusinessSplitCollect />} />
                <Route path="/sales/customers" element={<BusinessCRM />} />
                <Route path="/sales/loyalty" element={<FeatureGate feature="loyalty-points" requiredPlanName="Standard Plan"><BusinessLoyalty /></FeatureGate>} />
                <Route path="/sales/loyalty-points" element={<FeatureGate feature="loyalty-points" requiredPlanName="Standard Plan"><BusinessLoyalty /></FeatureGate>} />

                <Route path="/sales/returns" element={<FeatureGate feature="sales-returns" requiredPlanName="Starter Plan"><BusinessReturns /></FeatureGate>} />
                <Route path="/inventory/stock" element={<BusinessStock />} />
                <Route path="/inventory/stock/:id" element={<StockItemDetailView />} />
                <Route path="/inventory/stock-items" element={<BusinessStock />} />
                <Route path="/inventory/stock-items/:id" element={<StockItemDetailView />} />
                <Route path="/purchases/suppliers" element={<BusinessSuppliers />} />
                <Route path="/payments" element={<Navigate to="/payments/people" replace />} />
                <Route path="/payments/people" element={<BusinessPeople />} />
                <Route path="/payments/transaction" element={<BusinessPayments key="transaction" />} />
                <Route path="/payments/wallet" element={<BusinessPurposeWallet />} />
                <Route path="/payments/segregation" element={<BusinessPurposeWallet />} />
                <Route path="/payments/rewards" element={<Navigate to="/sales/loyalty" replace />} />
                <Route path="/payments/plan" element={<BusinessPaymentPlan />} />
                <Route path="/payments/planner" element={<BusinessPaymentPlan />} />

                <Route path="/finance/expenses" element={<BusinessExpenses />} />
                <Route path="/finance/departments" element={<BusinessExpenses defaultTab="budget" />} />
                <Route path="/finance/subscriptions" element={<BusinessExpenses defaultTab="recurring" />} />
                <Route path="/inventory/warehouse" element={<FeatureGate feature="multi-warehouse" requiredPlanName="Growth Plan"><BusinessWarehouse /></FeatureGate>} />
                <Route path="/inventory/warehouses" element={<FeatureGate feature="multi-warehouse" requiredPlanName="Growth Plan"><BusinessWarehouse /></FeatureGate>} />
                <Route path="/inventory/branches" element={<BusinessBranches />} />
                <Route path="/branches" element={<BusinessBranches />} />
                <Route path="/settings/branches" element={<BusinessBranches />} />
                <Route path="/finance/accounting" element={<FeatureGate feature="accounting" requiredPlanName="Starter Plan"><BusinessAccounting /></FeatureGate>} />
                <Route path="/finance/gst" element={<FeatureGate feature="gst-filings" requiredPlanName="Starter Plan"><BusinessGST /></FeatureGate>} />
                <Route path="/finance/tax" element={<FeatureGate feature="gst-filings" requiredPlanName="Starter Plan"><BusinessGST /></FeatureGate>} />
                <Route path="/finance/fintech" element={<FeatureGate feature="audit-center" requiredPlanName="Standard Plan"><BusinessCA mode="business" /></FeatureGate>} />
                <Route path="/finance/fittech" element={<Navigate to="/finance/fintech" replace />} />
                <Route path="/marketing" element={<BusinessMarketing />} />
                <Route path="/ca" element={<BusinessCA mode="personal" />} />
                <Route path="/sales/delivery" element={<FeatureGate feature="delivery-challan" requiredPlanName="Standard Plan"><BusinessDelivery /></FeatureGate>} />
                {/* Manufacturing redirect to Inventory Products */}
                <Route path="/manufacturing" element={<Navigate to="/inventory/products" replace />} />
                <Route path="/manufacturing/*" element={<Navigate to="/inventory/products" replace />} />

                <Route path="/reports" element={<BusinessReports />} />
                <Route path="/pos" element={<BusinessPOS />} />
                <Route path="/sales/pos" element={<Navigate to="/pos" replace />} />
                <Route 
                  path="/billing/simple" 
                  element={
                    hasAccess(user, PERMISSIONS.SIMPLE_BILLING) ? (
                      <SimpleBilling />
                    ) : (
                      <Navigate to="/dashboard" replace />
                    )
                  } 
                />
                <Route 
                  path="/billing/records" 
                  element={
                    hasAccess(user, PERMISSIONS.SIMPLE_BILLING) ? (
                      <BillingRecords />
                    ) : (
                      <Navigate to="/dashboard" replace />
                    )
                  } 
                />
                <Route path="/customization" element={<BusinessCustomization />} />
                <Route path="/social/meetup" element={<Navigate to="/social/betaclub" replace />} />
                <Route path="/social/betaclub" element={<PartnerLaunchDesk />} />
                <Route path="/social/betaclub/admin" element={<Navigate to="/adminlogin" replace />} />
                <Route path="/social/betaclub/adminlogin" element={<Navigate to="/adminlogin" replace />} />
                <Route path="/social/investors" element={<Navigate to="/social/betaclub" replace />} />
                <Route path="/auth/founder-login" element={<BusinessPitches openAuthModal="founder" />} />
                <Route path="/auth/investor-login" element={<BusinessPitches openAuthModal="investor" />} />
                <Route path="/social/trading" element={<BusinessTrading />} />
                <Route path="/referral" element={<BusinessReferral />} />
                <Route path="/refer-earn" element={<BusinessReferral />} />
                <Route path="/cliks" element={<BusinessPlaceholder title="Cliks" />} />
                <Route path="/bnxmail" element={<BusinessPlaceholder title="BNXmail" />} />
                <Route path="/bit-tool" element={<BusinessPlaceholder title="Bit-Tool" />} />
                <Route path="/b2auth" element={<BusinessPlaceholder title="B2Auth" />} />

                <Route path="/calculator" element={<BusinessCalculator />} />
                <Route path="/payments/falc" element={<FinancialCalculators />} />
                <Route path="/beta-launcher" element={<BusinessLauncher />} />
                <Route path="/calendar" element={<BusinessPlaceholder title="Calendar" />} />
                <Route path="/contact" element={<BusinessPlaceholder title="Contact / ID Card" />} />
                <Route path="/beta-trust" element={<BusinessPlaceholder title="Beta Trust" />} />
                <Route path="/keyboard" element={<BusinessPlaceholder title="Keyboard" />} />
                <Route path="/translator" element={<BusinessPlaceholder title="Translator" />} />
                <Route path="/lens" element={<BusinessPlaceholder title="Lens" />} />
                <Route path="/weather" element={<BusinessPlaceholder title="Weather" />} />
                <Route path="/news" element={<BusinessPlaceholder title="News" />} />
                <Route path="*" element={<NotFound />} />

              </Routes>
            </Suspense>
          </div>
        </MainLayout>
      </ErrorBoundary>
    </ProtectedRoute>
  );
}

function AppContent() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/in" element={<Landing />} />
        <Route path="/eu" element={<Landing />} />
        <Route path="/uk" element={<Landing />} />
        <Route path="/de" element={<Landing />} />
        <Route path="/fr" element={<Landing />} />
        <Route path="/nl" element={<Landing />} />
        <Route path="/es" element={<Landing />} />
        <Route path="/it" element={<Landing />} />
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="/admin/login" element={<Navigate to="/" replace />} />
        <Route path="/adminlogin" element={<Navigate to="/" replace />} />
        <Route path="/social/betaclub/adminlogin" element={<Navigate to="/" replace />} />
        <Route path="/social/betaclub/admin" element={<Navigate to="/" replace />} />

        <Route path="/sales/login" element={
          <Suspense fallback={<PageLoader />}>
            <SalesLogin />
          </Suspense>
        } />

        <Route path="/support/login" element={
          <Suspense fallback={<PageLoader />}>
            <SupportLogin />
          </Suspense>
        } />

        {/* Public Pass Verification Gate */}
        <Route path="/verify-pass" element={<VerifyPass />} />
        <Route path="/public/invoice/:id" element={<PublicInvoiceDetails />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="/terms" element={<TermsAndConditions />} />
        <Route path="/subscription" element={
          <Suspense fallback={<PageLoader />}>
            <BusinessSubscription />
          </Suspense>
        } />
        <Route path="/subscription/checkout" element={
          <Suspense fallback={<PageLoader />}>
            <BusinessSubscription defaultCheckout={true} />
          </Suspense>
        } />
        <Route path="/subscription/payment-success" element={
          <Suspense fallback={<PageLoader />}>
            <SubscriptionPaymentSuccess />
          </Suspense>
        } />
        
        {/* Referral Onboarding & Registration */}
        <Route path="/join" element={<Join />} />
        <Route path="/register" element={<Register />} />
        
        {/* Protected Routes - All routes within MainLayout require authentication */}
        <Route path="*" element={<AuthenticatedApp />} />
      </Routes>
    </Router>
  );
}

import { LanguageProvider } from './context';

function App() {
  return (
    <LanguageProvider>
      <GlobalAlert />
      <GlobalConfirm />
      <AppContent />
    </LanguageProvider>
  );
}

export default App;
