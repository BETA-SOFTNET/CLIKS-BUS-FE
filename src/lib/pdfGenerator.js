import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
const toFiniteFinancialNumber = (val, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
};

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

export function sanitizePdfText(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/₹/g, 'Rs. ')
        .replace(/[–—]/g, '-')
        .replace(/[•·]/g, '-')
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export function formatPdfCurrency(amount, currencySymbol = '₹') {
    const num = toFiniteFinancialNumber(amount) ?? 0;
    const prefix = sanitizePdfText(currencySymbol || 'Rs. ').trim();
    const formatted = Math.abs(num).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    const sign = num < 0 ? '-' : '';
    return `${sign}${prefix}${prefix.endsWith('.') ? ' ' : ' '}${formatted}`.replace(/\s+/g, ' ').trim();
}

function wrapText(text, font, fontSize, maxWidth) {
    const clean = sanitizePdfText(text);
    if (!clean) return [''];
    const words = clean.split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
            current = candidate;
        } else {
            if (current) lines.push(current);
            current = word;
        }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [''];
}

function createPdfBuilder(docTitle, subtitle, branding = 'CLIKS Personal Finance') {
    let doc;
    let regular;
    let bold;
    let page;
    let y = PAGE_HEIGHT - MARGIN;

    const colors = {
        primary: rgb(0.024, 0.306, 0.231), // #064E3B
        accent: rgb(0.086, 0.639, 0.29),   // #16A34A
        dark: rgb(0.059, 0.09, 0.165),     // #0F172A
        text: rgb(0.2, 0.255, 0.333),      // #334155
        muted: rgb(0.392, 0.455, 0.545),   // #64748B
        border: rgb(0.886, 0.91, 0.941),   // #E2E8F0
        headerBg: rgb(0.973, 0.98, 0.988), // #F8FAFC
        tintBg: rgb(0.925, 0.992, 0.961),  // #ECFDF5
        danger: rgb(0.863, 0.149, 0.149),  // #DC2626
        blue: rgb(0.145, 0.388, 0.922),    // #2563EB
    };

    const addPage = () => {
        page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
        return page;
    };

    const ensureSpace = (neededHeight) => {
        if (y - neededHeight < MARGIN + 24) {
            addPage();
        }
    };

    const drawHeader = () => {
        page.drawText(sanitizePdfText(branding), {
            x: MARGIN,
            y,
            size: 10,
            font: bold,
            color: colors.accent,
        });
        y -= 20;

        for (const line of wrapText(docTitle, bold, 18, CONTENT_WIDTH)) {
            page.drawText(line, { x: MARGIN, y, size: 18, font: bold, color: colors.dark });
            y -= 22;
        }
        if (subtitle) {
            for (const line of wrapText(subtitle, regular, 10, CONTENT_WIDTH)) {
                page.drawText(line, { x: MARGIN, y, size: 10, font: regular, color: colors.muted });
                y -= 14;
            }
        }
        y -= 6;
        page.drawLine({
            start: { x: MARGIN, y },
            end: { x: PAGE_WIDTH - MARGIN, y },
            thickness: 1.5,
            color: colors.primary,
        });
        y -= 18;
    };

    const drawSectionTitle = (title) => {
        ensureSpace(34);
        y -= 6;
        page.drawText(sanitizePdfText(title).toUpperCase(), {
            x: MARGIN,
            y,
            size: 10,
            font: bold,
            color: colors.primary,
        });
        y -= 6;
        page.drawLine({
            start: { x: MARGIN, y },
            end: { x: PAGE_WIDTH - MARGIN, y },
            thickness: 0.8,
            color: colors.border,
        });
        y -= 14;
    };

    const drawKeyValueRow = (label, value, valueColor = colors.dark) => {
        ensureSpace(18);
        page.drawText(sanitizePdfText(label), { x: MARGIN, y, size: 9.5, font: regular, color: colors.text });
        const valText = sanitizePdfText(value);
        const valWidth = bold.widthOfTextAtSize(valText, 9.5);
        page.drawText(valText, {
            x: Math.max(MARGIN + 180, PAGE_WIDTH - MARGIN - valWidth),
            y,
            size: 9.5,
            font: bold,
            color: valueColor,
        });
        y -= 16;
    };

    const drawTable = (columns, rows, emptyMessage = 'No records available.') => {
        ensureSpace(36);
        // Header bar
        page.drawRectangle({
            x: MARGIN,
            y: y - 14,
            width: CONTENT_WIDTH,
            height: 18,
            color: colors.headerBg,
        });
        let xCursor = MARGIN + 6;
        columns.forEach((col) => {
            const txt = sanitizePdfText(col.label).toUpperCase();
            const drawX = col.align === 'right'
                ? xCursor + col.width - bold.widthOfTextAtSize(txt, 8) - 6
                : xCursor;
            page.drawText(txt, { x: drawX, y: y - 9, size: 8, font: bold, color: colors.muted });
            xCursor += col.width;
        });
        y -= 24;

        if (!rows.length) {
            ensureSpace(20);
            page.drawText(sanitizePdfText(emptyMessage), { x: MARGIN + 6, y, size: 9, font: regular, color: colors.muted });
            y -= 18;
            return;
        }

        rows.forEach((row) => {
            const cellLines = columns.map((col, idx) =>
                wrapText(row[idx] ?? '', col.bold ? bold : regular, 8.5, Math.max(24, col.width - 10))
            );
            const maxLines = Math.max(...cellLines.map((l) => l.length));
            const rowHeight = maxLines * 11 + 8;
            ensureSpace(rowHeight);

            let colX = MARGIN + 6;
            columns.forEach((col, idx) => {
                const fnt = col.bold ? bold : regular;
                const clr = (typeof col.color === 'function' ? col.color(row) : col.color) || colors.text;
                cellLines[idx].forEach((line, lineIdx) => {
                    const drawX = col.align === 'right'
                        ? colX + col.width - fnt.widthOfTextAtSize(line, 8.5) - 6
                        : colX;
                    page.drawText(line, { x: drawX, y: y - lineIdx * 11, size: 8.5, font: fnt, color: clr });
                });
                colX += col.width;
            });

            y -= rowHeight - 2;
            page.drawLine({
                start: { x: MARGIN, y: y + 4 },
                end: { x: PAGE_WIDTH - MARGIN, y: y + 4 },
                thickness: 0.4,
                color: colors.border,
            });
            y -= 4;
        });
        y -= 6;
    };

    const init = async () => {
        doc = await PDFDocument.create();
        regular = await doc.embedFont(StandardFonts.Helvetica);
        bold = await doc.embedFont(StandardFonts.HelveticaBold);
        addPage();
        drawHeader();
    };

    const finalize = async (footerText) => {
        const pages = doc.getPages();
        const footer = sanitizePdfText(
            footerText || `Generated via CLIKS Personal Finance on ${new Date().toLocaleDateString('en-IN')}`
        );
        pages.forEach((p, idx) => {
            const pageLabel = `Page ${idx + 1} of ${pages.length}`;
            p.drawText(footer, { x: MARGIN, y: 22, size: 8, font: regular, color: colors.muted });
            const lblWidth = regular.widthOfTextAtSize(pageLabel, 8);
            p.drawText(pageLabel, {
                x: PAGE_WIDTH - MARGIN - lblWidth,
                y: 22,
                size: 8,
                font: regular,
                color: colors.muted,
            });
        });
        return await doc.save();
    };

    return { init, ensureSpace, drawSectionTitle, drawKeyValueRow, drawTable, finalize, colors };
}

