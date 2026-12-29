import React from 'react';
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
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 text-xs font-semibold text-slate-300 truncate">{title}</span>
            </div>
            {badge && (
                <span className="px-2 py-0.5 rounded bg-blue-600/30 border border-blue-400/30 text-[10px] font-bold text-blue-200 shrink-0">
                    {badge}
                </span>
            )}
        </div>
        <div className="p-4 sm:p-5 bg-slate-50/70">{children}</div>
    </div>
);

export const PosMockup = () => (
    <MockupFrame title="POS Billing Terminal — Retail & Supermarket" badge="GST Auto + Thermal Print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Product Catalog Side */}
            <div className="md:col-span-7 space-y-3">
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-500">
                    <Search size={14} className="text-slate-400" />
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
                        <div key={p.name} className="bg-white rounded-xl border border-slate-200 p-2.5">
                            <div className="font-bold text-slate-900 truncate">{p.name}</div>
                            <div className="flex items-center justify-between mt-1.5">
                                <span className="font-extrabold text-blue-700">{p.price}</span>
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {p.unit} • {p.tax}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Cart & Payment Side */}
            <div className="md:col-span-5 bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between space-y-3">
                <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 pb-2 border-b border-slate-100">
                        <span>Cart (2 Items)</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700">Hold Cart</span>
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
                        <span>PAYABLE</span>
                        <span className="text-blue-700">₹1,179</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1 pt-1.5 text-[10px] font-bold text-white">
                        <span className="py-1.5 rounded bg-emerald-600 text-center inline-flex items-center justify-center gap-0.5">
                            <Banknote size={10} /> Cash
                        </span>
                        <span className="py-1.5 rounded bg-blue-600 text-center inline-flex items-center justify-center gap-0.5">
                            <Smartphone size={10} /> UPI
                        </span>
                        <span className="py-1.5 rounded bg-amber-600 text-center inline-flex items-center justify-center gap-0.5">
                            <CreditCard size={10} /> Card
                        </span>
                        <span className="py-1.5 rounded bg-indigo-600 text-center inline-flex items-center justify-center gap-0.5">
                            <Split size={10} /> Split
                        </span>
                        <span className="py-1.5 rounded bg-rose-600 text-center">Udhaar</span>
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
                    <div className="mt-1 font-extrabold text-blue-700 inline-flex items-center gap-1">
                        <FileSpreadsheet size={13} /> Bulk Import/Export
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="grid grid-cols-4 bg-slate-100 px-3 py-2 text-[10px] font-bold uppercase text-slate-600">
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
                    <div key={r.name} className="grid grid-cols-4 px-3 py-2.5 border-t border-slate-100 items-center text-[11px]">
                        <span className="font-bold text-slate-900 truncate">{r.name}</span>
                        <span className="text-slate-600">{r.loc}</span>
                        <span className="text-slate-500 truncate">{r.attr}</span>
                        <span className={`text-right font-extrabold ${r.unlimited ? 'text-blue-700' : 'text-emerald-700'}`}>
                            {r.qty}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    </MockupFrame>
);

export const BarcodeMockup = () => (
    <MockupFrame title="Barcode Studio & Bulk A4 / Thermal PDF" badge="24 / 40 Labels & Thermal">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            {/* Individual Sticker Preview */}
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
                {/* Barcode Lines */}
                <div className="mx-auto w-36 h-10 flex items-stretch justify-center gap-[2px] px-2 py-1 bg-white border border-slate-200 rounded">
                    {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2].map((w, idx) => (
                        <span key={idx} className="bg-slate-900 block" style={{ width: `${w * 1.6}px` }} />
                    ))}
                </div>
                <div className="text-[9px] text-slate-500">Thank you for shopping with us!</div>
            </div>

            {/* Bulk Sheet Grid Preview */}
            <div className="sm:col-span-7 bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-2">
                    <span>A4 Sheet (3 × 8 = 24 Labels)</span>
                    <span className="text-blue-700">Combined PDF Ready</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="border border-dashed border-slate-300 rounded p-1.5 text-center bg-slate-50">
                            <div className="text-[9px] font-bold text-slate-800 truncate">Shirt #{i + 1}</div>
                            <div className="text-[9px] font-extrabold text-emerald-700">₹999</div>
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
                    <span className="text-blue-700 font-bold">Template Synced</span>
                </div>
            </div>
        </div>
    </MockupFrame>
);

export const FinanceAuditMockup = () => (
    <MockupFrame title="Accounting, GST Reports & CA Audit Center" badge="GSTR-1 / 2 / 3B">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 flex items-center justify-between">
                    <span>Financial Statements</span>
                    <ShieldCheck size={14} className="text-blue-700" />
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
                    <span>Audit Center & GST</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">CA Connected</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                        <span className="text-slate-600">Audit Checklist Progress</span>
                        <span className="font-bold text-blue-700">85%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full w-[85%] bg-blue-700 rounded-full" />
                    </div>
                    <div className="pt-1 text-slate-600">GSTR-1 • GSTR-2 • GSTR-3B • Transaction Lock</div>
                </div>
            </div>
        </div>
    </MockupFrame>
);

export const PermissionsMockup = () => (
    <MockupFrame title="Staff Sub-IDs & Module-Wise Access Control" badge="Owner Controlled">
        <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                        <Users size={15} />
                    </div>
                    <div>
                        <div className="font-bold text-slate-900">Cashier &amp; Branch Manager Sub-IDs</div>
                        <div className="text-[10px] text-slate-500">Scoped to assigned branch &amp; allowed modules</div>
                    </div>
                </div>
                <Lock size={14} className="text-blue-700" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                    { mod: 'Dashboard', on: true },
                    { mod: 'POS Billing', on: true },
                    { mod: 'Inventory', on: true },
                    { mod: 'Finance', on: false },
                    { mod: 'HR & Payroll', on: false },
                    { mod: 'Reports', on: true }
                ].map((p) => (
                    <div key={p.mod} className="bg-white rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between">
                        <span className="font-semibold text-slate-700 text-[11px]">{p.mod}</span>
                        <span
                            className={`w-7 h-4 rounded-full p-0.5 flex items-center ${
                                p.on ? 'bg-blue-700 justify-end' : 'bg-slate-200 justify-start'
                            }`}
                        >
                            <span className="w-3 h-3 rounded-full bg-white block shadow-xs" />
                        </span>
                    </div>
                ))}
            </div>
        </div>
    </MockupFrame>
);
