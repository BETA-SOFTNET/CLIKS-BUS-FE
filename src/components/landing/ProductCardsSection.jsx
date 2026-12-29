import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { PRODUCTS_10 } from './landingData';

const ProductCardsSection = ({ scrollToSection }) => {
    return (
        <section id="sec-products" className="py-16 lg:py-24 bg-white border-t border-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="max-w-3xl mx-auto text-center mb-12 lg:mb-16">
                    <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold uppercase tracking-wider mb-3">
                        10 Integrated Business Solutions
                    </span>
                    <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                        Everything Your Business Needs. All in One Place.
                    </h2>
                    <p className="mt-3 text-base sm:text-lg text-slate-600">
                        Ten powerful business solutions working together to simplify your business operations.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                    {PRODUCTS_10.map((product, index) => {
                        const Icon = product.icon;
                        return (
                            <motion.div
                                key={product.id}
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.15 }}
                                transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.25) }}
                                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-900/5 transition-all duration-300"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-4">
                                        <div
                                            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                                            style={{
                                                backgroundColor: product.bg,
                                                borderColor: product.border,
                                                color: product.color
                                            }}
                                        >
                                            <Icon size={21} />
                                        </div>
                                        <span
                                            className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md"
                                            style={{
                                                backgroundColor: product.bg,
                                                color: product.color
                                            }}
                                        >
                                            {product.name}
                                        </span>
                                    </div>

                                    <h3 className="text-base font-extrabold text-slate-900">
                                        {product.name.toUpperCase()}
                                    </h3>
                                    <p className="text-xs font-bold text-slate-500 mt-0.5">
                                        {product.subtitle}
                                    </p>

                                    <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                                        {product.description}
                                    </p>

                                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
                                        {product.features.map((feat) => (
                                            <li
                                                key={feat}
                                                className="flex items-start gap-2 text-[11.5px] font-medium text-slate-700 leading-snug"
                                            >
                                                <Check
                                                    size={13}
                                                    className="shrink-0 mt-0.5"
                                                    style={{ color: product.color }}
                                                />
                                                <span>{feat}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => scrollToSection(product.sectionId)}
                                    className="mt-5 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-bold text-blue-700 group-hover:text-blue-800"
                                >
                                    <span>Explore Product</span>
                                    <ArrowRight
                                        size={14}
                                        className="transition-transform group-hover:translate-x-1"
                                    />
                                </button>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default ProductCardsSection;
