/**
 * Parses RFC 4180 CSV text into rows of trimmed-safe cells, handling quoted newlines and escaped quotes.
 */
export const parseCsvText = (text) => {
    const lines = [];
    let row = [''];
    let inQuotes = false;

    const cleanText = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < cleanText.length; i++) {
        const char = cleanText[i];
        const next = cleanText[i + 1];

        if (char === '"') {
            if (inQuotes && next === '"') {
                row[row.length - 1] += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            row.push('');
        } else if ((char === '\r' || char === '\n') && !inQuotes) {
            if (char === '\r' && next === '\n') {
                i++;
            }
            lines.push(row);
            row = [''];
        } else {
            row[row.length - 1] += char;
        }
    }
    if (row.length > 1 || row[0] !== '') {
        lines.push(row);
    }
    return lines.filter((r) => r.some((cell) => cell.trim() !== ''));
};

/**
 * Escapes a single cell value for safe RFC 4180 CSV export.
 */
export const escapeCsvCell = (val) => {
    if (val === undefined || val === null) return '';
    const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

/**
 * Exports an array of database records to a downloadable CSV file, preserving
 * ordered schema columns plus any extra keys found on rows.
 */
export const downloadRecordsAsCsv = (rows, orderedColumns, filenamePrefix) => {
    const safeOrdered = (orderedColumns || []).filter((col) => col !== 'user_id');
    const extraKeys = [];
    rows.forEach((row) => {
        Object.keys(row || {}).forEach((key) => {
            if (key !== 'user_id' && !safeOrdered.includes(key) && !extraKeys.includes(key)) {
                extraKeys.push(key);
            }
        });
    });

    const columns = [...safeOrdered, ...extraKeys];
    const csvLines = [
        columns.map(escapeCsvCell).join(','),
        ...rows.map((row) => columns.map((col) => escapeCsvCell(row?.[col])).join(','))
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};
