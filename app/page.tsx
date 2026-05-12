import type { Metadata } from 'next';
import { CTA } from '@/components/landing/CTA';
import { Example } from '@/components/landing/Example';
import { Footer } from '@/components/landing/Footer';
import { Hero } from '@/components/landing/Hero';
import { Nav } from '@/components/landing/Nav';
import { Pricing } from '@/components/landing/Pricing';
import { Problem } from '@/components/landing/Problem';
import { Solution } from '@/components/landing/Solution';
import { SupportSection } from '@/components/landing/SupportSection';
import { UseCases } from '@/components/landing/UseCases';

export const metadata: Metadata = {
  title: 'Structured extraction API',
  description:
    'A production-ready landing page inside the Next.js App Router for Extrapify.',
};

export default function Page() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <main>
        <Hero />
        <Problem />
        <Solution />
        <Example />
        <UseCases />
        <Pricing />
        <CTA />
      </main>
      <SupportSection />
      <Footer />
    </div>
  );
}
