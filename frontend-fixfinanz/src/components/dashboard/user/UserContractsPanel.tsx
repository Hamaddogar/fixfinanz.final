"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchContracts, Contract } from "@/redux/slices/contractsSlice";
import { fetchCategories, Category } from "@/redux/slices/categoriesSlice";
import { FaChevronDown } from "react-icons/fa";

import { Button } from "@/components/ui/button";

const formatEUR = (n: number) =>
  new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);

const matchesCategory = (contract: Contract, category: Category): boolean => {
  const catId = String(category.id);
  const catName = category.name?.toLowerCase();

  if (String(contract.category_id) === catId) return true;
  if (contract.category === catId) return true;
  if (contract.category && catName && contract.category.toLowerCase() === catName) return true;

  return false;
};

const UserContractsPanel: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();

  const contracts = useSelector((s: RootState) => s.contracts.contracts);
  const contractsLoading = useSelector((s: RootState) => s.contracts.loading);
  const contractsError = useSelector((s: RootState) => s.contracts.error);

  const categories = useSelector((s: RootState) => s.categories.categories);
  const categoriesLoading = useSelector((s: RootState) => s.categories.isLoading);
  const categoriesError = useSelector((s: RootState) => s.categories.error);

  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);

  const reload = () => {
    dispatch(fetchContracts());
    dispatch(fetchCategories());
  };

  useEffect(() => {
    // Keep existing functionality: same Redux thunks
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  const grouped = useMemo(() => {
    const map: Array<{ category: Category; items: Contract[] }> = [];

    categories.forEach((cat) => {
      const items = contracts.filter((c) => matchesCategory(c, cat));
      map.push({ category: cat, items });
    });

    // Sort: categories with contracts first
    map.sort((a, b) => b.items.length - a.items.length);
    return map;
  }, [categories, contracts]);

  const uncategorized = useMemo(() => {
    if (!contracts.length) return [];
    if (!categories.length) return contracts;

    return contracts.filter((c) => !categories.some((cat) => matchesCategory(c, cat)));
  }, [contracts, categories]);

  const isLoading = contractsLoading || categoriesLoading;
  const hasError = Boolean(contractsError || categoriesError);

  return (
    <aside className="bg-white rounded-xl border border-gray-100 shadow-[0_4px_6px_rgba(0,0,0,0.1)] p-5 h-full">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-secondary font-roboto">Meine Verträge</h2>
        <Link href="/my-finances?tab=contracts" className="text-sm font-roboto text-primary hover:underline">
          Alle anzeigen
        </Link>
      </div>

      {isLoading ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-10 rounded-lg bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : hasError ? (
        <div className="mt-6 rounded-lg bg-[#F8FAFC] border border-gray-100 p-4">
          <p className="text-sm text-gray-700 font-roboto">Verträge/Kategorien konnten nicht geladen werden.</p>
          {contractsError && <p className="mt-1 text-xs text-gray-500 font-roboto">Verträge: {contractsError}</p>}
          {categoriesError && <p className="mt-1 text-xs text-gray-500 font-roboto">Kategorien: {categoriesError}</p>}
          <Button type="button" onClick={reload} className="mt-3">
            Erneut laden
          </Button>
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs text-gray-500 font-roboto">
              {contracts.length} Vertrag(e) insgesamt
            </p>
            <Link
              href="/contract/create"
              className="text-xs font-roboto font-medium text-primary hover:underline"
            >
              Neuen Vertrag erstellen
            </Link>
          </div>

          {categories.length === 0 && contracts.length === 0 ? (
            <div className="rounded-lg bg-[#F8FAFC] border border-gray-100 p-4">
              <p className="text-sm text-gray-600 font-roboto">Keine Verträge hochgeladen.</p>
              <Button asChild className="mt-3">
                <Link href="/contract/create">Erstelle deinen ersten Vertrag</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[650px] overflow-auto pr-1">
              {grouped.map(({ category, items }) => {
                const categoryId = String(category.id);
                const isOpen = openCategoryId === categoryId;

                return (
                  <div key={categoryId} className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                    <button
                      type="button"
                      className="w-full bg-white flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition"
                      onClick={() => setOpenCategoryId(isOpen ? null : categoryId)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-md bg-gray-100 overflow-hidden flex items-center justify-center">
                          {category.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={category.image} alt={category.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xs text-gray-500 font-roboto">{category.name?.slice(0, 2)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-secondary font-roboto truncate">
                            {category.name}
                          </p>
                          <p className="text-xs text-gray-500 font-roboto">{items.length} Vertrag(e)</p>
                        </div>
                      </div>

                      <FaChevronDown
                        className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                        size={12}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-4 py-3 bg-white border-t border-gray-100">
                        {items.length === 0 ? (
                          <p className="text-xs text-gray-500 font-roboto">No contracts in this category.</p>
                        ) : (
                          <ul className="space-y-2">
                            {items.slice(0, 5).map((c) => (
                              <li key={c.id} className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm text-secondary font-roboto truncate">
                                    Contract #{c.number}
                                  </p>
                                  <p className="text-xs text-gray-500 font-roboto">
                                    Ends: {c.expire_date || "-"}
                                  </p>
                                </div>
                                <p className="text-sm font-semibold text-secondary font-roboto">
                                  {formatEUR(Number(c.amount) || 0)}
                                </p>
                              </li>
                            ))}
                            {items.length > 5 && (
                              <li>
                                <Link href="/my-finances?tab=contracts" className="text-xs text-primary font-roboto hover:underline">
                                  Show more…
                                </Link>
                              </li>
                            )}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {uncategorized.length > 0 && (
                <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    className="w-full bg-white flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition"
                    onClick={() => setOpenCategoryId(openCategoryId === "__other__" ? null : "__other__")}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-secondary font-roboto truncate">Other</p>
                      <p className="text-xs text-gray-500 font-roboto">{uncategorized.length} contract(s)</p>
                    </div>
                    <FaChevronDown
                      className={`text-gray-400 transition-transform ${openCategoryId === "__other__" ? "rotate-180" : ""}`}
                      size={12}
                    />
                  </button>

                  {openCategoryId === "__other__" && (
                    <div className="px-4 py-3 bg-white border-t border-gray-100">
                      <ul className="space-y-2">
                        {uncategorized.slice(0, 5).map((c) => (
                          <li key={c.id} className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm text-secondary font-roboto truncate">
                                Contract #{c.number}
                              </p>
                              <p className="text-xs text-gray-500 font-roboto">
                                Ends: {c.expire_date || "-"}
                              </p>
                            </div>
                            <p className="text-sm font-semibold text-secondary font-roboto">
                              {formatEUR(Number(c.amount) || 0)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};

export default UserContractsPanel;