export async function generateSplitStatementPdfBytes({
    split,
    groupTotal,
    participants,
    calculatedBalances,
    primaryExpenses,
    settlements,
    getParticipantName,
    getParticipantEmail,
}) {
    const sym = split?.currencySymbol || '₹';
    const b = createPdfBuilder(
        split?.title || 'Split & Collect Statement',
        split?.description || 'Group Expense & Settlement Statement',
        'CLIKS Personal Finance - Split & Collect',
    );
    await b.init();

    b.drawSectionTitle('Summary');
    b.drawKeyValueRow('Group Name', split?.title || 'Split Group');
    b.drawKeyValueRow('Total Group Expenses (Outlay)', formatPdfCurrency(groupTotal, sym), b.colors.primary);
    b.drawKeyValueRow('Primary Expenses Logged', String(primaryExpenses.length));
    b.drawKeyValueRow('Settlements Recorded', String(settlements.length));

    const pendingTotal = (calculatedBalances?.debts || []).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    b.drawKeyValueRow('Pending Settlement Total', formatPdfCurrency(pendingTotal, sym), pendingTotal > 0 ? b.colors.blue : b.colors.accent);

    b.drawSectionTitle('Members & Net Balances');
    b.drawTable(
        [
            { label: 'Member', width: 320, bold: true },
            { label: 'Net Balance', width: CONTENT_WIDTH - 320, align: 'right', bold: true, color: (row) => (String(row[1]).startsWith('-') ? b.colors.danger : b.colors.accent) },
        ],
        (participants || []).map((m) => {
            const mName = getParticipantName(m);
            const mEmail = getParticipantEmail(m);
            const bal = calculatedBalances?.members?.[mName] ?? (mEmail ? calculatedBalances?.members?.[mEmail] : undefined) ?? 0;
            const prefix = bal > 0.01 ? '+' : '';
            return [mName, `${prefix}${formatPdfCurrency(bal, sym)}`];
        }),
        'No members in this group.',
    );

    b.drawSectionTitle('Simplified Debts (Pending Settlements)');
    b.drawTable(
        [
            { label: 'Debt Settlement', width: 340 },
            { label: 'Amount', width: CONTENT_WIDTH - 340, align: 'right', bold: true, color: b.colors.blue },
        ],
        (calculatedBalances?.debts || []).map((d) => [
            `${d.from} owes ${d.to}`,
            formatPdfCurrency(d.amount, sym),
        ]),
        'All accounts completely settled!',
    );

    b.drawSectionTitle('Logged Expenses & Share Allocations');
    b.drawTable(
        [
            { label: 'Date', width: 70 },
            { label: 'Description & Shares', width: 225, bold: true },
            { label: 'Paid By', width: 85 },
            { label: 'Method', width: 55 },
            { label: 'Amount', width: CONTENT_WIDTH - 435, align: 'right', bold: true },
        ],
        (primaryExpenses || []).map((e) => {
            const numP = participants?.length || 1;
            const allocs = (participants || []).map((p) => {
                const pName = getParticipantName(p);
                const pEmail = getParticipantEmail(p);
                const sVal = (e.shares && (e.shares[pName] !== undefined || (pEmail && e.shares[pEmail] !== undefined)))
                    ? (parseFloat(e.shares[pName] ?? e.shares[pEmail]) || 0)
                    : ((parseFloat(e.amount) || 0) / numP);
                return `${pName}: ${formatPdfCurrency(sVal, sym)}`;
            }).join(', ');
            return [
                e.date || '-',
                `${e.title || 'Expense'}${allocs ? ` (${allocs})` : ''}`,
                e.paidBy || '-',
                e.splitType || 'equal',
                formatPdfCurrency(e.amount, sym),
            ];
        }),
        'No primary expenses logged yet.',
    );

    if (settlements && settlements.length > 0) {
        b.drawSectionTitle('Settlement History');
        b.drawTable(
            [
                { label: 'Date', width: 80 },
                { label: 'Settlement', width: 230, bold: true },
                { label: 'Paid By', width: 110 },
                { label: 'Amount', width: CONTENT_WIDTH - 420, align: 'right', bold: true, color: b.colors.accent },
            ],
            settlements.map((s) => [
                s.date || '-',
                s.title || 'Settlement',
                s.paidBy || '-',
                formatPdfCurrency(s.amount, sym),
            ]),
        );
    }

    return await b.finalize();
}

