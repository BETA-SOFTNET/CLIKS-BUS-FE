import { planRetirement, simulatePurchase } from './planningCalculations';
import {
    calculatePersonalTax,
    getCurrentIndianFinancialYear,
} from '../../lib/indianTaxCalculator';

export const safeNum = (val, fallback = 0) => {
    if (val === '' || val === null || val === undefined) return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
};

export const nonNeg = (val, fallback = 0) => Math.max(0, safeNum(val, fallback));

export function getLoanTenureMonths(value, unit) {
    if (value === '' || value === null || value === undefined) return null;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const months = unit === 'years' ? amount * 12 : unit === 'months' ? amount : NaN;
    if (!Number.isFinite(months) || months < 1 || months > 600) return null;
    const roundedMonths = Math.round(months);
    return Math.abs(months - roundedMonths) < 1e-8 ? roundedMonths : null;
}

export function formatLoanTenure(value, unit) {
    const months = getLoanTenureMonths(value, unit);
    if (months === null) return 'Invalid loan tenure';
    const unitLabel = unit === 'years' ? 'years' : 'months';
    const rawValue = Number(value);
    const valueLabel = Number.isInteger(rawValue) ? String(rawValue) : rawValue.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return unit === 'years'
        ? `${valueLabel} ${unitLabel} (${months} months)`
        : `${valueLabel} ${unitLabel} (${(months / 12).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} years)`;
}

const isValidNonNegativeInput = (inputs, key, max = 1e15) => {
    if (inputs[key] === '' || inputs[key] === null || inputs[key] === undefined) return false;
    const value = Number(inputs[key]);
    return Number.isFinite(value) && value >= 0 && value <= max;
};

const invalidInputsResult = (message) => ({
    summaryMetrics: [],
    validationError: message,
});

export function calcMonthlyEmi(principal, annualRatePct, tenureMonths) {
    const P = nonNeg(principal);
    const n = Math.max(1, Math.round(nonNeg(tenureMonths, 1)));
    const r = nonNeg(annualRatePct) / 12 / 100;
    if (P === 0) return 0;
    if (r === 0) return P / n;
    return P * (r / -Math.expm1(-n * Math.log1p(r)));
}

export function buildLoanSchedule(principal, annualRatePct, tenureMonths, extraMonthly = 0) {
    const P = nonNeg(principal);
    const n = Math.max(1, Math.round(nonNeg(tenureMonths, 1)));
    const r = nonNeg(annualRatePct) / 12 / 100;
    const baseEmi = calcMonthlyEmi(P, annualRatePct, n);
    const monthlyPay = baseEmi + nonNeg(extraMonthly);

    let balance = P;
    let totalInterest = 0;
    let months = 0;
    const schedule = [];

    while (balance > 0 && months < n * 2 && months < 600) {
        months += 1;
        const interest = balance * r;
        if (monthlyPay <= interest && r > 0) {
            return {
                emi: baseEmi,
                totalInterest: null,
                totalPayment: null,
                months: null,
                nonAmortizing: true,
                schedule: [],
            };
        }
        const scheduledPrincipal = monthlyPay - interest;
        const principalPaid = balance - scheduledPrincipal <= 0.01 ? balance : scheduledPrincipal;
        balance = Math.max(0, balance - principalPaid);
        totalInterest += interest;
        schedule.push({
            month: months,
            payment: principalPaid + interest,
            principal: principalPaid,
            interest,
            balance,
        });
    }

    return {
        emi: baseEmi,
        totalInterest,
        totalPayment: P + totalInterest,
        months,
        nonAmortizing: false,
        schedule,
    };
}

export function calcSipFutureValue(monthlyInvestment, annualRatePct, years) {
    const pmt = nonNeg(monthlyInvestment);
    const n = Math.max(1, Math.round(nonNeg(years, 1) * 12));
    const r = nonNeg(annualRatePct) / 12 / 100;
    const invested = pmt * n;
    if (pmt === 0) return { invested: 0, maturity: 0, returns: 0 };
    if (r === 0) return { invested, maturity: invested, returns: 0 };
    const maturity = pmt * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
    return { invested, maturity, returns: Math.max(0, maturity - invested) };
}

export function calcLumpsumFutureValue(principal, annualRatePct, years, compoundingPerYear = 1) {
    const P = nonNeg(principal);
    const t = nonNeg(years);
    const r = nonNeg(annualRatePct) / 100;
    const n = Math.max(1, Math.round(nonNeg(compoundingPerYear, 1)));
    const maturity = P * Math.pow(1 + r / n, n * t);
    return { invested: P, maturity, returns: Math.max(0, maturity - P) };
}

// The closing balance and cumulative deposits come from the same formulas as the summary.
function buildGrowthSchedule(empty, duration, periodsPerYear, getProjection) {
    if (empty) return [];
    // Keep long projections readable and retain the final partial period.
    const interval = Math.max(1, Math.ceil(duration / periodsPerYear / 100)) * periodsPerYear;
    const rows = [];
    let previous = { invested: 0, returns: 0 };
    for (let elapsed = 0; elapsed < duration || !rows.length;) {
        const end = Math.min(duration, elapsed + interval);
        const projected = getProjection(end);
        const unit = periodsPerYear === 12 ? 'Month' : 'Year';
        rows.push({
            period: end === 0 ? 'Initial' : `${unit} ${end}`,
            contribution: projected.invested - previous.invested,
            earnings: projected.returns - previous.returns,
            balance: projected.maturity,
        });
        previous = projected;
        elapsed = end;
    }
    return rows;
}

const sipSchedule = (empty, monthly, rate, years) =>
    buildGrowthSchedule(empty, Math.max(1, Math.round(years * 12)), 12,
        months => calcSipFutureValue(monthly, rate, months / 12));

