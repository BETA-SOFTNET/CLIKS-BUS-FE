import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';

const RegionLanguageSelector = ({ compact = false }) => {
    const {
        country,
        languageMeta,
        countries,
        languages,
        selectCountry,
        selectLanguage
    } = useRegion();
    const copy = getLandingCopy(languageMeta.code);
    const selectorCopy = copy.selector || {};
    const asiaCountries = countries.filter((c) => c.regionGroup === 'asiaPacific');
    const europeCountries = countries.filter((c) => c.regionGroup === 'europe');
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
                <div className="absolute right-0 mt-2 w-[340px] rounded-2xl bg-white border border-slate-200 shadow-2xl shadow-slate-900/15 p-4 z-50">
                    <div className="mb-3 pb-2.5 border-b border-slate-100">
                        <p className="text-xs font-extrabold text-slate-900 mb-0.5">
                            {selectorCopy.title || 'Choose your country or language'}
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            {selectorCopy.countryRegion || 'Country / Region'}
                        </p>

                        <div className="mt-2.5 space-y-2.5 max-h-56 overflow-y-auto pr-0.5">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                                    {selectorCopy.asiaPacific || 'Asia Pacific'}
                                </p>
                                <div className="grid grid-cols-1 gap-1.5">
                                    {asiaCountries.map((c) => {
                                        const isSelected = c.code === country.code;
                                        return (
                                            <button
                                                key={c.code}
                                                type="button"
                                                onClick={() => selectCountry(c.code, true)}
                                                className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-[11px] font-semibold border transition-all ${
                                                    isSelected
                                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                                        : 'bg-slate-50/70 border-slate-100 text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                <span className="flex items-center gap-2 truncate">
                                                    <span>{c.flag}</span>
                                                    <span className="truncate">{c.nativeName || c.name}</span>
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-500 ml-1 shrink-0">
                                                    {c.currency.code} {c.currency.symbol}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                                    {selectorCopy.europe || 'Europe'}
                                </p>
                                <div className="grid grid-cols-2 gap-1.5">
                                    {europeCountries.map((c) => {
                                        const isSelected = c.code === country.code;
                                        return (
                                            <button
                                                key={c.code}
                                                type="button"
                                                onClick={() => selectCountry(c.code, true)}
                                                className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-[11px] font-semibold border transition-all ${
                                                    isSelected
                                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                                        : 'bg-slate-50/70 border-slate-100 text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                <span className="flex items-center gap-1.5 truncate">
                                                    <span>{c.flag}</span>
                                                    <span className="truncate">{c.nativeName || c.name}</span>
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-400 ml-1 shrink-0">
                                                    {c.currency.symbol}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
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
