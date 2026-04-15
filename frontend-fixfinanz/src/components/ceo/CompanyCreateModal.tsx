"use client";

import React, { useEffect, useMemo, useState } from "react";
import AddressAutocomplete from "@/components/google-map/AddressAutocomplete";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; address: string; number_of_employees: number }) => Promise<void>;
  isLoading?: boolean;
};

const CompanyCreateModal: React.FC<Props> = ({ isOpen, onClose, onSubmit, isLoading }) => {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [employees, setEmployees] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    setName("");
    setAddress("");
    setEmployees("");
  }, [isOpen]);

  const isValid = useMemo(() => {
    const n = name.trim().length > 1;
    const a = address.trim().length > 3;
    const e = Number(employees);
    return n && a && Number.isFinite(e) && e >= 0;
  }, [name, address, employees]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-xl bg-white rounded-xl border border-gray-100 shadow-[0_10px_25px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-lg font-semibold font-roboto text-secondary">Create Company</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Company name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="e.g. FixFinanz GmbH"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Address</label>
            <div className="mt-1">
              <AddressAutocomplete
                value={address}
                onChange={setAddress}
                onAddressSelected={(d: any) => {
                  const full = [d?.address, d?.postal_code, d?.city].filter(Boolean).join(", ");
                  if (full) setAddress(full);
                }}
                placeholder="Search address"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:ring-2 focus:outline-none focus:ring-[#C2DBFE]"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 font-roboto">Number of employees</label>
            <input
              value={employees}
              onChange={(e) => setEmployees(e.target.value.replace(/[^0-9]/g, ""))}
              inputMode="numeric"
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
              placeholder="0"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold font-roboto text-secondary hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isValid || Boolean(isLoading)}
            onClick={async () => {
              const num = Number(employees) || 0;
              await onSubmit({ name: name.trim(), address: address.trim(), number_of_employees: num });
            }}
            className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] px-4 py-2 text-sm font-semibold font-roboto text-white shadow-[0_2px_4px_rgba(20,119,188,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? "Saving..." : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CompanyCreateModal;
