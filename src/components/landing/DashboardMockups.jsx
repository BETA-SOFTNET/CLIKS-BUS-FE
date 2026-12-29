import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
    CheckCircle2,
    Printer,
    Search,
    CreditCard,
    Smartphone,
    Banknote,
    Split,
    Scale,
    Warehouse,
    FileSpreadsheet,
    ShieldCheck,
    Users,
    Lock
} from 'lucide-react';

export const MockupFrame = ({ title, badge, children }) => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="rounded-2xl border border-emerald-200/80 bg-white shadow-xl shadow-emerald-950/10 overflow-hidden"
    >
        <div className="px-4 py-2.5 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 text-xs font-semibold text-emerald-100/90 truncate">{title}</span>
            </div>
            {badge && (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-200 shrink-0">
                    {badge}
                </span>
            )}
        </div>
        <div className="p-4 sm:p-5 bg-slate-50/80">{children}</div>
    </motion.div>
);

export const PosMockup = () => {
    const [activePay, setActivePay] = useState('UPI');
    return (
        <MockupFrame title="POS Billing Terminal — Retail & Supermarket" badge="Interactive Demo">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 space-y-3">
                    <div className="flex items-center gap-2 bg-white border border-emerald-200 rounded-xl px-3 py-2 text-xs text-slate-500 shadow-xs">
                        <Search size={14} className="text-emerald-600" />
                        <span>Scan barcode / QR or search product...</span>
                        <span className="ml-auto px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px] inline-flex items-center gap-1">
                            <Scale size={11} /> Scale Ready
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                        {[
                            { name: 'Basmati Rice (Loose)', unit: '1.5 KG', price: '₹180', tax: '5% Incl.' },
                            { name: 'Cotton Formal Shirt', unit: '1 PCS', price: '₹999', tax: '18% Incl.' },
                            { name: 'Cold Pressed Oil', unit: '500 ML', price: '₹245', tax: '5% Excl.' },
                            { name: 'Wireless Mouse', unit: '1 PCS', price: '₹799', tax: '18% Incl.' }
                        ].map((p) => (
                            <motion.div
                                key={p.name}
                                whileHover={{ y: -2, borderColor: '#10B981' }}
                                className="bg-white rounded-xl border border-slate-200 p-2.5 transition-colors cursor-pointer"
                            >
                                <div className="font-bold text-slate-900 truncate">{p.name}</div>
                                <div className="flex items-center justify-between mt-1.5">
                                    <span className="font-extrabold text-emerald-700">{p.price}</span>
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                        {p.unit} • {p.tax}
                                    </span>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>

                <div className="md:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between space-y-3">
                    <div>
                        <div className="flex items-center justify-between text-xs font-bold text-slate-900 pb-2 border-b border-slate-100">
                            <span>Cart (2 Items)</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                                Hold Cart
                            </span>
                        </div>
                        <div className="mt-2 space-y-1.5 text-[11px]">
                            <div className="flex justify-between">
                                <span className="text-slate-700 font-medium">Cotton Formal Shirt × 1</span>
                                <span className="font-bold text-slate-900">₹999</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-700 font-medium">Basmati Rice × 1.5 KG</span>
                                <span className="font-bold text-slate-900">₹180</span>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-slate-100 pt-2.5 space-y-1.5 text-[11px]">
                        <div className="flex justify-between text-slate-500">
                            <span>CGST + SGST (Incl.)</span>
                            <span className="font-semibold text-slate-700">₹160.95</span>
                        </div>
                        <div className="flex justify-between text-xs font-extrabold text-slate-900">
                            <span>PAYABLE ({activePay})</span>
                            <span className="text-emerald-700">₹1,179</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 pt-1.5 text-[10px] font-bold text-white">
                            {[
                                { id: 'Cash', icon: Banknote, cls: 'bg-emerald-600' },
                                { id: 'UPI', icon: Smartphone, cls: 'bg-teal-600' },
                                { id: 'Card', icon: CreditCard, cls: 'bg-amber-600' },
                                { id: 'Split', icon: Split, cls: 'bg-slate-800' },
                                { id: 'Udhaar', icon: null, cls: 'bg-rose-600' }
                            ].map((m) => {
                                const MIcon = m.icon;
                                const isSel = activePay === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setActivePay(m.id)}
                                        className={`py-1.5 rounded text-center inline-flex items-center justify-center gap-0.5 transition-all ${m.cls} ${
                                            isSel ? 'ring-2 ring-offset-1 ring-emerald-700 scale-105' : 'opacity-80 hover:opacity-100'
                                        }`}
                                    >
                                        {MIcon && <MIcon size={10} />} {m.id}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                            <span className="inline-flex items-center gap-1">
                                <Printer size={11} /> 2&quot; / 3&quot; Thermal Receipt
                            </span>
                            <span>Loyalty + Cash Drawer</span>
                        </div>
                    </div>
                </div>
            </div>
        </MockupFrame>
    );
};

export const InventoryWarehouseMockup = () => (
    <MockupFrame title="Inventory & Warehouse Stock Control" badge="Showroom + Warehouse">
        <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-white rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Product Types</div>
                    <div className="mt-1 font-extrabold text-slate-900">Standard • Combo • Split</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Locations</div>
                    <div className="mt-1 font-extrabold text-emerald-700 inline-flex items-center gap-1">
                        <Warehouse size={13} /> Main + Warehouse
                    </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">CSV Sync</div>
                    <div className="mt-1 font-extrabold text-teal-700 inline-flex items-center gap-1">
                        <FileSpreadsheet size={13} /> Bulk Import/Export
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="grid grid-cols-4 bg-emerald-950/5 px-3 py-2 text-[10px] font-bold uppercase text-slate-600">
                    <span>Product / Type</span>
                    <span>Location</span>
                    <span>Attributes / Batch</span>
                    <span className="text-right">Stock</span>
                </div>
                {[
                    { name: 'F/H Shirts - Combo', loc: 'Main Showroom', attr: 'Size: M • HSN 6205', qty: '∞ Unlimited', unlimited: true },
                    { name: 'Visiting Card Sheet', loc: 'Warehouse', attr: 'Split Product (1 → 25)', qty: '420 Sheets', unlimited: false },
                    { name: 'Organic Honey 500g', loc: 'Main Showroom', attr: 'Batch B-12 • Exp Dec 27', qty: '85 Jars', unlimited: false }
                ].map((r) => (
                    <div key={r.name} className="grid grid-cols-4 px-3 py-2.5 border-t border-slate-100 items-center text-[11px] hover:bg-emerald-50/40 transition-colors">
                        <span className="font-bold text-slate-900 truncate">{r.name}</span>
                        <span className="text-slate-600">{r.loc}</span>
                        <span className="text-slate-500 truncate">{r.attr}</span>
                        <span className={`text-right font-extrabold ${r.unlimited ? 'text-teal-700' : 'text-emerald-700'}`}>
                            {r.qty}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    </MockupFrame>
);

export const BarcodeMockup = () => {
    const [syncTemplate, setSyncTemplate] = useState(true);
    return (
        <MockupFrame title="Barcode Studio & Bulk A4 / Thermal PDF" badge="24 / 40 Labels & Thermal">
            <div className="space-y-3">
                <div className="flex items-center justify-between bg-white rounded-xl border border-emerald-200 px-3.5 py-2 text-xs">
                    <span className="font-bold text-slate-800">Use This Template for Bulk Barcode</span>
                    <button
                        type="button"
                        onClick={() => setSyncTemplate((v) => !v)}
                        className={`px-3 py-1 rounded-lg font-extrabold text-[11px] transition-colors ${
                            syncTemplate ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                        {syncTemplate ? 'Synced: ON' : 'Synced: OFF'}
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 bg-white rounded-xl border-2 border-emerald-700 p-3.5 text-center space-y-1.5 shadow-sm">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                            CLIKS RETAIL STORE
                        </div>
                        <div className="text-xs font-extrabold text-slate-900">Cotton Formal Shirt</div>
                        <div className="text-[10px] text-slate-500">Size: M • SKU: SHIRT-M-102</div>
                        <div className="flex items-center justify-center gap-2 py-0.5">
                            <span className="text-sm font-black text-emerald-700">₹999</span>
                            <span className="text-[10px] text-slate-400 line-through">₹1,499</span>
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                33% OFF
                            </span>
                        </div>
                        <div className="mx-auto w-36 h-10 flex items-stretch justify-center gap-[2px] px-2 py-1 bg-white border border-slate-200 rounded">
                            {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2].map((w, idx) => (
                                <span key={idx} className="bg-slate-900 block" style={{ width: `${w * 1.6}px` }} />
                            ))}
                        </div>
                        <div className="text-[9px] text-slate-500">Thank you for shopping with us!</div>
                    </div>

                    <div className="sm:col-span-7 bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-2">
                            <span>A4 Sheet (3 × 8 = 24 Labels)</span>
                            <span className="text-emerald-700">Combined PDF Ready</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="border border-dashed border-emerald-300 rounded p-1.5 text-center bg-emerald-50/30">
                                    <div className="text-[9px] font-bold text-slate-800 truncate">Shirt #{i + 1}</div>
                                    {syncTemplate && (
                                        <div className="text-[9px] font-extrabold text-emerald-700">
                                            ₹999 <span className="line-through text-slate-400 font-normal">₹1,499</span>
                                        </div>
                                    )}
                                    <div className="mt-1 h-4 flex items-stretch justify-center gap-[1px]">
                                        {[2, 1, 2, 1, 3, 1, 2, 1, 2].map((w, k) => (
                                            <span key={k} className="bg-slate-800 block" style={{ width: `${w}px` }} />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[10px] font-semibold text-slate-500">
                            <span>Thermal: 50×25 mm / 100×50 mm</span>
                            <span className="text-emerald-700 font-bold">
                                {syncTemplate ? 'Offer Price & MRP Applied' : 'Standard Label'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </MockupFrame>
    );
};

export const FinanceAuditMockup = () => (
    <MockupFrame title="Accounting, GST Reports & CA Audit Center" badge="GSTR-1 / 2 / 3B">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 flex items-center justify-between">
                    <span>Financial Statements</span>
                    <ShieldCheck size={14} className="text-emerald-700" />
                </div>
                {['Profit & Loss Statement', 'Balance Sheet & Trial Balance', 'Cash in Hand & Bank Reconciliation'].map((row) => (
                    <div key={row} className="flex items-center gap-2 text-[11px] text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                        <span>{row}</span>
                    </div>
                ))}
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 flex items-center justify-between">
                    <span>Audit Center &amp; GST</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">CA Connected</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                        <span className="text-slate-600">Audit Checklist Progress</span>
                        <span className="font-bold text-emerald-700">85%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: '85%' }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.9, ease: 'easeOut' }}
                            className="h-full bg-gradient-to-r from-emerald-800 to-emerald-500 rounded-full"
                        />
                    </div>
                    <div className="pt-1 text-slate-600">GSTR-1 • GSTR-2 • GSTR-3B • Transaction Lock</div>
                </div>
            </div>
        </div>
    </MockupFrame>
);

export const PermissionsMockup = () => {
    const [perms, setPerms] = useState({
        Dashboard: true,
        'POS Billing': true,
        Inventory: true,
        Finance: false,
        'HR & Payroll': false,
        Reports: true
    });

    return (
        <MockupFrame title="Staff Sub-IDs & Module-Wise Access Control" badge="Interactive Toggles">
            <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                            <Users size={15} />
                        </div>
                        <div>
                            <div className="font-bold text-slate-900">Cashier &amp; Branch Manager Sub-IDs</div>
                            <div className="text-[10px] text-slate-500">Click any toggle to preview owner access control</div>
                        </div>
                    </div>
                    <Lock size={14} className="text-emerald-700" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Object.entries(perms).map(([mod, on]) => (
                        <button
                            key={mod}
                            type="button"
                            onClick={() => setPerms((prev) => ({ ...prev, [mod]: !prev[mod] }))}
                            className="bg-white rounded-lg border border-slate-200 hover:border-emerald-300 px-3 py-2 flex items-center justify-between transition-colors"
                        >
                            <span className="font-semibold text-slate-700 text-[11px]">{mod}</span>
                            <span
                                className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                                    on ? 'bg-emerald-700 justify-end' : 'bg-slate-200 justify-start'
                                }`}
                            >
                                <span className="w-3 h-3 rounded-full bg-white block shadow-xs" />
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </MockupFrame>
    );
};
