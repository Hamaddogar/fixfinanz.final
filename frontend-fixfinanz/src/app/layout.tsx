import "./globals.css";
import ReduxProvider from "../redux/providers";
// import { store } from "../redux/store";
import { ppAgrandir } from "../../font";
import ScrollToTop from "@/components/shared/ScrollToTop";
import ClientLayout from "@/components/shared/ClientLayout";
import AuthTimeoutProvider from "@/components/AuthTimeoutProvider";
import ToastProvider from "@/components/shared/ToastProvider";

export const metadata = {
  title: "FixFinanz",
  description: "Versicherungen & Finanzen - Den richtigen Finanzpartner finden - Einfach Verträge hochladen - Versicherungen vergleichen und sparen.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={ppAgrandir.variable} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/images/favicon.svg" />
      </head>
      <body className={ppAgrandir.className} suppressHydrationWarning>
        <main className="">
          <ReduxProvider>
            <AuthTimeoutProvider>
              <ClientLayout>{children}</ClientLayout>
              <ScrollToTop />
              <ToastProvider />
            </AuthTimeoutProvider>
          </ReduxProvider>
        </main>
      </body>
    </html>
  );
}
