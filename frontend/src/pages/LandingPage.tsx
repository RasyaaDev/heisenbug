import { CareAndPrivacySection } from '../components/landing/CareAndPrivacySection';
import { FeaturesBentoSection } from '../components/landing/FeaturesBentoSection';
import { FinalCtaAndFooter } from '../components/landing/FinalCtaAndFooter';
import { FocusAndRestSection } from '../components/landing/FocusAndRestSection';
import { HeroSection } from '../components/landing/HeroSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';

export function LandingPage() {
  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <HeroSection />
      <main>
        <FeaturesBentoSection />
        <FocusAndRestSection />
        <HowItWorksSection />
        <CareAndPrivacySection />
        <FinalCtaAndFooter />
      </main>
    </div>
  );
}
