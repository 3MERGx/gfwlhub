import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { legalLinkClass } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The rules for using GFWL Hub.",
};

const DISCORD = "https://discord.gg/PR75T8xMWS";

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="December 21, 2026"
      sections={[
        {
          heading: "About GFWL Hub",
          body: (
            <p>
              GFWL Hub is a fan-made community resource for Games for Windows
              LIVE titles. It is not affiliated with or endorsed by Microsoft or
              any game publisher. Product names and artwork belong to their
              owners. By using the site you agree to these terms.
            </p>
          ),
        },
        {
          heading: "Accounts",
          body: (
            <p>
              You sign in with Google, GitHub or Discord, and are responsible for
              what is done with your account. You must be at least 13. We may
              suspend or block accounts that break these terms.
            </p>
          ),
        },
        {
          heading: "What you submit",
          body: (
            <>
              <p>
                Corrections, game details and FAQ entries are reviewed, and may
                be edited, declined or removed. You let us use, edit, translate
                and publish them on the site. Don&apos;t submit:
              </p>
              <ul>
                <li>pirated files, cracks or activation codes, or links to them</li>
                <li>content you have no right to share</li>
                <li>malware, spam, abuse or other people&apos;s personal information</li>
              </ul>
            </>
          ),
        },
        {
          heading: "Downloads and other sites",
          body: (
            <p>
              You use downloads, tools, instructions and links to other sites at
              your own risk. Check that you are allowed to use them where you
              live and for the games you own. We don&apos;t control other sites.
            </p>
          ),
        },
        {
          heading: "No warranty",
          body: (
            <p>
              The site is provided as it is, without warranties. As far as the
              law allows, we are not liable for damage or loss from using it,
              including harm to your computer or your data.
            </p>
          ),
        },
        {
          heading: "Copyright complaints",
          body: (
            <p>
              If something here infringes your rights,{" "}
              <a href={DISCORD} target="_blank" rel="noopener noreferrer" className={legalLinkClass}>
                contact us on Discord
              </a>{" "}
              with the page address, the work concerned, your contact details and
              a statement that you own the rights or act for the owner. We will
              review it and remove material where appropriate.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              We may update these terms, and will change the date above when we
              do. See also our{" "}
              <Link href="/privacy" className={legalLinkClass}>
                Privacy Policy
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
