/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import SearchablDropdown from "@/components/dashboard-sections/Dropdown";
import SearchabDropdown from "@/components/dashboard-sections/_comp/DropCate";
import SearchableDropdown from "@/components/dashboard-sections/_comp/SearDow";
import Datepicker from "@/components/shared/DatePicker";
import { fetchCompanies } from "@/redux/slices/companiesSlice";
import { fetchCategories, Category } from "@/redux/slices/categoriesSlice";
import { addContract } from "@/redux/slices/contractsSlice";
import {
  createInsurancePolicyTemplate,
  fetchInsurancePolicyTemplates,
  InsurancePolicyTemplate,
} from "@/redux/slices/insurancePolicyTemplatesSlice";
import { AppDispatch, RootState } from "@/redux/store";
import React, { useState, FormEvent, ChangeEvent, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  PROFESSIONAL_GROUP_OPTIONS,
  type ProfessionalGroup,
} from "@/utils/professionalGroups";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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

interface ContractData {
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

interface Company {
  id: string;
  name: string;
}


const CreateContractForm = () => {
  const dispatch = useDispatch<AppDispatch>();

  const [society, setSociety] = useState<string>("");
  const [payment, setPayment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Insurance policy template selection
  const [policyTemplateName, setPolicyTemplateName] = useState<string>("");
  const [policyTemplateId, setPolicyTemplateId] = useState<string>("");
  const [derivedCategoryName, setDerivedCategoryName] = useState<string>("");
  const [cId2, setCId2] = useState<string>(""); // category_id derived from template

  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d;
  });
  const [contractNumber, setContractNumber] = useState<string>("");

  // Auto-adjust endDate when startDate changes
  useEffect(() => {
    if (endDate <= startDate) {
      const newEnd = new Date(startDate);
      newEnd.setFullYear(newEnd.getFullYear() + 1);
      setEndDate(newEnd);
    }
  }, [startDate]);
  const [amount, setAmount] = useState<string>("");
  const [cId, setCId] = useState<string>("");

