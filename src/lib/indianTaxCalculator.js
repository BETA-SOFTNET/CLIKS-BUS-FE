const toFiniteFinancialNumber = (val, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
};

/**
 * Verified Indian Personal Income Tax Engine (Individual Taxpayers)
 * Supports FY 2023-24, FY 2024-25, FY 2025-26, and FY 2026-27
 * across Old and New Tax Regimes (Section 115BAC).
 */

export const SUPPORTED_TAX_YEARS = [
    { value: '2026-27', label: 'FY 2026-27 (AY 2027-28)', assessmentYear: 'AY 2027-28' },
    { value: '2025-26', label: 'FY 2025-26 (AY 2026-27)', assessmentYear: 'AY 2026-27' },
    { value: '2024-25', label: 'FY 2024-25 (AY 2025-26)', assessmentYear: 'AY 2025-26' },
    { value: '2023-24', label: 'FY 2023-24 (AY 2024-25)', assessmentYear: 'AY 2024-25' },
];

export function getCurrentIndianFinancialYear(date = new Date()) {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0 = Jan, 3 = Apr
    const startYear = month >= 3 ? year : year - 1;
    const fy = `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
    const supported = SUPPORTED_TAX_YEARS.find((item) => item.value === fy);
    return supported ? supported.value : SUPPORTED_TAX_YEARS[0].value;
}

export function getAssessmentYearLabel(taxYear) {
    return SUPPORTED_TAX_YEARS.find((y) => y.value === taxYear)?.assessmentYear || 'AY 2027-28';
}

export const TAX_YEAR_RULES = {
    '2023-24': {
        new: {
            standardDeduction: 50000,
            slabs: [
                { upto: 300000, rate: 0 },
                { upto: 600000, rate: 0.05 },
                { upto: 900000, rate: 0.10 },
                { upto: 1200000, rate: 0.15 },
                { upto: 1500000, rate: 0.20 },
                { upto: Infinity, rate: 0.30 },
            ],
            rebateLimit: 700000,
            rebateMax: 25000,
            rebateMarginalRelief: true,
            maxSurchargeRate: 0.25,
        },
        old: {
            standardDeduction: 50000,
            rebateLimit: 500000,
            rebateMax: 12500,
            maxSurchargeRate: 0.37,
        },
        stcg111ARate: 0.15,
        ltcg112ARate: 0.10,
        ltcg112AExemption: 100000,
    },
    '2024-25': {
        new: {
            standardDeduction: 75000, // Union Budget 2024
            slabs: [
                { upto: 300000, rate: 0 },
                { upto: 700000, rate: 0.05 },
                { upto: 1000000, rate: 0.10 },
                { upto: 1200000, rate: 0.15 },
                { upto: 1500000, rate: 0.20 },
                { upto: Infinity, rate: 0.30 },
            ],
            rebateLimit: 700000,
            rebateMax: 25000,
            rebateMarginalRelief: true,
            maxSurchargeRate: 0.25,
        },
        old: {
            standardDeduction: 50000,
            rebateLimit: 500000,
            rebateMax: 12500,
            maxSurchargeRate: 0.37,
        },
        stcg111ARate: 0.20,
        ltcg112ARate: 0.125,
        ltcg112AExemption: 125000,
    },
    '2025-26': {
        new: {
            standardDeduction: 75000,
            slabs: [
                { upto: 400000, rate: 0 },
                { upto: 800000, rate: 0.05 },
                { upto: 1200000, rate: 0.10 },
                { upto: 1600000, rate: 0.15 },
                { upto: 2000000, rate: 0.20 },
                { upto: 2400000, rate: 0.25 },
                { upto: Infinity, rate: 0.30 },
            ],
            rebateLimit: 1200000,
            rebateMax: 60000,
            rebateMarginalRelief: true,
            maxSurchargeRate: 0.25,
        },
        old: {
            standardDeduction: 50000,
            rebateLimit: 500000,
            rebateMax: 12500,
            maxSurchargeRate: 0.37,
        },
        stcg111ARate: 0.20,
        ltcg112ARate: 0.125,
        ltcg112AExemption: 125000,
    },
    '2026-27': {
        new: {
            standardDeduction: 75000,
            slabs: [
                { upto: 400000, rate: 0 },
                { upto: 800000, rate: 0.05 },
                { upto: 1200000, rate: 0.10 },
                { upto: 1600000, rate: 0.15 },
                { upto: 2000000, rate: 0.20 },
                { upto: 2400000, rate: 0.25 },
                { upto: Infinity, rate: 0.30 },
            ],
            rebateLimit: 1200000,
            rebateMax: 60000,
            rebateMarginalRelief: true,
            maxSurchargeRate: 0.25,
        },
        old: {
            standardDeduction: 50000,
            rebateLimit: 500000,
            rebateMax: 12500,
            maxSurchargeRate: 0.37,
        },
        stcg111ARate: 0.20,
        ltcg112ARate: 0.125,
        ltcg112AExemption: 125000,
    },
};

function getOldRegimeSlabs(ageGroup, residentialStatus) {
    // Non-residents do not receive Senior/Super Senior higher basic exemption
    const isResident = residentialStatus !== 'non-resident';
    let basicExemption = 250000;
    if (isResident && ageGroup === 'senior') basicExemption = 300000;
    if (isResident && ageGroup === 'super-senior') basicExemption = 500000;

    if (basicExemption === 500000) {
        return [
            { upto: 500000, rate: 0 },
            { upto: 1000000, rate: 0.20 },
            { upto: Infinity, rate: 0.30 },
        ];
    }
    return [
        { upto: basicExemption, rate: 0 },
        { upto: 500000, rate: 0.05 },
        { upto: 1000000, rate: 0.20 },
        { upto: Infinity, rate: 0.30 },
    ];
}

function computeSlabTax(taxableNormalIncome, slabs) {
    let remaining = Math.max(0, taxableNormalIncome);
    let prevLimit = 0;
    let totalTax = 0;
    const breakdown = [];

    for (const slab of slabs) {
        if (remaining <= 0) {
            breakdown.push({
                from: prevLimit,
                to: slab.upto,
                rate: slab.rate,
                taxableAmount: 0,
                tax: 0,
            });
            prevLimit = slab.upto;
            continue;
        }
        const span = slab.upto === Infinity ? remaining : Math.max(0, slab.upto - prevLimit);
        const taxableInSlab = Math.min(remaining, span);
        const slabTax = taxableInSlab * slab.rate;
        totalTax += slabTax;
        breakdown.push({
            from: prevLimit,
            to: slab.upto,
            rate: slab.rate,
            taxableAmount: taxableInSlab,
            tax: slabTax,
        });
        remaining -= taxableInSlab;
        prevLimit = slab.upto;
    }

    return { totalTax, breakdown };
}

function getSurchargeRate(totalIncome, regime, maxSurchargeRate) {
    if (totalIncome <= 5000000) return 0;
    if (totalIncome <= 10000000) return 0.10;
    if (totalIncome <= 20000000) return 0.15;
    if (totalIncome <= 50000000) return 0.25;
    return regime === 'new' ? 0.25 : maxSurchargeRate;
}

const num = (val) => {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? n : 0;
};

export function calculatePersonalTax({
    taxYear = getCurrentIndianFinancialYear(),
    ageGroup = 'below-60', // 'below-60' | 'senior' | 'super-senior'
    residentialStatus = 'resident', // 'resident' | 'non-resident'
    regime = 'new', // 'new' | 'old'
    income = {},
    deductions = {},
    payments = {},
}) {
    const yearRules = TAX_YEAR_RULES[taxYear] || TAX_YEAR_RULES['2026-27'];
    const regimeRules = regime === 'old' ? yearRules.old : yearRules.new;

    // 1. Categorized Income Calculation (net of eligible expenses / house property rules)
    const salaryGross = num(income.salary);
    const pensionGross = num(income.pension);
    const freelanceGross = num(income.freelance);
    const selfEmpGross = num(income.selfEmployment);
    const businessExpenses = num(income.businessExpenses);
    const netBusinessIncome = Math.max(0, freelanceGross + selfEmpGross - businessExpenses);

    const rentalGross = num(income.rental);
    const municipalTaxPaid = num(income.municipalTaxes);
    const netAnnualValue = Math.max(0, rentalGross - municipalTaxPaid);
    const rentalStdDeduction = netAnnualValue * 0.30; // Sec 24(a)
    const homeLoanInterestInput = num(deductions.homeLoanInterest);
    // In Old Regime, up to Rs. 2,00,000 loss on house property can be set off against other heads
    const rawHouseProperty = netAnnualValue - rentalStdDeduction - (regime === 'old' ? homeLoanInterestInput : 0);
    const taxableHouseProperty = regime === 'old'
        ? Math.max(-200000, rawHouseProperty)
        : Math.max(0, netAnnualValue - rentalStdDeduction);

    const interestIncome = num(income.interest);
    const dividendIncome = num(income.dividend);
    const stcg111A = num(income.stcg111A);
    const ltcg112A = num(income.ltcg112A);
    const capitalGainsOther = num(income.capitalGainsOther);
    const otherIncome = num(income.other);

    const totalGrossIncome =
        salaryGross +
        pensionGross +
        freelanceGross +
        selfEmpGross +
        rentalGross +
        interestIncome +
        dividendIncome +
        stcg111A +
        ltcg112A +
        capitalGainsOther +
        otherIncome;

    const totalNetIncomeBeforeChapterVIA =
        salaryGross +
        pensionGross +
        netBusinessIncome +
        Math.max(0, taxableHouseProperty) +
        (taxableHouseProperty < 0 ? taxableHouseProperty : 0) +
        interestIncome +
        dividendIncome +
        capitalGainsOther +
        otherIncome;

    // 2. Exemptions (Salary/Pension Standard Deduction + HRA in Old Regime)
    const maxStdDed = salaryGross + pensionGross > 0
        ? Math.min(salaryGross + pensionGross, regimeRules.standardDeduction)
        : 0;
    const hraExemption = regime === 'old' && salaryGross > 0
        ? Math.min(salaryGross, num(deductions.hraExemption))
        : 0;
    const totalExemptions = maxStdDed + hraExemption;

    // 3. Deductions (Chapter VI-A & Sec 16(iii)) — strictly regime-gated
    let sec80CUsed = 0;
    let nps80CCD1BUsed = 0;
    let health80DUsed = 0;
    let eduLoan80EUsed = 0;
    let donations80GUsed = 0;
    let profTaxUsed = 0;
    let interest80TTUsed = 0;
    let otherDeductionsUsed = 0;

    if (regime === 'old') {
        const raw80C = num(deductions.eligibleInvestments) + num(deductions.providentFund) + num(deductions.lifeInsurance);
        sec80CUsed = Math.min(150000, raw80C);
        nps80CCD1BUsed = Math.min(50000, num(deductions.nps));
        const max80D = residentialStatus === 'resident' && (ageGroup === 'senior' || ageGroup === 'super-senior') ? 50000 : 25000;
        health80DUsed = Math.min(max80D, num(deductions.healthInsurance));
        eduLoan80EUsed = num(deductions.educationLoanInterest);
        donations80GUsed = num(deductions.donations);
        profTaxUsed = salaryGross > 0 ? Math.min(2500, num(deductions.professionalTax)) : 0;
        if (interestIncome > 0) {
            const maxTT = residentialStatus === 'resident' && (ageGroup === 'senior' || ageGroup === 'super-senior') ? 50000 : 10000;
            interest80TTUsed = Math.min(maxTT, interestIncome);
        }
        otherDeductionsUsed = num(deductions.otherDeductions);
    }

    const totalDeductions =
        sec80CUsed +
        nps80CCD1BUsed +
        health80DUsed +
        eduLoan80EUsed +
        donations80GUsed +
        profTaxUsed +
        interest80TTUsed +
        otherDeductionsUsed;

    // 4. Taxable Income (Normal Slab vs Special Rate Capital Gains)
    const taxableNormalIncome = Math.max(0, totalNetIncomeBeforeChapterVIA - totalExemptions - totalDeductions);
    const taxableStcg111A = stcg111A;
    const taxableLtcg112A = Math.max(0, ltcg112A - yearRules.ltcg112AExemption);
    const totalTaxableIncome = taxableNormalIncome + taxableStcg111A + taxableLtcg112A;

    // 5. Slab Tax & Special-Rate Tax
    const slabs = regime === 'old' ? getOldRegimeSlabs(ageGroup, residentialStatus) : regimeRules.slabs;
    const { totalTax: normalSlabTax, breakdown: slabBreakdown } = computeSlabTax(taxableNormalIncome, slabs);

    const stcgTax = taxableStcg111A * yearRules.stcg111ARate;
    const ltcgTax = taxableLtcg112A * yearRules.ltcg112ARate;
    const specialRateTax = stcgTax + ltcgTax;
    const taxBeforeRebate = normalSlabTax + specialRateTax;

    // 6. Section 87A Rebate (Resident individuals only, applies to normal slab tax)
    let rebate = 0;
    if (residentialStatus === 'resident') {
        if (taxableNormalIncome <= regimeRules.rebateLimit) {
            rebate = Math.min(normalSlabTax, regimeRules.rebateMax);
        } else if (regime === 'new' && regimeRules.rebateMarginalRelief) {
            const excessIncome = taxableNormalIncome - regimeRules.rebateLimit;
            if (normalSlabTax > excessIncome) {
                rebate = normalSlabTax - excessIncome;
            }
        }
    }

    const normalTaxAfterRebate = Math.max(0, normalSlabTax - rebate);
    const taxAfterRebate = normalTaxAfterRebate + specialRateTax;

    // 7. Surcharge + Marginal Relief
    const surchargeRate = getSurchargeRate(totalTaxableIncome, regime, regimeRules.maxSurchargeRate);
    const specialSurchargeRate = Math.min(surchargeRate, 0.15);
    let surcharge = normalTaxAfterRebate * surchargeRate + specialRateTax * specialSurchargeRate;

    // Surcharge marginal relief check at thresholds (50L, 1Cr, 2Cr, 5Cr)
    if (surcharge > 0) {
        const thresholds = [5000000, 10000000, 20000000, 50000000];
        const crossed = [...thresholds].reverse().find((t) => totalTaxableIncome > t);
        if (crossed) {
            const prevRate = getSurchargeRate(crossed, regime, regimeRules.maxSurchargeRate);
            const taxAtThreshold = computeSlabTax(crossed, slabs).totalTax * (1 + prevRate);
            const excessOverThreshold = totalTaxableIncome - crossed;
            const totalWithSurcharge = taxAfterRebate + surcharge;
            if (totalWithSurcharge > taxAtThreshold + excessOverThreshold) {
                surcharge = Math.max(0, taxAtThreshold + excessOverThreshold - taxAfterRebate);
            }
        }
    }

    // 8. Health & Education Cess (4%)
    const cess = (taxAfterRebate + surcharge) * 0.04;
    const totalTaxLiability = Math.round(taxAfterRebate + surcharge + cess);

    // 9. Payments & Net Payable / Refund
    const tds = num(payments.tds);
    const tcs = num(payments.tcs);
    const advanceTax = num(payments.advanceTax);
    const selfAssessmentTax = num(payments.selfAssessmentTax);
    const totalTaxPaid = tds + tcs + advanceTax + selfAssessmentTax;

    const remainingTaxPayable = Math.max(0, totalTaxLiability - totalTaxPaid);
    const potentialRefund = Math.max(0, totalTaxPaid - totalTaxLiability);

    return {
        taxYear,
        assessmentYear: getAssessmentYearLabel(taxYear),
        regime,
        ageGroup,
        residentialStatus,
        incomeBreakdown: {
            salaryGross,
            pensionGross,
            freelanceGross,
            selfEmpGross,
            businessExpenses,
            netBusinessIncome,
            rentalGross,
            municipalTaxPaid,
            rentalStdDeduction,
            taxableHouseProperty,
            interestIncome,
            dividendIncome,
            stcg111A,
            ltcg112A,
            capitalGainsOther,
            otherIncome,
            totalGrossIncome,
        },
        exemptionBreakdown: {
            standardDeduction: maxStdDed,
            hraExemption,
            rentalStdDeduction,
            totalExemptions,
        },
        deductionBreakdown: {
            sec80CUsed,
            nps80CCD1BUsed,
            health80DUsed,
            eduLoan80EUsed,
            homeLoanInterestUsed: regime === 'old' ? Math.min(200000, homeLoanInterestInput) : 0,
            donations80GUsed,
            profTaxUsed,
            interest80TTUsed,
            otherDeductionsUsed,
            totalDeductions,
        },
        slabBreakdown,
        taxableNormalIncome,
        taxableStcg111A,
        taxableLtcg112A,
        totalTaxableIncome,
        normalSlabTax,
        stcgTax,
        ltcgTax,
        specialRateTax,
        taxBeforeRebate,
        rebate,
        surcharge,
        cess,
        totalTaxLiability,
        paymentBreakdown: { tds, tcs, advanceTax, selfAssessmentTax, totalTaxPaid },
        remainingTaxPayable,
        potentialRefund,
    };
}

export function parseTaxRecordToFormState(record) {
    if (!record) {
        return {
            regime: 'new',
            gross_income: 0,
            tds_paid: 0,
            epf: 0,
            esi: 0,
            prof_tax: 0,
            advance_tax: 0,
            self_assessment_tax: 0,
            tax_savings: 0,
            notes: '',
            hasStructuredNotes: false,
        };
    }

    let parsedNotes = null;
    if (record.notes && typeof record.notes === 'string') {
        try {
            const candidate = JSON.parse(record.notes);
            if (candidate && typeof candidate === 'object') {
                parsedNotes = candidate;
            }
        } catch {
            parsedNotes = null;
        }
    } else if (record.notes && typeof record.notes === 'object') {
        parsedNotes = record.notes;
    }

    return {
        regime: parsedNotes?.regime === 'old' ? 'old' : 'new',
        gross_income: Number(parsedNotes?.gross_income ?? 0) || 0,
        tds_paid: Number(record.tds_paid) || 0,
        epf: Number(record.epf) || 0,
        esi: Number(record.esi) || 0,
        prof_tax: Number(record.prof_tax) || 0,
        advance_tax: Number(record.advance_tax) || 0,
        self_assessment_tax: num(record.self_assessment_tax ?? parsedNotes?.self_assessment_tax),
        tax_savings: Number(record.tax_savings) || 0,
        notes: typeof record.notes === 'string' ? record.notes : '',
        hasStructuredNotes: Boolean(parsedNotes && parsedNotes.gross_income !== undefined),
    };
}

export function calculateTaxFromState({ taxYear, state }) {
    return calculatePersonalTax({
        taxYear,
        regime: state.regime === 'old' ? 'old' : 'new',
        income: {
            salary: num(state.gross_income),
        },
        deductions: {
            providentFund: num(state.epf),
            professionalTax: num(state.prof_tax),
            otherDeductions: num(state.tax_savings),
        },
        payments: {
            tds: num(state.tds_paid),
            advanceTax: num(state.advance_tax),
            selfAssessmentTax: num(state.self_assessment_tax),
        },
    });
}

export function serializeTaxRecordPayload({ taxYear, state, calculation, createdAt = null }) {
    const nowIso = new Date().toISOString();
    const notesPayload = JSON.stringify({
        version: 2,
        recordType: 'annual_breakdown',
        regime: state.regime === 'old' ? 'old' : 'new',
        gross_income: num(state.gross_income),
        self_assessment_tax: num(state.self_assessment_tax),
        standardDeduction: calculation?.exemptionBreakdown?.standardDeduction ?? 0,
        totalEligibleDeductions: calculation?.deductionBreakdown?.totalDeductions ?? 0,
        taxableIncome: calculation?.totalTaxableIncome ?? 0,
        estimatedTax: calculation?.totalTaxLiability ?? 0,
        totalPaid: calculation?.paymentBreakdown?.totalTaxPaid ?? 0,
        dueAmount: calculation?.remainingTaxPayable ?? 0,
        potentialRefund: calculation?.potentialRefund ?? 0,
        createdAt: createdAt || nowIso,
        updatedAt: nowIso,
    });

    return {
        tax_year: taxYear,
        income_tax: calculation.totalTaxLiability,
        tds_paid: num(state.tds_paid),
        epf: num(state.epf),
        esi: num(state.esi),
        prof_tax: num(state.prof_tax),
        advance_tax: num(state.advance_tax),
        tax_savings: num(state.tax_savings),
        notes: notesPayload,
    };
}

export function getTaxSummaryFromRecord(record, taxYear = record?.tax_year) {
    if (!record) return null;
    const state = parseTaxRecordToFormState(record);
    if (state.hasStructuredNotes) {
        const calc = calculateTaxFromState({ taxYear, state });
        return {
            taxYear,
            regime: state.regime,
            estimated: calc.totalTaxLiability,
            paid: calc.paymentBreakdown.totalTaxPaid,
            remaining: calc.remainingTaxPayable,
            refund: calc.potentialRefund,
        };
    }

    const estimated = toFiniteFinancialNumber(record.income_tax);
    const paid = num(record.tds_paid) + num(record.advance_tax) + num(state.self_assessment_tax);
    return {
        taxYear,
        regime: state.regime,
        estimated,
        paid,
        remaining: estimated === null ? null : Math.max(0, estimated - paid),
        refund: estimated === null ? null : Math.max(0, paid - estimated),
    };
}
