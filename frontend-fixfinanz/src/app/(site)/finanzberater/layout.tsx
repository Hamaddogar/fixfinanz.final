import { Metadata } from "next";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://fixfinanz.de";

export const metadata: Metadata = {
  title: "Finanzberater finden – Unabhängige Experten für deine Finanzen | FixFinanz",
  description:
    "Finde deinen passenden Finanzberater auf FixFinanz. Vergleiche unabhängige Finanz- & Versicherungsexperten und kontaktiere sie direkt.",
  keywords: [
    "Finanzberater",
    "Versicherungsberater",
    "unabhängiger Finanzberater",
    "Finanzexperten",
    "Versicherungen vergleichen",
    "FixFinanz",
  ],
  alternates: {
    canonical: `${baseUrl}/finanzberater`,
  },
  openGraph: {
    title: "Finanzberater finden – FixFinanz",
    description:
      "Vergleiche unabhängige Finanzberater und Versicherungsexperten. Einfach, transparent und kostenlos.",
    url: `${baseUrl}/finanzberater`,
    siteName: "FixFinanz",
    locale: "de_DE",
    type: "website",
  },
};

export default function FinanzberaterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