export async function generateFinanceReportPdfBytes({
    reportType,
    periodLabel,
    currencySymbol = '₹',
    totalIncome,
    totalExpense,
    netSavings,
    budget,
    transactions = [],
}) {
    const b = createPdfBuilder(
        `Financial Report (${reportType})`,
        `Period: ${periodLabel}`,
        'CLIKS Personal Finance - Reports Engine',
    );
    await b.init();

    const formatAmount = amount => formatPdfCurrency(amount, currencySymbol);
    b.drawSectionTitle('Financial Summary');
    b.drawKeyValueRow('Total Income', formatAmount(totalIncome), b.colors.accent);
    b.drawKeyValueRow('Total Expenses', formatAmount(totalExpense), b.colors.danger);
    b.drawKeyValueRow('Net Balance / Savings', formatAmount(netSavings), netSavings >= 0 ? b.colors.primary : b.colors.danger);

    if (budget !== undefined) b.drawKeyValueRow('Budget Summary', formatAmount(budget));

    b.drawSectionTitle(`Transactions (${transactions.length})`);
    b.drawTable(
        [
            { label: 'Date', width: 80 },
            { label: 'Title', width: 190, bold: true },
            { label: 'Category', width: 100 },
            { label: 'Type', width: 55 },
            { label: 'Amount', width: CONTENT_WIDTH - 425, align: 'right', bold: true },
        ],
        transactions.map((t) => [
            String(t.date || t.created_at || '-').slice(0, 10),
            t.title || t.name || t.description || '-',
            t.category || 'General',
            t.type || '-',
            formatAmount(t.amount),
        ]),
        'No transactions recorded for this period.',
    );

    return await b.finalize();
}

