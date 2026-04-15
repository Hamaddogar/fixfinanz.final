"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Footer from "./Footer";

const HIDE_ON_PATH_PREFIXES = ["/finanzberater"];

const FooterRouteWrapper: React.FC = () => {
  const pathname = usePathname();

  if (pathname && HIDE_ON_PATH_PREFIXES.some((p) => pathname.startsWith(p))) {
    return null;
  }

  return <Footer />;
};

export default FooterRouteWrapper;

