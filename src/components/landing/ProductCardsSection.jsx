import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { PRODUCTS_10 } from './landingData';

function SpotlightProductCard({ product, index, onExplore }) {
    const cardRef = useRef(null);
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [hovered, setHovered] = useState(false);
    const Icon = product.icon;

    const handleMouseMove = (e) => {
        if (!cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };

    return (
        <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.35) }}
            whileHover={{ y: -6, transition: { type: 'spring', stiffness: 320, damping: 22 } }}
            className="relative overflow-hidden rounded-2xl border bg-white p-5 flex flex-col justify-between transition-shadow duration-300"
            style={{
                borderColor: hovered ? product.color : '#E2E8F0',
                boxShadow: hovered
                    ? '0 20px 38px -14px rgba(6, 78, 59, 0.14)'
                    : '0 4px 10px -2px rgba(15, 23, 42, 0.03)'
            }}
        >
            {/* Dynamic Mouse Spotlight */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                    opacity: hovered ? 1 : 0,
                    background: `radial-gradient(280px circle at ${mousePos.x}px ${mousePos.y}px, ${product.bg}, transparent 75%)`
                }}
            />

            <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 transition-transform duration-300"
                        style={{
                            backgroundColor: product.bg,
                            borderColor: product.border,
                            color: product.color,
                            transform: hovered ? 'scale(1.08)' : 'scale(1)'
                        }}
                    >
                        <Icon size={21} />
                    </div>
                    <span
                        className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                        style={{ backgroundColor: product.bg, color: product.color }}
                    >
                        {product.name}
                    </span>
                </div>

                <h3 className="text-base font-black text-slate-900">{product.name.toUpperCase()}</h3>
                <p className="text-xs font-bold text-slate-500 mt-0.5">{product.subtitle}</p>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{product.description}</p>

                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
                    {product.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-[11.5px] font-medium text-slate-700 leading-snug">
                            <Check size={13} className="shrink-0 mt-0.5" style={{ color: product.color }} />
                            <span>{feat}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <button
                type="button"
                onClick={() => onExplore(product.sectionId)}
                className="relative z-10 mt-5 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-extrabold transition-colors"
                style={{ color: hovered ? product.color : '#047857' }}
            >
                <span>Explore Product</span>
                <ArrowRight
                    size={14}
                    className="transition-transform duration-200"
                    style={{ transform: hovered ? 'translateX(4px)' : 'translateX(0)' }}
                />
            </button>
        </motion.div>
    );
}

const ProductCardsSection = ({ scrollToSection }) => {
    return (
        <section id="sec-products" className="py-16 lg:py-24 bg-white border-t border-emerald-100/70">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.45 }}
                    className="max-w-3xl mx-auto text-center mb-12 lg:mb-16"
                >
                    <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider mb-3">
                        10 Integrated Business Solutions
                    </span>
                    <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
                        Everything Your Business Needs. All in One Place.
                    </h2>
                    <p className="mt-3 text-base sm:text-lg text-slate-600">
                        Ten powerful business solutions working together to simplify your business operations.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                    {PRODUCTS_10.map((product, index) => (
                        <SpotlightProductCard
                            key={product.id}
                            product={product}
                            index={index}
                            onExplore={scrollToSection}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
};

export default ProductCardsSection;
