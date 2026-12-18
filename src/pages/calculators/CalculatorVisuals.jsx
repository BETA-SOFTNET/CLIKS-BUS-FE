const colors = ['#1B6B3A', '#4F46E5'];

export default function CalculatorVisuals({ visuals = [], formatMoney }) {
    return visuals.map(({ title, entries, points, axis, percent, seriesLabels }) => {
        const format = percent ? value => `${Number(value.toFixed(2))}%` : formatMoney;
        const values = entries?.flatMap(entry => entry.values).filter(Number.isFinite) ?? [];
        const max = Math.max(1, ...values.map(Math.abs));
        const signed = values.some(value => value < 0);
        const peak = Math.max(1, ...(points ?? []));
        return (
            <section key={title} aria-label={title} style={{ border: '1px solid var(--border-color, #E2E8F0)', borderRadius: 12, padding: '0.75rem' }}>
                <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.78rem', fontWeight: 800 }}>{title}</h4>
                {points?.length > 0 && (
                    <svg role="img" aria-label={`${title}, ${format(points[0])} to ${format(points.at(-1))} over ${points.length - 1} years`} viewBox="0 0 320 132" style={{ width: '100%', display: 'block' }}>
                        {[12, 60, 108].map(y => <line key={y} x1="3" x2="317" y1={y} y2={y} stroke="#D7E6DD" />)}
                        <polyline fill="none" stroke={colors[0]} strokeWidth="2"
                            points={points.map((point, index) => `${3 + 314 * index / Math.max(1, points.length - 1)},${108 - point / peak * 96}`).join(' ')} />
                        <text x="3" y="125" fontSize="10" fill="#475569">0</text>
                        <text x="317" y="125" textAnchor="end" fontSize="10" fill="#475569">{points.length - 1} {axis}</text>
                    </svg>
                )}
                {seriesLabels && values.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '0.5rem', fontSize: '0.71rem' }}>
                        {seriesLabels.map((label, index) => (
                            <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: colors[index] }} />
                                {label}
                            </span>
                        ))}
                    </div>
                )}
                {entries?.length > 0 && values.length > 0 && (
                    <div style={{ display: 'grid', gap: '0.55rem' }}>
                        {entries.map(({ label, values: amounts }, index) => (
                            <div key={index}>
                                <div style={{ fontSize: '0.74rem', overflowWrap: 'anywhere' }}>{label}</div>
                                {amounts.map((amount, series) => (
                                    <div key={series} style={{ display: 'grid', gridTemplateColumns: 'minmax(40px, 1fr) auto', gap: '0.35rem', alignItems: 'center' }}>
                                        <div style={{ position: 'relative', height: 6, background: '#F1F5F9', borderRadius: 4 }}>
                                            <div style={{
                                                position: 'absolute', height: '100%', borderRadius: 4,
                                                left: signed ? (amount < 0 ? `${50 + amount / max * 50}%` : '50%') : 0,
                                                width: `${Math.abs(amount) / max * (signed ? 50 : 100)}%`,
                                                background: amount < 0 ? '#B91C1C' : colors[amounts.length > 1 ? series % 2 : index % 2],
                                            }} />
                                        </div>
                                        <span aria-label={seriesLabels ? `${seriesLabels[series]} ${format(amount)}` : undefined}
                                            style={{ fontSize: '0.71rem', fontWeight: 700 }}>{format(amount)}</span>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                )}
                {!points?.length && !values.length && <p style={{ fontSize: '0.74rem', color: '#64748B', margin: 0 }}>No results to chart yet.</p>}
            </section>
        );
    });
}
