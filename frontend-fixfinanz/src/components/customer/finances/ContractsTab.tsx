"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { Edit, Trash2 } from "lucide-react";

import { AppDispatch, RootState } from "@/redux/store";
import { fetchContracts, deleteContract, type Contract } from "@/redux/slices/contractsSlice";
import { fetchCompanies } from "@/redux/slices/companiesSlice";
import { fetchCategories } from "@/redux/slices/categoriesSlice";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const formatEUR = (n: number) =>
  new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);

const formatDateDE = (dateStr: string): string => {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}.${m}.${y}`;
};

const getStatus = (expireDate: string): "active" | "expired" => {
  if (!expireDate) return "active";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expireDate);
  exp.setHours(0, 0, 0, 0);
  if (Number.isNaN(exp.getTime())) return "active";
  return exp < today ? "expired" : "active";
};

export default function ContractsTab() {
  const dispatch = useDispatch<AppDispatch>();

  const contracts = useSelector((s: RootState) => s.contracts.contracts);
  const contractsLoading = useSelector((s: RootState) => s.contracts.loading);
  const contractsError = useSelector((s: RootState) => s.contracts.error);

  const companies = useSelector((s: RootState) => s.companies.companies);
  const companiesLoading = useSelector((s: RootState) => s.companies.status === "loading");

  const categories = useSelector((s: RootState) => s.categories.categories);
  const categoriesLoading = useSelector((s: RootState) => s.categories.isLoading);
  const categoriesError = useSelector((s: RootState) => s.categories.error);

  const [query, setQuery] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<Contract | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const reload = () => {
    dispatch(fetchContracts());
    dispatch(fetchCompanies({}));
    dispatch(fetchCategories());
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    (companies || []).forEach((c: any) => map.set(String(c.id), c.name));
    return map;
  }, [companies]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((c: any) => map.set(String(c.id), c.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contracts;
    return (contracts || []).filter((c) => (c.number || "").toLowerCase().includes(q));
  }, [contracts, query]);

  const isLoading = contractsLoading || companiesLoading || categoriesLoading;
  const hasError = Boolean(contractsError || categoriesError);

  const openDelete = (c: Contract) => {
    setContractToDelete(c);
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!contractToDelete) return;
    setIsDeleting(true);
    try {
      await dispatch(deleteContract(contractToDelete.id) as any).unwrap();
      toast.success("Vertrag erfolgreich gelöscht!");
      setDeleteOpen(false);
      setContractToDelete(null);
    } catch (e: any) {
      toast.error(e?.message || "Fehler beim Löschen des Vertrags");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-secondary font-roboto">Meine Verträge</CardTitle>
        <CardDescription className="text-gray-500 font-roboto">
          Übersicht über deine Verträge und deren Details.
        </CardDescription>
        <CardAction>
          <Button asChild size="sm">
            <Link href="/contract/create">Vertrag erstellen</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="w-full md:max-w-sm">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Vertragsnummer suchen…"
          />
        </div>

        {isLoading ? (
          <div className="py-10 text-sm text-muted-foreground">Laden…</div>
        ) : hasError ? (
          <div className="rounded-md border p-4">
            <p className="text-sm">Fehler beim Laden der Verträge.</p>
            {contractsError && (
              <p className="mt-1 text-xs text-muted-foreground">Verträge: {contractsError}</p>
            )}
            {categoriesError && (
              <p className="mt-1 text-xs text-muted-foreground">Kategorien: {categoriesError}</p>
            )}
            <div className="mt-3">
              <Button variant="default" onClick={reload}>
                Erneut versuchen
              </Button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md border p-6 text-sm text-muted-foreground">
            Keine Verträge gefunden.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vertragsnr.</TableHead>
                <TableHead>Firma</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead className="text-right">Betrag</TableHead>
                <TableHead>Zahlung</TableHead>
                <TableHead>Laufzeit</TableHead>
                <TableHead>Start</TableHead>
                <TableHead>Ende</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => {
                const status = getStatus(c.expire_date);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.number}</TableCell>
                    <TableCell>{companyNameById.get(String(c.company_id)) || c.company_id}</TableCell>
                    <TableCell>{categoryNameById.get(String(c.category_id)) || c.category_id}</TableCell>
                    <TableCell className="text-right">{formatEUR(Number(c.amount) || 0)}</TableCell>
                    <TableCell>
                      {c.payment_frequency === "monthly" ? "monatlich" : "jährlich"}
                    </TableCell>
                    <TableCell>
                      {c.length_of_term} {c.length_of_term === 1 ? "Tag" : "Tage"}
                    </TableCell>
                    <TableCell>{formatDateDE(c.start_of_contract)}</TableCell>
                    <TableCell>{formatDateDE(c.expire_date)}</TableCell>
                    <TableCell>
                      {status === "expired" ? (
                        <Badge
                          className="border-transparent bg-red-600 text-white shadow-sm hover:bg-red-600"
                        >
                          Abgelaufen
                        </Badge>
                      ) : (
                        <Badge
                          className="border-transparent bg-emerald-600 text-white shadow-sm hover:bg-emerald-600"
                        >
                          Aktiv
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button asChild size="icon" variant="outline">
                          <Link href={`/contract/edit/${c.id}`} aria-label="Edit">
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          size="icon"
                          variant="destructive"
                          onClick={() => openDelete(c)}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <CardFooter className="justify-between text-xs text-muted-foreground">
        <span>{filtered.length} {filtered.length === 1 ? "Vertrag" : "Verträge"}</span>
        {companiesLoading && <span>Lade Unternehmen…</span>}
      </CardFooter>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vertrag löschen</DialogTitle>
            <DialogDescription>
              Sind Sie sicher, dass Sie den Vertrag “{contractToDelete?.number}” löschen möchten? Dies kann nicht rückgängig gemacht werden.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={isDeleting}>
              Abbrechen
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={isDeleting}>
              {isDeleting ? "Wird gelöscht…" : "Löschen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
