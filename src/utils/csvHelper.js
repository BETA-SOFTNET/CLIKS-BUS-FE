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
    const extraKeys = [];
    rows.forEach((row) => {
        Object.keys(row || {}).forEach((key) => {
            if (!orderedColumns.includes(key) && !extraKeys.includes(key)) {
                extraKeys.push(key);
            }
        });
    });

    const columns = [...orderedColumns, ...extraKeys];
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
