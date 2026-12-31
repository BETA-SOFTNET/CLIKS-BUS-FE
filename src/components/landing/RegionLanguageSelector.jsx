import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check, ShieldCheck } from 'lucide-react';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';

const RegionLanguageSelector = ({ compact = false }) => {
    const {
        country,
        languageMeta,
        languages,
        selectLanguage
    } = useRegion();
    const copy = getLandingCopy(languageMeta.code);
    const selectorCopy = copy.selector || {};
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const onDocClick = (e) => {
            if (ref.current && !ref.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, []);

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/60 text-slate-700 transition-colors ${
                    compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
                } font-semibold`}
                title={selectorCopy.title || 'Choose your country or language'}
            >
                <Globe size={13} className="text-emerald-700 shrink-0" />
                <span>{country.flag}</span>
                <span className="font-bold">{country.code}</span>
                <span className="text-slate-300">•</span>
                <span className="uppercase">{languageMeta.code}</span>
                <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-[310px] rounded-2xl bg-white border border-slate-200 shadow-2xl shadow-slate-900/15 p-4 z-50">
                    <div className="mb-3 pb-3 border-b border-slate-100">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1.5 flex items-center gap-1">
                            <ShieldCheck size={12} />
                            <span>{selectorCopy.countryRegion || 'Country / Region'}</span>
                        </p>
                        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950">
                            <span className="flex items-center gap-2 text-xs font-bold truncate">
                                <span>{country.flag}</span>
                                <span className="truncate">{country.nativeName || country.name}</span>
                            </span>
                            <span className="text-[11px] font-extrabold text-emerald-800 ml-2 shrink-0">
                                {country.currency.code} {country.currency.symbol}
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1.5">
                            {country.region === 'EU' ? 'EU Data Residency • ' : 'India Data Residency • '}
                            {country.taxLabel}
                        </p>
                    </div>

                    <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                            {selectorCopy.language || 'Language'}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {languages.map((lang) => {
                                const isSelected = lang.code === languageMeta.code;
                                return (
                                    <button
                                        key={lang.code}
                                        type="button"
                                        onClick={() => {
                                            selectLanguage(lang.code);
                                            setOpen(false);
                                        }}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                                            isSelected
                                                ? 'bg-emerald-700 text-white border-emerald-800'
                                                : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                                        }`}
                                    >
                                        {isSelected && <Check size={11} />}
                                        <span>{lang.native}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegionLanguageSelector;
