import {
  accountColumnClass,
  accountPageClass,
  sectionClass,
  sectionHeadingClass,
} from "@/components/AccountPage";

export const legalLinkClass =
  "text-link underline underline-offset-2 hover:text-link-hover";

/** The layout shared by the terms and privacy pages. */
export default function LegalPage({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: { heading: string; body: React.ReactNode }[];
}) {
  return (
    <div className={accountPageClass}>
      <div className={accountColumnClass}>
        <h1 className="text-2xl md:text-3xl font-bold text-[rgb(var(--text-primary))] mb-1">
          {title}
        </h1>
        <p className="mb-4 text-sm text-[rgb(var(--text-muted))]">
          Last updated {updated}
        </p>
        <div className={`${sectionClass} space-y-6 text-sm leading-relaxed text-[rgb(var(--text-secondary))]`}>
          {sections.map(({ heading, body }) => (
            <section key={heading} className="space-y-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
              <h2 className={`${sectionHeadingClass} !mb-2`}>{heading}</h2>
              {body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