  // Admin modal to create a new insurance policy template
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateCategoryName, setNewTemplateCategoryName] = useState("");
  const [newTemplateCategoryId, setNewTemplateCategoryId] = useState("");
  const [newVisibleRole10, setNewVisibleRole10] = useState(false);
  const [newVisibleRole11, setNewVisibleRole11] = useState(false);
  const [newRole11Groups, setNewRole11Groups] = useState<ProfessionalGroup[]>([]);

  const companiesData = useSelector(
    (state: RootState) => state.companies.companies,
  );

  const categoriesData = useSelector((state: RootState) => state.categories);

  const templatesState = useSelector(
    (state: RootState) => state.insurancePolicyTemplates,
  );

  const authUser = useSelector((state: RootState) => state.auth.user);
  const isAdmin = authUser?.role === "admin" || authUser?.role === "co-admin";

  const templatesOptions = useMemo(() => {
    return (templatesState?.templates || []) as InsurancePolicyTemplate[];
  }, [templatesState?.templates]);

  const selectedTemplate = useMemo(() => {
    if (!policyTemplateId) return null;
    return templatesOptions.find((t) => t.id === policyTemplateId) || null;
  }, [policyTemplateId, templatesOptions]);

  useEffect(() => {
    if (!selectedTemplate) {
      setCId2("");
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
      }),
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

      // Auto-select the newly created template in the form
      setPolicyTemplateName(created.name);
      setPolicyTemplateId(created.id);
    } else {
      toast.error("Fehler beim Erstellen der Versicherungspolice");
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isSubmitting) return;
    setSubmitError(null);

    // Basic validation similar to edit form
    if (!cId) {
      const msg = "Bitte wähle eine Gesellschaft aus";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    if (!startDate) {
      const msg = "Bitte wähle ein Startdatum aus";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    if (!endDate) {
      const msg = "Bitte wähle ein Enddatum aus";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    // Compare only the date parts (ignore time) and require end > start
    const startDay = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
    );
    const endDay = new Date(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate(),
    );

    if (endDay <= startDay) {
      const msg = "Enddatum muss nach dem Startdatum liegen";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    if (!contractNumber.trim()) {
      const msg = "Bitte gib eine Vertragsnummer ein";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    if (!payment) {
      const msg = "Bitte wähle eine Zahlungsfrequenz";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    if (!policyTemplateId) {
      const msg = "Bitte wähle eine Versicherungspolice";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (!cId2) {
      const msg = "Kategorie konnte für die ausgewählte Police nicht ermittelt werden";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    // Calculate contract duration in days (length_of_term)
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const obj: ContractData = {
      company_id: cId,
      start_of_contract: startDate.toISOString().split("T")[0],
      expire_date: endDate.toISOString().split("T")[0],
      number: contractNumber.trim(),
      amount: amount.trim(),
      payment_frequency: payment,
      category_id: cId2,
      policy_template_id: policyTemplateId,
      length_of_term: diffDays,
    };

    setIsSubmitting(true);
    try {
      await dispatch(addContract({ data: obj })).unwrap();

      toast.success("Vertrag erfolgreich erstellt!");
      // Reset form after successful creation
      setSociety("");
      setPayment("");
      setPolicyTemplateName("");
      setPolicyTemplateId("");
      setDerivedCategoryName("");
      setStartDate(new Date());
      setEndDate(new Date());
      setContractNumber("");
      setAmount("");
      setCId("");
      setCId2("");
    } catch (error: unknown) {
      console.error("Error creating contract:", error);
      const message =
        typeof error === "string"
          ? error
          : (error as any)?.message || "Fehler beim Erstellen des Vertrags. Bitte versuchen Sie es erneut.";
      setSubmitError(message);
      toast.error(message);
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

  // const companyName: Option[] = [
  //   { value: "company", label: "Company" },
  //   { value: "company1", label: "Company1" },
  //   { value: "company2", label: "Company2" },
  //   { value: "company3", label: "Company3" },
  // ];

  const payments: Option[] = [
    { value: "monthly", label: "Monatlich" },
    { value: "annually", label: "Jährlich" },
  ];

  /*const categorys: Option[] = [
    { value: "liability", label: "Liability" },
    { value: "labor", label: "Labor and Income" },
    { value: "insurance", label: "Property Insurance" },
    { value: "assets", label: "Asset and legal protection" },
  ];*/



  useEffect(() => {
    async function fetchData() {
      await dispatch(fetchCompanies({}));
      await dispatch(fetchCategories());
      await dispatch(fetchInsurancePolicyTemplates());
    }
    fetchData();
  }, [dispatch]);


  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-secondary font-roboto">Neuen Vertrag anlegen</CardTitle>
        <CardDescription className="text-gray-500 font-roboto">
          Vertragsdaten erfassen und speichern.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Versicherungsgesellschaft</label>
            <div className="relative">
              <SearchableDropdown
                label="Gesellschaft:"
                options={companiesData}
                value={society}
                onChange={setSociety}
                setCId={setCId}
                placeholder="Wähle eine Versicherungsgesellschaft..."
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
                placeholder="Vertragsbeginn auswählen"
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Vertragsende</label>
              <Datepicker
                selectedDate={endDate}
                onChange={setEndDate}
                minDate={new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 1)}
                placeholder="Vertragsende auswählen"
                className="w-full"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Vertragsnummer *</label>
            <Input
              type="text"
              placeholder="Nummer eingeben"
              value={contractNumber}
              onChange={handleContractNumberChange}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Beitragshöhe</label>
            <Input type="text" placeholder="Betrag eingeben" value={amount} onChange={handleAmountChange} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Zahlung</label>
            <div className="relative">
              <SearchablDropdown
                label="Zahlung:"
                options={payments}
                value={payment}
                onChange={setPayment}
                placeholder="Zahlung auswählen..."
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

          {submitError && (
            <p className="text-sm text-destructive" role="alert" aria-live="polite">
              {submitError}
            </p>
          )}

          <CardFooter className="justify-end px-0">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
            >
              {isSubmitting ? "Wird erstellt..." : "Anlegen"}
            </Button>
          </CardFooter>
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
                <label className="text-sm font-medium">Name der Police *</label>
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
                  label="Category"
                  options={categoriesData.categories as Category[]}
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

export default CreateContractForm;
