export default function CalculationBreakdownTable({ title, columns, rows, emptyMessage }) {
    return (
        <div tabIndex={0} role="region" aria-label={title} style={{ marginTop: '1.15rem', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px', overflowX: 'auto' }}>
            <table aria-label={title} style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                    <tr style={{ background: '#ECFDF5', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                        {columns.map(header => (
                            <th key={header} scope="col" style={{ padding: '0.55rem 0.75rem', textAlign: 'left', fontSize: '0.68rem', textTransform: 'uppercase', color: '#166534', whiteSpace: 'nowrap' }}>{header}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <tr><td colSpan={columns.length} style={{ padding: '0.75rem', color: '#64748B' }}>{emptyMessage}</td></tr>
                    )}
                    {rows.map((row, index) => (
                        <tr key={index} style={{ borderBottom: '1px solid var(--border-color, #F1F5F9)' }}>
                            {row.map((cell, column) => (
                                <td key={column} style={{
                                    padding: '0.5rem 0.75rem',
                                    whiteSpace: 'nowrap',
                                    fontWeight: column === 1 ? 500 : 700,
                                    color: columns[column] === 'Principal Paid' ? '#1B6B3A'
                                        : columns[column] === 'Interest Paid' ? '#D97706' : undefined,
                                }}>{cell}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
