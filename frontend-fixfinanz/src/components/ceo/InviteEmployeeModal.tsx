"use client";

import React, { useEffect, useMemo, useState } from "react";

export type InviteEmployeeForm = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
};

type Props = {
  isOpen: boolean;
  title: string;
  initial?: Partial<InviteEmployeeForm>;
  onClose: () => void;
  onSubmit: (data: InviteEmployeeForm) => Promise<void>;
  isLoading?: boolean;
};

const InviteEmployeeModal: React.FC<Props> = ({ isOpen, title, initial, onClose, onSubmit, isLoading }) => {
  const [first, setFirst] = useState(initial?.first_name || "");
  const [last, setLast] = useState(initial?.last_name || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [phone, setPhone] = useState(initial?.phone || "");

  useEffect(() => {
    if (!isOpen) return;
    setFirst(initial?.first_name || "");
    setLast(initial?.last_name || "");
    setEmail(initial?.email || "");
    setPhone(initial?.phone || "");
  }, [isOpen, initial]);

  const isValid = useMemo(() => {
    return (
      first.trim().length > 0 &&
      last.trim().length > 0 &&
      email.trim().includes("@") &&
      phone.trim().length > 0
    );
  }, [first, last, email, phone]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-xl bg-white rounded-xl border border-gray-100 shadow-[0_10px_25px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-lg font-semibold font-roboto text-secondary">{title}</h3>
          <button type="button" onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Vorname</label>
            <input
              value={first}
              onChange={(e) => setFirst(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="Vorname"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Nachname</label>
            <input
              value={last}
              onChange={(e) => setLast(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="Nachname"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">E-Mail</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="email@domain.com"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Telefon-Nr.</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="+49 ..."
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold font-roboto text-secondary hover:bg-gray-50"
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={!isValid || Boolean(isLoading)}
            onClick={async () => {
              await onSubmit({
                first_name: first.trim(),
                last_name: last.trim(),
                email: email.trim(),
                phone: phone.trim(),
              });
            }}
            className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] px-4 py-2 text-sm font-semibold font-roboto text-white shadow-[0_2px_4px_rgba(20,119,188,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? "Speichern..." : "Absenden"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InviteEmployeeModal;
