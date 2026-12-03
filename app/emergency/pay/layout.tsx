import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function EmergencyPayLayout({ children }: { children: React.ReactNode }) {
  return children;
}