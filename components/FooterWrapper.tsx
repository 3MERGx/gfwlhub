"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";

/**
 * The public footer, left off dashboard routes: those are a workspace with a
 * full-height sidebar, which already links back to the site.
 */
export default function FooterWrapper() {
  const pathname = usePathname();
  const isDashboard =
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/openlive/manage");

  return isDashboard ? null : <Footer />;
}
