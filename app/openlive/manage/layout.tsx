import { Metadata } from "next";
import { requireOpenLivePage } from "@/lib/page-auth";

export const metadata: Metadata = {
  title: "OpenLIVE status",
  robots: { index: false },
};

export default async function OpenLiveManageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireOpenLivePage("/openlive/manage");
  return <>{children}</>;
}
