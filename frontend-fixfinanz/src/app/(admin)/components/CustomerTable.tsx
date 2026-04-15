// File: app/components/CustomersTable.tsx
"use client";

import { useState, useEffect } from "react";
import { FaEye } from "react-icons/fa";
import { ChevronDown, LogIn } from "lucide-react";
import AgentOverviewModal from "./AgentOverviewModel";
import api from "@/redux/api/axiosConfig";
import SafeImage from "@/components/shared/SafeImage";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

// Customer data interface
interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  number?: string;
  profileImage: string;
  active: boolean;
  email: string;
  avVertag: string;
  roleName: string;
  contractStart?: string;
  contractEnd?: string;
}

type UsersInfoRow = {
  id: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  is_active?: boolean | null;
  role?: string | null;
  created_at?: string | null;
};

const roleToGermanLabel = (role?: string | null): string => {
  switch (role) {
    case "agency-financial-advisor":
      return "Agentur - Finanzberater";
    case "financial-advisor":
      return "Finanzberater";
    case "premium-financial-advisor":
      return "Premium Finanzberater";
    case "free-financial-advisor":
      return "Free Finanzberater";
    case "manager":
      return "Manager";
    case "co-admin":
      return "Co-Admin";
    case "admin":
      return "Admin";
    default:
      return role || "";
  }
};

const formatDate = (iso?: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const CustomersTable = () => {
  const [showAgentOverview, setShowAgentOverview] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch real agency advisors from backend
  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await api.get("/users/info", {
          params: {
            // This page is under Admin → Agency → "Agenturberater"
            // so we load agency advisor accounts.
            role: "agency-financial-advisor",
            page: 1,
            limit: 100,
          },
        });

        const raw = response.data;
        const rows: UsersInfoRow[] = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.data)
            ? raw.data
            : [];

        const mapped: Customer[] = rows.map((u) => {
          const roleLabel = roleToGermanLabel(u.role);
          return {
            id: u.id,
            firstName: u.first_name || "",
            lastName: u.last_name || "",
            number: u.phone || "",
            profileImage: u.avatar_url || "/images/agent-2.jpg",
            active: Boolean(u.is_active),
            email: u.email || "",
            avVertag: roleLabel,
            roleName: roleLabel,
            contractStart: formatDate(u.created_at),
            contractEnd: "",
          };
        });

        if (!isMounted) return;
        setCustomers(mapped);
      } catch (e: any) {
        if (!isMounted) return;
        setError(e?.response?.data?.message || e?.message || "Failed to load advisors");
        setCustomers([]);
      } finally {
        if (!isMounted) return;
        setIsLoading(false);
      }
    };

    load();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleAgentOverview = (customerId: string) => {
    const customer = customers.find((c) => c.id === customerId);
    if (customer) {
      setSelectedCustomer(customer);
      setShowAgentOverview(true);
    }
  };

  const handleLoginToUser = (customerId: string) => {
    console.log(`Login to User with customer ID: ${customerId}`);
  };

  const closeModal = () => {
    setShowAgentOverview(false);
    setSelectedCustomer(null);
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="text-left">
            <TableHead className="font-bold">Vorname</TableHead>
            <TableHead className="font-bold">Nachname</TableHead>
            <TableHead className="font-bold">Nummer</TableHead>
            <TableHead className="font-bold">Profilbild</TableHead>
            <TableHead className="font-bold">Aktiv</TableHead>
            <TableHead className="font-bold">E-Mail</TableHead>
            <TableHead className="font-bold">AV Vertag</TableHead>
            <TableHead className="font-bold">Rolle</TableHead>
            <TableHead className="font-bold">Vertragsbeginn</TableHead>
            <TableHead className="font-bold">Vertragsende</TableHead>
            <TableHead className="font-bold whitespace-nowrap">Aktionen</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell
                colSpan={11}
                className="py-8 text-center text-muted-foreground"
              >
                Advisors werden geladen...
              </TableCell>
            </TableRow>
          )}

          {!isLoading && error && (
            <TableRow>
              <TableCell
                colSpan={11}
                className="py-8 text-center text-destructive"
              >
                {error}
              </TableCell>
            </TableRow>
          )}

          {!isLoading && !error && customers.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={11}
                className="py-8 text-center text-muted-foreground"
              >
                Keine Agenturberater gefunden.
              </TableCell>
            </TableRow>
          )}

          {!isLoading && !error &&
            customers.map((customer) => (
              <TableRow key={customer.id}>
                <TableCell>{customer.firstName}</TableCell>
                <TableCell>{customer.lastName}</TableCell>
                <TableCell>{customer.number}</TableCell>
                <TableCell>
                  <div className="h-10 w-10 rounded-full overflow-hidden bg-muted">
                    <SafeImage
                      src={customer.profileImage}
                      fallbackSrc="/images/agent-2.jpg"
                      alt={`${customer.firstName} ${customer.lastName}`}
                      width={40}
                      height={40}
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                </TableCell>
                <TableCell>
                  {customer.active ? (
                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white border-transparent">
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </TableCell>
                <TableCell>{customer.email}</TableCell>
                <TableCell>
                  <Badge className="bg-[#0DCAF0] hover:bg-[#0DCAF0] text-white border-transparent whitespace-nowrap">
                    {customer.avVertag}
                  </Badge>
                </TableCell>
                <TableCell>{customer.roleName}</TableCell>
                <TableCell>{customer.contractStart}</TableCell>
                <TableCell>{customer.contractEnd}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="default" size="sm" className="gap-2">
                        Actions <ChevronDown className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="cursor-pointer gap-2"
                        onClick={() => handleAgentOverview(customer.id)}
                      >
                        <FaEye className="h-4 w-4 text-emerald-600" />
                        <span>Agent Overview</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="cursor-pointer gap-2"
                        onClick={() => handleLoginToUser(customer.id)}
                      >
                        <LogIn className="h-4 w-4 text-blue-500" />
                        <span>Login to User</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>

      <AgentOverviewModal
        isOpen={showAgentOverview}
        onClose={closeModal}
        customer={selectedCustomer}
      />
    </>
  );
};

export default CustomersTable;
