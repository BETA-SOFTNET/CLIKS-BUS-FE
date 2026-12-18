import React, { useState, useMemo } from 'react';
import { Calculator, Search, ArrowRight } from 'lucide-react';
import { useHorizontalTabScroll } from '../../hooks/useHorizontalTabScroll';
import { CALCULATOR_CATEGORIES, ALL_CALCULATORS } from './calculatorsCatalog';
import CalculatorModal from './CalculatorModal';

const FinancialCalculators = () => {
    const [activeCategory, setActiveCategory] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCalculator, setSelectedCalculator] = useState(null);
    const { containerRef: tabsBarRef, registerTabRef } = useHorizontalTabScroll(activeCategory);

    const visibleCalculators = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return ALL_CALCULATORS.filter((calc) => {
            const matchesCategory = activeCategory === 'all' || calc.category === activeCategory;
            const matchesSearch =
                !q ||
                calc.name.toLowerCase().includes(q) ||
                calc.description.toLowerCase().includes(q) ||
                (calc.keywords || []).some((keyword) => keyword.toLowerCase().includes(q));
            return matchesCategory && matchesSearch;
        });
    }, [activeCategory, searchTerm]);

    return (
        <div className="cliks-page" style={{ padding: '1.75rem 2rem 4rem 2rem', maxWidth: '1400px', margin: '0 auto' }}>
            {/* Page Heading */}
            <div className="cliks-responsive-header" style={{ marginBottom: '1.25rem' }}>
                <div>
                    <div className="cliks-page-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                        <div className="cliks-header-icon" style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#1B6B3A', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Calculator size={22} />
                        </div>
                        <h1 className="cliks-page-title" style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>
                            Falc
                        </h1>
                    </div>
                    <p className="cliks-page-subtitle" style={{ fontSize: '0.88rem', color: '#64748B', margin: 0 }}>
                        Calculate, compare and plan your personal finances.
                    </p>
                </div>
            </div>

            {/* Search */}
            <div style={{ position: 'relative', maxWidth: '420px', marginBottom: '1rem' }}>
                <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                    type="text"
                    placeholder="Search calculators..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                        width: '100%',
                        padding: '0.62rem 0.9rem 0.62rem 2.35rem',
                        borderRadius: '12px',
                        border: '1px solid var(--border-color, #CBD5E1)',
                        background: 'var(--card-bg, #FFFFFF)',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box',
                    }}
                />
            </div>

            {/* Compact Left-Aligned Horizontally Scrollable Category Tabs */}
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1.35rem' }}>
                <div
                    ref={tabsBarRef}
                    className="cliks-tabs-bar"
                    role="tablist"
                    aria-label="Calculator Categories"
                    style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.25rem', background: '#F1F5F9', padding: '0.35rem', borderRadius: '14px', overflowX: 'auto' }}
                >
                    {CALCULATOR_CATEGORIES.map((cat) => {
                        const active = activeCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                ref={registerTabRef(cat.id)}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                className={`cliks-tab-btn${active ? ' active' : ''}`}
                                onClick={() => setActiveCategory(cat.id)}
                                style={{
                                    padding: '0.45rem 0.9rem',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: active ? '#1B6B3A' : 'transparent',
                                    color: active ? 'white' : '#475569',
                                    fontWeight: active ? '800' : '600',
                                    fontSize: '0.8rem',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {cat.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Calculator Cards Grid */}
            {visibleCalculators.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', borderRadius: '16px', border: '1px dashed var(--border-color, #CBD5E1)', color: 'var(--text-muted, #64748B)' }}>
                    No calculators found matching "{searchTerm}".
                </div>
            ) : (
                <div className="calculators-grid">
                    {visibleCalculators.map((calc) => {
                        const Icon = calc.icon;
                        return (
                            <div
                                key={calc.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setSelectedCalculator(calc)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setSelectedCalculator(calc);
                                    }
                                }}
                                className="calculator-card"
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '0.6rem' }}>
                                    <div style={{ width: 36, height: 36, borderRadius: '10px', background: '#DCF2E4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <Icon size={18} />
                                    </div>
                                    <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-main, #0F172A)' }}>
                                        {calc.name}
                                    </h3>
                                </div>
                                <p style={{ margin: '0 0 0.85rem', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)', lineHeight: 1.45, flex: 1 }}>
                                    {calc.description}
                                </p>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', fontWeight: 800, color: '#1B6B3A' }}>
                                    <span>Calculate</span>
                                    <ArrowRight size={14} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <CalculatorModal
                key={selectedCalculator?.id || 'closed'}
                calculator={selectedCalculator}
                onClose={() => setSelectedCalculator(null)}
            />

            <style>{`
                .calculators-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 1rem;
                }
                .calculator-card {
                    background: var(--card-bg, #ffffff);
                    border: 1px solid var(--border-color, #e2e8f0);
                    border-radius: 16px;
                    padding: 1.1rem;
                    display: flex;
                    flex-direction: column;
                    cursor: pointer;
                    transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
                }
                .calculator-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
                    border-color: #1B6B3A45;
                }
                @media (max-width: 1024px) {
                    .calculators-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }
                }
                @media (max-width: 640px) {
                    .calculators-grid {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    );
};

export default FinancialCalculators;
