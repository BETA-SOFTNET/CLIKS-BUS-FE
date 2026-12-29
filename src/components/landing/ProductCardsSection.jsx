import React from 'react';
import { PRODUCTS_10 } from './landingData';
import { ProcessStepper } from '../ui/ProcessStepperLineArt';

const STEPPER_PRODUCTS = PRODUCTS_10.map((p) => ({
    id: p.id,
    sectionId: p.sectionId,
    title: p.name,
    subtitle: p.subtitle,
    description: p.description,
    features: p.features
}));

const ProductCardsSection = ({ scrollToSection }) => {
    return (
        <section id="sec-products" className="bg-white border-t border-emerald-100/70">
            {/* Scroll-Driven Animated Line-Art Process Stepper (10 Products) */}
            <ProcessStepper
                heading="Everything Your Business Needs."
                headingMuted="All in One Place."
                steps={STEPPER_PRODUCTS}
                stepLength={28}
                drawSpeed={1.15}
                onExplore={scrollToSection}
            />
        </section>
    );
};

export default ProductCardsSection;
