"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IoMdMail } from "react-icons/io";
import { FaUser } from "react-icons/fa";
import { MdAdminPanelSettings } from "react-icons/md";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/redux/store";
import { toast } from "react-toastify";

const Header: React.FC = () => {
  const [scrolled, setScrolled] = useState<boolean>(false);

  // existing mobile menu
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // NEW desktop-only menu
  const [isDesktopMenuOpen, setIsDesktopMenuOpen] = useState<boolean>(false);

  const [hasAdminTokens, setHasAdminTokens] = useState<boolean>(false);

  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();

  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const adminToken = localStorage.getItem("admin_token");
    const adminUser = localStorage.getItem("admin_user");
    const isImpersonatingFlag = localStorage.getItem("isImpersonating") === "true";

    setHasAdminTokens(Boolean(adminToken && adminUser && isImpersonatingFlag));
  }, []);

  useEffect(() => {
    const handleScroll = (): void => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // lock body scroll if either menu open
  useEffect(() => {
    if (isMobileMenuOpen || isDesktopMenuOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "unset";
  }, [isMobileMenuOpen, isDesktopMenuOpen]);

  const toggleMobileMenu = (): void => setIsMobileMenuOpen((p) => !p);
  const toggleDesktopMenu = (): void => setIsDesktopMenuOpen((p) => !p);

  const closeAllMenus = () => {
    setIsMobileMenuOpen(false);
    setIsDesktopMenuOpen(false);
  };

  const getLinkClass = (path: string): string => {
    const isActive = pathname === path;
    return isActive
      ? "text-[#8CD3FF] font-bold hover:text-[#8CD3FF] text-[16px] duration-300"
      : "text-white hover:text-[#8CD3FF] font-normal text-[16px] duration-300";
  };

  const getDashboardUrl = () => {
    if (!user || !isAuthenticated) return "/login";

    const isAdvisorOrAdmin =
      user.role === "financial-advisor" ||
      user.role === "premium-financial-advisor" ||
      user.role === "free-financial-advisor" ||
      user.role === "agency-financial-advisor" ||
      user.role === "admin" ||
      user.role === "manager" ||
      user.role === "co-admin";

    return isAdvisorOrAdmin ? "/admin" : "/customer-dashboard";
  };

  const getAuthButtonText = () => (isAuthenticated ? "Dashboard" : "Login / Registrieren");

  const handleSwitchBackToAdmin = async () => {
    try {
      const loadingToast = toast.loading("Switching back to admin account...");

      const adminToken = localStorage.getItem("admin_token");
      const adminUserStr = localStorage.getItem("admin_user");
      const adminRefreshToken = localStorage.getItem("admin_refresh_token");

      if (!adminToken || !adminUserStr) {
        toast.error("No admin session found");
        toast.dismiss(loadingToast);
        localStorage.removeItem("admin_token");
        localStorage.removeItem("admin_user");
        localStorage.removeItem("admin_refresh_token");
        localStorage.removeItem("isImpersonating");
        return;
      }

      try {
        const parts = adminToken.split(".");
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          const exp = payload?.exp;
          const now = Math.floor(Date.now() / 1000);
          if (exp && exp < now) {
            toast.error("Admin session has expired. Please login again.");
            toast.dismiss(loadingToast);
            localStorage.removeItem("admin_token");
            localStorage.removeItem("admin_user");
            localStorage.removeItem("admin_refresh_token");
            localStorage.removeItem("isImpersonating");
            return;
          }
        }
      } catch {
        // ignore
      }

      const adminUser = JSON.parse(adminUserStr);

      localStorage.setItem("token", adminToken);
      localStorage.setItem("user", adminUserStr);
      if (adminRefreshToken) localStorage.setItem("refreshToken", adminRefreshToken);

      localStorage.removeItem("admin_token");
      localStorage.removeItem("admin_user");
      localStorage.removeItem("admin_refresh_token");
      localStorage.removeItem("isImpersonating");

      dispatch({
        type: "auth/setCredentials",
        payload: { user: adminUser, token: adminToken, refreshToken: adminRefreshToken || "" },
      });

      setTimeout(() => {
        toast.dismiss(loadingToast);
        toast.success("Switched back to admin account");
        window.location.href = "/admin";
      }, 800);
    } catch (error) {
      console.error("Switch back error:", error);
      toast.error("Failed to switch back to admin");
    }
  };

  return (
    <header className="w-full fixed top-0 left-0 right-0 z-50">
      {/* Top white strip */}
      <div
        className={`bg-white transition-all duration-300 ${scrolled ? "-translate-y-full" : "translate-y-0"}`}
        style={{ padding: "12px 0" }}
      >
        <div className="w-full px-4 h-full max-w-[1330px] mx-auto">
          <div className="flex justify-start items-center sm:justify-center xsm:flex-col xsm:gap-2 w-full h-full gap-6">
            <a
              href="mailto:kontakt@fixfinanz.de"
              className="text-md font-medium hover:opacity-[0.8] transition text-black flex items-center gap-1"
            >
              <IoMdMail fill="#2D5A84" size={20} /> kontakt@fixfinanz.de
            </a>
          </div>
        </div>
      </div>

      <nav className={`bg-[#002B4E] transition-all duration-300 ${scrolled ? "fixed top-0 left-0 right-0 shadow-lg z-50" : ""}`}>
        <div className="px-4 max-w-[1330px] mx-auto">
          <div className="flex justify-between items-center h-20 sm:h-16">
            {/* LEFT cluster */}
            <div className="flex items-center gap-4">

             <button
  type="button"
  onClick={toggleDesktopMenu}
  aria-label="Open desktop menu"
  className="hidden lg:flex xl:flex items-center justify-center text-white"
>

                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <Link href="/" className="flex items-center" onClick={closeAllMenus}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="Fixfinanz" className="max-w-[215px] max-h-[50px] w-auto" />
              </Link>
            </div>

            {/* CENTER links (keep as you had) */}
            <div className="hidden lg:flex xl:flex md:flex items-center space-x-8 font-ppagrandir">
              <Link href="/" className={getLinkClass("/")}>Home</Link>
              <Link href="/finanzberater" className={getLinkClass("/finanzberater")}>Finanzberater</Link>
              <Link href="/finanzthemen" className={getLinkClass("/finanzthemen")}>Finanzthemen</Link>
            </div>

            {/* RIGHT actions */}
            <div className="flex items-center gap-4">
              {hasAdminTokens && (
                <button
                  onClick={handleSwitchBackToAdmin}
                  className="bg-[#28a745] text-white text-sm px-4 py-3 rounded-xl font-roboto hidden md:flex lg:flex xl:flex items-center font-medium"
                  type="button"
                >
                  <MdAdminPanelSettings size={18} className="mr-1" />
                  Back to Admin
                </button>
              )}

              {/* Login/Dashboard stays visible on desktop */}
              <Link
                href={getDashboardUrl()}
                className="bg-white text-sm px-5 py-3 rounded-xl text-secondary font-roboto hidden md:flex lg:flex xl:flex items-center font-medium"
              >
                <FaUser fill="#2D5A84" size={14} className="mr-1" />
                {getAuthButtonText()}
              </Link>

              {/* mobile hamburger (unchanged) */}
              <button
                className="lg:hidden xl:hidden md:hidden text-white bg-[#244E76] py-[6px] px-3 rounded-md"
                onClick={toggleMobileMenu}
                aria-label="Toggle mobile menu"
                type="button"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* DESKTOP drawer (desktop only) */}
        <div
          className={`hidden lg:block fixed top-0 left-0 h-full bg-[#002B4E] transform transition-transform duration-300 ease-in-out z-[60] ${
            isDesktopMenuOpen ? "translate-x-0" : "-translate-x-full"
          } w-[520px] max-w-[45vw]`}
        >
          <div className="p-8">
            <div className="flex items-center justify-between w-full">
              <Link href="/" className="flex items-center" onClick={closeAllMenus}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="Fixfinanz" className="h-16" />
              </Link>

              <button
                type="button"
                onClick={toggleDesktopMenu}
                className="text-white bg-transparent border-none"
                aria-label="Close desktop menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-col space-y-4 mt-12 font-ppagrandir">
              {hasAdminTokens && (
                <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                  <button
                    onClick={handleSwitchBackToAdmin}
                    className="bg-[#28a745] text-white p-2 rounded-lg flex items-center justify-center w-full"
                    type="button"
                  >
                    <MdAdminPanelSettings size={18} className="mr-2" />
                    Back to Admin
                  </button>
                </div>
              )}

              <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                <Link href="/finanzberater" className={getLinkClass("/finanzberater")} onClick={closeAllMenus}>
                  Finanzberater finden
                </Link>
              </div>

              <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                <Link href="/finanzthemen" className={getLinkClass("/finanzthemen")} onClick={closeAllMenus}>
                  Finanzthemen
                </Link>
              </div>

              <Link
                href={getDashboardUrl()}
                className="bg-[#1477BC] p-2 text-sm rounded-lg text-white flex items-center justify-center"
                onClick={closeAllMenus}
              >
                <FaUser fill="#fff" size={14} className="mr-2" />
                {getAuthButtonText()}
              </Link>

            
            </div>
          </div>
        </div>

        {/* Desktop overlay (desktop only) */}
        {isDesktopMenuOpen && (
          <div
            className="hidden lg:block fixed inset-0 bg-black bg-opacity-50 z-[55]"
            onClick={toggleDesktopMenu}
          />
        )}

        {/* mobile drawer */}
        <div
          className={`fixed top-0 left-0 h-full w-80 bg-[#002B4E] transform transition-transform duration-300 ease-in-out z-50 ${
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          } [min-width:1070px]:hidden`}
        >
          <div className="p-8">
            <div className="flex items-center justify-between w-full">
              <Link href="/" className="flex items-center" onClick={closeAllMenus}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="Fixfinanz" className=" h-16" />
              </Link>
              <button
                onClick={toggleMobileMenu}
                className="text-black bg-transparent border-none mb-8"
                aria-label="Close mobile menu"
                type="button"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-col space-y-4 mt-12 font-ppagrandir">
              {hasAdminTokens && (
                <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                  <button
                    onClick={handleSwitchBackToAdmin}
                    className="bg-[#28a745] text-white p-2 rounded-lg flex items-center justify-center w-full"
                    type="button"
                  >
                    <MdAdminPanelSettings size={18} className="mr-2" />
                    Back to Admin
                  </button>
                </div>
              )}

              <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                <Link href="/" className={getLinkClass("/")} onClick={closeAllMenus}>
                  Home
                </Link>
              </div>

              <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                <Link href="/finanzberater" className={getLinkClass("/finanzberater")} onClick={closeAllMenus}>
                  Financial advisor
                </Link>
              </div>

              <div className="border-b-[1px] pb-3 border-[#7E8F9D]">
                <Link href="/finanzthemen" className={getLinkClass("/finanzthemen")} onClick={closeAllMenus}>
                  Finanzthemen
                </Link>
              </div>

              <Link
                href={getDashboardUrl()}
                className="bg-[#1477BC] p-2 text-sm rounded-lg text-white flex items-center justify-center"
                onClick={closeAllMenus}
              >
                <FaUser fill="#fff" size={14} className="mr-2" />
                {getAuthButtonText()}
              </Link>
            </div>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-40 [min-width:1070px]:hidden"
            onClick={toggleMobileMenu}
          />
        )}
      </nav>
    </header>
  );
};

export default Header;
