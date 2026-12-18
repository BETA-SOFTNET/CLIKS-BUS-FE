const formatFinancialCurrency = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
export const BOOK_ENTRY_EVENT = 'cliks:book-entry';

export function openBookEntry(type, record) {
    window.dispatchEvent(new CustomEvent(BOOK_ENTRY_EVENT, { detail: { type, record } }));
}

export function normalizeEntryDate(value) {
    if (!value) return '';
    const str = String(value).trim();
    const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
    const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    const key = isoMatch?.[1] ?? (dmy && `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`);
    if (key) {
        const calendar = new Date(key);
        return Number.isFinite(calendar.getTime()) && calendar.toISOString().slice(0, 10) === key ? key : '';
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return '';
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function formatEntryDisplayDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
    if (!value) return '—';
    const str = String(value).trim();
    const isoDateOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
        const localDate = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
        return localDate.toLocaleDateString('en-US', options);
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return str || '—';
    return parsed.toLocaleDateString('en-US', options);
}

export function extractBookEntries(response, type) {
    return extractFinancialRows(response, type === 'income' ? 'income' : 'expenses');
}

const COLLECTION_KEYS = {
    income: ['income', 'incomes'],
    expenses: ['expenses', 'expense'],
    transactions: ['transactions', 'txns'],
    investments: ['investments', 'portfolio'],
    wallets: ['wallets', 'goal_wallets', 'goalWallets'],
    people: ['people', 'contacts'],
};

export function extractFinancialRows(response, collection) {
    if (response == null) return [];
    const keys = [
        ...(COLLECTION_KEYS[collection] || [collection]),
        'data',
        'items',
        'records',
        'rows',
        'results',
        'list',
        'entries',
    ];
    let value = response;
    const seen = new Set();
    while (value && typeof value === 'object' && !Array.isArray(value) && !seen.has(value)) {
        seen.add(value);
        if (value.success === false) throw new Error(value.message || `Unable to load ${collection}.`);
        let next;
        for (const key of keys) {
            if (value[key] !== undefined) {
                next = value[key];
                break;
            }
        }
        if (next === undefined) break;
        value = next;
    }
    if (Array.isArray(value)) return value;
    if (value == null) return [];
    if (typeof value === 'object' && Object.keys(value).length === 0) return [];
    throw new Error(`The server returned an invalid ${collection} list.`);
}

const firstText = (...values) => values.find(value =>
    (typeof value === 'string' || typeof value === 'number') && String(value).trim()
)?.toString().trim() || '';

export function parseEntryAmount(...values) {
    for (const value of values) {
        if (typeof value !== 'number' && typeof value !== 'string') continue;
        const text = String(value).trim().replaceAll(',', '');
        if (text && /^-?\d+(\.\d+)?$/.test(text) && Number.isFinite(Number(text))) return Number(text);
    }
    return null;
}

export function normalizeBookEntry(record, type) {
    const entry = { ...record };
    let value = record?.[type] ?? record?.data;
    const seen = new Set();
    while (value && typeof value === 'object' && !Array.isArray(value) && !seen.has(value)) {
        seen.add(value);
        Object.assign(entry, value);
        value = value[type] ?? value.data;
    }
    const title = type === 'income'
        ? firstText(entry.source, entry.source_name, entry.sourceName, entry.income_name, entry.incomeName, entry.title, entry.name, entry.description)
        : firstText(
            entry.expense_description,
            entry.expenseDescription,
            entry.expense_name,
            entry.expenseName,
            entry.subcategory,
            entry.payee_name,
            entry.payeeName,
            entry.source_name,
            entry.sourceName,
            entry.source,
            entry.description,
            entry.name,
            entry.title,
        );
    const category = entry.category;
    return {
        id: entry.id ?? entry._id ?? (type === 'income' ? entry.income_id ?? entry.incomeId : entry.expense_id ?? entry.expenseId),
        status: entry.status ?? entry.payment_status,
        transactionType: entry.type ?? entry.transaction_type ?? entry.transactionType,
        accountId: entry.account_id ?? entry.accountId,
        nature_of_spending: entry.nature_of_spending ?? entry.spending_nature ?? entry.nature ?? entry.classification,
        transactionId: entry.transaction_id ?? entry.transactionId ?? null,
        title,
        amount: parseEntryAmount(
            ...(type === 'income' ? [entry.income_amount, entry.incomeAmount] : [entry.expense_amount, entry.expenseAmount]),
            entry.amount, entry.total_amount, entry.totalAmount, entry.value, entry.total,
        ),
        category: firstText(entry.category_name, entry.categoryName, entry.expense_category, entry.expenseCategory, category?.name, category?.label, typeof category === 'string' ? category : ''),
        date: normalizeEntryDate(firstText(entry.date, entry.expense_date, entry.expenseDate, entry.income_date, entry.incomeDate, entry.transaction_date, entry.transactionDate, entry.created_at)),
        paymentMethod: firstText(entry.payment_method, entry.payment_mode, entry.paymentMethod, entry.paymentMode, entry.mode),
        notes: String(entry.notes ?? entry.note ?? entry.remarks ?? ''),
        reference: firstText(entry.reference, entry.reference_number, entry.referenceNumber, entry.transaction_reference, entry.transactionReference),
        recurring: entry.recurring === true ||
            entry.recurring === 1 ||
            entry.recurring === 'true' ||
            entry.recurring === '1' ||
            (typeof entry.frequency === 'string' && entry.frequency.trim() !== '' && entry.frequency.trim().toLowerCase() !== 'one-time'),
    };
}

export function formatBookEntryAmount(amount, currencySymbol) {
    return formatFinancialCurrency(parseEntryAmount(amount), currencySymbol, { maximumFractionDigits: 2 });
}

export function refreshBookEntryViews(queryClient, { type, recordsRefreshed = false, ...detail }) {
    const recordKey = type === 'income' ? 'income' : 'expenses';
    for (const key of [...(recordsRefreshed ? [] : [recordKey]), 'transactions', 'books-dashboard-data', 'finance-dashboard-enhanced', 'accounts', 'budgets']) {
        queryClient.invalidateQueries({ queryKey: [key] });
    }
    window.dispatchEvent(new CustomEvent('transaction-added', {
        detail: { type, ...detail, bookViewsInvalidated: true },
    }));
}

const stripAddPrefix = (val) => {
    const s = String(val || '').trim();
    return s.startsWith('[Add] ') ? s.slice(6).trim() : s;
};

export function findMatchingTransaction(transactions, { type, title, amount, date, transactionId, recordId, requireUnique = false }) {
    if (!Array.isArray(transactions)) return null;

    const normType = String(type || '').toLowerCase();
    const typed = transactions.filter(tx => String(tx.type || '').toLowerCase() === normType);
    if (transactionId != null) {
        return typed.find(tx => String(tx.id) === String(transactionId)) ?? null;
    }
    if (recordId != null) {
        const linked = typed.filter(tx => {
            const id = type === 'income' ? tx.income_id ?? tx.incomeId : tx.expense_id ?? tx.expenseId;
            return id != null && String(id) === String(recordId);
        });
        if (linked.length > 1 && requireUnique) {
            throw new Error('Multiple linked transactions match this entry.');
        }
        if (linked.length) return linked.length === 1 ? linked[0] : null;
    }

    const normTitle = stripAddPrefix(title).toLowerCase();
    const normAmount = parseEntryAmount(amount);
    const normDate = normalizeEntryDate(date);
    if (!normTitle || normAmount === null || !normDate) return null;

    const candidates = typed.filter(tx => {
        const rawTitle = firstText(tx.title, tx.name, tx.source, tx.description);
        const txAmount = parseEntryAmount(tx.amount);
        return stripAddPrefix(rawTitle).toLowerCase() === normTitle &&
            txAmount !== null && Math.abs(txAmount - normAmount) <= 0.001 &&
            normalizeEntryDate(tx.date || tx.created_at) === normDate;
    });
    if (candidates.length > 1 && requireUnique) {
        throw new Error('Multiple financial records match this entry.');
    }
    return candidates.length === 1 ? candidates[0] : null;
}

export function findMatchingBookRecord(records, { type, title, amount, date, recordId }) {
    if (!Array.isArray(records)) return null;
    const entries = records.map(record => ({ ...normalizeBookEntry(record, type), type }));
    return findMatchingTransaction(entries, { type, title, amount, date, transactionId: recordId, requireUnique: true });
}