export async function generateTaxSummaryPdfBytes({
    taxYear,
    taxData,
    totalTaxPaid,
    remainingTax,
    refund,
    calculation,
}) {
    const calc = calculation || null;
    const ayLabel = calc?.assessmentYear || '';
    const b = createPdfBuilder(
        `Personal Tax & Deductions Summary - FY ${taxYear}${ayLabel ? ` (${ayLabel})` : ''}`,
        'Estimated Personal Tax Liability, Exemptions & Deductions Summary',
        'CLIKS Personal Finance - Tax Summary',
    );
    await b.init();

    if (calc) {
        b.drawSectionTitle('Personal Tax Details');
        b.drawKeyValueRow('Financial Year / Assessment Year', `FY ${calc.taxYear} (${calc.assessmentYear})`);
        b.drawKeyValueRow('Tax Regime', calc.regime === 'old' ? 'Old Tax Regime' : 'New Tax Regime (Sec 115BAC)');
        b.drawKeyValueRow('Age Group', calc.ageGroup === 'super-senior' ? '80+ Years (Super Senior)' : calc.ageGroup === 'senior' ? '60-80 Years (Senior)' : 'Below 60 Years');
        b.drawKeyValueRow('Residential Status', calc.residentialStatus === 'non-resident' ? 'Non-Resident (NRI)' : 'Resident Individual');

        b.drawSectionTitle('Income Breakdown');
        const inc = calc.incomeBreakdown;
        if (inc.salaryGross > 0) b.drawKeyValueRow('Salary Income', formatPdfCurrency(inc.salaryGross));
        if (inc.pensionGross > 0) b.drawKeyValueRow('Pension Income', formatPdfCurrency(inc.pensionGross));
        if (inc.freelanceGross > 0) b.drawKeyValueRow('Freelance Income (Gross)', formatPdfCurrency(inc.freelanceGross));
        if (inc.selfEmpGross > 0) b.drawKeyValueRow('Self-Employment Income (Gross)', formatPdfCurrency(inc.selfEmpGross));
        if (inc.businessExpenses > 0) b.drawKeyValueRow('Less: Eligible Business/Freelance Expenses', `-${formatPdfCurrency(inc.businessExpenses)}`);
        if (inc.rentalGross > 0) b.drawKeyValueRow('Rental Income (Gross)', formatPdfCurrency(inc.rentalGross));
        if (inc.interestIncome > 0) b.drawKeyValueRow('Interest Income', formatPdfCurrency(inc.interestIncome));
        if (inc.dividendIncome > 0) b.drawKeyValueRow('Dividend Income', formatPdfCurrency(inc.dividendIncome));
        if (inc.stcg111A > 0) b.drawKeyValueRow('STCG (Sec 111A Special Rate)', formatPdfCurrency(inc.stcg111A));
        if (inc.ltcg112A > 0) b.drawKeyValueRow('LTCG (Sec 112A Special Rate)', formatPdfCurrency(inc.ltcg112A));
        if (inc.capitalGainsOther > 0) b.drawKeyValueRow('Other Capital Gains', formatPdfCurrency(inc.capitalGainsOther));
        if (inc.otherIncome > 0) b.drawKeyValueRow('Other Income', formatPdfCurrency(inc.otherIncome));
        b.drawKeyValueRow('Total Gross Annual Income', formatPdfCurrency(inc.totalGrossIncome), b.colors.primary);

        b.drawSectionTitle('Eligible Exemptions & Deductions');
        b.drawKeyValueRow('Salary / Pension Standard Deduction', formatPdfCurrency(calc.exemptionBreakdown.standardDeduction));
        if (calc.exemptionBreakdown.hraExemption > 0) b.drawKeyValueRow('HRA Exemption (Sec 10(13A))', formatPdfCurrency(calc.exemptionBreakdown.hraExemption));
        b.drawKeyValueRow('Total Eligible Exemptions', formatPdfCurrency(calc.exemptionBreakdown.totalExemptions), b.colors.primary);
        if (calc.deductionBreakdown.sec80CUsed > 0) b.drawKeyValueRow('Section 80C (Investments / PF / LIC, max 1.5L)', formatPdfCurrency(calc.deductionBreakdown.sec80CUsed));
        if (calc.deductionBreakdown.nps80CCD1BUsed > 0) b.drawKeyValueRow('NPS Contribution (Sec 80CCD(1B))', formatPdfCurrency(calc.deductionBreakdown.nps80CCD1BUsed));
        if (calc.deductionBreakdown.health80DUsed > 0) b.drawKeyValueRow('Health Insurance (Sec 80D)', formatPdfCurrency(calc.deductionBreakdown.health80DUsed));
        if (calc.deductionBreakdown.homeLoanInterestUsed > 0) b.drawKeyValueRow('Home Loan Interest (Sec 24(b))', formatPdfCurrency(calc.deductionBreakdown.homeLoanInterestUsed));
        if (calc.deductionBreakdown.eduLoan80EUsed > 0) b.drawKeyValueRow('Education Loan Interest (Sec 80E)', formatPdfCurrency(calc.deductionBreakdown.eduLoan80EUsed));
        if (calc.deductionBreakdown.donations80GUsed > 0) b.drawKeyValueRow('Eligible Donations (Sec 80G)', formatPdfCurrency(calc.deductionBreakdown.donations80GUsed));
        if (calc.deductionBreakdown.profTaxUsed > 0) b.drawKeyValueRow('Professional Tax (Sec 16(iii))', formatPdfCurrency(calc.deductionBreakdown.profTaxUsed));
        if (calc.deductionBreakdown.interest80TTUsed > 0) b.drawKeyValueRow('Savings/Deposit Interest Deduction (80TTA/80TTB)', formatPdfCurrency(calc.deductionBreakdown.interest80TTUsed));
        if (calc.deductionBreakdown.otherDeductionsUsed > 0) b.drawKeyValueRow('Other Eligible Deductions', formatPdfCurrency(calc.deductionBreakdown.otherDeductionsUsed));
        b.drawKeyValueRow('Total Eligible Deductions', formatPdfCurrency(calc.deductionBreakdown.totalDeductions), b.colors.primary);

        b.drawSectionTitle('Detailed Tax Calculation');
        b.drawKeyValueRow('Net Taxable Income', formatPdfCurrency(calc.totalTaxableIncome), b.colors.dark);
        b.drawKeyValueRow('Income Tax Before Rebate', formatPdfCurrency(calc.taxBeforeRebate));
        b.drawKeyValueRow('Less: Section 87A Rebate', `-${formatPdfCurrency(calc.rebate)}`, b.colors.accent);
        if (calc.surcharge > 0) b.drawKeyValueRow('Add: Surcharge (after Marginal Relief)', formatPdfCurrency(calc.surcharge));
        b.drawKeyValueRow('Add: Health & Education Cess (4%)', formatPdfCurrency(calc.cess));
        b.drawKeyValueRow('Total Estimated Tax Liability', formatPdfCurrency(calc.totalTaxLiability), b.colors.primary);

        b.drawSectionTitle('Tax Already Paid & Final Estimate');
        b.drawKeyValueRow('TDS', formatPdfCurrency(calc.paymentBreakdown.tds));
        b.drawKeyValueRow('TCS', formatPdfCurrency(calc.paymentBreakdown.tcs));
        b.drawKeyValueRow('Advance Tax', formatPdfCurrency(calc.paymentBreakdown.advanceTax));
        b.drawKeyValueRow('Self-Assessment Tax', formatPdfCurrency(calc.paymentBreakdown.selfAssessmentTax));
        b.drawKeyValueRow('Total Tax Paid', formatPdfCurrency(calc.paymentBreakdown.totalTaxPaid), b.colors.accent);
        b.drawKeyValueRow('Remaining Tax Payable (Estimate)', formatPdfCurrency(calc.remainingTaxPayable), calc.remainingTaxPayable > 0 ? b.colors.danger : b.colors.text);
        b.drawKeyValueRow('Potential Refund (Estimate)', formatPdfCurrency(calc.potentialRefund), calc.potentialRefund > 0 ? b.colors.blue : b.colors.text);
    } else {
        b.drawSectionTitle('Tax Liability Summary');
        b.drawKeyValueRow('Financial Year', `FY ${taxYear}`);
        b.drawKeyValueRow('Estimated Tax', formatPdfCurrency(taxData?.income_tax || 0));
        b.drawKeyValueRow('Total Paid (TDS + Advance Tax)', formatPdfCurrency(totalTaxPaid), b.colors.accent);
        b.drawKeyValueRow('Due Amount', formatPdfCurrency(remainingTax), remainingTax > 0 ? b.colors.danger : b.colors.text);
        b.drawKeyValueRow('Potential Refund', formatPdfCurrency(refund), refund > 0 ? b.colors.blue : b.colors.text);
    }

    return await b.finalize(
        `Estimated personal tax summary (not an official ITR) | Generated ${new Date().toLocaleDateString('en-IN')}`
    );
}

