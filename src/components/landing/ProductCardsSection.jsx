import React from 'react';
import { PRODUCTS_10 } from './landingData';
import { ProcessStepper } from '../ui/ProcessStepperLineArt';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';

const STEPPER_PRODUCTS = PRODUCTS_10.map((p) => ({
    id: p.id,
    sectionId: p.sectionId,
    title: p.name,
    subtitle: p.subtitle,
    description: p.description,
    features: p.features
}));

const ProductCardsSection = ({ scrollToSection }) => {
    const { language } = useRegion();
    const copy = getLandingCopy(language);
    const sec = copy.sections || {};
    return (
        <section id="sec-products" className="bg-white border-t border-emerald-100/70">
            {/* Scroll-Driven Animated Line-Art Process Stepper (10 Products) */}
            <ProcessStepper
                heading={sec.stepperHeading || 'Everything Your Business Needs.'}
                headingMuted={sec.stepperMuted || 'All in One Place.'}
                steps={STEPPER_PRODUCTS}
                stepLength={28}
                drawSpeed={1.15}
                onExplore={scrollToSection}
            />
        </section>
    );
};

export default ProductCardsSection;
