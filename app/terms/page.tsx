import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { SupportSection } from "@/components/landing/SupportSection";
import { Nav } from "@/components/landing/Nav";

type SummaryItem = {
  label: string;
  value: string;
};

type LegalSection = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

const summaryItems: SummaryItem[] = [
  {
    label: "Business",
    value: "Extrapify, Inc.",
  },
  {
    label: "Service",
    value: "A structured data extraction API for webpages and online content.",
  },
  {
    label: "Billing",
    value: "Standard plans are prepaid, one-time credit purchases and not recurring subscriptions.",
  },
  {
    label: "Delivery",
    value: "Credits and API access are delivered electronically after payment is confirmed.",
  },
  {
    label: "Refunds",
    value: "Unused standard credits purchased directly from us may be requested for review within 14 days.",
  },
];

const sections: LegalSection[] = [
  {
    title: "1. Acceptance of these terms",
    paragraphs: [
      "These Terms and Conditions govern your access to and use of the Extrapify website, documentation, dashboard, API, and any related services we provide (collectively, the \"Service\"). By accessing or using the Service, or by purchasing credits, you agree to be bound by these Terms.",
      "If you use the Service on behalf of a company or other entity, you represent that you have authority to bind that entity to these Terms.",
    ],
  },
  {
    title: "2. Description of the service",
    paragraphs: [
      "Extrapify provides a developer-focused API that helps customers convert webpage content into structured JSON based on customer-supplied schemas and requests.",
      "We may update, improve, suspend, or discontinue parts of the Service from time to time. We will make reasonable efforts to avoid changes that materially reduce paid access that has already been delivered.",
    ],
  },
  {
    title: "3. Eligibility, accounts, and API keys",
    paragraphs: [
      "You must provide accurate information when creating an account, requesting access, or making a purchase. You are responsible for all activity that occurs through your account, dashboard access, and API keys.",
      "You must keep your login credentials and API keys confidential and notify us promptly at contact@extrapify.com if you suspect unauthorized use or a security incident affecting your account.",
    ],
  },
  {
    title: "4. Customer responsibilities and third-party content",
    paragraphs: [
      "You are responsible for the URLs, schemas, prompts, data, and instructions you submit to the Service. You represent that you have the necessary rights and permissions to access, process, and use the content you submit or direct us to retrieve.",
      "You are also responsible for complying with applicable laws, third-party terms, robots directives, and website access restrictions. You must not use the Service to infringe intellectual property rights, violate privacy rights, or collect or process data unlawfully.",
    ],
  },
  {
    title: "5. Pricing, credits, payment, and taxes",
    paragraphs: [
      "Unless we state otherwise in writing, prices are listed in U.S. dollars. Standard self-serve plans are prepaid credit packs, sold as one-time purchases rather than recurring subscriptions.",
      "One successful extraction consumes one credit. Purchased credits do not expire solely because time passes, but credits are non-transferable, have no cash value, and may only be used for the Service while your account remains active and in good standing.",
      "You are responsible for any applicable sales, use, value-added, withholding, or similar taxes, excluding taxes based on Extrapify's net income.",
    ],
  },
  {
    title: "6. Delivery, cancellation, and refund policy",
    paragraphs: [
      "The Service is delivered digitally. After a successful payment, purchased credits or access are typically made available electronically without physical shipment.",
      "Because standard plans are prepaid and non-recurring, you may stop using the Service at any time. Ending use of the Service does not automatically create a refund right for credits already delivered or used.",
    ],
    bullets: [
      "Unused standard credits purchased directly from Extrapify may be eligible for refund review if you contact contact@extrapify.com within 14 days of purchase.",
      "Used credits, partially used credit packs, custom plans, enterprise arrangements, and promotional credits are non-refundable unless required by law or agreed by us in writing.",
      "If a payment is charged back, reversed, or reasonably suspected to be fraudulent, we may suspend access while the matter is resolved.",
    ],
  },
  {
    title: "7. Acceptable use",
    paragraphs: [
      "You may not use the Service in a way that is illegal, abusive, deceptive, harmful, or interferes with the operation of the Service or another person's rights.",
    ],
    bullets: [
      "Do not attempt to bypass rate limits, security controls, or access restrictions.",
      "Do not use the Service to distribute malware, spam, or unlawful content.",
      "Do not use the Service to scrape or process content where you do not have a lawful basis or permission to do so.",
      "Do not reverse engineer, disrupt, or overload the Service except to the extent such restriction is prohibited by law.",
    ],
  },
  {
    title: "8. Service availability, outputs, and disclaimers",
    paragraphs: [
      "We aim to provide a reliable service, but we do not guarantee uninterrupted availability, error-free operation, or that every target webpage can be retrieved or parsed successfully.",
      "Structured outputs generated by the Service may be incomplete, inaccurate, or unsuitable for your intended purpose. You are responsible for reviewing and validating outputs before relying on them in production, commerce, compliance, or customer-facing workflows.",
      "To the maximum extent permitted by law, the Service is provided on an \"as is\" and \"as available\" basis without warranties of any kind, whether express, implied, or statutory.",
    ],
  },
  {
    title: "9. Intellectual property",
    paragraphs: [
      "Extrapify and its licensors retain all rights, title, and interest in and to the Service, including our software, branding, documentation, and related intellectual property. These Terms do not transfer ownership of the Service to you.",
      "You retain any rights you have in your own data and inputs. By submitting data or instructions to the Service, you grant us the limited rights necessary to host, process, transmit, and use that data to provide and improve the Service.",
    ],
  },
  {
    title: "10. Suspension and termination",
    paragraphs: [
      "We may suspend or terminate access to the Service if we reasonably believe you have violated these Terms, created risk for us or others, failed to pay amounts due, or used the Service unlawfully or abusively.",
      "You may stop using the Service at any time. Sections that by their nature should survive termination will survive, including payment, refund, intellectual property, disclaimer, and liability provisions.",
    ],
  },
  {
    title: "11. Limitation of liability",
    paragraphs: [
      "To the maximum extent permitted by law, Extrapify will not be liable for any indirect, incidental, special, consequential, exemplary, or punitive damages, or for any loss of profits, revenues, goodwill, data, or business opportunities arising out of or related to the Service.",
      "To the maximum extent permitted by law, Extrapify's total liability for any claim arising out of or relating to the Service will not exceed the amount you paid to Extrapify for the specific Service giving rise to the claim during the 12 months before the event giving rise to liability.",
    ],
  },
  {
    title: "12. Contact information",
    paragraphs: [
      "Questions about these Terms, billing, service delivery, cancellations, or refund requests can be sent to contact@extrapify.com.",
      "Business name: Extrapify, Inc.",
    ],
  },
];

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Terms and conditions for Extrapify's website, API, dashboard, and prepaid extraction credits.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />

      <main className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-40" aria-hidden />
        <div className="absolute inset-0 bg-gradient-hero" aria-hidden />

        <section className="container relative py-16 md:py-24">
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="max-w-3xl">
              <p className="section-label">Legal</p>
              <h1 className="mt-3 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
                Terms and Conditions
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                These Terms explain how customers may access and use Extrapify&apos;s
                website, API, dashboard, and prepaid extraction credits.
              </p>
              <p className="mt-3 font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
                Last updated May 5, 2026
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {summaryItems.map((item) => (
                <div
                  key={item.label}
                  className="surface rounded-2xl p-5"
                >
                  <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">
                    {item.label}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-gradient relative overflow-hidden rounded-3xl">
              <div className="surface rounded-3xl px-6 py-8 sm:px-8 md:px-10">
                <div className="space-y-8">
                  {sections.map((section, index) => (
                    <section
                      key={section.title}
                      className={index === 0 ? "space-y-4" : "space-y-4 border-t border-border/60 pt-8"}
                    >
                      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                        {section.title}
                      </h2>

                      {section.paragraphs.map((paragraph) => (
                        <p
                          key={paragraph}
                          className="text-sm leading-7 text-muted-foreground sm:text-base"
                        >
                          {paragraph}
                        </p>
                      ))}

                      {section.bullets ? (
                        <ul className="space-y-3 pt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                          {section.bullets.map((bullet) => (
                            <li key={bullet} className="flex gap-3">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </section>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-5 text-sm text-muted-foreground">
              For support, billing, or refund questions, email{" "}
              <a
                href="mailto:contact@extrapify.com"
                className="text-foreground underline-offset-4 hover:underline"
              >
                contact@extrapify.com
              </a>
              .
            </div>
          </div>
        </section>
      </main>

      <SupportSection />
      <Footer />
    </div>
  );
}
