const metric = (label, value, format = 'currency', primary = false) => ({ label, value, format, primary });
const error = validationError => ({ summaryMetrics: [], validationError });

export function simulatePurchase(inputs, empty, getTenureMonths, buildLoanSchedule) {
    const finance = inputs.paymentMethod === 'emi';
    const amount = Number(inputs.purchaseAmount);
    const down = Number(inputs.downPayment);
    const rate = Number(inputs.loanRate);
    const months = getTenureMonths(inputs.tenure, inputs.tenureUnit);
    const baselineKeys = ['liquidBalance', 'confirmedIncome', 'upcomingBills', 'existingEmis', 'plannedSavings', 'emergencyReserve'];
    if (!empty && (!String(inputs.purchaseName ?? '').trim() ||
        !['cash', 'emi'].includes(inputs.paymentMethod) || !(amount > 0) || !Number.isFinite(amount) ||
        baselineKeys.some(key => inputs[key] == null || inputs[key] === '' ||
            !Number.isFinite(Number(inputs[key])) || Number(inputs[key]) < 0))) {
        return error('Enter a purchase name, positive purchase amount, and all baseline values.');
    }
    if (!empty && finance && (inputs.downPayment === '' || inputs.loanRate === '' ||
        !(down >= 0 && down < amount) || !(rate >= 0 && rate <= 100) || months === null)) {
        return error('Enter a down payment below the purchase amount, a valid annual rate and loan tenure.');
    }

    const [liquid, income, bills, existing, savings, reserve] = baselineKeys.map(key => empty ? 0 : Number(inputs[key]));
    const beforeSavings = liquid + income - bills - existing;
    const fundedSavings = cash => Math.min(savings, Math.max(0, cash - reserve));
    const scenario = (immediate, emi, interest) => {
        const afterObligations = beforeSavings - immediate - emi;
        const projected = afterObligations - savings;
        return [
            liquid, immediate, emi, interest, amount + interest, projected,
            fundedSavings(afterObligations) - fundedSavings(beforeSavings),
            Math.min(reserve, Math.max(0, projected)) - reserve,
            Math.max(0, projected - reserve),
        ];
    };

    const cash = empty ? [] : scenario(amount, 0, 0);
    const loan = !empty && finance ? buildLoanSchedule(amount - down, rate, months) : null;
    if (loan?.nonAmortizing || (loan && !Number.isFinite(loan.totalInterest))) return error('Unable to calculate an amortizing loan for these amounts.');
    const financed = loan ? scenario(down, loan.emi, loan.totalInterest) : null;
    const selected = financed ?? cash;
    const labels = [
        'Available Balance Before Purchase', 'Immediate Purchase Payment', 'Monthly EMI',
        'Total Loan Interest', 'Total Purchase Cost', 'Projected Balance After 30 Days',
        'Savings Impact', 'Emergency Reserve Impact', 'Remaining Available Cash',
    ];
    const compare = (title, items) => ({
        title,
        entries: [
            { label: 'Cash', values: items.map(index => cash[index]) },
            ...(financed ? [{ label: 'EMI', values: items.map(index => financed[index]) }] : []),
        ],
    });
    return {
        summaryMetrics: labels.map((label, index) => metric(label, selected[index] ?? 0, 'currency', index === 5)),
        detailTables: [{
            title: 'Cash vs EMI Comparison',
            columns: ['Particulars', 'Cash Purchase', 'EMI Purchase', 'Difference'],
            rows: empty ? [] : labels.map((label, index) => [
                label, cash[index], financed?.[index] ?? 'Not calculated',
                financed ? financed[index] - cash[index] : 'Not calculated',
            ]),
            emptyMessage: 'Run a simulation to compare purchase costs and cash flow.',
        }],
        scheduleRows: finance ? loan?.schedule ?? [] : undefined,
        visuals: [
            compare('Cash vs EMI Lifetime Cost', [4]),
            {
                title: 'Cash Balance Before and Immediately After Purchase',
                entries: empty ? [] : [
                    { label: 'Before', values: [liquid] },
                    { label: 'After Cash', values: [liquid - amount] },
                    ...(financed ? [{ label: 'After EMI Down Payment', values: [liquid - down] }] : []),
                ],
            },
            compare('Projected 30-Day Cash Flow', [5]),
        ],
        assumptions: 'Simulation Only – No Real Transactions. The EMI scenario assumes one installment within 30 days. The 30-day balance subtracts planned savings once. The emergency reserve is earmarked from that balance. Difference means EMI minus Cash. Savings impact compares affordable planned savings against the baseline. Reserve impact shows any shortfall against the reserve target.',
    };
}

