"use client";
import SearchablDropdown from "@/components/dashboard-sections/Dropdown";
import SearchabDropdown from "@/components/dashboard-sections/_comp/DropCate";
import SearchableDropdown from "@/components/dashboard-sections/_comp/SearDow";
import Datepicker from "@/components/shared/DatePicker";
import { fetchCompanies } from "@/redux/slices/companiesSlice";
import { fetchCategories, Category } from "@/redux/slices/categoriesSlice";
import { fetchContractById, updateContract } from "@/redux/slices/contractsSlice";
import {
  createInsurancePolicyTemplate,
  fetchInsurancePolicyTemplates,
  InsurancePolicyTemplate,
} from "@/redux/slices/insurancePolicyTemplatesSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { useParams, useRouter } from "next/navigation";
import React, { useState, FormEvent, ChangeEvent, useEffect, useRef, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  PROFESSIONAL_GROUP_OPTIONS,
  type ProfessionalGroup,
} from "@/utils/professionalGroups";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Option {
  value: string;
  label: string;
}

interface UpdateContractData {
  company_id: string;
  start_of_contract: string;
  expire_date: string;
  number: string;
  amount: string;
  payment_frequency: string;
  category_id: string;
  policy_template_id?: string;
  length_of_term: number;
}

const EditContractForm = () => {
  const params = useParams();
  const router = useRouter();
  const contractId = params.id as string;

  const [society, setSociety] = useState<string>("");
  const [payment, setPayment] = useState<string>("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [contractNumber, setContractNumber] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [cId, setCId] = useState<string>("");
  const [cId2, setCId2] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const hasSubmittedRef = useRef<boolean>(false);

  // Insurance policy template selection
  const [policyTemplateName, setPolicyTemplateName] = useState<string>("");
  const [policyTemplateId, setPolicyTemplateId] = useState<string>("");
  const [derivedCategoryName, setDerivedCategoryName] = useState<string>("");

  // Admin modal to create a new insurance policy template
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateCategoryName, setNewTemplateCategoryName] = useState("");
  const [newTemplateCategoryId, setNewTemplateCategoryId] = useState("");
  const [newVisibleRole10, setNewVisibleRole10] = useState(false);
  const [newVisibleRole11, setNewVisibleRole11] = useState(false);
  const [newRole11Groups, setNewRole11Groups] = useState<ProfessionalGroup[]>([]);

  const dispatch = useDispatch<AppDispatch>();

  // Selectors
  const contract = useSelector((state: RootState) => state.contracts.contract);
  const companiesData = useSelector((state: RootState) => state.companies.companies);
  const categoriesData = useSelector((state: RootState) => state.categories);
  const contractLoading = useSelector((state: RootState) => state.contracts.loading);
  const authUser = useSelector((state: RootState) => state.auth.user);
  const isAdmin = authUser?.role === "admin" || authUser?.role === "co-admin";

  const templatesState = useSelector(
    (state: RootState) => state.insurancePolicyTemplates,
  );

  const templatesOptions = useMemo(() => {
    return (templatesState?.templates || []) as InsurancePolicyTemplate[];
  }, [templatesState?.templates]);

  const selectedTemplate = useMemo(() => {
    if (!policyTemplateId) return null;
    return templatesOptions.find((t) => t.id === policyTemplateId) || null;
  }, [policyTemplateId, templatesOptions]);

  const payments: Option[] = [
    { value: "monthly", label: "monatlich" },
    { value: "annually", label: "jährlich" },
  ];

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        // Reset submission flag when loading new contract
        hasSubmittedRef.current = false;
        await Promise.all([
          dispatch(fetchContractById(contractId)),
          dispatch(fetchCompanies({})),
          dispatch(fetchCategories()),
          dispatch(fetchInsurancePolicyTemplates()),
        ]);
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error("Failed to load contract data");
      } finally {
        setIsLoading(false);
      }
    };

    if (contractId) {
      fetchData();
    }
  }, [contractId, dispatch]);

  // Populate form when contract data is loaded
  useEffect(() => {
    if (contract && companiesData.length > 0 && categoriesData.categories?.length > 0) {
      // Find company name
      const company = companiesData.find(comp => comp.id === contract.company_id);
      if (company) {
        setSociety(company.name);
        setCId(contract.company_id);
      }

      // Set category id (derived display is handled by template effect below)
      setCId2(contract.category_id);

      // Set other fields
      setContractNumber(contract.number);
      setAmount(contract.amount.toString());
      setPayment(contract.payment_frequency);

      // Set policy template if present
      const contractAny = contract as any;
      if (contractAny.policy_template_id && templatesOptions.length > 0) {
        const tmpl = templatesOptions.find((t) => t.id === contractAny.policy_template_id);
        if (tmpl) {
          setPolicyTemplateId(tmpl.id);
          setPolicyTemplateName(tmpl.name);
        }
      }

      // Set dates
      if (contract.start_of_contract) {
        setStartDate(new Date(contract.start_of_contract));
      }
      if (contract.expire_date) {
        setEndDate(new Date(contract.expire_date));
      }
    }
  }, [contract, companiesData, categoriesData, templatesOptions]);

  // Derive category from selected template
  useEffect(() => {
    if (!selectedTemplate) {
      setDerivedCategoryName("");
      return;
    }
    setCId2(selectedTemplate.category_id);
    const categoryNameFromCategories =
      (categoriesData.categories as Category[]).find(
        (c) => c.id === selectedTemplate.category_id,
      )?.name || "";
    setDerivedCategoryName(
      categoryNameFromCategories || selectedTemplate.categories?.name || "",
    );
  }, [selectedTemplate, categoriesData.categories]);

  // Auto-adjust endDate when startDate changes
  useEffect(() => {
    if (startDate && endDate && endDate <= startDate) {
      const newEnd = new Date(startDate);
      newEnd.setFullYear(newEnd.getFullYear() + 1);
      setEndDate(newEnd);
    }
  }, [startDate]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Prevent double submission
    if (isSubmitting || hasSubmittedRef.current) {
      return;
    }

    // Mark as submitted to prevent duplicates
    hasSubmittedRef.current = true;

    // Form validation
    if (!cId) {
      toast.error("Bitte wähle eine Gesellschaft aus");
      hasSubmittedRef.current = false;
      return;
    }
    if (!startDate) {
      toast.error("Bitte wähle ein Startdatum aus");
      hasSubmittedRef.current = false;
      return;
    }
    if (!endDate) {
      toast.error("Bitte wähle ein Enddatum aus");
      hasSubmittedRef.current = false;
      return;
    }
    if (!contractNumber.trim()) {
      toast.error("Bitte gib eine Vertragsnummer ein");
      hasSubmittedRef.current = false;
      return;
    }
    if (!payment) {
      toast.error("Bitte wähle eine Zahlungsfrequenz");
      hasSubmittedRef.current = false;
      return;
    }
    if (!cId2) {
      toast.error("Bitte wähle eine Kategorie aus");
      hasSubmittedRef.current = false;
      return;
    }

    // Validate end date is after start date
    if (endDate <= startDate) {
      toast.error("Enddatum muss nach dem Startdatum liegen");
      hasSubmittedRef.current = false;
      return;
    }

    setIsSubmitting(true);
    try {
      // Calculate the number of days between start and end date
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      const updateData: UpdateContractData = {
        company_id: cId,
        start_of_contract: startDate.toISOString().split("T")[0],
        expire_date: endDate.toISOString().split("T")[0],
        number: contractNumber,
        amount: amount,
        payment_frequency: payment,
        length_of_term: diffDays,
        category_id: cId2,
        ...(policyTemplateId ? { policy_template_id: policyTemplateId } : {}),
      };

      console.log("Dispatching updateContract action for ID:", contractId);
      const result = await dispatch(updateContract({ id: contractId, data: updateData }));

      if (updateContract.fulfilled.match(result)) {
        console.log("Update successful, navigating back");
        toast.success("Vertrag aktualisiert.");
        router.push("/my-finances?tab=contracts");
      } else {
        toast.error("Failed to update contract. Please try again.");
        hasSubmittedRef.current = false;
      }
    } catch (error) {
      console.error("Error updating contract:", error);
      toast.error("An error occurred while updating the contract.");
      hasSubmittedRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContractNumberChange = (e: ChangeEvent<HTMLInputElement>) => {
    setContractNumber(e.target.value);
  };

  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAmount(e.target.value);
  };

  const handleToggleRole11Group = (group: ProfessionalGroup) => {
    setNewRole11Groups((prev) => {
      if (prev.includes(group)) return prev.filter((g) => g !== group);
      return [...prev, group];
    });
  };

  const handleCreateTemplate = async () => {
    if (!newTemplateName.trim()) {
      toast.error("Bitte wähle einen Namen für die Versicherungspolice ein");
      return;
    }
    if (!newTemplateCategoryId) {
      toast.error("Bitte wähle eine Kategorie aus");
      return;
    }
    if (!newVisibleRole10 && !newVisibleRole11) {
      toast.error("Bitte wähle Rolle 10 und/oder Rolle 11 aus");
      return;
    }
    if (newVisibleRole11 && newRole11Groups.length === 0) {
      toast.error("Bitte wähle mindestens eine Rolle 11 Gruppe aus");
      return;
    }

    const result = await dispatch(
      createInsurancePolicyTemplate({
        data: {
          name: newTemplateName.trim(),
          category_id: newTemplateCategoryId,
          visible_role10: newVisibleRole10,
          visible_role11: newVisibleRole11,
          role11_groups: newVisibleRole11 ? newRole11Groups : [],
        },
      }) as any,
    );

    if (createInsurancePolicyTemplate.fulfilled.match(result)) {
      const created = result.payload as InsurancePolicyTemplate;
      toast.success("Versicherungspolice erstellt");
      setIsTemplateModalOpen(false);
      setNewTemplateName("");
      setNewTemplateCategoryName("");
      setNewTemplateCategoryId("");
      setNewVisibleRole10(false);
      setNewVisibleRole11(false);
      setNewRole11Groups([]);
      // Auto-select the newly created template
      setPolicyTemplateName(created.name);
      setPolicyTemplateId(created.id);
    } else {
      toast.error("Fehler beim Erstellen der Versicherungspolice");
    }
  };

  // Show error if contract not found (but only after loading is complete and no contract)
  if (!isLoading && !contractLoading && !contract) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-secondary font-roboto">Vertrag nicht gefunden</CardTitle>
          <CardDescription className="text-gray-500 font-roboto">
            Der angeforderte Vertrag existiert nicht.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/my-finances?tab=contracts")}
            className="border-[#002D51] text-[#002D51] hover:bg-[#002D51]/10"
          >
            Zurück zu Verträgen
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-secondary font-roboto">Vertrag bearbeiten</CardTitle>
        <CardDescription className="text-gray-500 font-roboto">
          Vertragsdaten aktualisieren.
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/my-finances?tab=contracts")}
            className="border-[#002D51] text-[#002D51] hover:bg-[#002D51]/10"
          >
            Zurück
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Versicherungsgesellschaft</label>
            <div className="relative">
              <SearchableDropdown
                label="Company: *"
                options={companiesData}
                showSearchbar={false}
                value={society}
                onChange={setSociety}
                setCId={setCId}
                placeholder="Wählen Sie eine Versicherungsgesellschaft..."
              />
            </div>
          </div>

          <div className="grid grid-cols-2 xsm:grid-cols-1 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Vertragsbeginn</label>
              <Datepicker
                selectedDate={startDate}
                onChange={setStartDate}
                minDate={new Date(2023, 0, 1)}
                placeholder="Wählen Sie ein Startdatum..."
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Vertragsende</label>
              <Datepicker
                selectedDate={endDate}
                onChange={setEndDate}
                minDate={
                  startDate
                    ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 1)
                    : new Date(2023, 0, 1)
                }
                placeholder="Wählen Sie ein Enddatum..."
                className="w-full"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Vertragsnummer *</label>
            <Input
              type="text"
              placeholder="Geben Sie die Nummer ein"
              value={contractNumber}
              onChange={handleContractNumberChange}
              disabled={isLoading || contractLoading}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Betrag</label>
            <Input
              type="text"
              placeholder="Betrag"
              value={amount}
              onChange={handleAmountChange}
              disabled={isLoading || contractLoading}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Zahlung</label>
            <div className="relative">
              <SearchablDropdown
                label="Zahlung: *"
                options={payments}
                value={payment}
                onChange={setPayment}
                placeholder="Wählen Sie eine Zahlung..."
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Versicherungspolice *</label>
            <div className="relative">
              <SearchabDropdown
                setCId={setPolicyTemplateId}
                label="Versicherungspolice:"
                options={templatesOptions as any}
                value={policyTemplateName}
                onChange={setPolicyTemplateName}
                placeholder="Versicherungspolice auswählen..."
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium">Kategorie</label>
              {isAdmin && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsTemplateModalOpen(true)}
                  className="border-[#002D51] text-[#002D51] hover:bg-[#002D51]/10"
                >
                  Neue Versicherungspolice
                </Button>
              )}
            </div>
            <Input
              type="text"
              value={derivedCategoryName}
              readOnly
              className="bg-muted"
              placeholder="Kategorie wird automatisch gesetzt"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/my-finances?tab=contracts")}
              disabled={isSubmitting}
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
            >
              {isSubmitting ? "Aktualisieren..." : "Vertrag aktualisieren"}
            </Button>
          </div>
        </form>

        <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Erstelle eine neue Versicherungspolice</DialogTitle>
              <DialogDescription>
                Lege eine neue Police-Vorlage an und wähle die Sichtbarkeit für Rollen.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name der Versicherungspolice *</label>
                <Input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="z.B. Lebensversicherung"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Kategorie *</label>
                <SearchabDropdown
                  setCId={setNewTemplateCategoryId}
                  label="Kategorie"
                  options={(categoriesData.categories as Category[]) || []}
                  value={newTemplateCategoryName}
                  onChange={setNewTemplateCategoryName}
                  placeholder="Wähle eine Kategorie..."
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Sichtbarkeit (Rollen) *</label>
                <div className="flex flex-col gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={newVisibleRole10} onCheckedChange={(v) => setNewVisibleRole10(Boolean(v))} />
                    <span>Rolle 10 (CEO)</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={newVisibleRole11}
                      onCheckedChange={(v) => {
                        const checked = Boolean(v);
                        setNewVisibleRole11(checked);
                        if (!checked) setNewRole11Groups([]);
                      }}
                    />
                    <span>Rolle 11 (Privat)</span>
                  </label>
                </div>
              </div>

              {newVisibleRole11 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Rolle 11 Gruppen *</label>
                  <div className="flex flex-col gap-3">
                    {PROFESSIONAL_GROUP_OPTIONS.map((opt) => (
                      <label key={opt.value} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={newRole11Groups.includes(opt.value)}
                          onCheckedChange={() => handleToggleRole11Group(opt.value)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsTemplateModalOpen(false)}>
                Abbrechen
              </Button>
              <Button
                type="button"
                onClick={handleCreateTemplate}
                className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
              >
                Erstellen
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default EditContractForm; 