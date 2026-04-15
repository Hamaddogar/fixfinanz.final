import Header from "@/components/layout/Header/Header";
import FooterRouteWrapper from "@/components/layout/Footer/FooterRouteWrapper";
import ClientLayout from "@/components/shared/ClientLayout";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main>
        <ClientLayout>{children}</ClientLayout>
      </main>
      <FooterRouteWrapper />
    </>
  );
}