export async function generateItr1PdfBytes({ currentYear, regime, salary, calculations }) {
    const b = createPdfBuilder(
        `ITR-1 Tax Calculation Sheet - FY ${currentYear}`,
        `Tax Regime: ${String(regime || '').toUpperCase()} REGIME`,
        'CLIKS Personal Finance - ITR-1 Estimator',
    );
    await b.init();

    b.drawSectionTitle('Computation Breakdown');
    b.drawTable(
        [
            { label: 'Particulars', width: 350, bold: true },
            { label: 'Amount (INR)', width: CONTENT_WIDTH - 350, align: 'right', bold: true },
        ],
        [
            ['Gross Salary / Pension', formatPdfCurrency(salary || 0)],
            ['Less: Standard Deduction', `-${formatPdfCurrency(calculations?.salaryStdDeduction || 0)}`],
            ['Net Income from Salary', formatPdfCurrency(calculations?.netSalary || 0)],
            ['Net Income from House Property', formatPdfCurrency(calculations?.netHouseProperty || 0)],
            ['Other Interest & Dividends', formatPdfCurrency(calculations?.netOtherSources || 0)],
            ['Gross Total Income (GTI)', formatPdfCurrency(calculations?.grossTotalIncome || 0)],
            ['Chapter VI-A Deductions', `-${formatPdfCurrency(calculations?.totalDeductions || 0)}`],
            ['Net Taxable Income', formatPdfCurrency(calculations?.taxableIncome || 0)],
            ['Tax Calculated at Slabs', formatPdfCurrency(calculations?.baseTax || 0)],
            ['Less: Rebate under Section 87A', `-${formatPdfCurrency(calculations?.rebate || 0)}`],
            ['Add: Health & Education Cess (4%)', formatPdfCurrency(calculations?.cess || 0)],
            ['Total Annual Tax Liability', formatPdfCurrency(calculations?.totalTax || 0)],
            ['Total Taxes Deducted/Paid (TDS + Advance Tax)', formatPdfCurrency(calculations?.totalPaid || 0)],
            ...(calculations?.remainingPayable > 0
                ? [['Net Tax Due', formatPdfCurrency(calculations.remainingPayable)]]
                : []),
            ...(calculations?.refund > 0
                ? [['Net Refund Claimable', formatPdfCurrency(calculations.refund)]]
                : []),
        ],
    );

    return await b.finalize();
}

