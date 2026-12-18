import React from 'react';
import { getLoanTenureMonths } from './calculatorEngine';

const controlStyle = {
    minWidth: 0,
    boxSizing: 'border-box',
    padding: '0.58rem 0.65rem',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #CBD5E1)',
    color: 'var(--text-main, #0F172A)',
    background: 'var(--card-bg, #FFFFFF)',
    font: 'inherit',
};

const LoanTenureInput = ({ field, value, unit, onValueChange, onUnitChange }) => (
    <div role="group" aria-label={field.label} style={{ display: 'flex', gap: '0.45rem' }}>
        <input
            id={`calc-field-${field.key}`}
            aria-label={`${field.label} value`}
            type="number"
            min="1"
            max={unit === 'years' ? 50 : 600}
            step={unit === 'years' ? '0.25' : '1'}
            placeholder={unit === 'years' ? 'Enter years' : 'Enter months'}
            value={value ?? ''}
            onChange={(event) => onValueChange(event.target.value)}
            style={{ ...controlStyle, flex: 1, width: '1%', fontSize: '0.86rem', fontWeight: 700 }}
        />
        <select
            aria-label={`${field.label} unit`}
            value={unit}
            onChange={(event) => {
                const nextUnit = event.target.value;
                const months = getLoanTenureMonths(value, unit);
                if (months !== null) {
                    onValueChange(nextUnit === 'years' ? String(months / 12) : String(months));
                }
                onUnitChange(nextUnit);
            }}
            style={{ ...controlStyle, width: '92px', flexShrink: 0, fontSize: '0.78rem', fontWeight: 700 }}
        >
            <option value="months">Months</option>
            <option value="years">Years</option>
        </select>
    </div>
);

export default LoanTenureInput;