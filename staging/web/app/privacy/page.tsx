import { Section } from "@/components/section";

export default function PrivacyPage() {
  return (
    <>
      <Section
        eyebrow="Legal"
        title="Privacy Policy"
        kicker="How Next Forge Pro collects, uses, and protects your information."
      >
        <div className="space-y-4 text-sm text-slate-200 md:text-base">
          <p>
            This site is operated by Next Forge Pro (Edgardo Lopez). I collect information you provide through our forms and emails,
            along with basic request metadata such as IP address and browser information
            when forms are submitted.
          </p>
          <p>
            I use this information solely to respond to inquiries, provide
            proposals, and deliver design services. I do not sell your data. Service providers may process information
            on our behalf to support these functions.
          </p>
          <p>
            We use Brevo to deliver service-related email. This requires sharing the
            email address and message content needed to send that email. Next Forge Pro
            does not send text messages. Ordinary service inquiries are handled by email.
          </p>
          <p>
            Basic analytics may be used to understand traffic patterns (for
            example, which pages are viewed most often). These are used to
            improve the site experience.
          </p>
          <p>
            If you have any questions about how your information is handled,
            contact{" "}
            <a
              href="mailto:contact@nextforgepro.com"
              className="text-sky-300 hover:text-sky-200"
            >
              contact@nextforgepro.com
            </a>
            .
          </p>
        </div>
      </Section>
    </>
  );
}
