"use client";

import React from "react";

export type FinanceBarsProps = {
  income: number;
  expenses: number;
};

const formatEUR = (n: number) =>
  new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);

const safe = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

const CardClass =
  "bg-white rounded-xl border border-gray-100 shadow-[0_4px_6px_rgba(0,0,0,0.1)] p-5";

const IncomeExpenseStackedBar = ({ income, expenses }: { income: number; expenses: number }) => {
  const inc = safe(income);
  const exp = safe(expenses);
  const total = inc + exp;

  const incPct = total <= 0 ? 0 : Math.round((inc / total) * 100);
  const expPct = total <= 0 ? 0 : Math.max(0, 100 - incPct);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-gray-500 font-roboto">Einkommen</p>
        <p className="text-xs font-semibold text-gray-700 font-roboto">{formatEUR(inc)}</p>
      </div>
      <div className="mt-2 h-3 w-full rounded-full bg-gray-100 overflow-hidden flex">
        <div className="h-full bg-[#22C55E]" style={{ width: `${incPct}%` }} />
        <div className="h-full bg-[#EF4444]" style={{ width: `${expPct}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-[11px] font-roboto text-[#16A34A]">Einkommen {incPct}%</p>
        <p className="text-[11px] font-roboto text-[#DC2626]">Ausgaben {expPct}% • {formatEUR(exp)}</p>
      </div>
    </div>
  );
};

export const FinanceOverviewCard: React.FC<FinanceBarsProps> = ({ income, expenses }) => {
  const inc = safe(income);
  const exp = safe(expenses);

  return (
    <div className={CardClass}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-secondary font-roboto">Mein Finanzüberblick</h2>
          <p className="text-xs text-gray-500 font-roboto mt-1">Übersicht über dein monatliches Einkommen und deine Ausgaben.</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500 font-roboto">Netto</p>
          <p className={`text-sm font-semibold font-roboto ${inc - exp >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
            {formatEUR(inc - exp)}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <IncomeExpenseStackedBar income={inc} expenses={exp} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Einkommen</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(inc)}</p>
        </div>
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Ausgaben</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(exp)}</p>
        </div>
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Netto</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(inc - exp)}</p>
        </div>
      </div>
    </div>
  );
};

export const FinanceCockpitCard: React.FC<FinanceBarsProps> = ({ income, expenses }) => {
  const inc = safe(income);
  const exp = safe(expenses);

  return (
    <div className={CardClass}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-secondary font-roboto">Mein Finanzcockpit</h2>
        <p className="text-xs text-gray-500 font-roboto">Monatlicher Überblick</p>
      </div>

      <div className="mt-5">
        <IncomeExpenseStackedBar income={inc} expenses={exp} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Einkommen</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(inc)}</p>
        </div>
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Ausgaben</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(exp)}</p>
        </div>
        <div className="rounded-xl bg-white border border-gray-100 shadow-[0_2px_4px_rgba(0,0,0,0.06)] p-3">
          <p className="text-xs text-gray-500 font-roboto">Netto</p>
          <p className="text-sm font-semibold text-secondary font-roboto">{formatEUR(inc - exp)}</p>
        </div>
      </div>
    </div>
  );
};
