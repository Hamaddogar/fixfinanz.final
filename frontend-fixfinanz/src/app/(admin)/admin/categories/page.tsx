"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchCategories,
  deleteCategory,
  createCategory,
  updateCategoryIcon,
  Category,
} from "@/redux/slices/categoriesSlice";

const getInitials = (title: string): string => {
  const parts = title
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return initials || "?";
};

const CategoriesPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { categories, isLoading, error } = useSelector(
    (state: RootState) => state.categories,
  );

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newFileName, setNewFileName] = useState("No file chosen");

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editFileName, setEditFileName] = useState("No file chosen");
  const [editImgFailed, setEditImgFailed] = useState(false);
  const [editPreviewUrl, setEditPreviewUrl] = useState<string | null>(null);
  const [editPreviewFailed, setEditPreviewFailed] = useState(false);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  useEffect(() => {
    if (!editFile) {
      setEditPreviewUrl(null);
      setEditPreviewFailed(false);
      return;
    }

    const url = URL.createObjectURL(editFile);
    setEditPreviewUrl(url);
    setEditPreviewFailed(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [editFile]);

  const orderedCategories = useMemo(() => {
    return [...(categories || [])].sort((a: Category, b: Category) => {
      const ao = a.sort_order ?? Number.MAX_SAFE_INTEGER;
      const bo = b.sort_order ?? Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return a.name.localeCompare(b.name);
    });
  }, [categories]);

  const onDeleteClick = async (id: string) => {
    const result = await dispatch(deleteCategory(id));
    if (deleteCategory.fulfilled.match(result)) {
      toast.success("Kategorie gelöscht");
    } else {
      toast.error("Kategorie konnte nicht gelöscht werden");
    }
  };

  const onOpenCreate = () => {
    setIsCreateOpen(true);
  };

  const onCloseCreate = () => {
    setIsCreateOpen(false);
    setNewName("");
    setNewDescription("");
    setNewFile(null);
    setNewFileName("No file chosen");
  };

  const onSubmitCreate = async () => {
    if (!newName.trim()) {
      toast.error("Bitte Name eingeben");
      return;
    }
    if (!newFile) {
      toast.error("Bitte ein Bild auswählen");
      return;
    }

    const result = await dispatch(
      createCategory({
        name: newName.trim(),
        description: newDescription.trim(),
        file: newFile,
      }),
    );

    if (createCategory.fulfilled.match(result)) {
      toast.success("Kategorie erstellt");
      onCloseCreate();
    } else {
      const msg = (result.payload as string) || "Kategorie konnte nicht erstellt werden";
      toast.error(msg);
    }
  };

  const onOpenEdit = (categoryId: string) => {
    setEditCategoryId(categoryId);
    setEditFile(null);
    setEditFileName("No file chosen");
    setEditImgFailed(false);
    setEditPreviewUrl(null);
    setEditPreviewFailed(false);
    setIsEditOpen(true);
  };

  const onCloseEdit = () => {
    setIsEditOpen(false);
    setEditCategoryId(null);
    setEditFile(null);
    setEditFileName("No file chosen");
    setEditImgFailed(false);
    setEditPreviewUrl(null);
    setEditPreviewFailed(false);
  };

  const onSubmitEdit = async () => {
    if (!editCategoryId) return;
    if (!editFile) {
      toast.error("Bitte ein Bild auswählen");
      return;
    }

    const result = await dispatch(updateCategoryIcon({ id: editCategoryId, file: editFile }));
    if (updateCategoryIcon.fulfilled.match(result)) {
      toast.success("Icon gespeichert");
      onCloseEdit();
    } else {
      const msg = (result.payload as string) || "Icon konnte nicht gespeichert werden";
      toast.error(msg);
    }
  };

  const editingCategory = useMemo(() => {
    if (!editCategoryId) return null;
    return orderedCategories.find((c) => String(c.id) === String(editCategoryId)) || null;
  }, [orderedCategories, editCategoryId]);

  return (
    <div className="my-8 px-6">
      <ToastContainer position="top-right" autoClose={3000} />

      <div className="pb-6 flex justify-between items-center">
        <h1 className="text-[30px] font-semibold text-[#32325D]">Kategorien</h1>

        {/* Original create flow as small popup */}
        <button
          type="button"
          onClick={onOpenCreate}
          className="bg-[#0B1F3B] hover:bg-[#07152A] text-white text-sm py-2 px-4 rounded"
        >
          + Neue Kategorie
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center min-h-[200px]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900"></div>
        </div>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-2 xsm:grid-cols-1 gap-6">
          {orderedCategories.map((category) => (
            <div
              key={category.id}
              className="bg-white rounded-2xl shadow-lg overflow-hidden w-full"
            >
              <div className="flex items-center justify-center py-8">
                <div className="w-40 h-40 flex items-center justify-center">
                  {category.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={category.image}
                      alt={category.name}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="w-28 h-28 rounded-full bg-[#eaf7fc] flex items-center justify-center border border-[#d7eef8]">
                      <span className="text-[#1477BC] font-roboto font-bold text-3xl select-none">
                        {getInitials(category.name)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 pb-6">
                <h2 className="text-xl font-bold text-secondary font-roboto mb-4 text-center min-h-[56px] flex items-center justify-center">
                  {category.name}
                </h2>

                <div className="flex items-center justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEdit(category.id)}
                    className="bg-[#0DCAF0] hover:bg-[#31D2F2] text-black text-sm py-2 px-4 rounded transition-colors"
                  >
                    Bearbeiten
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteClick(category.id)}
                    className="bg-[#DC3545] hover:bg-[#BB2D3B] text-white text-sm py-2 px-4 rounded transition-colors"
                  >
                    Löschen
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={onCloseCreate}
          />

          <div className="relative z-10 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-base font-semibold text-secondary font-roboto">
                Neue Kategorie hinzufügen
              </h2>
              <button
                type="button"
                onClick={onCloseCreate}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">
                  Name
                </label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Gib einen Kategorienamen ein"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">
                  Beschreibung
                </label>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Geben Sie eine Beschreibung der Kategorie ein (optional)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[90px]"
                />
              </div>

              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">
                  Kategoriebild
                </label>
                <div className="flex">
                  <label className="inline-flex items-center bg-gray-200 px-4 py-2 rounded-l-md cursor-pointer hover:bg-gray-300 transition text-sm font-roboto">
                    Choose File
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        if (f && f.size > 5 * 1024 * 1024) {
                          toast.error("Max. Dateigröße ist 5MB");
                          e.target.value = "";
                          setNewFile(null);
                          setNewFileName("No file chosen");
                          return;
                        }
                        setNewFile(f);
                        setNewFileName(f?.name || "No file chosen");
                      }}
                    />
                  </label>
                  <span className="flex-1 border border-l-0 rounded-r-md px-4 py-2 bg-white text-sm text-gray-700 font-roboto truncate">
                    {newFileName}
                  </span>
                </div>
                <p className="text-xs text-gray-500 font-roboto mt-2">Max. Dateigröße: 5MB</p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onCloseCreate}
                  className="px-4 py-2 rounded-md bg-gray-200 text-gray-700 hover:bg-gray-300 font-roboto"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={onSubmitCreate}
                  className="px-4 py-2 rounded-md bg-[#6b7280] hover:bg-[#4b5563] text-white font-roboto"
                >
                  Kategorie erstellen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isEditOpen && editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={onCloseEdit} />

          <div className="relative z-10 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-base font-semibold text-secondary font-roboto">
                Kategorie bearbeiten
              </h2>
              <button
                type="button"
                onClick={onCloseEdit}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">Name</label>
                <input
                  value={editingCategory.name}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50"
                />
              </div>

              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">
                  Aktuelles Icon
                </label>
                <div className="border rounded-lg p-2 inline-block bg-white">
                  {editPreviewUrl && !editPreviewFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editPreviewUrl}
                      alt={`${editingCategory.name} (Vorschau)`}
                      className="h-28 w-28 object-contain"
                      onError={() => setEditPreviewFailed(true)}
                    />
                  ) : editingCategory.image && !editImgFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editingCategory.image}
                      alt={editingCategory.name}
                      className="h-28 w-28 object-contain"
                      onError={() => setEditImgFailed(true)}
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-full bg-[#eaf7fc] flex items-center justify-center border border-[#d7eef8]">
                      <span className="text-[#1477BC] font-roboto font-bold text-2xl select-none">
                        {getInitials(editingCategory.name)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm text-secondary font-roboto mb-1">
                  Neues Icon (Kategoriebild)
                </label>
                <div className="flex">
                  <label className="inline-flex items-center bg-gray-200 px-4 py-2 rounded-l-md cursor-pointer hover:bg-gray-300 transition text-sm font-roboto">
                    Choose File
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        if (f && f.size > 5 * 1024 * 1024) {
                          toast.error("Max. Dateigröße ist 5MB");
                          e.target.value = "";
                          setEditFile(null);
                          setEditFileName("No file chosen");
                          return;
                        }
                        setEditFile(f);
                        setEditFileName(f?.name || "No file chosen");
                        setEditImgFailed(false);
                        setEditPreviewFailed(false);
                      }}
                    />
                  </label>
                  <span className="flex-1 border border-l-0 rounded-r-md px-4 py-2 bg-white text-sm text-gray-700 font-roboto truncate">
                    {editFileName}
                  </span>
                </div>
                <p className="text-xs text-gray-500 font-roboto mt-2">Max. Dateigröße: 5MB</p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onCloseEdit}
                  className="px-4 py-2 rounded-md bg-gray-200 text-gray-700 hover:bg-gray-300 font-roboto"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={onSubmitEdit}
                  className="px-4 py-2 rounded-md bg-[#6b7280] hover:bg-[#4b5563] text-white font-roboto"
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

export default CategoriesPage;