export async function generateInvoicePdfBytes({ invoice }) {
    const invNo = invoice?.invoice_number || invoice?.id || 'INVOICE';
    const b = createPdfBuilder(
        `Invoice #${invNo}`,
        `Merchant: ${invoice?.merchant_name || invoice?.shop_name || 'Merchant'} | Date: ${invoice?.date || invoice?.invoice_date || '-'}`,
        'CLIKS Personal Finance - Purchase Receipt',
    );
    await b.init();

    const items = Array.isArray(invoice?.items) ? invoice.items : [];
    b.drawSectionTitle('Items');
    b.drawTable(
        [
            { label: 'Item', width: 250, bold: true },
            { label: 'Qty', width: 60, align: 'right' },
            { label: 'Rate', width: 95, align: 'right' },
            { label: 'Amount', width: CONTENT_WIDTH - 405, align: 'right', bold: true },
        ],
        items.map((it) => [
            it.product_name || it.name || 'Item',
            String(it.quantity ?? 1),
            formatPdfCurrency(it.price ?? it.rate ?? 0),
            formatPdfCurrency(it.amount ?? ((Number(it.quantity || 1)) * Number(it.price || 0))),
        ]),
        'No line items available.',
    );

    b.drawSectionTitle('Totals');
    b.drawKeyValueRow('Total Amount', formatPdfCurrency(invoice?.total_amount ?? invoice?.amount ?? 0), b.colors.primary);
    if (invoice?.points_earned) {
        b.drawKeyValueRow('Loyalty Points Earned', String(invoice.points_earned), b.colors.accent);
    }

    return await b.finalize();
}

