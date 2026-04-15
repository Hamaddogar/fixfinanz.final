/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/immutability */
// File: app/components/AgentOverviewModal.tsx
"use client";

import { useState, useEffect } from "react";
import api from "@/redux/api/axiosConfig";
import Link from "next/link";
import SafeImage from "@/components/shared/SafeImage";
import AddToPipelineModal from "./Advisor/AddToPipelineMode";
import EditContactModal from "./Advisor/EditContactModel";
import CreateOfferModal from "./Advisor/CreateOfferModel";
import { CashFlowChart } from "./Advisor/Chart";
import AddNoteModal from "./Advisor/AddNoteModel";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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
import {
  User,
  Wallet,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Megaphone,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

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

// Payment data interface
interface Payment {
  date: string;
  invoiceNumber: string;
  total: number;
  status: string;
  service: number;
  paid: number;
  vat: number;
  pending: number;
}

// Payment history interface
interface PaymentHistory {
  offer: string;
  invoice: string;
  transactionId: string;
  date: string;
  note: string;
  amount: string;
  status: string;
}

// Grade interface
interface Grade {
  createdAt: string;
  grade: string;
}

interface AgentOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null;
}

type MainSection = "generally" | "onboarding" | "marketing" | "finance";
type FinanceSubItem = "meine-finanzen" | "meine-vertraege" | "mein-finanzberater";
type FinanceTab = "payments" | "paymentHistory" | "grade" | "graph";

