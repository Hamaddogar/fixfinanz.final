"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  LayoutDashboard,
  LogOut,
  User,
  Wallet,
  ChevronRight,
  Building2,
} from "lucide-react";

import { logout } from "@/redux/slices/authSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ProfileTab = "profile-data" | "my-profession" | "security";
type FinancesTab = "finances" | "contracts" | "advisor";

const SidebarNav = ({
  onNavigate,
}: {
  onNavigate?: () => void;
}) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const user = useSelector((state: RootState) => state.auth.user);

  const tab = searchParams.get("tab") || "";

  const isOnProfile = pathname === "/my-profile";
  const isOnFinances = pathname === "/my-finances";

  const activeProfileTab: ProfileTab = ((): ProfileTab => {
    const t = (tab || "profile-data") as ProfileTab;
    return t === "my-profession" || t === "security" ? t : "profile-data";
  })();

  const activeFinancesTab: FinancesTab = ((): FinancesTab => {
    const t = (tab || "finances") as FinancesTab;
    return t === "contracts" || t === "advisor" ? t : "finances";
  })();

  const navLinkBase =
    "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors";

  const parentClass = (active: boolean) =>
    cn(
      navLinkBase,
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
    );

  const dashboardClass = (active: boolean) =>
    cn(
      navLinkBase,
      active
        ? "bg-[#002B4E] text-white"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
    );

  const childClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
    );

  const onClick = () => onNavigate?.();

  return (
    <nav className="space-y-1">
      <Link
        href="/customer-dashboard"
        className={dashboardClass(pathname === "/customer-dashboard")}
        onClick={onClick}
      >
        <LayoutDashboard className="h-4 w-4" />
        <span>Dashboard</span>
      </Link>

      <div className="space-y-1">
        <Link href="/my-profile" className={parentClass(isOnProfile)} onClick={onClick}>
          <User className="h-4 w-4" />
          <span>Mein Profil</span>
        </Link>

        {isOnProfile && (
          <div className="ml-3 border-l pl-3 space-y-1">
            <Link
              href="/my-profile?tab=profile-data"
              className={childClass(activeProfileTab === "profile-data")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Profildaten</span>
            </Link>
            <Link
              href="/my-profile?tab=my-profession"
              className={childClass(activeProfileTab === "my-profession")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Mein Beruf</span>
            </Link>
            <Link
              href="/my-profile?tab=security"
              className={childClass(activeProfileTab === "security")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Sicherheit</span>
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <Link href="/my-finances" className={parentClass(isOnFinances)} onClick={onClick}>
          <Wallet className="h-4 w-4" />
          <span>Meine Finanzen</span>
        </Link>

        {isOnFinances && (
          <div className="ml-3 border-l pl-3 space-y-1">
            <Link
              href="/my-finances?tab=finances"
              className={childClass(activeFinancesTab === "finances")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Meine Finanzen</span>
            </Link>
            <Link
              href="/my-finances?tab=contracts"
              className={childClass(activeFinancesTab === "contracts")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Meine Verträge</span>
            </Link>
            <Link
              href="/my-finances?tab=advisor"
              className={childClass(activeFinancesTab === "advisor")}
              onClick={onClick}
            >
              <ChevronRight className="h-4 w-4" />
              <span>Mein Finanzberater</span>
            </Link>
          </div>
        )}
      </div>

      {user?.role === "ceo" && (
        <Link href="/my-company" className={parentClass(pathname === "/my-company")} onClick={onClick}>
          <Building2 className="h-4 w-4" />
          <span>Mein Unternehmen</span>
        </Link>
      )}
    </nav>
  );
};

const Sidebar: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const user = useSelector((state: RootState) => state.auth.user);

  const fullName = useMemo(() => {
    const first = user?.first_name || "";
    const last = user?.last_name || "";
    const name = `${first} ${last}`.trim();
    return name || user?.email || "User";
  }, [user]);

  const avatarUrl = user?.avatar_url || "/images/icons/user-profile.jpg";

  const [logoutOpen, setLogoutOpen] = useState(false);

  const handleConfirmLogout = () => {
    dispatch(logout());
    toast.success("Erfolgreich abgemeldet.");
    router.push("/login");
    setLogoutOpen(false);
  };

  const SidebarCard = ({ onNavigate }: { onNavigate?: () => void }) => (
    <Card
      className={cn(
        // Default (desktop): fixed sidebar width like the original UI
        "w-[285px] max-w-[285px] shrink-0 p-4",
        // Small/tablet: sidebar becomes a full-width card (stacked layout)
        "xsm:w-full xsm:max-w-[320px] sm:w-full sm:max-w-[320px]",
      )}
    >
      <div className="flex flex-col items-center text-center">
        <div className="h-20 w-20 overflow-hidden rounded-full bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" />
        </div>
        <h3 className="mt-3 w-full truncate text-sm font-semibold text-foreground">
          {fullName}
        </h3>
      </div>

      <div className="mt-4 border-t pt-4">
        <SidebarNav onNavigate={onNavigate} />

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <LogOut className="h-4 w-4" />
            <span>Abmelden</span>
          </button>
        </div>
      </div>

      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abmelden</DialogTitle>
            <DialogDescription>
              Bist du sicher, dass du dich abmelden möchtest? Du wirst zur Anmeldeseite weitergeleitet.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <div className="flex flex-row gap-2 w-full justify-end">
              <Button variant="outline" onClick={() => setLogoutOpen(false)}>
                Abbrechen
              </Button>
              <Button variant="destructive" onClick={handleConfirmLogout}>
                Abmelden
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );

  return (
    <div
      className={cn(
        // Default (desktop)
        "w-[285px] shrink-0",
        // Small/tablet: take full width so the layout can stack nicely
        "xsm:w-full sm:w-full",
      )}
    >
      <SidebarCard />
    </div>
  );
};

export default Sidebar;
