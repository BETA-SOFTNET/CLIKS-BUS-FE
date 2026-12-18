import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CALCULATOR_CATEGORIES, ALL_CALCULATORS } from './calculatorsCatalog';
import { runCalculator, buildLoanSchedule } from './calculatorEngine';
import FinancialCalculators from './FinancialCalculators';
import InvestmentPortfolio from '../components/InvestmentPortfolio';
import Dashboard from '../Dashboard';
import { MASTER_SHORTCUTS } from '../dashboardShortcuts';
import Sidebar from '../../../components/Sidebar';

const { requestPdfDownloadMock } = vi.hoisted(() => ({ requestPdfDownloadMock: vi.fn() }));

vi.mock('../../../context', async (importOriginal) => {
    const actual = await importOriginal().catch(() => ({}));
    return {
        ...actual,
        useCurrency: () => ({
            currency: 'INR',
            formatCurrency: (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`,
        }),
        useAuth: () => ({ user: { id: 'u1', name: 'Test User', email: 'test@example.com' } }),
    };
});

vi.mock('../../../hooks/useHorizontalTabScroll', () => ({
    useHorizontalTabScroll: () => ({
        containerRef: { current: null },
        registerTabRef: () => () => {},
    }),
}));

vi.mock('../../../hooks/useProtectedPdfDownload', () => ({
    useProtectedPdfDownload: () => ({
        requestPdfDownload: requestPdfDownloadMock,
        downloadModalProps: { isOpen: false, onClose: vi.fn(), onConfirm: vi.fn() },
    }),
}));

vi.mock('../../../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: {} } }),
        post: vi.fn().mockResolvedValue({ data: {} }),
    },
}));

describe('Falc Catalog & Engine', () => {
    it('contains exactly 46 calculators across 5 categories without Unique Financial Calculators', () => {
        const categoryTabs = CALCULATOR_CATEGORIES.filter((c) => c.id !== 'all');
        expect(categoryTabs).toHaveLength(5);
        expect(categoryTabs.some((c) => /unique/i.test(c.label))).toBe(false);
        expect(ALL_CALCULATORS).toHaveLength(46);

        const counts = ALL_CALCULATORS.reduce((acc, c) => {
            acc[c.category] = (acc[c.category] || 0) + 1;
            return acc;
        }, {});
        expect(counts).toEqual({
            loan_debt: 12,
            savings_investment: 13,
            tax_salary: 9,
            financial_planning: 4,
            daily_finance: 8,
        });
    });

    it('provides an empty result layout for every calculator without fabricated amounts', () => {
        for (const calculator of ALL_CALCULATORS) {
            const result = runCalculator(calculator.id, {}, { empty: true });
            expect(result.summaryMetrics.length, calculator.id).toBeGreaterThan(0);
            expect(result.validationError, calculator.id).toBeUndefined();
            for (const metric of result.summaryMetrics.filter(item => item.format !== 'text')) {
                expect(metric.value, `${calculator.id}: ${metric.label}`).toBe(0);
            }
            expect(result.chartData?.every(item => item.value === 0) ?? true, calculator.id).toBe(true);
            expect(result.scheduleRows?.length ?? 0, calculator.id).toBe(0);
            expect(result.growthRows?.length ?? 0, calculator.id).toBe(0);
        }
    });

    it('computes EMI accurately for standard and 0% interest cases', () => {
        const res = runCalculator('emi', { principal: 120000, rate: 12, tenure: 1, tenureUnit: 'years' });
        const emiMetric = res.summaryMetrics.find((m) => m.label === 'Monthly EMI');
        expect(Math.round(emiMetric.value)).toBe(10662);

        const zeroRes = runCalculator('emi', { principal: 120000, rate: 0, tenure: 12, tenureUnit: 'months' });
        const zeroEmi = zeroRes.summaryMetrics.find((m) => m.label === 'Monthly EMI');
        expect(Math.round(zeroEmi.value)).toBe(10000);
    });

    it('returns equivalent loan results for equivalent selected tenure units and rejects invalid tenure', () => {
        const years = runCalculator('emi', { principal: 120000, rate: 12, tenure: 5, tenureUnit: 'years' });
        const months = runCalculator('emi', { principal: 120000, rate: 12, tenure: 60, tenureUnit: 'months' });
        expect(years.summaryMetrics).toEqual(months.summaryMetrics);
        expect(years.scheduleRows).toEqual(months.scheduleRows);
        expect(years.breakdownRows[0][1]).toBe('5 years (60 months)');
        expect(months.breakdownRows[0][1]).toBe('60 months (5 years)');

        const invalid = runCalculator('loan-interest', { principal: 10000, rate: 12, tenure: -1, tenureUnit: 'months' });
        expect(invalid.validationError).toMatch(/valid loan tenure/i);
        expect(invalid.summaryMetrics).toHaveLength(0);
    });

    it('calculates credit card minimum payment and warns on a non-amortizing payment', () => {
        const result = runCalculator('credit-card-minimum-payment', {
            balance: 1000,
            annualRate: 24,
            minimumPaymentPct: 5,
            minimumPaymentAmount: 25,
        });
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Monthly Payment').value).toBeCloseTo(51, 2);
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Payoff Duration').value).toMatch(/months/);
        expect(result.warning).toBeUndefined();

        const nonAmortizing = runCalculator('credit-card-minimum-payment', {
            balance: 1000,
            annualRate: 36,
            minimumPaymentPct: 0,
            minimumPaymentAmount: 1,
        });
        expect(nonAmortizing.summaryMetrics.find((m) => m.label === 'Estimated Payoff Duration').value).toBe('Not amortizing');
        expect(nonAmortizing.warning).toMatch(/does not cover interest/i);
    });

    it('calculates credit utilization, loan charges, and flags invalid inputs', () => {
        const utilization = runCalculator('credit-card-utilization', { creditLimit: 10000, outstandingBalance: 2500 });
        expect(utilization.summaryMetrics.find((m) => m.label === 'Credit Utilization').value).toBe(25);
        expect(utilization.summaryMetrics.find((m) => m.label === 'Available Credit Limit').value).toBe(7500);

        const fee = runCalculator('loan-processing-fee', {
            loanAmount: 500000,
            feeType: 'percentage',
            feeValue: 2,
            taxPct: 18,
            otherCharges: 500,
            deductionMode: 'deducted',
        });
        expect(fee.summaryMetrics.find((m) => m.label === 'Processing Fee').value).toBe(10000);
        expect(fee.summaryMetrics.find((m) => m.label === 'Tax on Processing Fee').value).toBe(1800);
        expect(fee.summaryMetrics.find((m) => m.label === 'Net Loan Disbursement').value).toBe(487700);
        const fixedFee = runCalculator('loan-processing-fee', {
            loanAmount: 500000,
            feeType: 'fixed',
            feeValue: 2500,
            taxPct: 0,
            otherCharges: 0,
            deductionMode: 'separate',
        });
        expect(fixedFee.summaryMetrics.find((m) => m.label === 'Processing Fee').value).toBe(2500);
        expect(fixedFee.summaryMetrics.find((m) => m.label === 'Net Loan Disbursement').value).toBe(500000);

        const invalid = runCalculator('credit-card-utilization', { creditLimit: 0, outstandingBalance: 10 });
        expect(invalid.validationError).toMatch(/credit limit greater than zero/i);
        expect(runCalculator('loan-processing-fee', {
            loanAmount: 10000, feeType: 'percentage', feeValue: 101, taxPct: 18,
            otherCharges: 0, deductionMode: 'deducted',
        }).validationError).toMatch(/percentage must be/i);
    });

    it('calculates chit fund estimates without presenting them as guaranteed', () => {
        const result = runCalculator('chit-fund', {
            chitValue: 100000,
            durationMonths: 20,
            monthlyContribution: 5000,
            auctionDiscountPct: 10,
            foremanCommissionPct: 5,
            estimatedMonthlyDividend: 250,
        });
        expect(result.summaryMetrics.find((m) => m.label === 'Total Contribution').value).toBe(100000);
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Dividend').value).toBe(5000);
        expect(result.assumptions).toMatch(/not guaranteed/i);
        expect(runCalculator('chit-fund', {
            chitValue: 100000, durationMonths: 0, monthlyContribution: 5000,
            auctionDiscountPct: 10, foremanCommissionPct: 5, estimatedMonthlyDividend: 250,
        }).validationError).toBeTruthy();
    });

    it('calculates gold purchase estimates', () => {
        const gold = runCalculator('gold-purchase', {
            weightGrams: 10,
            pricePerGram: 6000,
            makingType: 'percentage',
            makingValue: 5,
            wastagePct: 2,
            gstPct: 3,
        });
        expect(gold.summaryMetrics.find((m) => m.label === 'Final Purchase Price').value).toBe(66126);
        const fixedMaking = runCalculator('gold-purchase', {
            weightGrams: 10, pricePerGram: 6000, makingType: 'fixed',
            makingValue: 1000, wastagePct: 0, gstPct: 0,
        });
        expect(fixedMaking.summaryMetrics.find((m) => m.label === 'Making Charges').value).toBe(1000);
        expect(runCalculator('gold-purchase', {
            weightGrams: -1, pricePerGram: 6000, makingType: 'fixed',
            makingValue: 1000, wastagePct: 0, gstPct: 0,
        }).validationError).toBeTruthy();
    });

    it('handles non-amortizing loan schedules safely without Infinity crashes', () => {
        const schedule = buildLoanSchedule(100000, 36, 12, 0);
        expect(schedule.nonAmortizing).toBe(false);

        const creditRes = runCalculator('credit-card-payoff', {
            balance: 100000,
            apr: 36,
            monthlyPayment: 1000,
        });
        const payoffMetric = creditRes.summaryMetrics.find((m) => m.label === 'Payoff Status');
        expect(payoffMetric.value).toBe('Insufficient Payment');
    });

    it('computes SIP, FD, Income Tax, Old vs New Regime, HRA, Gratuity, and Currency Converter', () => {
        const sip = runCalculator('sip', { monthly: 5000, rate: 12, years: 10 });
        expect(sip.summaryMetrics.find((m) => m.label === 'Estimated Maturity Value').value).toBeGreaterThan(1000000);

        const fd = runCalculator('fd', { principal: 100000, rate: 7, years: 5, compounding: 4 });
        expect(fd.summaryMetrics.find((m) => m.label === 'Maturity Amount (Guaranteed)').value).toBeGreaterThan(140000);

        const tax = runCalculator('income-tax', {
            taxYear: '2024-25',
            regime: 'new',
            grossIncome: 1000000,
            deductions: 0,
        });
        expect(tax.summaryMetrics.find((m) => m.label === 'Total Tax Liability').value).toBeGreaterThan(0);

        const regime = runCalculator('old-vs-new-regime', {
            taxYear: '2024-25',
            grossIncome: 1200000,
            deductions: 200000,
        });
        expect(regime.summaryMetrics.some((m) => m.label === 'Recommended Regime')).toBe(true);

        const hra = runCalculator('hra', {
            basicSalary: 600000,
            hraReceived: 240000,
            rentPaid: 180000,
            metro: 'metro',
        });
        expect(hra.summaryMetrics.find((m) => m.label === 'Exempt HRA (Sec 10(13A))').value).toBe(120000);

        const gratuity = runCalculator('gratuity', {
            basicDa: 50000,
            years: 10,
        });
        expect(Math.round(gratuity.summaryMetrics.find((m) => m.label === 'Estimated Gratuity').value)).toBe(288462);

        const fx = runCalculator('currency-converter', {
            amount: 100,
            fromCurrency: 'USD',
            toCurrency: 'INR',
            exchangeRate: 85,
        });
        expect(fx.summaryMetrics[0].value).toContain('8,500');
    });
});

describe('FinancialCalculators Page & Modal UI', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('filters by category and search, opens modal, and resets inputs', () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );

        expect(screen.getByText('Falc')).toBeInTheDocument();
        const searchInput = screen.getByPlaceholderText('Search calculators...');
        fireEvent.change(searchInput, { target: { value: 'EMI Calculator' } });
        expect(screen.getByText('EMI Calculator')).toBeInTheDocument();
        expect(screen.queryByText('SIP Calculator')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: '' } });
        fireEvent.click(screen.getByRole('tab', { name: 'Tax & Salary' }));
        expect(screen.getByText('Income Tax Calculator')).toBeInTheDocument();
        expect(screen.queryByText('EMI Calculator')).not.toBeInTheDocument();

        fireEvent.click(screen.getByText('Income Tax Calculator'));
        expect(screen.getByRole('button', { name: /Reset/i })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    });

    it('shows only the retained planning and daily calculators and excludes removed calculators from search', () => {
        render(<MemoryRouter><FinancialCalculators /></MemoryRouter>);

        fireEvent.click(screen.getByRole('tab', { name: 'Financial Planning' }));
        expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
            'Home Affordability Calculator',
            'Monthly Budget Calculator',
            'Net Worth Calculator',
            'Retirement & Future Wealth Planner',
        ]);

        fireEvent.click(screen.getByRole('tab', { name: 'Daily Finance' }));
        expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
            'Financial Simulator',
            'Discount Calculator',
            'Percentage Calculator',
            'Fuel Cost Calculator',
            'Electricity Cost Calculator',
            'Currency Converter',
            'Price Comparison Calculator',
            'Gold Purchase Calculator',
        ]);

        fireEvent.click(screen.getByRole('tab', { name: 'All Calculators' }));
        const search = screen.getByPlaceholderText('Search calculators...');
        const removedNames = [
            'Retirement Calculator',
            'Inflation Calculator',
            'Emergency Fund Calculator',
            'Savings Goal Calculator',
            'Education Cost Calculator',
            'Marriage Budget Calculator',
            'Financial Freedom Calculator',
            'Rent vs Buy Calculator',
            'Subscription Cost Calculator',
            'Cost Per Use Calculator',
            'Payment Processing Fee Calculator',
            'Insurance Premium Calculator',
            'Refund Calculator',
        ];
        for (const name of removedNames) {
            expect(screen.queryByText(name, { exact: true })).not.toBeInTheDocument();
        }

        for (const name of removedNames) {
            fireEvent.change(search, { target: { value: name } });
            expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
        }
    });

    it('searches keywords and starts new calculator inputs empty', () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );
        const searchInput = screen.getByPlaceholderText('Search calculators...');
        fireEvent.change(searchInput, { target: { value: 'foreman commission' } });
        fireEvent.click(screen.getByText('Chit Fund Calculator'));
        expect(screen.getByLabelText('Chit Value')).toHaveValue(null);
    });

    it('exports, prints, switches loan tenure units, and resets inputs', async () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );
        fireEvent.change(screen.getByPlaceholderText('Search calculators...'), { target: { value: 'EMI Calculator' } });
        fireEvent.click(screen.getByText('EMI Calculator'));

        const principal = screen.getByLabelText('Loan Amount');
        const rate = screen.getByLabelText('Interest Rate (% p.a.)');
        const tenure = screen.getByLabelText('Loan Tenure value');
        const tenureUnit = screen.getByLabelText('Loan Tenure unit');
        fireEvent.change(principal, { target: { value: '120000' } });
        fireEvent.change(rate, { target: { value: '12' } });
        fireEvent.change(tenure, { target: { value: '5' } });
        fireEvent.change(tenureUnit, { target: { value: 'months' } });
        expect(tenure).toHaveValue(60);
        expect(screen.getByText('60 months (5 years)')).toBeInTheDocument();

        const originalCreateObjectURL = URL.createObjectURL;
        const originalRevokeObjectURL = URL.revokeObjectURL;
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:calculator-test') });
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
        const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const printWindow = {
            document: { write: vi.fn(), close: vi.fn() },
            focus: vi.fn(),
            print: vi.fn(),
        };
        const openWindow = vi.spyOn(window, 'open').mockReturnValue(printWindow);

        fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
        expect(anchorClick).toHaveBeenCalled();
        expect(URL.createObjectURL).toHaveBeenCalled();
        const csvBlob = URL.createObjectURL.mock.calls[0][0];
        const csvText = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsText(csvBlob);
        });
        expect(csvText).toContain('Loan Tenure,60 months (5 years)');
        expect(csvText).toContain('Month,EMI,Principal Paid,Interest Paid,Balance');
        expect(csvText).toContain('Month 59,');

        fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
        expect(requestPdfDownloadMock).toHaveBeenCalledOnce();
        const pdfBytes = await requestPdfDownloadMock.mock.calls[0][0].source();
        expect(pdfBytes.byteLength).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole('button', { name: /Print/i }));
        expect(openWindow).toHaveBeenCalled();
        expect(printWindow.document.write.mock.calls[0][0]).toContain('60 months (5 years)');
        expect(printWindow.document.write.mock.calls[0][0]).toContain('<th>Principal Paid</th>');
        expect(printWindow.print).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
        expect(principal).toHaveValue(null);
        expect(screen.getByText('Monthly EMI').nextElementSibling).toHaveTextContent(/^₹0$/);
        expect(screen.getByText('Visual Breakdown')).toBeVisible();
        expect(screen.getByText('No repayments to display.')).toBeVisible();
        expect(screen.getByRole('button', { name: /Export CSV/i })).toBeDisabled();
        expect(screen.getByRole('button', { name: /Download PDF/i })).toBeDisabled();
        expect(screen.getByRole('button', { name: /^Print$/i })).toBeDisabled();

        anchorClick.mockRestore();
        openWindow.mockRestore();
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreateObjectURL });
        } else {
            delete URL.createObjectURL;
        }
        if (originalRevokeObjectURL) {
            Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevokeObjectURL });
        } else {
            delete URL.revokeObjectURL;
        }
    });
});

describe('Books Dashboard Updates', () => {
    it('includes Falc shortcut and removes Personalized Bills & Splits', () => {
        expect(MASTER_SHORTCUTS.some((s) => s.label === 'Falc' && s.path === '/books/financial-calculators')).toBe(true);

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <Dashboard />
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(screen.getByText('Fund Segregation')).toBeInTheDocument();
        expect(screen.queryByText('Personalized Bills & Splits')).not.toBeInTheDocument();
    });
});

describe('Books Sidebar Falc Navigation', () => {
    it('opens Falc from Books', () => {
        function CurrentPath() {
            return <output>{useLocation().pathname}</output>;
        }
        render(<QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/books']}>
                <Sidebar isOpen={true} /><CurrentPath />
            </MemoryRouter>
        </QueryClientProvider>);
        const calc = screen.getByRole('button', { name: 'Falc' });
        fireEvent.click(calc);
        expect(screen.getByText('/books/financial-calculators')).toBeInTheDocument();
        expect(calc).toHaveClass('active');
        expect(calc.nextElementSibling).toHaveTextContent('Report');
    });

    it('renders Falc immediately above Report and marks it active on /books/financial-calculators', () => {
        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/books/financial-calculators']}>
                    <Sidebar isOpen={true} onClose={vi.fn()} />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const reportBtn = screen.getByRole('button', { name: /Report/i });
        const calcBtn = screen.getByRole('button', { name: /Falc/i });
        expect(screen.queryByRole('button', { name: /Renewals/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'My Plans' })).toBeNull();
        expect(calcBtn.nextElementSibling).toBe(reportBtn);
        expect(calcBtn.className).toContain('active');
    });
});

it.each(['emi', 'home-loan', 'vehicle-loan', 'loan-prepayment'])('%s includes every repayment through payoff', id => {
    const result = runCalculator(id, { principal: 120000, rate: 12, tenure: 60, tenureUnit: 'months', extraMonthly: 250 });
    const rows = result.scheduleRows;
    expect(rows.length).toBeGreaterThan(12);
    expect(rows.map(row => row.month)).toEqual(rows.map((_, index) => index + 1));
    expect(rows.at(-1).balance).toBe(0);
    expect(rows.reduce((total, row) => total + row.principal, 0)).toBeCloseTo(120000);
    expect(rows.reduce((total, row) => total + row.interest, 0)).toBeCloseTo(result.summaryMetrics.find(metric => ['Total Interest', 'New Interest'].includes(metric.label)).value);
});

it.each([
    ['sip', { monthly: 500, rate: 10, years: 2.25 }, 1, 2],
    ['fd', { principal: 12000, rate: 8, years: 2.5, compounding: 4 }, 1, 2],
    ['rd', { monthly: 500, rate: 8, months: 27 }, 1, 2],
    ['ppf', { annualDeposit: 200000, rate: 7.1, years: 17 }, 1, 2],
    ['epf', { basicSalary: 5000, employeePct: 12, employerPct: 3.67, rate: 8.25, years: 2 }, 1, 2],
    ['compound-interest', { principal: 10000, rate: 7, years: 2.5, compounding: 12 }, 1, 2],
    ['nps', { monthly: 500, rate: 9, currentAge: 55, retireAge: 60, annuityPct: 40 }, 3, null],
])('%s growth rows reconcile with summary and include the final period', (id, inputs, investedIndex, returnsIndex) => {
    const { growthRows, summaryMetrics } = runCalculator(id, inputs);
    const invested = summaryMetrics[investedIndex].value;
    const maturity = summaryMetrics[0].value;
    expect(growthRows.length).toBeGreaterThan(1);
    expect(growthRows.at(-1).balance).toBeCloseTo(maturity);
    expect(growthRows.reduce((sum, row) => sum + row.contribution, 0)).toBeCloseTo(invested);
    expect(growthRows.reduce((sum, row) => sum + row.earnings, 0))
        .toBeCloseTo(returnsIndex === null ? maturity - invested : summaryMetrics[returnsIndex].value);
});

it('shows the investment growth table before inputs and clears it on reset', () => {
    render(<MemoryRouter><FinancialCalculators /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Search calculators...'), { target: { value: 'FD Calculator' } });
    fireEvent.click(screen.getByText('FD Calculator'));
    const table = screen.getByRole('table', { name: 'Investment Growth Breakdown' });
    expect(within(table).getByRole('columnheader', { name: 'Accumulated Balance' })).toBeVisible();
    expect(within(table).getByText('No investment projections to display.')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Deposit Amount'), { target: { value: 10000 } });
    fireEvent.change(screen.getByLabelText('Interest Rate (% p.a.)'), { target: { value: 5 } });
    fireEvent.change(screen.getByLabelText('Tenure (Years)'), { target: { value: 2 } });
    expect(within(table).getByText('Year 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(within(table).getByText('No investment projections to display.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});

it('shows BUY and SELL adjustments only when portfolio targets total 100%', () => {
    render(<InvestmentPortfolio investments={[
        { id: 1, name: 'Equity', type: 'Stocks', amount_invested: 700, current_value: 800 },
        { id: 2, name: 'Fixed Income', type: 'Bonds', amount_invested: 100, current_value: 200 },
    ]} currencySymbol="?" />);
    fireEvent.click(screen.getByRole('button', { name: 'Investment Rebalance' }));
    const dialog = screen.getByRole('dialog', { name: 'Portfolio Rebalancing Calculator' });
    const table = within(dialog).getByRole('table', { name: 'Rebalancing Breakdown' });
    const csv = within(dialog).getByRole('button', { name: 'Export CSV' });
    expect(csv).toBeDisabled();
    expect(within(table).getByRole('columnheader', { name: 'Adjustment Amount' })).toBeVisible();
    const targets = () => within(dialog).getAllByLabelText('Target allocation (%)');
    fireEvent.change(targets()[0], { target: { value: 60 } });
    fireEvent.change(targets()[1], { target: { value: 30 } });
    expect(csv).toBeDisabled();
    fireEvent.change(targets()[1], { target: { value: 40 } });
    expect(within(table).getByRole('row', { name: /Equity.*SELL.*200/ })).toBeVisible();
    expect(within(table).getByRole('row', { name: /Fixed Income.*BUY.*200/ })).toBeVisible();
    expect(csv).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Download PDF' }));
    expect(requestPdfDownloadMock).toHaveBeenLastCalledWith(expect.objectContaining({
        filename: 'Portfolio_Rebalancing_Calculator.pdf',
    }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add Asset' }));
    fireEvent.change(within(dialog).getAllByLabelText('Asset name or class')[2], { target: { value: 'Cash' } });
    fireEvent.click(within(dialog).getAllByLabelText('Cash balance')[2]);
    fireEvent.change(targets()[2], { target: { value: 10 } });
    fireEvent.change(targets()[1], { target: { value: 30 } });
    expect(within(table).getByRole('row', { name: /Cash.*INCREASE.*100/ })).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove asset 3' }));
    expect(csv).toBeDisabled();
    expect(screen.getAllByRole('heading', { name: 'Equity' })).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }));
    expect(within(table).queryByText('BUY')).not.toBeInTheDocument();
    expect(csv).toBeDisabled();
});

const simulatorInputs = {
    purchaseName: 'Test purchase', purchaseAmount: 1200, paymentMethod: 'emi', downPayment: 200,
    loanRate: 0, tenure: 10, tenureUnit: 'months', liquidBalance: 1500, confirmedIncome: 500,
    upcomingBills: 200, existingEmis: 100, plannedSavings: 150, emergencyReserve: 500,
};

it('reconciles Cash and EMI without counting the down payment, planned savings or reserve twice', () => {
    const result = runCalculator('financial-simulator', simulatorInputs);
    const rows = Object.fromEntries(result.detailTables[0].rows.map(([label, ...values]) => [label, values]));
    expect(rows['Immediate Purchase Payment']).toEqual([1200, 200, -1000]);
    expect(rows['Projected Balance After 30 Days']).toEqual([350, 1250, 900]);
    expect(rows['Emergency Reserve Impact']).toEqual([-150, 0, 150]);
    expect(rows['Savings Impact']).toEqual([-150, 0, 150]);
    expect(rows['Remaining Available Cash']).toEqual([0, 750, 750]);
    expect(rows['Total Purchase Cost']).toEqual([1200, 1200, 0]);
    expect(result.scheduleRows).toHaveLength(10);
    expect(runCalculator('financial-simulator', { ...simulatorInputs, downPayment: 1200 }).validationError).toBeTruthy();
    expect(runCalculator('financial-simulator', { ...simulatorInputs, paymentMethod: 'cash' }).scheduleRows).toBeUndefined();
    const interest = runCalculator('financial-simulator', { ...simulatorInputs, loanRate: 12 });
    expect(interest.summaryMetrics[4].value).toBeCloseTo(200 + interest.scheduleRows.reduce((sum, row) => sum + row.payment, 0));
});

it('keeps financing fields conditional and clears a submitted simulation when inputs change', () => {
    render(<MemoryRouter><FinancialCalculators /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Search calculators...'), { target: { value: 'Financial Simulator' } });
    fireEvent.click(screen.getByText('Financial Simulator'));
    expect(screen.queryByLabelText('Down Payment')).not.toBeInTheDocument();
    const comparison = screen.getByRole('table', { name: 'Cash vs EMI Comparison' });
    expect(within(comparison).getByRole('columnheader', { name: 'EMI Purchase' })).toBeVisible();
    const enter = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    enter('Payment Method', 'emi');
    enter('Purchase Name', 'Appliance');
    enter('Purchase Amount', 1200);
    enter('Down Payment', 200);
    enter('Annual Interest Rate (%)', 0);
    enter('Loan Tenure unit', 'months');
    enter('Loan Tenure value', 10);
    enter('Available Liquid Balance', 1500);
    enter('Expected Confirmed Income ? Next 30 Days', 500);
    enter('Upcoming Bills ? Next 30 Days', 200);
    enter('Existing EMIs ? Next 30 Days', 100);
    enter('Planned Savings ? Next 30 Days', 150);
    enter('Emergency Reserve', 500);
    const exportCsv = screen.getByRole('button', { name: 'Export CSV' });
    expect(exportCsv).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Run Simulation' }));
    expect(within(comparison).getByRole('row', { name: /Projected Balance After 30 Days.*350.*1,250.*900/ })).toBeVisible();
    expect(screen.getByRole('table', { name: 'Repayment Schedule' })).toBeVisible();
    expect(exportCsv).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(requestPdfDownloadMock).toHaveBeenLastCalledWith(expect.objectContaining({ filename: 'Financial_Simulator.pdf' }));
    const popup = { document: { write: vi.fn(), close: vi.fn() }, focus: vi.fn(), print: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(popup);
    try {
        fireEvent.click(screen.getByRole('button', { name: 'Print' }));
        expect(popup.document.write).toHaveBeenCalledWith(expect.stringContaining('Cash vs EMI Comparison'));
        expect(popup.document.write).toHaveBeenCalledWith(expect.stringContaining('Repayment Schedule'));
        expect(popup.print).toHaveBeenCalledOnce();
    } finally {
        open.mockRestore();
    }
    enter('Purchase Amount', 1300);
    expect(exportCsv).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.queryByLabelText('Down Payment')).not.toBeInTheDocument();
    expect(within(comparison).getByText(/Run a simulation/)).toBeVisible();
});

it('reconciles retirement balances, inflation and zero-return funding requirements', () => {
    const inputs = { currentAge: 30, retirementAge: 32, existingSavings: 100, monthlyInvestment: 10,
        annualReturn: 0, inflation: 0, monthlyExpenses: 100, retirementDuration: 1, postRetirementReturn: 0 };
    const zero = runCalculator('retirement-wealth', inputs);
    const metrics = Object.fromEntries(zero.summaryMetrics.map(metric => [metric.label, metric.value]));
    expect(metrics['Required Retirement Corpus']).toBe(1200);
    expect(metrics['Estimated Retirement Corpus']).toBe(340);
    expect(metrics['Retirement Funding Surplus or Shortfall']).toBe(-860);
    expect(metrics['Required Monthly Investment']).toBeCloseTo(1100 / 24);
    expect(zero.detailTables[0].rows).toEqual([['1', '31', 100, 120, 220, 0, 220], ['2', '32', 220, 120, 340, 0, 340]]);
    const growth = runCalculator('retirement-wealth', { ...inputs, monthlyInvestment: 0, annualReturn: 10, inflation: 10, postRetirementReturn: 10 });
    expect(growth.summaryMetrics[1].value).toBeCloseTo(121);
    expect(growth.summaryMetrics[2].value).toBeCloseTo(1452);
    expect(growth.summaryMetrics[5].value).toBeCloseTo(121);
    expect(runCalculator('retirement-wealth', { ...inputs, retirementAge: 29 }).validationError).toBeTruthy();
});

it('shows retirement years early and enables exports when the projection is valid', async () => {
    render(<MemoryRouter><FinancialCalculators /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Search calculators...'), { target: { value: 'Retirement & Future Wealth Planner' } });
    fireEvent.click(screen.getByText('Retirement & Future Wealth Planner'));
    const table = screen.getByRole('table', { name: 'Year-by-Year Retirement Projection' });
    const pdf = screen.getByRole('button', { name: 'Download PDF' });
    expect(within(table).getByRole('columnheader', { name: 'Closing Corpus' })).toBeVisible();
    expect(pdf).toBeDisabled();
    const enter = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    enter('Current Age', 30);
    enter('Retirement Age', 32);
    expect(screen.getByText('Years Until Retirement').nextElementSibling).toHaveTextContent('2');
    enter('Existing Retirement Savings', 100);
    enter('Monthly Investment', 10);
    enter('Expected Annual Investment Return (%)', 0);
    enter('Expected Annual Inflation Rate (%)', 0);
    enter('Current Monthly Living Expenses', 100);
    enter('Expected Retirement Duration (Years)', 1);
    enter('Expected Post-Retirement Investment Return (%)', 0);
    expect(within(table).getByRole('row', { name: /2 32.*340/ })).toBeVisible();
    expect(screen.getByRole('img', { name: /Retirement Corpus Growth Over Time/ })).toBeVisible();
    fireEvent.click(pdf);
    const { source } = requestPdfDownloadMock.mock.calls.at(-1)[0];
    expect((await source()).byteLength).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(within(table).getByText(/Enter retirement assumptions/)).toBeVisible();
    expect(pdf).toBeDisabled();
});
