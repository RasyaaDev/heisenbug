import { CareAndPrivacySection } from '../components/landing/CareAndPrivacySection';
import { FeaturesBentoSection } from '../components/landing/FeaturesBentoSection';
import { FinalCtaAndFooter } from '../components/landing/FinalCtaAndFooter';
import { FocusAndRestSection } from '../components/landing/FocusAndRestSection';
import { HeroHeader, HeroSection } from '../components/landing/HeroSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';

export function LandingPage() {
  return (
    <div className="min-h-dvh w-full bg-white font-manrope text-[#111817]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#356059] focus:px-4 focus:py-2 focus:text-[13px] font-semibold text-white shadow-lg"
      >
        Lewati ke konten utama
      </a>
      <HeroHeader />
      <main id="main-content">
        <HeroSection />
        <FeaturesBentoSection />
        <FocusAndRestSection />
        <HowItWorksSection />
        <CareAndPrivacySection />
        <FinalCtaAndFooter />
      </main>
    </div>
  );
}
