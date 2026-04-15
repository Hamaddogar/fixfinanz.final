"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { NavUser } from "@/components/admin/sidebar/nav-user";
import ScrollToTop from "@/components/shared/ScrollToTop";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { RootState, AppDispatch } from "@/redux/store";
import { fetchAdvisorProfile } from "@/redux/slices/advisorsSlice";
import Loader from "@/components/shared/Loader/Loader";
import "primereact/resources/themes/lara-light-indigo/theme.css";
import "primereact/resources/primereact.min.css";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { currentAdvisor } = useSelector((state: RootState) => state.advisors);

  const [isCheckingContract, setIsCheckingContract] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  
  // Check if we're in preview mode
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      setIsPreviewMode(params.get('preview') === 'true');
    }
  }, []);

  // Check contract acceptance status
  useEffect(() => {
    const checkContractStatus = async () => {
      if (user?.role === "financial-advisor") {
        try {
          await dispatch(fetchAdvisorProfile()).unwrap();
        } catch (error) {
          console.error("Error fetching advisor profile:", error);
        } finally {
          setIsCheckingContract(false);
        }
      } else {
        setIsCheckingContract(false);
      }
    };

    checkContractStatus();
  }, [dispatch, user?.role]);

  // Redirect if contract not accepted
  useEffect(() => {
    if (!isCheckingContract && user?.role === "financial-advisor" && currentAdvisor) {
      const hasNotAcceptedContract =
        !currentAdvisor.advisor_contract_accepted ||
        !currentAdvisor.contract_accepted_at;

      if (hasNotAcceptedContract) {
        router.push('/admin');
      }
    }
  }, [currentAdvisor, user?.role, isCheckingContract, router]);

  // Show loader while checking contract status
  if (isCheckingContract && user?.role === "financial-advisor") {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center">
        <div className="text-center">
          <Loader />
          <p className="mt-4 text-gray-600">Checking contract status...</p>
        </div>
      </div>
    );
  }

  // If in preview mode, render without sidebar and header
  if (isPreviewMode) {
    return (
      <ProtectedRoute
        allowedRoles={[
          "admin",
          "financial-advisor",
          "premium-financial-advisor",
          "free-financial-advisor",
          "agency-financial-advisor",
          "manager",
          "co-admin",
        ]}
      >
        <div className="min-h-screen bg-gray-50">
          {children}
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute
      allowedRoles={[
        "admin",
        "financial-advisor",
        "premium-financial-advisor",
        "free-financial-advisor",
        "agency-financial-advisor",
        "manager",
        "co-admin",
      ]}
    >
      <SidebarProvider defaultOpen={true}>
        <AppSidebar />
        <SidebarInset className="m-4 rounded-2xl border shadow-lg">
          <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-white px-4 rounded-t-2xl">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="-ml-1 h-8 w-8 rounded-md hover:bg-gray-100 transition-colors" />
              <div className="h-4 w-px bg-border" />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NavUser user={{
                name: user?.first_name && user?.last_name ? `${user.first_name} ${user.last_name}` : user?.email || "User",
                email: user?.email || "user@example.com",
                avatar: user?.avatar_url || "/avatars/shadcn.jpg",
              }} />
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
            {children}
          </div>
          <ScrollToTop />
        </SidebarInset>
      </SidebarProvider>
    </ProtectedRoute>
  );
}
