import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { legalLinkClass } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What GFWL Hub collects, why, and who it is shared with.",
};

const DISCORD = "https://discord.gg/PR75T8xMWS";

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 21, 2026"
      sections={[
        {
          heading: "What we collect",
          body: (
            <ul>
              <li>
                When you sign in: your name, email address, profile picture and
                account ID from Google, GitHub or Discord. We never receive your
                password.
              </li>
              <li>
                What you do here: submissions, reviewer applications, settings,
                sign-in times and moderation history.
              </li>
              <li>
                Technical data: your IP address and browser details reach our
                host, and are used to run the site and limit abuse.
              </li>
            </ul>
          ),
        },
        {
          heading: "What others can see",
          body: (
            <p>
              Your name, picture, profile and contributions can appear publicly. Your email address is not shown to
              other visitors. Site administrators can see it.
            </p>
          ),
        },
        {
          heading: "Services we share data with",
          body: (
            <ul>
              <li>Vercel hosts the site and, if you accept, measures visits and page speed.</li>
              <li>MongoDB stores the site&apos;s data.</li>
              <li>Google, GitHub and Discord handle sign-in.</li>
              <li>
                Microsoft Azure Translator receives submitted text that may not
                be in English. We keep the text and its translation.
              </li>
              <li>
                Discord receives notices of submissions and reviewer applications
                in our staff channels. These include your name, and for reviewer
                applications your email address.
              </li>
              <li>VirusTotal and Google Safe Browsing check links for safety.</li>
              <li>Pusher delivers live updates.</li>
            </ul>
          ),
        },
        {
          heading: "Cookies and browser storage",
          body: (
            <>
              <ul>
                <li>Sign-in cookies, which keep you signed in for up to 24 hours.</li>
                <li>Security cookies, which protect forms against forged requests.</li>
                <li>
                  Browser storage for your theme, cookie choice, last sign-in
                  method, the page to return to and your games list view.
                </li>
              </ul>
              <p>
                These are needed for the site to work. Visit and speed statistics
                run only if you accept them. You can change that with Cookie
                settings at the bottom of the page.
              </p>
            </>
          ),
        },
        {
          heading: "Your choices and how long we keep data",
          body: (
            <p>
              You can download your data or delete your account in{" "}
              <Link href="/settings" className={legalLinkClass}>
                Settings
              </Link>
              . Deleting removes your name and email from your public
              contributions, which stay on the site. We keep your sign-in
              provider ID, former name and picture so that an account can be
              restored and bans enforced. We also keep a record, visible only to
              administrators, of which account made each review decision. To ask us to erase more, or to correct
              something, contact us.
            </p>
          ),
        },
        {
          heading: "Contact",
          body: (
            <p>
              Questions about this policy:{" "}
              <a href={DISCORD} target="_blank" rel="noopener noreferrer" className={legalLinkClass}>
                contact us on Discord
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