const AgentOverviewModal = ({
  isOpen,
  onClose,
  customer,
}: AgentOverviewModalProps) => {
  const [activeSection, setActiveSection] = useState<MainSection>("generally");
  const [activeFinanceItem, setActiveFinanceItem] = useState<FinanceSubItem>("meine-finanzen");
  const [activeFinanceTab, setActiveFinanceTab] = useState<FinanceTab>("payments");
  const [financeExpanded, setFinanceExpanded] = useState(false);
  const [meineFinanzenExpanded, setMeineFinanzenExpanded] = useState(false);

  const [showAddToPipeline, setShowAddToPipeline] = useState(false);
  const [showEditContact, setShowEditContact] = useState(false);
  const [showCreateOffer, setShowCreateOffer] = useState(false);
  const [showAddNote, setShowAddNote] = useState(false);

  // Address data for the selected customer
  const [addressData, setAddressData] = useState<{
    address: string;
    postal_code: string;
    city: string;
    state: string;
  }>({ address: "", postal_code: "", city: "", state: "" });

  useEffect(() => {
    if (!isOpen || !customer?.id) {
      setAddressData({ address: "", postal_code: "", city: "", state: "" });
      return;
    }

    const fetchAddress = async () => {
      try {
        // Try both sources: users table and user_address table
        const [userRes, addrRes] = await Promise.allSettled([
          api.get(`/users/${customer.id}`),
          api.get(`/user-address/user/${customer.id}`),
        ]);

        const userData = userRes.status === "fulfilled" ? userRes.value.data : null;
        const addrList = addrRes.status === "fulfilled" ? addrRes.value.data : [];
        const addrData = Array.isArray(addrList) && addrList.length > 0 ? addrList[0] : null;

        // user_address takes priority (same as /auth/profile logic), fallback to users table
        setAddressData({
          address: addrData?.address || userData?.address || "",
          postal_code: addrData?.postal_code || userData?.postal_code || "",
          city: addrData?.city || userData?.city || "",
          state: addrData?.state || userData?.state || "",
        });
      } catch {
        // Data not found — leave fields empty
      }
    };

    fetchAddress();
  }, [isOpen, customer?.id]);

  if (!isOpen || !customer) return null;

  // Sample data for the payments tab
  const payments: Payment[] = [
    {
      date: "01/23/2025",
      invoiceNumber: "AB2014260",
      total: 6000.0,
      status: "Pending",
      service: 0.0,
      paid: 0,
      vat: 1140.0,
      pending: 7140,
    },
  ];

  // Sample data for the payment history tab
  const paymentHistory: PaymentHistory[] = [
    {
      offer: "Premium Package",
      invoice: "INV-20250123",
      transactionId: "TRX-789012",
      date: "01/23/2025",
      note: "Initial consultation",
      amount: "€7,140.00",
      status: "Pending",
    },
  ];

  // Sample data for the grade tab
  const grades: Grade[] = [
    {
      createdAt: "01/15/2025",
      grade: "A",
    },
  ];

  const handleAddToPipeline = () => {
    setShowAddToPipeline(true);
  };

  const handleEditContact = () => {
    setShowEditContact(true);
  };

  const handleCreateOffer = () => {
    setShowCreateOffer(true);
  };

  // Handle top tab change
  const handleTopTabChange = (value: string) => {
    const section = value as MainSection;
    setActiveSection(section);
    if (section === "finance") {
      setFinanceExpanded(true);
    } else {
      setFinanceExpanded(false);
    }
  };

  // Handle sidebar nav click
  const handleSidebarClick = (section: MainSection) => {
    if (section === "finance") {
      setFinanceExpanded(!financeExpanded);
      if (!financeExpanded) {
        setActiveSection("finance");
        setActiveFinanceTab("payments");
      }
    } else {
      setActiveSection(section);
      setFinanceExpanded(false);
    }
  };

  // Handle finance sub-item click
  const handleFinanceSubItemClick = (item: FinanceSubItem) => {
    setActiveSection("finance");
    setActiveFinanceItem(item);
    setFinanceExpanded(true);
  };

  // Sidebar nav styles
  const navItemClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer w-full",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
    );

  const childItemClass = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors cursor-pointer w-full",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
    );

  // ─── Render: Sidebar ───────────────────────────────
  const renderSidebar = () => (
    <div className="w-[220px] min-w-[220px] border-r pr-4">
      {/* Profile Picture & Name */}
      <div className="flex flex-col items-center text-center mb-4">
        <div className="h-20 w-20 rounded-full overflow-hidden bg-muted">
          <SafeImage
            src={customer.profileImage}
            fallbackSrc="/images/agent-2.jpg"
            alt={`${customer.firstName} ${customer.lastName}`}
            width={80}
            height={80}
            className="object-cover"
            unoptimized
          />
        </div>
        <h3 className="mt-2 text-sm font-semibold truncate w-full">
          {customer.firstName} {customer.lastName}
        </h3>
      </div>

      {/* Navigation */}
      <nav className="space-y-1">
        {/* Generally */}
        <button
          type="button"
          className={navItemClass(activeSection === "generally")}
          onClick={() => handleSidebarClick("generally")}
        >
          <User className="h-4 w-4" />
          <span>Generally</span>
        </button>

        {/* Onboarding */}
        <button
          type="button"
          className={navItemClass(activeSection === "onboarding")}
          onClick={() => handleSidebarClick("onboarding")}
        >
          <BookOpen className="h-4 w-4" />
          <span>Onboarding</span>
        </button>

        {/* Marketing */}
        <button
          type="button"
          className={navItemClass(activeSection === "marketing")}
          onClick={() => handleSidebarClick("marketing")}
        >
          <Megaphone className="h-4 w-4" />
          <span>Marketing</span>
        </button>

        {/* Finance */}
        <div className="space-y-1">
          <button
            type="button"
            className={navItemClass(activeSection === "finance")}
            onClick={() => handleSidebarClick("finance")}
          >
            <Wallet className="h-4 w-4" />
            <span>Finance</span>
            {financeExpanded ? (
              <ChevronDown className="h-4 w-4 ml-auto" />
            ) : (
              <ChevronRight className="h-4 w-4 ml-auto" />
            )}
          </button>

          {financeExpanded && (
            <div className="ml-3 border-l pl-3 space-y-1">
              <button
                type="button"
                className={childItemClass(
                  activeSection === "finance" && activeFinanceTab === "payments"
                )}
                onClick={() => { setActiveSection("finance"); setActiveFinanceTab("payments"); }}
              >
                <ChevronRight className="h-4 w-4" />
                <span>Zahlungen</span>
              </button>
              <button
                type="button"
                className={childItemClass(
                  activeSection === "finance" && activeFinanceTab === "paymentHistory"
                )}
                onClick={() => { setActiveSection("finance"); setActiveFinanceTab("paymentHistory"); }}
              >
                <ChevronRight className="h-4 w-4" />
                <span>Zahlungshistorie</span>
              </button>
              <button
                type="button"
                className={childItemClass(
                  activeSection === "finance" && activeFinanceTab === "grade"
                )}
                onClick={() => { setActiveSection("finance"); setActiveFinanceTab("grade"); }}
              >
                <ChevronRight className="h-4 w-4" />
                <span>Bewertung</span>
              </button>
              <button
                type="button"
                className={childItemClass(
                  activeSection === "finance" && activeFinanceTab === "graph"
                )}
                onClick={() => { setActiveSection("finance"); setActiveFinanceTab("graph"); }}
              >
                <ChevronRight className="h-4 w-4" />
                <span>Grafik</span>
              </button>
            </div>
          )}
        </div>
      </nav>
    </div>
  );

  // ─── Render: Generally Content (Profildaten) ───────
  const renderGenerallyContent = () => (
    <div>
      <h2 className="text-lg font-semibold mb-1">Profildaten</h2>
      <p className="text-sm text-gray-500 mb-6">
        Persönliche Daten wie Name, Adresse und Kontaktinformationen verwalten.
      </p>

      {/* Profile picture */}
      <div className="flex items-center gap-4 mb-6">
        <div className="h-16 w-16 rounded-full overflow-hidden bg-muted">
          <SafeImage
            src={customer.profileImage}
            fallbackSrc="/images/agent-2.jpg"
            alt={`${customer.firstName} ${customer.lastName}`}
            width={64}
            height={64}
            className="object-cover"
            unoptimized
          />
        </div>
        <Button size="sm">Bild hochladen</Button>
      </div>

      {/* Form fields */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Titel</label>
          <select className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white">
            <option value="mr">Herr</option>
            <option value="mrs">Frau</option>
            <option value="dr">Dr.</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Vorname</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            defaultValue={customer.firstName}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nachname</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            defaultValue={customer.lastName}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">E-Mail</label>
          <input
            type="email"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            defaultValue={customer.email}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            defaultValue={customer.number || ""}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Geburtsdatum</label>
          <input
            type="date"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Straße, Hausnummer</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            value={addressData.address}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Postleitzahl</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            value={addressData.postal_code}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Stadt</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            value={addressData.city}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Bundesland</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            value={addressData.state}
            readOnly
          />
        </div>
      </div>

      <div className="flex justify-end mt-6">
        <Button>Speichern</Button>
      </div>
    </div>
  );

  // ─── Render: Finance - Meine Finanzen ──────────────
  const renderMeineFinanzen = () => (
    <div>
      {/* Blue financial header */}
      <div className="bg-[#1477BC] p-6 rounded-md text-white flex items-start mb-6">
        <div className="relative mr-6">
          <div className="h-24 w-24 rounded-full overflow-hidden bg-white">
            <SafeImage
              src={customer.profileImage}
              fallbackSrc="/images/agent-2.jpg"
              alt={`${customer.firstName} ${customer.lastName}`}
              width={96}
              height={96}
              className="object-cover"
              unoptimized
            />
          </div>
        </div>
        <div className="flex-1 flex gap-4">
          <div className="bg-white flex-1 text-gray-800 p-4 rounded-md">
            <h3 className="uppercase text-xs font-bold mb-1">TOTAL SALES</h3>
            <p className="text-xl font-semibold text-[#6C757D]">7,140.00 €</p>
          </div>
          <div className="bg-white flex-1 text-gray-800 p-4 rounded-md">
            <h3 className="uppercase text-xs font-bold mb-1">PAID</h3>
            <p className="text-xl font-semibold text-green-600">0.00 €</p>
          </div>
          <div className="bg-white flex-1 text-gray-800 p-4 rounded-md">
            <h3 className="uppercase text-xs font-bold mb-1">OUTSTANDING AMOUNTS</h3>
            <p className="text-xl font-semibold text-red-600">7,140.00 €</p>
          </div>
        </div>
      </div>

      {/* Finance sub-tab content */}
      {activeFinanceTab === "payments" && renderPaymentsTab()}
      {activeFinanceTab === "paymentHistory" && renderPaymentHistoryTab()}
      {activeFinanceTab === "grade" && renderGradeTab()}
      {activeFinanceTab === "graph" && renderGraphTab()}
    </div>
  );

  // ─── Render: Finance - Meine Verträge ──────────────
  const renderMeineVertraege = () => (
    <div>
      <h2 className="text-lg font-semibold mb-4">Meine Verträge</h2>
      <div className="py-8 text-center text-gray-500">
        Verträge content coming soon.
      </div>
    </div>
  );

  // ─── Render: Finance - Mein Finanzberater ──────────
  const renderMeinFinanzberater = () => (
    <div>
      <h2 className="text-lg font-semibold mb-4">Mein Finanzberater</h2>
      <div className="py-8 text-center text-gray-500">
        Finanzberater content coming soon.
      </div>
    </div>
  );

  // ─── Render: Payments Tab ──────────────────────────
  const renderPaymentsTab = () => {
    return (
      <>
        <div className="flex justify-end mb-4">
          <Button onClick={handleCreateOffer} className="gap-2">
            <Plus className="h-4 w-4" />
            Add offer
          </Button>
        </div>

        {/* Payments Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>I.Number</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Vat</TableHead>
              <TableHead>Pending</TableHead>
              <TableHead>Options</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment, index) => (
              <TableRow key={index}>
                <TableCell>{payment.date}</TableCell>
                <TableCell>{payment.invoiceNumber}</TableCell>
                <TableCell>{payment.total.toFixed(2)}</TableCell>
                <TableCell>
                  <Badge className="bg-yellow-500 hover:bg-yellow-500 text-white border-transparent">
                    {payment.status}
                  </Badge>
                </TableCell>
                <TableCell>{payment.service.toFixed(2)}</TableCell>
                <TableCell>{payment.paid}</TableCell>
                <TableCell>{payment.vat.toFixed(2)}</TableCell>
                <TableCell>{payment.pending}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="sm" className="gap-2 text-white">
                        Actions <ChevronDown className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="cursor-pointer">
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer">
                        Download Invoice
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </>
    );
  };

  // Render the payment history tab content
  const renderPaymentHistoryTab = () => {
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Offer</TableHead>
            <TableHead>Invoice</TableHead>
            <TableHead>Transaction ID</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Note</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paymentHistory.map((item, index) => (
            <TableRow key={index}>
              <TableCell>{item.offer}</TableCell>
              <TableCell>{item.invoice}</TableCell>
              <TableCell>{item.transactionId}</TableCell>
              <TableCell>{item.date}</TableCell>
              <TableCell>{item.note}</TableCell>
              <TableCell>{item.amount}</TableCell>
              <TableCell>
                <Badge className="bg-yellow-500 hover:bg-yellow-500 text-white border-transparent">
                  {item.status}
                </Badge>
              </TableCell>
              <TableCell>
                <Button variant="secondary" size="sm">
                  Action
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  // Render the grade tab content
  const handleAddNote = (_noteText: string, gradeValue: string) => {
    const newGrade = {
      createdAt: new Date().toLocaleDateString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "numeric",
      }),
      grade: gradeValue,
    };

    grades.push(newGrade);
    setActiveFinanceTab("grade");
  };

  const renderGradeTab = () => {
    return (
      <>
        <div className="flex justify-end mb-4">
          <Button onClick={() => setShowAddNote(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Add note
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Created At</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grades.map((grade, index) => (
              <TableRow key={index}>
                <TableCell>{grade.createdAt}</TableCell>
                <TableCell>{grade.grade}</TableCell>
                <TableCell>
                  <Button variant="secondary" size="sm">
                    Actions
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </>
    );
  };

  // Render the graph tab content
  const renderGraphTab = () => {
    return (
      <div>
        <h2 className="text-3xl text-gray-700 mb-4">cash flow</h2>
        <div className="flex mb-4">
          <div className="mr-3">
            <input
              type="text"
              placeholder="mm/dd/yyyy"
              className="border border-gray-300 rounded p-2"
            />
          </div>
          <div className="mr-3">
            <input
              type="text"
              placeholder="mm/dd/yyyy"
              className="border border-gray-300 rounded p-2"
            />
          </div>
          <Button>Filter data</Button>
        </div>

        <div className="bg-white p-4 rounded">
          <CashFlowChart />
        </div>
      </div>
    );
  };

  // ─── Render: Main Content Area ─────────────────────
  const renderContent = () => {
    switch (activeSection) {
      case "generally":
        return renderGenerallyContent();
      case "onboarding":
        return (
          <div className="py-8 text-center text-gray-500">
            Onboarding content coming soon.
          </div>
        );
      case "marketing":
        return (
          <div className="py-8 text-center text-gray-500">
            Marketing content coming soon.
          </div>
        );
      case "finance":
        return renderMeineFinanzen();
      default:
        return null;
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-lg w-full max-w-6xl max-h-[90vh] flex flex-col">
          {/* Modal Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-xl font-semibold text-gray-700">
              Agency - overview
            </h2>
            <Link
              href=""
              onClick={(e) => {
                e.preventDefault();
                onClose();
              }}
              className="text-gray-500 hover:text-gray-700"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </Link>
          </div>

          {/* Body: Sidebar + Content */}
          <div className="flex flex-1 p-4 overflow-y-auto gap-4">
            {renderSidebar()}
            <div className="flex-1 min-w-0">
              {/* Top Tabs - aligned above content area */}
              <div className="mb-4">
                <Tabs value={activeSection} onValueChange={handleTopTabChange}>
                  <TabsList>
                    <TabsTrigger value="generally">Generally</TabsTrigger>
                    <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
                    <TabsTrigger value="marketing">Marketing</TabsTrigger>
                    <TabsTrigger value="finance">Finance</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              {renderContent()}
            </div>
          </div>
        </div>
      </div>

      {/* Add to Pipeline Modal */}
      <AddToPipelineModal
        isOpen={showAddToPipeline}
        onClose={() => setShowAddToPipeline(false)}
        customer={customer}
      />

      {/* Edit Contact Modal */}
      <EditContactModal
        isOpen={showEditContact}
        onClose={() => setShowEditContact(false)}
        customer={customer}
      />

      {/* Create Offer Modal */}
      <CreateOfferModal
        isOpen={showCreateOffer}
        onClose={() => setShowCreateOffer(false)}
      />
      <AddNoteModal
        isOpen={showAddNote}
        onClose={() => setShowAddNote(false)}
        onSave={handleAddNote}
      />
    </>
  );
};

export default AgentOverviewModal;
