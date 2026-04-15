"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";

import { AppDispatch, RootState } from "@/redux/store";
import { fetchCategories, Category } from "@/redux/slices/categoriesSlice";
import {
  createInsurancePolicyTemplate,
  fetchInsurancePolicyTemplates,
  InsurancePolicyTemplate,
  updateInsurancePolicyTemplate,
  deleteInsurancePolicyTemplate,
} from "@/redux/slices/insurancePolicyTemplatesSlice";

import SearchabDropdown from "@/components/dashboard-sections/_comp/DropCate";
import {
  PROFESSIONAL_GROUP_OPTIONS,
  type ProfessionalGroup,
} from "@/utils/professionalGroups";

const ContractCategoryPage = () => {
  const dispatch = useDispatch<AppDispatch>();

  const authUser = useSelector((state: RootState) => state.auth.user);
  const isAdmin = authUser?.role === "admin" || authUser?.role === "co-admin";

  if (!isAdmin) {
    return (
      <div className="p-10 text-center text-lg text-red-600 font-semibold">
        Zugriff verweigert: Diese Seite ist nur für Administratoren verfügbar.
      </div>
    );
  }

  const categoriesState = useSelector((state: RootState) => state.categories);
  const categories = (categoriesState.categories || []) as Category[];

  const templatesState = useSelector(
    (state: RootState) => state.insurancePolicyTemplates,
  );

  const templates = useMemo(() => {
    return (templatesState?.templates || []) as InsurancePolicyTemplate[];
  }, [templatesState?.templates]);

  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateCategoryName, setNewTemplateCategoryName] = useState("");
  const [newTemplateCategoryId, setNewTemplateCategoryId] = useState("");
  const [newVisibleRole10, setNewVisibleRole10] = useState(false);
  const [newVisibleRole11, setNewVisibleRole11] = useState(false);
  const [newRole11Groups, setNewRole11Groups] = useState<ProfessionalGroup[]>([]);

  // Edit modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<InsurancePolicyTemplate | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editVisibleRole10, setEditVisibleRole10] = useState(false);
  const [editVisibleRole11, setEditVisibleRole11] = useState(false);
  const [editRole11Groups, setEditRole11Groups] = useState<ProfessionalGroup[]>([]);

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchInsurancePolicyTemplates());
  }, [dispatch]);

  const handleToggleRole11Group = (group: ProfessionalGroup) => {
    setNewRole11Groups((prev) => {
      if (prev.includes(group)) return prev.filter((g) => g !== group);
      return [...prev, group];
    });
  };

  const handleToggleEditRole11Group = (group: ProfessionalGroup) => {
    setEditRole11Groups((prev) => {
      if (prev.includes(group)) return prev.filter((g) => g !== group);
      return [...prev, group];
    });
  };

  const openEditModal = (t: InsurancePolicyTemplate) => {
    setEditingTemplate(t);
    setEditName(t.name || "");

    const categoryName =
      categories.find((c) => String(c.id) === String(t.category_id))?.name ||
      t.categories?.name ||
      "";

    setEditCategoryName(categoryName);
    setEditCategoryId(String(t.category_id || ""));
    setEditVisibleRole10(Boolean(t.visible_role10));
    setEditVisibleRole11(Boolean(t.visible_role11));
    setEditRole11Groups((t.role11_groups || []) as ProfessionalGroup[]);
    setIsEditModalOpen(true);
  };

  const handleUpdateTemplate = async () => {
    if (!editingTemplate) return;

    if (!editName.trim()) {
      toast.error("Please enter a policy name");
      return;
    }
    if (!editCategoryId) {
      toast.error("Please select a category");
      return;
    }
    if (!editVisibleRole10 && !editVisibleRole11) {
      toast.error("Please select Role 10 and/or Role 11");
      return;
    }
    if (editVisibleRole11 && editRole11Groups.length === 0) {
      toast.error("Please select at least one Role 11 group");
      return;
    }

    const result = await dispatch(
      updateInsurancePolicyTemplate({
        id: editingTemplate.id,
        data: {
          name: editName.trim(),
          category_id: editCategoryId,
          visible_role10: editVisibleRole10,
          visible_role11: editVisibleRole11,
          role11_groups: editVisibleRole11 ? editRole11Groups : [],
        },
      }) as any,
    );

    if (updateInsurancePolicyTemplate.fulfilled.match(result)) {
      toast.success("Insurance policy template updated");
      setIsEditModalOpen(false);
      setEditingTemplate(null);
      dispatch(fetchInsurancePolicyTemplates());
    } else {
      toast.error("Failed to update insurance policy template");
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTemplateName.trim()) {
      toast.error("Please enter a policy name");
      return;
    }
    if (!newTemplateCategoryId) {
      toast.error("Please select a category");
      return;
    }
    if (!newVisibleRole10 && !newVisibleRole11) {
      toast.error("Please select Role 10 and/or Role 11");
      return;
    }
    if (newVisibleRole11 && newRole11Groups.length === 0) {
      toast.error("Please select at least one Role 11 group");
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
      toast.success("Insurance policy template created");
      setIsTemplateModalOpen(false);
      setNewTemplateName("");
      setNewTemplateCategoryName("");
      setNewTemplateCategoryId("");
      setNewVisibleRole10(false);
      setNewVisibleRole11(false);
      setNewRole11Groups([]);
      dispatch(fetchInsurancePolicyTemplates());
    } else {
      toast.error("Failed to create insurance policy template");
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl text-primary font-semibold">Vertragskategorien</h2>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsTemplateModalOpen(true)}
            className="bg-[#0B1F3B] hover:bg-[#07152A] text-white text-sm py-2 px-4 rounded font-roboto"
          >
            Neue Vertragsart erstellen
          </button>
        )}
      </div>

      <div className="mt-6 overflow-x-auto bg-white shadow-lg rounded-lg">
        <table className="w-full min-w-[900px] border border-gray-300">
          <thead className="bg-gray-100">
            <tr className="text-left">
              {["Vertragsname", "Kategorie", "Rolle 10", "Rolle 11", "Rolle 11 Gruppen", "Aktion"].map(
                (header) => (
                  <th
                    key={header}
                    className="px-4 py-2 font-semibold border-b border-gray-300"
                  >
                    {header}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {templates.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-3 text-center text-gray-600"
                >
                  Keine Vertragskategorien gefunden. {isAdmin && "Erstellen Sie eine neue Vertragsart, um zu beginnen."}
                </td>
              </tr>
            ) : (
              templates.map((t) => {
                const categoryName =
                  categories.find((c) => String(c.id) === String(t.category_id))
                    ?.name ||
                  t.categories?.name ||
                  t.category_id;

                return (
                  <tr
                    key={t.id}
                    className="border-b text-[#747F8F] font-roboto hover:bg-gray-50"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">{t.name}</td>
                    <td className="py-3 px-4 whitespace-nowrap">{categoryName}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {t.visible_role10 ? "✅" : "❌"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {t.visible_role11 ? "✅" : "❌"}
                    </td>
                    <td className="py-3 px-4">
                      {(t.role11_groups || []).join(", ") || "-"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isAdmin ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="text-sm font-roboto bg-gray-800 hover:bg-gray-900 text-white px-3 py-2 rounded"
                          >
                            Bearbeiten
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = window.confirm(
                                `Delete policy template "${t.name}"?`,
                              );
                              if (!ok) return;
                              const res = await dispatch(
                                deleteInsurancePolicyTemplate({ id: t.id }) as any,
                              );
                              if (deleteInsurancePolicyTemplate.fulfilled.match(res)) {
                                toast.success('Template deleted');
                              } else {
                                toast.error('Failed to delete template');
                              }
                            }}
                            className="text-sm font-roboto bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded"
                          >
                            Löschen
                          </button>
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Neue Vertragsart erstellen</h2>
              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(false)}
                className="text-gray-600 hover:text-gray-900"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-2">Name der Vertragsart *</label>
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="block w-full p-3 border border-gray-300 rounded focus:outline-none"
                  placeholder="z.B. Lebensversicherung"
                />
              </div>

              <div>
                <label className="block text-gray-700 mb-2">Kategorie *</label>
                <SearchabDropdown
                  setCId={setNewTemplateCategoryId}
                  label="Kategorie"
                  options={(categories as unknown as any[]) || []}
                  value={newTemplateCategoryName}
                  onChange={setNewTemplateCategoryName}
                  placeholder="Kategorie auswählen..."
                />
              </div>

              <div>
                <label className="block text-gray-700 mb-2">Sichtbar für Rollen *</label>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newVisibleRole10}
                      onChange={(e) => setNewVisibleRole10(e.target.checked)}
                    />
                    <span>Role 10 (CEO)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newVisibleRole11}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setNewVisibleRole11(checked);
                        if (!checked) setNewRole11Groups([]);
                      }}
                    />
                    <span>Role 11 (Privat)</span>
                  </label>
                </div>
              </div>

              {newVisibleRole11 && (
                <div>
                  <label className="block text-gray-700 mb-2">Role 11 Gruppen *</label>
                  <div className="flex flex-col gap-2">
                    {PROFESSIONAL_GROUP_OPTIONS.map((opt) => (
                      <label key={opt.value} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={newRole11Groups.includes(opt.value)}
                          onChange={() => handleToggleRole11Group(opt.value)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTemplateModalOpen(false)}
                  className="px-4 py-2 rounded border border-gray-300"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={handleCreateTemplate}
                  className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Erstellen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && editingTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Vertragsart bearbeiten</h2>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingTemplate(null);
                }}
                className="text-gray-600 hover:text-gray-900"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-2">Name der Vertragsart *</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="block w-full p-3 border border-gray-300 rounded focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-700 mb-2">Kategorie *</label>
                <SearchabDropdown
                  setCId={setEditCategoryId}
                  label="Kategorie"
                  options={(categories as unknown as any[]) || []}
                  value={editCategoryName}
                  onChange={setEditCategoryName}
                  placeholder="Kategorie auswählen..."
                />
              </div>

              <div>
                <label className="block text-gray-700 mb-2">Sichtbar für Rollen *</label>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editVisibleRole10}
                      onChange={(e) => setEditVisibleRole10(e.target.checked)}
                    />
                    <span>Role 10 (CEO)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editVisibleRole11}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditVisibleRole11(checked);
                        if (!checked) setEditRole11Groups([]);
                      }}
                    />
                    <span>Role 11 (Privat)</span>
                  </label>
                </div>
              </div>

              {editVisibleRole11 && (
                <div>
                  <label className="block text-gray-700 mb-2">Role 11 Gruppen *</label>
                  <div className="flex flex-col gap-2">
                    {PROFESSIONAL_GROUP_OPTIONS.map((opt) => (
                      <label key={opt.value} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editRole11Groups.includes(opt.value)}
                          onChange={() => handleToggleEditRole11Group(opt.value)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingTemplate(null);
                  }}
                  className="px-4 py-2 rounded border border-gray-300"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={handleUpdateTemplate}
                  className="px-4 py-2 rounded bg-gray-800 hover:bg-gray-900 text-white"
                >
                  Speichern
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractCategoryPage;