export async function generateTabularReportPdfBytes({
    title,
    subtitle = '',
    periodLabel = 'All Dates',
    summaryItems = [],
    columns = [],
    rows = [],
}) {
    const b = createPdfBuilder(
        title || 'Financial Report',
        `${subtitle ? `${subtitle} | ` : ''}Period: ${periodLabel}`,
        'CLIKS Personal Finance - Financial Reports',
    );
    await b.init();

    if (Array.isArray(summaryItems) && summaryItems.length > 0) {
        b.drawSectionTitle('Summary');
        summaryItems.forEach((item) => {
            b.drawKeyValueRow(item.label, String(typeof item.value === 'number' ? toFiniteFinancialNumber(item.value) ?? 0 : item.value ?? 0), b.colors.primary);
        });
    }

    b.drawSectionTitle('Report Details');
    const colCount = Math.max(1, columns.length);
    const colWidth = Math.floor(CONTENT_WIDTH / colCount);
    const tableCols = columns.map((col, idx) => ({
        label: col.label,
        width: idx === colCount - 1 ? CONTENT_WIDTH - colWidth * (colCount - 1) : colWidth,
        align: col.align === 'right' ? 'right' : 'left',
        bold: idx === 0 || col.align === 'right',
    }));

    const tableRows = rows.map((row) =>
        columns.map((col) => {
            const raw = row[col.key];
            return raw === null || raw === undefined || raw === '' ? '—' : String(raw);
        }),
    );

    b.drawTable(tableCols, tableRows, 'No records found for the selected period.');

    return await b.finalize(
        `Generated ${new Date().toLocaleDateString('en-IN')} | CLIKS Personal Finance`
    );
}
