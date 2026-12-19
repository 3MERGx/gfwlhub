"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaChevronLeft } from "react-icons/fa";
import { pageName, previousPath } from "@/lib/nav-history";

/**
 * Returns to the page the visitor came from. Someone who arrived straight here
 * gets the fallback instead.
 */
export default function BackLink({
  fallbackHref = "/",
  fallbackLabel = "Home",
  className = "",
}: {
  fallbackHref?: string;
  fallbackLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [previous, setPrevious] = useState<string>();

  useEffect(() => {
    setPrevious(previousPath(pathname));
  }, [pathname]);

  return (
    <Link
      href={previous ?? fallbackHref}
      onClick={(event) => {
        // Going back through history keeps the other page's filters and scroll.
        // Modified clicks still open the link as usual.
        if (!previous || event.metaKey || event.ctrlKey || event.shiftKey) {
          return;
        }
        event.preventDefault();
        router.back();
      }}
      className={`mb-2 inline-flex min-h-[40px] items-center gap-2 text-sm text-link hover:underline ${className}`}
    >
      <FaChevronLeft size={11} aria-hidden />
      {previous ? pageName(previous) : fallbackLabel}
    </Link>
  );
}