export function runCalculator(id, inputs = {}, { empty = false } = {}) {
    const f = (key, fallback = 0) => empty ? 0 : nonNeg(inputs[key], fallback);
    const inputNumber = value => empty ? 0 : Number(value);
    const tenureLabel = (value, unit) => empty ? '0 months' : formatLoanTenure(value, unit);
    const decision = value => empty ? 'Not calculated' : value;

    switch (id) {
        case 'financial-simulator':
            return simulatePurchase(inputs, empty, getLoanTenureMonths, buildLoanSchedule);
        case 'retirement-wealth':
            return planRetirement(inputs, empty);

        // ─── 1. LOAN & DEBT (9) ───────────────────────────────────────────
        case 'emi':
        case 'home-loan':
        case 'vehicle-loan': {
            const months = getLoanTenureMonths(inputs.tenure, inputs.tenureUnit);
            if (!empty && months === null) return invalidInputsResult('Enter a valid loan tenure from 1 to 600 months.');
            const principal = f('principal', id === 'home-loan' ? 3000000 : id === 'vehicle-loan' ? 800000 : 500000);
            const rate = f('rate', id === 'home-loan' ? 8.5 : id === 'vehicle-loan' ? 9.5 : 10.5);
            const res = buildLoanSchedule(principal, rate, months);
            return {
                summaryMetrics: [
                    { label: 'Monthly EMI', value: res.emi, format: 'currency', primary: true },
                    { label: 'Principal Amount', value: principal, format: 'currency' },
                    { label: 'Total Interest', value: res.totalInterest, format: 'currency' },
                    { label: 'Total Repayment', value: res.totalPayment, format: 'currency' },
                ],
                breakdownRows: [
                    ['Loan Tenure', tenureLabel(inputs.tenure, inputs.tenureUnit)],
                    ['Interest Rate (p.a.)', `${rate}%`],
                    ['Interest Share', `${res.totalPayment > 0 ? ((res.totalInterest / res.totalPayment) * 100).toFixed(1) : 0}%`],
                ],
                chartData: [
                    { label: 'Principal', value: principal, color: '#1B6B3A' },
                    { label: 'Total Interest', value: res.totalInterest, color: '#D97706' },
                ],
                scheduleRows: res.schedule,
                assumptions: 'Reducing balance monthly compounding EMI formula.',
            };
        }

        case 'loan-eligibility': {
            const months = getLoanTenureMonths(inputs.tenure, inputs.tenureUnit);
            if (!empty && months === null) return invalidInputsResult('Enter a valid loan tenure from 1 to 600 months.');
            const monthlyIncome = f('monthlyIncome', 80000);
            const existingEmis = f('existingEmis', 5000);
            const foirPct = empty ? 0 : Math.min(80, Math.max(20, f('foir', 50)));
            const rate = f('rate', 8.75);
            const maxEmi = Math.max(0, (monthlyIncome * (foirPct / 100)) - existingEmis);
            const r = rate / 12 / 100;
            const eligibleAmount =
                maxEmi <= 0
                    ? 0
                    : r === 0
                    ? maxEmi * months
                    : (maxEmi * (Math.pow(1 + r, months) - 1)) / (r * Math.pow(1 + r, months));
            return {
                summaryMetrics: [
                    { label: 'Eligible Loan Amount', value: eligibleAmount, format: 'currency', primary: true },
                    { label: 'Max Affordable EMI', value: maxEmi, format: 'currency' },
                    { label: 'Monthly Income', value: monthlyIncome, format: 'currency' },
                    { label: 'Existing EMIs', value: existingEmis, format: 'currency' },
                ],
                breakdownRows: [
                    ['FOIR Ratio Applied', `${foirPct}%`],
                    ['Interest Rate', `${rate}% p.a.`],
                    ['Loan Tenure', tenureLabel(inputs.tenure, inputs.tenureUnit)],
                ],
                assumptions: `Assumes ${foirPct}% Fixed Obligation to Income Ratio (FOIR) net of existing EMIs.`,
            };
        }

        case 'loan-interest': {
            const months = getLoanTenureMonths(inputs.tenure, inputs.tenureUnit);
            if (!empty && months === null) return invalidInputsResult('Enter a valid loan tenure from 1 to 600 months.');
            const principal = f('principal', 500000);
            const rate = f('rate', 11);
            const res = buildLoanSchedule(principal, rate, months);
            return {
                summaryMetrics: [
                    { label: 'Total Interest', value: res.totalInterest, format: 'currency', primary: true },
                    { label: 'Monthly EMI', value: res.emi, format: 'currency' },
                    { label: 'Total Repayment', value: res.totalPayment, format: 'currency' },
                    { label: 'Effective Cost %', value: principal > 0 ? (res.totalInterest / principal) * 100 : 0, format: 'percent' },
                ],
                breakdownRows: [['Loan Tenure', tenureLabel(inputs.tenure, inputs.tenureUnit)]],
                chartData: [
                    { label: 'Principal', value: principal, color: '#1B6B3A' },
                    { label: 'Interest', value: res.totalInterest, color: '#DC2626' },
                ],
                assumptions: 'Standard monthly reducing-balance loan interest computation.',
            };
        }

        case 'loan-prepayment': {
            const months = getLoanTenureMonths(inputs.tenure, inputs.tenureUnit);
            if (!empty && months === null) return invalidInputsResult('Enter a valid loan tenure from 1 to 600 months.');
            const principal = f('principal', 2000000);
            const rate = f('rate', 8.75);
            const extraMonthly = f('extraMonthly', 5000);
            const baseline = buildLoanSchedule(principal, rate, months, 0);
            const accelerated = buildLoanSchedule(principal, rate, months, extraMonthly);
            const interestSaved = Math.max(0, baseline.totalInterest - accelerated.totalInterest);
            const monthsSaved = Math.max(0, baseline.months - accelerated.months);
            return {
                summaryMetrics: [
                    { label: 'Interest Saved', value: interestSaved, format: 'currency', primary: true },
                    { label: 'Months Saved', value: monthsSaved, format: 'number' },
                    { label: 'Original Interest', value: baseline.totalInterest, format: 'currency' },
                    { label: 'New Interest', value: accelerated.totalInterest, format: 'currency' },
                ],
                breakdownRows: [
                    ['Original Loan Tenure', tenureLabel(inputs.tenure, inputs.tenureUnit)],
                    ['Regular Monthly EMI', baseline.emi],
                    ['Extra Monthly Prepayment', extraMonthly],
                    ['New Payoff Duration', accelerated.months === null ? 'Not amortizing' : tenureLabel(accelerated.months, 'months')],
                ],
                chartData: [
                    { label: 'Original Interest', value: baseline.totalInterest, color: '#DC2626' },
                    { label: 'With Prepayment', value: accelerated.totalInterest, color: '#1B6B3A' },
                ],
                scheduleRows: accelerated.schedule,
                assumptions: 'Assumes consistent extra monthly principal prepayment with zero prepayment penalty.',
            };
        }

        case 'loan-comparison': {
            const mA = getLoanTenureMonths(inputs.tenureA, inputs.tenureAUnit);
            const mB = getLoanTenureMonths(inputs.tenureB, inputs.tenureBUnit);
            if (!empty && (mA === null || mB === null)) return invalidInputsResult('Enter valid loan tenures from 1 to 600 months for both offers.');
            const pA = f('principalA', 1000000);
            const rA = f('rateA', 8.5);
            const pB = f('principalB', 1000000);
            const rB = f('rateB', 9.2);
            const resA = buildLoanSchedule(pA, rA, mA);
            const resB = buildLoanSchedule(pB, rB, mB);
            const diff = Math.abs(resA.totalPayment - resB.totalPayment);
            const cheaper = resA.totalPayment <= resB.totalPayment ? 'Loan A' : 'Loan B';
            return {
                summaryMetrics: [
                    { label: 'Better Option', value: decision(cheaper), format: 'text', primary: true },
                    { label: 'Total Savings', value: diff, format: 'currency' },
                    { label: 'Loan A EMI', value: resA.emi, format: 'currency' },
                    { label: 'Loan B EMI', value: resB.emi, format: 'currency' },
                ],
                breakdownRows: [
                    ['Loan A Tenure', tenureLabel(inputs.tenureA, inputs.tenureAUnit)],
                    ['Loan B Tenure', tenureLabel(inputs.tenureB, inputs.tenureBUnit)],
                    ['Loan A Total Interest', Math.round(resA.totalInterest)],
                    ['Loan B Total Interest', Math.round(resB.totalInterest)],
                    ['Loan A Total Repayment', Math.round(resA.totalPayment)],
                    ['Loan B Total Repayment', Math.round(resB.totalPayment)],
                ],
                chartData: [
                    { label: 'Loan A Total', value: resA.totalPayment, color: '#1B6B3A' },
                    { label: 'Loan B Total', value: resB.totalPayment, color: '#2563EB' },
                ],
                assumptions: 'Compares total repayment outflow across two reducing-balance loan offers.',
            };
        }

        case 'debt-to-income': {
            const monthlyIncome = f('monthlyIncome', 75000);
            const monthlyDebt = f('monthlyDebt', 22000);
            const dti = monthlyIncome > 0 ? (monthlyDebt / monthlyIncome) * 100 : 0;
            const status = dti <= 35 ? 'Healthy (≤ 35%)' : dti <= 50 ? 'Moderate (36–50%)' : 'High Risk (> 50%)';
            return {
                summaryMetrics: [
                    { label: 'Debt-to-Income Ratio', value: dti, format: 'percent', primary: true },
                    { label: 'Risk Band', value: decision(status), format: 'text' },
                    { label: 'Monthly Debt', value: monthlyDebt, format: 'currency' },
                    { label: 'Remaining Income', value: Math.max(0, monthlyIncome - monthlyDebt), format: 'currency' },
                ],
                assumptions: 'DTI = (Total Monthly Debt Obligations / Gross Monthly Income) × 100.',
            };
        }

        case 'credit-card-payoff': {
            const balance = f('balance', 50000);
            const apr = f('apr', 36);
            const monthlyPay = f('monthlyPayment', 5000);
            const r = apr / 12 / 100;
            let bal = balance;
            let months = 0;
            let interestTotal = 0;
            if (bal > 0 && monthlyPay <= bal * r && r > 0) {
                return {
                    summaryMetrics: [
                        { label: 'Payoff Status', value: 'Insufficient Payment', format: 'text', primary: true },
                        { label: 'Min Monthly Interest', value: bal * r, format: 'currency' },
                        { label: 'Current Balance', value: balance, format: 'currency' },
                    ],
                    assumptions: 'Monthly payment must exceed first-month interest to amortize credit card debt.',
                };
            }
            while (bal > 0.01 && months < 600) {
                months += 1;
                const intr = bal * r;
                const pPaid = Math.min(bal, monthlyPay - intr);
                bal = Math.max(0, bal - pPaid);
                interestTotal += intr;
            }
            return {
                summaryMetrics: [
                    { label: 'Payoff Duration', value: `${months} months`, format: 'text', primary: true },
                    { label: 'Total Interest', value: interestTotal, format: 'currency' },
                    { label: 'Total Repayment', value: balance + interestTotal, format: 'currency' },
                    { label: 'Current Balance', value: balance, format: 'currency' },
                ],
                assumptions: 'Assumes fixed monthly payment and no additional card charges.',
            };
        }

        case 'credit-card-minimum-payment': {
            const balanceInput = inputs.balance;
            const annualRateInput = inputs.annualRate;
            const minPctInput = inputs.minimumPaymentPct;
            const minimumInput = inputs.minimumPaymentAmount;
            if (!empty && (
                !isValidNonNegativeInput(inputs, 'balance') ||
                !isValidNonNegativeInput(inputs, 'annualRate', 1000) ||
                !isValidNonNegativeInput(inputs, 'minimumPaymentPct', 100) ||
                !isValidNonNegativeInput(inputs, 'minimumPaymentAmount')
            )) {
                return invalidInputsResult('Enter a non-negative balance, rate, percentage (0–100) and minimum amount.');
            }

            const startingBalance = inputNumber(balanceInput);
            const annualRate = inputNumber(annualRateInput);
            const minimumPct = inputNumber(minPctInput) / 100;
            const minimumAmount = inputNumber(minimumInput);
            const monthlyRate = annualRate / 1200;
            let balance = startingBalance;
            let totalInterest = 0;
            let totalRepayment = 0;
            let firstPayment = 0;
            let payoffMonths = 0;

            while (balance > 0.005 && payoffMonths < 1200) {
                const interest = balance * monthlyRate;
                const statementBalance = balance + interest;
                const payment = Math.min(statementBalance, Math.max(statementBalance * minimumPct, minimumAmount));
                if (payoffMonths === 0) firstPayment = payment;
                if (payment <= interest + 1e-8 && balance > 0.005) {
                    return {
                        summaryMetrics: [
                            { label: 'Estimated Monthly Payment', value: firstPayment, format: 'currency', primary: true },
                            { label: 'Total Interest', value: 'Not amortizing', format: 'text' },
                            { label: 'Total Repayment', value: 'Not amortizing', format: 'text' },
                            { label: 'Estimated Payoff Duration', value: 'Not amortizing', format: 'text' },
                        ],
                        warning: 'The minimum-payment rule does not cover interest. Increase the percentage or minimum amount to amortize this balance.',
                        assumptions: 'Payment is the greater of the entered percentage of the statement balance or the fixed minimum amount, capped at the amount due. No new purchases are included.',
                    };
                }

                const principalPaid = Math.min(balance, payment - interest);
                balance = Math.max(0, balance - principalPaid);
                totalInterest += interest;
                totalRepayment += payment;
                payoffMonths += 1;
            }

            if (balance > 0.005) {
                return {
                    summaryMetrics: [
                        { label: 'Estimated Monthly Payment', value: firstPayment, format: 'currency', primary: true },
                        { label: 'Total Interest', value: 'Beyond estimate horizon', format: 'text' },
                        { label: 'Total Repayment', value: 'Beyond estimate horizon', format: 'text' },
                        { label: 'Estimated Payoff Duration', value: 'Over 1,200 months', format: 'text' },
                    ],
                    warning: 'The estimated payoff exceeds the 1,200-month calculation limit.',
                };
            }

            return {
                summaryMetrics: [
                    { label: 'Estimated Monthly Payment', value: firstPayment, format: 'currency', primary: true },
                    { label: 'Total Interest', value: totalInterest, format: 'currency' },
                    { label: 'Total Repayment', value: totalRepayment, format: 'currency' },
                    { label: 'Estimated Payoff Duration', value: `${payoffMonths} months`, format: 'text' },
                ],
                assumptions: 'Payment is the greater of the entered percentage of the statement balance or the fixed minimum amount, capped at the amount due. No new purchases are included.',
            };
        }

        case 'credit-card-utilization': {
            if (!empty && (
                !isValidNonNegativeInput(inputs, 'creditLimit') ||
                Number(inputs.creditLimit) <= 0 ||
                !isValidNonNegativeInput(inputs, 'outstandingBalance')
            )) {
                return invalidInputsResult('Enter a credit limit greater than zero and a non-negative outstanding balance.');
            }
            const limit = inputNumber(inputs.creditLimit);
            const balance = inputNumber(inputs.outstandingBalance);
            const utilization = empty ? 0 : (balance / limit) * 100;
            return {
                summaryMetrics: [
                    { label: 'Credit Utilization', value: utilization, format: 'percent', primary: true },
                    { label: 'Available Credit Limit', value: Math.max(0, limit - balance), format: 'currency' },
                    { label: 'Utilized Amount', value: balance, format: 'currency' },
                ],
                assumptions: 'Utilization = outstanding balance ÷ total credit limit. Balances above the limit can result in utilization above 100%.',
            };
        }

        case 'loan-processing-fee': {
            if (!empty && (
                !isValidNonNegativeInput(inputs, 'loanAmount') ||
                !isValidNonNegativeInput(inputs, 'feeValue') ||
                !isValidNonNegativeInput(inputs, 'taxPct', 100) ||
                !isValidNonNegativeInput(inputs, 'otherCharges')
            )) {
                return invalidInputsResult('Enter non-negative amounts and a tax rate from 0% to 100%.');
            }
            const loanAmount = inputNumber(inputs.loanAmount);
            const feeValue = inputNumber(inputs.feeValue);
            const taxPct = inputNumber(inputs.taxPct);
            const otherCharges = inputNumber(inputs.otherCharges);
            if (inputs.feeType === 'percentage' && feeValue > 100) {
                return invalidInputsResult('Processing fee percentage must be between 0% and 100%.');
            }
            const processingFee = inputs.feeType === 'fixed' ? feeValue : (loanAmount * feeValue) / 100;
            const taxAmount = processingFee * (taxPct / 100);
            const totalCharges = processingFee + taxAmount + otherCharges;
            const deducted = inputs.deductionMode !== 'separate';
            const netDisbursement = deducted ? Math.max(0, loanAmount - totalCharges) : loanAmount;
            return {
                summaryMetrics: [
                    { label: 'Processing Fee', value: processingFee, format: 'currency', primary: true },
                    { label: 'Tax on Processing Fee', value: taxAmount, format: 'currency' },
                    { label: 'Total Charges', value: totalCharges, format: 'currency' },
                    { label: 'Net Loan Disbursement', value: netDisbursement, format: 'currency' },
                ],
                breakdownRows: [
                    ['Other Charges', otherCharges],
                    ['Charges are', deducted ? 'Deducted from loan amount' : 'Paid separately'],
                    ['Charges paid separately', deducted ? 0 : totalCharges],
                ],
                warning: deducted && totalCharges > loanAmount ? 'Charges exceed the loan amount; the displayed disbursement is floored at zero.' : undefined,
                assumptions: 'Tax is applied to the processing fee only. Other charges are added as entered; their tax treatment may differ by lender.',
            };
        }

        // ─── 2. SAVINGS & INVESTMENT (12) ─────────────────────────────────
        case 'sip': {
            const monthly = f('monthly', 10000);
            const rate = f('rate', 12);
            const years = f('years', 10);
            const res = calcSipFutureValue(monthly, rate, years);
            return {
                summaryMetrics: [
                    { label: 'Estimated Maturity Value', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Total Invested', value: res.invested, format: 'currency' },
                    { label: 'Estimated Market Returns', value: res.returns, format: 'currency' },
                ],
                chartData: [
                    { label: 'Invested', value: res.invested, color: '#2563EB' },
                    { label: 'Est. Returns', value: res.returns, color: '#1B6B3A' },
                ],
                growthRows: sipSchedule(empty, monthly, rate, years),
                assumptions: 'Market-linked returns are estimated and not guaranteed; compounded monthly.',
            };
        }

        case 'lumpsum': {
            const principal = f('principal', 100000);
            const rate = f('rate', 12);
            const years = f('years', 10);
            const res = calcLumpsumFutureValue(principal, rate, years, 1);
            return {
                summaryMetrics: [
                    { label: 'Estimated Maturity Value', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Invested Amount', value: res.invested, format: 'currency' },
                    { label: 'Estimated Returns', value: res.returns, format: 'currency' },
                ],
                chartData: [
                    { label: 'Invested', value: res.invested, color: '#2563EB' },
                    { label: 'Est. Returns', value: res.returns, color: '#1B6B3A' },
                ],
                growthRows: buildGrowthSchedule(empty, years, 1, year => calcLumpsumFutureValue(principal, rate, year, 1)),
                assumptions: 'Market-linked returns are projected assuming annual compounding.',
            };
        }

        case 'fd': {
            const principal = f('principal', 100000);
            const rate = f('rate', 7.0);
            const years = f('years', 5);
            const comp = Math.max(1, f('compounding', 4));
            const res = calcLumpsumFutureValue(principal, rate, years, comp);
            return {
                summaryMetrics: [
                    { label: 'Maturity Amount (Guaranteed)', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Principal Deposited', value: res.invested, format: 'currency' },
                    { label: 'Total Interest Earned', value: res.returns, format: 'currency' },
                ],
                chartData: [
                    { label: 'Principal', value: res.invested, color: '#1B6B3A' },
                    { label: 'Interest', value: res.returns, color: '#10B981' },
                ],
                growthRows: buildGrowthSchedule(empty, years, 1, year => calcLumpsumFutureValue(principal, rate, year, comp)),
                assumptions: `Fixed deposit returns compounded ${comp}x/year (before TDS if applicable).`,
            };
        }

        case 'rd': {
            const monthly = f('monthly', 5000);
            const rate = f('rate', 6.8);
            const months = Math.max(1, Math.round(f('months', 36)));
            // Sum the same quarterly-compounded deposits as a geometric series.
            const monthlyLogGrowth = Math.log1p(rate / 400) / 3;
            const project = count => {
                const invested = monthly * count;
                const maturity = monthly === 0 || monthlyLogGrowth === 0
                    ? invested
                    : monthly * Math.exp(monthlyLogGrowth) * Math.expm1(count * monthlyLogGrowth) / Math.expm1(monthlyLogGrowth);
                return { invested, maturity, returns: Math.max(0, maturity - invested) };
            };
            const { invested, maturity, returns: interest } = project(months);
            return {
                summaryMetrics: [
                    { label: 'Maturity Amount', value: maturity, format: 'currency', primary: true },
                    { label: 'Total Deposited', value: invested, format: 'currency' },
                    { label: 'Interest Earned', value: interest, format: 'currency' },
                ],
                chartData: [
                    { label: 'Deposited', value: invested, color: '#2563EB' },
                    { label: 'Interest', value: interest, color: '#1B6B3A' },
                ],
                growthRows: buildGrowthSchedule(empty, months, 12, project),
                assumptions: 'Indian bank RD standard quarterly compounding model.',
            };
        }

        case 'ppf': {
            const annualDeposit = Math.min(150000, f('annualDeposit', 100000));
            const rate = f('rate', 7.1);
            const years = Math.max(15, Math.round(f('years', 15)));
            const r = rate / 100;
            const project = count => {
                const invested = annualDeposit * count;
                const maturity = annualDeposit === 0 || r === 0
                    ? invested
                    : annualDeposit * (1 + r) * Math.expm1(count * Math.log1p(r)) / r;
                return { invested, maturity, returns: Math.max(0, maturity - invested) };
            };
            const { maturity: balance, invested, returns: interest } = project(years);
            return {
                summaryMetrics: [
                    { label: 'PPF Maturity Value', value: balance, format: 'currency', primary: true },
                    { label: 'Total Invested', value: invested, format: 'currency' },
                    { label: 'Tax-Free Interest', value: interest, format: 'currency' },
                ],
                chartData: [
                    { label: 'Invested', value: invested, color: '#2563EB' },
                    { label: 'Interest', value: interest, color: '#1B6B3A' },
                ],
                growthRows: buildGrowthSchedule(empty, years, 1, project),
                assumptions: 'Max ₹1,50,000/year PPF cap applied; EEE tax-exempt under Indian law.',
            };
        }

        case 'epf': {
            const basicSalary = f('basicSalary', 40000);
            const empPct = Math.min(100, f('employeePct', 12));
            const erPct = Math.min(100, f('employerPct', 3.67));
            const rate = f('rate', 8.25);
            const years = Math.max(1, Math.round(f('years', 20)));
            const monthlyContrib = basicSalary * ((empPct + erPct) / 100);
            const res = calcSipFutureValue(monthlyContrib, rate, years);
            return {
                summaryMetrics: [
                    { label: 'Estimated EPF Corpus', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Total Contributions', value: res.invested, format: 'currency' },
                    { label: 'Interest Earned', value: res.returns, format: 'currency' },
                    { label: 'Monthly Contribution', value: monthlyContrib, format: 'currency' },
                ],
                growthRows: sipSchedule(empty, monthlyContrib, rate, years),
                assumptions: 'Assumes constant basic salary and EPFO-notified annual interest rate.',
            };
        }

        case 'compound-interest': {
            const principal = f('principal', 100000);
            const rate = f('rate', 8);
            const years = f('years', 5);
            const freq = Math.max(1, f('compounding', 4));
            const res = calcLumpsumFutureValue(principal, rate, years, freq);
            return {
                summaryMetrics: [
                    { label: 'Total Amount', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Principal', value: res.invested, format: 'currency' },
                    { label: 'Compound Interest', value: res.returns, format: 'currency' },
                ],
                growthRows: buildGrowthSchedule(empty, years, 1, year => calcLumpsumFutureValue(principal, rate, year, freq)),
                assumptions: `A = P × (1 + r/n)^(n×t) with n = ${freq} compounding periods/year.`,
            };
        }

        case 'simple-interest': {
            const principal = f('principal', 100000);
            const rate = f('rate', 8);
            const years = f('years', 5);
            const interest = (principal * rate * years) / 100;
            return {
                summaryMetrics: [
                    { label: 'Simple Interest', value: interest, format: 'currency', primary: true },
                    { label: 'Principal', value: principal, format: 'currency' },
                    { label: 'Total Maturity', value: principal + interest, format: 'currency' },
                ],
                assumptions: 'SI = (P × R × T) / 100.',
            };
        }

        case 'roi': {
            const invested = f('invested', 100000);
            const returned = f('returned', 145000);
            const gain = returned - invested;
            const roiPct = invested > 0 ? (gain / invested) * 100 : 0;
            return {
                summaryMetrics: [
                    { label: 'ROI %', value: roiPct, format: 'percent', primary: true },
                    { label: 'Net Gain / Loss', value: gain, format: 'currency' },
                    { label: 'Amount Invested', value: invested, format: 'currency' },
                    { label: 'Final Value', value: returned, format: 'currency' },
                ],
                assumptions: 'ROI = ((Final Value − Initial Investment) / Initial Investment) × 100.',
            };
        }

        case 'cagr': {
            const initial = f('initial', 100000);
            const finalVal = f('finalValue', 200000);
            const years = Math.max(0.1, f('years', 5));
            const cagrPct = initial > 0 ? (Math.pow(finalVal / initial, 1 / years) - 1) * 100 : 0;
            return {
                summaryMetrics: [
                    { label: 'CAGR %', value: cagrPct, format: 'percent', primary: true },
                    { label: 'Total Growth', value: finalVal - initial, format: 'currency' },
                    { label: 'Initial Value', value: initial, format: 'currency' },
                    { label: 'Final Value', value: finalVal, format: 'currency' },
                ],
                assumptions: 'CAGR = (Final / Initial)^(1 / Years) − 1.',
            };
        }

        case 'swp': {
            const corpus = f('corpus', 1000000);
            const withdrawal = f('monthlyWithdrawal', 10000);
            const rate = f('rate', 8);
            const months = Math.max(1, Math.round(f('years', 5) * 12));
            const r = rate / 12 / 100;
            let bal = corpus;
            let totalWithdrawn = 0;
            for (let m = 0; m < months; m += 1) {
                bal = bal * (1 + r);
                const w = Math.min(bal, withdrawal);
                bal = Math.max(0, bal - w);
                totalWithdrawn += w;
                if (bal <= 0) break;
            }
            return {
                summaryMetrics: [
                    { label: 'Remaining Balance', value: bal, format: 'currency', primary: true },
                    { label: 'Total Withdrawn', value: totalWithdrawn, format: 'currency' },
                    { label: 'Initial Corpus', value: corpus, format: 'currency' },
                ],
                assumptions: 'Market-linked return assumption; withdrawals happen monthly at end of period.',
            };
        }

        case 'nps': {
            const monthly = f('monthly', 5000);
            const currentAge = Math.min(59, Math.max(18, Math.round(f('currentAge', 30))));
            const retireAge = Math.max(currentAge + 1, Math.min(75, Math.round(f('retireAge', 60))));
            const rate = f('rate', 10);
            const annuityPct = Math.min(100, Math.max(40, f('annuityPct', 40)));
            const years = retireAge - currentAge;
            const res = calcSipFutureValue(monthly, rate, years);
            const annuityCorpus = res.maturity * (annuityPct / 100);
            const lumpSum = res.maturity - annuityCorpus;
            return {
                summaryMetrics: [
                    { label: 'Estimated NPS Corpus', value: res.maturity, format: 'currency', primary: true },
                    { label: 'Lumpsum Withdrawal', value: lumpSum, format: 'currency' },
                    { label: 'Annuity Corpus', value: annuityCorpus, format: 'currency' },
                    { label: 'Total Invested', value: res.invested, format: 'currency' },
                ],
                growthRows: sipSchedule(empty, monthly, rate, years),
                assumptions: 'Market-linked NPS projection; minimum 40% annuity allocation at age 60.',
            };
        }

        case 'chit-fund': {
            if (!empty && (
                !isValidNonNegativeInput(inputs, 'chitValue') ||
                !isValidNonNegativeInput(inputs, 'durationMonths', 600) ||
                Number(inputs.durationMonths) < 1 ||
                !Number.isInteger(Number(inputs.durationMonths)) ||
                !isValidNonNegativeInput(inputs, 'monthlyContribution') ||
                !isValidNonNegativeInput(inputs, 'auctionDiscountPct', 100) ||
                !isValidNonNegativeInput(inputs, 'foremanCommissionPct', 100) ||
                !isValidNonNegativeInput(inputs, 'estimatedMonthlyDividend')
            )) {
                return invalidInputsResult('Enter a positive duration (up to 600 months) and non-negative values; percentages must be 0–100%.');
            }
            const chitValue = inputNumber(inputs.chitValue);
            const duration = inputNumber(inputs.durationMonths);
            const contribution = inputNumber(inputs.monthlyContribution);
            const discount = (empty ? 0 : chitValue * Number(inputs.auctionDiscountPct) / 100);
            const commission = (empty ? 0 : chitValue * Number(inputs.foremanCommissionPct) / 100);
            const estimatedDividend = (empty ? 0 : Number(inputs.estimatedMonthlyDividend) * duration);
            const netPayout = Math.max(0, chitValue - discount + estimatedDividend);
            const totalContribution = contribution * duration;
            const netBenefit = netPayout - totalContribution;
            return {
                summaryMetrics: [
                    { label: 'Total Contribution', value: totalContribution, format: 'currency', primary: true },
                    { label: 'Estimated Dividend', value: estimatedDividend, format: 'currency' },
                    { label: 'Estimated Net Payout', value: netPayout, format: 'currency' },
                    { label: netBenefit >= 0 ? 'Estimated Net Benefit' : 'Estimated Net Cost', value: Math.abs(netBenefit), format: 'currency' },
                ],
                breakdownRows: [
                    ['Auction Discount Amount', discount],
                    ['Foreman Commission (shown separately)', commission],
                ],
                assumptions: 'Simplified estimate: the entered monthly dividend is multiplied by the full duration and added to the chit payout after auction discount. Foreman commission is shown separately because schemes handle its collection and dividend treatment differently. Actual distributions vary by scheme and auction; payouts are not guaranteed.',
            };
        }

        // ─── 3. TAX & SALARY (9) ──────────────────────────────────────────
        case 'income-tax': {
            const taxYear = inputs.taxYear || getCurrentIndianFinancialYear();
            const regime = inputs.regime === 'old' ? 'old' : 'new';
            const gross = f('grossIncome', 1200000);
            const ded = f('deductions', 150000);
            const calc = calculatePersonalTax({
                taxYear,
                regime,
                income: { salary: gross },
                deductions: { otherDeductions: ded },
            });
            return {
                summaryMetrics: [
                    { label: 'Total Tax Liability', value: calc.totalTaxLiability, format: 'currency', primary: true },
                    { label: 'Taxable Income', value: calc.totalTaxableIncome, format: 'currency' },
                    { label: 'Standard Deduction', value: empty ? 0 : calc.exemptionBreakdown.standardDeduction, format: 'currency' },
                    { label: 'Effective Tax Rate', value: gross > 0 ? (calc.totalTaxLiability / gross) * 100 : 0, format: 'percent' },
                ],
                breakdownRows: [
                    ['Financial Year', `FY ${taxYear} (${calc.assessmentYear})`],
                    ['Slab Tax (Before 87A Rebate)', `₹${Math.round(calc.taxBeforeRebate).toLocaleString('en-IN')}`],
                    ['Section 87A Rebate', `-₹${Math.round(calc.rebate).toLocaleString('en-IN')}`],
                    ['Surcharge', `₹${Math.round(calc.surcharge).toLocaleString('en-IN')}`],
                    ['Health & Education Cess (4%)', `₹${Math.round(calc.cess).toLocaleString('en-IN')}`],
                ],
                assumptions: `Calculated using verified Indian Income Tax slabs for FY ${taxYear}.`,
            };
        }

        case 'old-vs-new-regime': {
            const taxYear = inputs.taxYear || getCurrentIndianFinancialYear();
            const gross = f('grossIncome', 1200000);
            const ded = f('deductions', 200000);
            const newCalc = calculatePersonalTax({ taxYear, regime: 'new', income: { salary: gross } });
            const oldCalc = calculatePersonalTax({ taxYear, regime: 'old', income: { salary: gross }, deductions: { otherDeductions: ded } });
            const diff = Math.abs(newCalc.totalTaxLiability - oldCalc.totalTaxLiability);
            const recommended = newCalc.totalTaxLiability <= oldCalc.totalTaxLiability ? 'New Regime' : 'Old Regime';
            return {
                summaryMetrics: [
                    { label: 'Recommended Regime', value: decision(recommended), format: 'text', primary: true },
                    { label: 'Tax Saved', value: diff, format: 'currency' },
                    { label: 'New Regime Tax', value: newCalc.totalTaxLiability, format: 'currency' },
                    { label: 'Old Regime Tax', value: oldCalc.totalTaxLiability, format: 'currency' },
                ],
                chartData: [
                    { label: 'New Regime', value: newCalc.totalTaxLiability, color: '#1B6B3A' },
                    { label: 'Old Regime', value: oldCalc.totalTaxLiability, color: '#2563EB' },
                ],
                assumptions: `Side-by-side comparison for FY ${taxYear} using verified Indian tax slabs.`,
            };
        }

        case 'gst': {
            const amount = f('amount', 10000);
            const gstRate = f('rate', 18);
            const mode = inputs.mode === 'inclusive' ? 'inclusive' : 'exclusive';
            let base = amount;
            let gstAmt = 0;
            let total = amount;
            if (mode === 'exclusive') {
                gstAmt = (amount * gstRate) / 100;
                total = amount + gstAmt;
            } else {
                base = amount / (1 + gstRate / 100);
                gstAmt = amount - base;
            }
            return {
                summaryMetrics: [
                    { label: 'Total Amount (Incl. GST)', value: total, format: 'currency', primary: true },
                    { label: 'Base Amount (Excl. GST)', value: base, format: 'currency' },
                    { label: 'Total GST', value: gstAmt, format: 'currency' },
                    { label: 'CGST / SGST (each)', value: gstAmt / 2, format: 'currency' },
                ],
                assumptions: `Mode: ${mode === 'inclusive' ? 'GST Inclusive' : 'GST Exclusive'} at ${gstRate}% GST.`,
            };
        }

        case 'hra': {
            const basic = f('basicSalary', 600000);
            const hraReceived = f('hraReceived', 240000);
            const rentPaid = f('rentPaid', 180000);
            const isMetro = inputs.metro !== 'non-metro';
            const cond1 = hraReceived;
            const cond2 = Math.max(0, rentPaid - basic * 0.1);
            const cond3 = basic * (isMetro ? 0.5 : 0.4);
            const exemptHra = Math.max(0, Math.min(cond1, cond2, cond3));
            const taxableHra = Math.max(0, hraReceived - exemptHra);
            return {
                summaryMetrics: [
                    { label: 'Exempt HRA (Sec 10(13A))', value: exemptHra, format: 'currency', primary: true },
                    { label: 'Taxable HRA', value: taxableHra, format: 'currency' },
                    { label: 'Rent Paid − 10% Basic', value: cond2, format: 'currency' },
                    { label: `${isMetro ? '50%' : '40%'} of Basic`, value: cond3, format: 'currency' },
                ],
                assumptions: 'HRA exemption is applicable under the Old Tax Regime as the minimum of the 3 statutory conditions.',
            };
        }

        case 'salary': {
            const annualCtc = f('annualCtc', 1200000);
            const epfAnnual = f('epfAnnual', 21600);
            const profTaxAnnual = f('profTaxAnnual', 2400);
            const taxYear = inputs.taxYear || getCurrentIndianFinancialYear();
            const calc = calculatePersonalTax({
                taxYear,
                regime: 'new',
                income: { salary: annualCtc },
            });
            const annualTakeHome = Math.max(0, annualCtc - epfAnnual - profTaxAnnual - calc.totalTaxLiability);
            return {
                summaryMetrics: [
                    { label: 'Estimated Monthly Take-Home', value: annualTakeHome / 12, format: 'currency', primary: true },
                    { label: 'Annual Take-Home', value: annualTakeHome, format: 'currency' },
                    { label: 'Estimated Annual Tax (New)', value: calc.totalTaxLiability, format: 'currency' },
                    { label: 'Annual EPF + Prof. Tax', value: epfAnnual + profTaxAnnual, format: 'currency' },
                ],
                assumptions: `Estimated under New Tax Regime (FY ${taxYear}) minus employee EPF and Professional Tax.`,
            };
        }

        case 'gratuity': {
            const basicDa = f('basicDa', 50000);
            const years = Math.max(0, f('years', 6));
            const eligible = years >= 5;
            const gratuity = eligible ? (basicDa * 15 * years) / 26 : 0;
            return {
                summaryMetrics: [
                    { label: 'Estimated Gratuity', value: gratuity, format: 'currency', primary: true },
                    { label: 'Eligibility Status', value: decision(eligible ? 'Eligible (≥ 5 yrs)' : 'Not Eligible (< 5 yrs)'), format: 'text' },
                    { label: 'Monthly Basic + DA', value: basicDa, format: 'currency' },
                ],
                assumptions: 'Payment of Gratuity Act formula: (Last Drawn Basic + DA) × (15/26) × Completed Years (5+ yrs required).',
            };
        }

        case 'tds': {
            const amount = f('amount', 50000);
            const rate = f('rate', 10);
            const tds = (amount * rate) / 100;
            return {
                summaryMetrics: [
                    { label: 'TDS Deducted', value: tds, format: 'currency', primary: true },
                    { label: 'Net Payable After TDS', value: Math.max(0, amount - tds), format: 'currency' },
                    { label: 'Gross Amount', value: amount, format: 'currency' },
                ],
                assumptions: `TDS computed at ${rate}% as per selected statutory section rate.`,
            };
        }

        case 'salary-hike': {
            const current = f('currentSalary', 60000);
            const hikePct = f('hikePct', 15);
            const increment = (current * hikePct) / 100;
            const revised = current + increment;
            return {
                summaryMetrics: [
                    { label: 'Revised Salary', value: revised, format: 'currency', primary: true },
                    { label: 'Increment Amount', value: increment, format: 'currency' },
                    { label: 'Annual Revised CTC', value: revised * 12, format: 'currency' },
                ],
                assumptions: 'Direct percentage increment on current monthly/annual salary.',
            };
        }

        case 'leave-deduction': {
            const monthlySalary = f('monthlySalary', 50000);
            const workingDays = Math.max(1, f('workingDays', 26));
            const unpaidLeaves = f('unpaidLeaves', 2);
            const perDay = monthlySalary / workingDays;
            const deduction = Math.min(monthlySalary, perDay * unpaidLeaves);
            return {
                summaryMetrics: [
                    { label: 'Leave Deduction', value: deduction, format: 'currency', primary: true },
                    { label: 'Net Salary Payable', value: Math.max(0, monthlySalary - deduction), format: 'currency' },
                    { label: 'Per-Day Rate', value: perDay, format: 'currency' },
                ],
                assumptions: `Calculated using configured company policy (${workingDays} billable days/month).`,
            };
        }

        // ─── 4. PERSONAL FINANCIAL PLANNING (10) ──────────────────────────
        case 'home-affordability': {
            const months = getLoanTenureMonths(inputs.tenure, inputs.tenureUnit);
            if (!empty && months === null) return invalidInputsResult('Enter a valid loan tenure from 1 to 600 months.');
            const monthlyIncome = f('monthlyIncome', 120000);
            const downPayment = f('downPayment', 1000000);
            const rate = f('rate', 8.5);
            const maxEmi = monthlyIncome * 0.45;
            const r = rate / 12 / 100;
            const maxLoan = r === 0 ? maxEmi * months : (maxEmi * (Math.pow(1 + r, months) - 1)) / (r * Math.pow(1 + r, months));
            return {
                summaryMetrics: [
                    { label: 'Affordable Home Price', value: maxLoan + downPayment, format: 'currency', primary: true },
                    { label: 'Max Home Loan', value: maxLoan, format: 'currency' },
                    { label: 'Max Monthly EMI (45%)', value: maxEmi, format: 'currency' },
                ],
                breakdownRows: [['Loan Tenure', tenureLabel(inputs.tenure, inputs.tenureUnit)]],
                assumptions: 'Allocates up to 45% of gross monthly income toward home loan EMI.',
            };
        }

        case 'monthly-budget': {
            const income = f('monthlyIncome', 80000);
            const needs = f('needs', 40000);
            const wants = f('wants', 20000);
            const savings = f('savings', 20000);
            const allocated = needs + wants + savings;
            const unallocated = income - allocated;
            return {
                summaryMetrics: [
                    { label: 'Unallocated / Balance', value: unallocated, format: 'currency', primary: true },
                    { label: 'Total Allocated', value: allocated, format: 'currency' },
                    { label: 'Savings Rate', value: income > 0 ? (savings / income) * 100 : 0, format: 'percent' },
                ],
                chartData: [
                    { label: 'Needs', value: needs, color: '#DC2626' },
                    { label: 'Wants', value: wants, color: '#D97706' },
                    { label: 'Savings', value: savings, color: '#1B6B3A' },
                ],
                assumptions: 'Compares allocated Needs, Wants, and Savings against monthly income.',
            };
        }

        case 'net-worth': {
            const cash = f('cashSavings', 300000);
            const investments = f('investments', 800000);
            const property = f('propertyAssets', 2500000);
            const loans = f('loans', 1000000);
            const otherDebt = f('otherLiabilities', 50000);
            const totalAssets = cash + investments + property;
            const totalLiabilities = loans + otherDebt;
            return {
                summaryMetrics: [
                    { label: 'Net Worth', value: totalAssets - totalLiabilities, format: 'currency', primary: true },
                    { label: 'Total Assets', value: totalAssets, format: 'currency' },
                    { label: 'Total Liabilities', value: totalLiabilities, format: 'currency' },
                ],
                chartData: [
                    { label: 'Total Assets', value: totalAssets, color: '#1B6B3A' },
                    { label: 'Total Liabilities', value: totalLiabilities, color: '#DC2626' },
                ],
                assumptions: 'Net Worth = Total Assets − Total Liabilities.',
            };
        }

        // ─── 5. DAILY FINANCIAL CALCULATORS (9) ───────────────────────────
        case 'discount': {
            const original = f('originalPrice', 2000);
            const discPct = Math.min(100, f('discountPct', 20));
            const saved = (original * discPct) / 100;
            return {
                summaryMetrics: [
                    { label: 'Final Price', value: Math.max(0, original - saved), format: 'currency', primary: true },
                    { label: 'You Save', value: saved, format: 'currency' },
                    { label: 'Original Price', value: original, format: 'currency' },
                ],
                assumptions: `Applies ${discPct}% discount on original MRP.`,
            };
        }

        case 'percentage': {
            const part = f('part', 25);
            const whole = f('whole', 200);
            const pctOfWhole = (part / 100) * whole;
            const whatPct = whole > 0 ? (part / whole) * 100 : 0;
            return {
                summaryMetrics: [
                    { label: `${part}% of ${whole}`, value: pctOfWhole, format: 'number', primary: true },
                    { label: `${part} as % of ${whole}`, value: whatPct, format: 'percent' },
                ],
                assumptions: 'Standard bidirectional percentage calculation.',
            };
        }

        case 'fuel-cost': {
            const dailyKm = f('dailyKm', 30);
            const mileage = Math.max(1, f('mileage', 40));
            const fuelPrice = f('fuelPrice', 105);
            const dailyCost = (dailyKm / mileage) * fuelPrice;
            return {
                summaryMetrics: [
                    { label: 'Monthly Fuel Cost (30d)', value: dailyCost * 30, format: 'currency', primary: true },
                    { label: 'Daily Fuel Cost', value: dailyCost, format: 'currency' },
                    { label: 'Annual Fuel Cost', value: dailyCost * 365, format: 'currency' },
                    { label: 'Cost per km', value: fuelPrice / mileage, format: 'currency' },
                ],
                assumptions: 'Based on 30 days/month and 365 days/year commuting distance.',
            };
        }

        case 'electricity-cost': {
            const watts = f('watts', 1500);
            const hoursPerDay = Math.min(24, f('hoursPerDay', 8));
            const tariff = f('tariff', 8);
            const unitsPerDay = (watts * hoursPerDay) / 1000;
            const dailyCost = unitsPerDay * tariff;
            return {
                summaryMetrics: [
                    { label: 'Monthly Electricity Cost', value: dailyCost * 30, format: 'currency', primary: true },
                    { label: 'Daily Units (kWh)', value: unitsPerDay === 0 ? 0 : unitsPerDay.toFixed(2), format: 'text' },
                    { label: 'Daily Cost', value: dailyCost, format: 'currency' },
                    { label: 'Annual Cost', value: dailyCost * 365, format: 'currency' },
                ],
                assumptions: '1 kWh = 1,000 Watt-hours across 30 days/month.',
            };
        }

        case 'currency-converter': {
            const amount = f('amount', 1000);
            const rate = f('exchangeRate', 84.5);
            const fromCur = inputs.fromCurrency || 'USD';
            const toCur = inputs.toCurrency || 'INR';
            const converted = amount * rate;
            return {
                summaryMetrics: [
                    { label: `Converted (${toCur})`, value: converted.toLocaleString('en-IN', { maximumFractionDigits: 2 }), format: 'text', currencyCode: toCur, primary: true },
                    { label: `Manual Exchange Rate (1 ${fromCur})`, value: `${rate} ${toCur}`, format: 'text' },
                ],
                assumptions: 'Manual exchange rate entry mode (no live FX feed connected; rate is user-specified).',
            };
        }

        case 'price-comparison': {
            const priceA = f('priceA', 250);
            const qtyA = Math.max(0.01, f('qtyA', 500));
            const priceB = f('priceB', 450);
            const qtyB = Math.max(0.01, f('qtyB', 1000));
            const unitA = priceA / qtyA;
            const unitB = priceB / qtyB;
            const better = unitA <= unitB ? 'Option A' : 'Option B';
            return {
                summaryMetrics: [
                    { label: 'Better Value', value: decision(better), format: 'text', primary: true },
                    { label: 'Option A Unit Price', value: unitA, format: 'currency' },
                    { label: 'Option B Unit Price', value: unitB, format: 'currency' },
                ],
                assumptions: 'Compares cost per unit (gram, ml, piece, etc.) across two options.',
            };
        }

        case 'gold-purchase': {
            if (!empty && (
                !isValidNonNegativeInput(inputs, 'weightGrams') ||
                !isValidNonNegativeInput(inputs, 'pricePerGram') ||
                !isValidNonNegativeInput(inputs, 'makingValue') ||
                !isValidNonNegativeInput(inputs, 'wastagePct', 100) ||
                !isValidNonNegativeInput(inputs, 'gstPct', 100)
            )) {
                return invalidInputsResult('Enter non-negative values and percentage rates from 0% to 100%.');
            }
            const weight = inputNumber(inputs.weightGrams);
            const goldPrice = inputNumber(inputs.pricePerGram);
            const goldValue = weight * goldPrice;
            const makingValue = inputNumber(inputs.makingValue);
            if (inputs.makingType === 'percentage' && makingValue > 1000) {
                return invalidInputsResult('Making charge percentage must not exceed 1,000%.');
            }
            const makingCharges = inputs.makingType === 'fixed' ? makingValue : goldValue * makingValue / 100;
            const wastageAmount = (empty ? 0 : goldValue * Number(inputs.wastagePct) / 100);
            const taxableValue = goldValue + makingCharges + wastageAmount;
            const taxAmount = (empty ? 0 : taxableValue * Number(inputs.gstPct) / 100);
            return {
                summaryMetrics: [
                    { label: 'Gold Value', value: goldValue, format: 'currency', primary: true },
                    { label: 'Making Charges', value: makingCharges, format: 'currency' },
                    { label: 'Wastage Amount', value: wastageAmount, format: 'currency' },
                    { label: 'Tax Amount', value: taxAmount, format: 'currency' },
                    { label: 'Final Purchase Price', value: taxableValue + taxAmount, format: 'currency' },
                ],
                assumptions: 'Making charges are calculated using the selected fixed or percentage method. Wastage is a percentage of gold value; GST is applied to gold value plus making and wastage charges.',
            };
        }

        default:
            return { summaryMetrics: [], breakdownRows: [], assumptions: '' };
    }
}