export function planRetirement(inputs, empty) {
    const keys = ['currentAge', 'retirementAge', 'existingSavings', 'monthlyInvestment', 'annualReturn',
        'inflation', 'monthlyExpenses', 'retirementDuration', 'postRetirementReturn'];
    const [age, retirementAge, savings, monthly, annual, inflation, expenses, duration, postReturn] = keys
        .map(key => empty ? 0 : Number(inputs[key]));
    if (!empty && (keys.some(key => inputs[key] == null || inputs[key] === '' ||
        !Number.isFinite(Number(inputs[key])) || Number(inputs[key]) < 0) ||
        ![age, retirementAge, duration].every(Number.isInteger) ||
        age < 1 || retirementAge <= age || retirementAge > 120 || duration < 1 || duration > 80 ||
        [annual, inflation, postReturn].some(rate => rate > 100))) {
        return error('Retirement age must be greater than current age. Enter valid ages, rates and a retirement duration.');
    }

    const years = retirementAge - age;
    const growth = Math.log1p(annual / 100) / 12;
    const annuityFactor = count => growth === 0 ? count : Math.expm1(count * growth) / Math.expm1(growth);
    const futureExpenses = expenses * Math.pow(1 + inflation / 100, years);
    // Withdrawals start immediately at retirement and rise with inflation thereafter.
    const realLogRate = (Math.log1p(postReturn / 100) - Math.log1p(inflation / 100)) / 12;
    const atRetirementFactor = realLogRate === 0 ? duration * 12
        : Math.expm1(-duration * 12 * realLogRate) / Math.expm1(-realLogRate);
    const required = futureExpenses * atRetirementFactor;
    const savingsAtRetirement = savings * Math.exp(years * 12 * growth);
    const requiredMonthly = years > 0 ? Math.max(0, required - savingsAtRetirement) / annuityFactor(years * 12) : 0;
    const annualContribution = monthly * 12;
    const rows = [];
    let corpus = savings;

    for (let year = 1; year <= years; year += 1) {
        const opening = corpus;
        corpus = savings * Math.exp(year * 12 * growth) + monthly * annuityFactor(year * 12);
        rows.push([String(year), String(age + year), opening, annualContribution,
            savings + year * annualContribution, corpus - opening - annualContribution, corpus]);
    }
    const totalInvested = savings + years * annualContribution;
    const returns = corpus - totalInvested;
    const funding = corpus - required;
    return {
        summaryMetrics: [
            metric('Years Until Retirement', years, 'number'),
            metric('Estimated Retirement Corpus', corpus, 'currency', true),
            metric('Required Retirement Corpus', required),
            metric('Total Invested Amount', totalInvested),
            metric('Estimated Investment Returns', returns),
            metric('Inflation-Adjusted Monthly Retirement Expenses', futureExpenses),
            metric('Retirement Funding Surplus or Shortfall', funding),
            metric('Required Monthly Investment', requiredMonthly),
        ],
        detailTables: [{
            title: 'Year-by-Year Retirement Projection',
            columns: ['Year', 'Age', 'Opening Balance', 'Annual Investment', 'Cumulative Investment', 'Annual Returns', 'Closing Corpus'],
            rows,
            emptyMessage: 'Enter retirement assumptions to see the projection.',
        }],
        visuals: [
            { title: 'Retirement Corpus Growth Over Time', points: empty ? [] : [savings, ...rows.map(row => row[6])], axis: 'Years' },
            { title: 'Invested Amount vs Estimated Returns', entries: empty ? [] : [
                { label: 'Invested', values: [totalInvested] }, { label: 'Estimated Returns', values: [returns] },
            ] },
            { title: 'Estimated Corpus vs Required Corpus', entries: empty ? [] : [
                { label: 'Estimated', values: [corpus] }, { label: 'Required', values: [required] },
            ] },
        ],
        assumptions: 'Projected returns are estimates, not guaranteed. Investments are made at month-end. Required corpus assumes monthly withdrawals from retirement that rise with inflation. Tax and fees are excluded.',
    };
}

export function calculateRebalance(assets) {
    if (!assets.length || assets.some(asset => !asset.name.trim() || asset.value === '' || asset.target === '' ||
        !Number.isFinite(Number(asset.value)) || Number(asset.value) < 0 ||
        !Number.isFinite(Number(asset.target)) || Number(asset.target) < 0 || Number(asset.target) > 100)) return null;
    const marketValue = assets.reduce((sum, asset) => sum + Number(asset.value), 0);
    const allocation = assets.reduce((sum, asset) => sum + Number(asset.target), 0);
    if (!(marketValue > 0) || !Number.isFinite(marketValue) || Math.abs(allocation - 100) > 0.000001) return null;
    const rows = assets.map(asset => {
        const current = Number(asset.value);
        const target = marketValue * (Number(asset.target) / 100);
        const adjustment = Number((target - current).toFixed(2));
        return {
            name: asset.name.trim(), current, currentPercent: current / marketValue * 100,
            target, targetPercent: Number(asset.target), adjustment,
            action: adjustment > 0 ? (asset.cash ? 'INCREASE' : 'BUY')
                : adjustment < 0 ? (asset.cash ? 'REDUCE' : 'SELL') : 'HOLD',
        };
    });
    const buy = rows.filter(row => row.action === 'BUY').reduce((sum, row) => sum + row.adjustment, 0);
    const sell = rows.filter(row => row.action === 'SELL').reduce((sum, row) => sum - row.adjustment, 0);
    return { rows, marketValue, buy, sell, adjustments: rows.filter(row => row.action !== 'HOLD').length };
}
