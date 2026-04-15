"use client";
import React from "react";
import SearchableDropdown from "@/components/dashboard-sections/Dropdown";
import SimpleAddressAutocomplete from "@/components/google-map/AddressAutocomplete";
import SubmitButton from "@/components/manage-profile/SubmitButton";

interface BusinessFormData {
  company_name: string;
  address: string;
  address2: string;
  state: string;
  city: string;
  postal_code: string;
  phone: string;
  website: string;
  broker: boolean;
  country: string;
  imprint_url: string;
  privacy_policy_url: string;
}

interface CompanyTabProps {
  formData: BusinessFormData;
  setFormData: React.Dispatch<React.SetStateAction<BusinessFormData>>;
  hasWebsite: boolean;
  setHasWebsite: (val: boolean) => void;
  isSubmitting: boolean;
  selectedCompanyId: string;
  companyOptions: { value: string; label: string }[];
  onSubmit: (e: React.FormEvent) => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBrokerChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCompanyChange: (id: string) => void;
  onAddressSelected: (data: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
}

const CompanyTab: React.FC<CompanyTabProps> = ({
  formData,
  setFormData,
  hasWebsite,
  setHasWebsite,
  isSubmitting,
  selectedCompanyId,
  companyOptions,
  onSubmit,
  onChange,
  onBrokerChange,
  onCompanyChange,
  onAddressSelected,
}) => (
  <form onSubmit={onSubmit} className="max-w-xl py-4">
    {/* Website toggle */}
    <div className="mb-4">
      <label className="flex items-center space-x-2">
        <input
          type="checkbox"
          checked={hasWebsite}
          onChange={() => setHasWebsite(!hasWebsite)}
          className="w-4 h-4"
        />
        <span className="text-[16px] font-bold text-primary">
          Hast du eine eigene Website?
        </span>
      </label>
    </div>

    {hasWebsite && (
      <>
        <div className="mb-4">
          <label className="block text-[16px] font-bold text-primary mb-1">Website</label>
          <input
            type="text"
            name="website"
            value={formData.website}
            onChange={onChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:outline-[#C2DBFE]"
            placeholder="https://www.meine-website.de"
          />
        </div>
        <div className="mb-4">
          <label className="block text-[16px] font-bold text-primary mb-1">
            Impressum (URL)
          </label>
          <input
            type="text"
            name="imprint_url"
            value={formData.imprint_url}
            onChange={onChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:outline-[#C2DBFE]"
            placeholder="https://www.meine-website.de/impressum"
          />
        </div>
        <div className="mb-4">
          <label className="block text-[16px] font-bold text-primary mb-1">
            Datenschutz (URL)
          </label>
          <input
            type="text"
            name="privacy_policy_url"
            value={formData.privacy_policy_url}
            onChange={onChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:outline-[#C2DBFE]"
            placeholder="https://www.meine-website.de/datenschutz"
          />
        </div>
      </>
    )}

    {/* Impressum notice */}
    <div>
      <h1 className="text-[16px] font-bold text-primary">Impressum:</h1>
      <div className="text-[16px] text-primary pt-1">
        <b className="text-[16px] font-bold text-primary pr-1">Achtung:</b>
        Dein Profil ist nur öffentlich sichtbar wenn du ein gültiges Impressum hinterlegt hast.
        Um die Echtheit unserer User sicher zu stellen, überprüfen wir alle User manuell. Wenn
        du Änderungen am Impressum vornimmst, wird dein Profil erneut überprüft. Bitte gebe
        hier deine aktuelle Geschäftsadresse ein.
      </div>
    </div>

    {/* Company + Broker */}
    <div className="grid grid-cols-2 gap-4 mt-12 xsm:grid-cols-1">
      <div>
        <label
          htmlFor="company_name"
          className="block text-[16px] font-bold text-primary mb-2"
        >
          Unternehmensname
        </label>
        <div className="relative h-[42px]">
          <SearchableDropdown
            label="Company"
            showSearchbar={false}
            options={companyOptions}
            value={selectedCompanyId}
            onChange={onCompanyChange}
            disabled={!!formData.broker}
            placeholder="Firma wählen..."
          />
          {formData.broker && (
            <div className="absolute inset-0 bg-gray-50 bg-opacity-60 rounded-md cursor-not-allowed pointer-events-none" />
          )}
        </div>
      </div>
      <div>
        <label className="block text-[16px] font-bold text-primary mb-2">Makler</label>
        <label
          htmlFor="broker"
          className="flex items-center justify-center space-x-2 h-[42px] px-4 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 transition-colors"
          style={{
            backgroundColor: formData.broker ? "#e8f5e9" : "transparent",
            borderColor: formData.broker ? "#4caf50" : "#d1d5db",
            height: "49px",
          }}
        >
          <input
            type="checkbox"
            id="broker"
            name="broker"
            checked={formData.broker}
            onChange={onBrokerChange}
            className="w-5 h-5 cursor-pointer"
          />
          <span className="text-[16px] font-bold text-primary whitespace-nowrap">
            Ich bin Makler
          </span>
        </label>
      </div>
    </div>

    {/* Address fields */}
    <div className="grid grid-cols-2 gap-4 mt-4 xsm:grid-cols-1">
      <div>
        <label
          htmlFor="address"
          className="block text-[16px] text-primary font-bold mb-2"
        >
          Straße, Hausnummer
        </label>
        <SimpleAddressAutocomplete
          value={formData.address}
          onChange={(value) => setFormData((prev) => ({ ...prev, address: value }))}
          onAddressSelected={onAddressSelected}
          placeholder="Adresse eingeben..."
          className="w-full p-2 border rounded-md border-gray-300 focus:ring-1 focus:outline-[#C2DBFE]"
        />
      </div>
      <div>
        <label
          htmlFor="postal_code"
          className="block text-[16px] text-primary font-bold mb-2"
        >
          Postleitzahl
        </label>
        <input
          type="text"
          name="postal_code"
          value={formData.postal_code}
          onChange={onChange}
          className="w-full p-2 border rounded-md border-gray-300 focus:ring-1 focus:outline-[#C2DBFE] bg-gray-50"
          placeholder="Automatisch ausgefüllt"
          readOnly
        />
      </div>
    </div>

    <div className="grid grid-cols-2 gap-4 mt-4 xsm:grid-cols-1">
      <div>
        <label htmlFor="state" className="block text-[16px] text-primary font-bold mb-2">
          Bundesland
        </label>
        <input
          type="text"
          name="state"
          value={formData.state}
          onChange={onChange}
          className="w-full p-2 border rounded-md border-gray-300 focus:ring-1 focus:outline-[#C2DBFE] bg-gray-50"
          placeholder="Automatisch ausgefüllt"
          readOnly
        />
      </div>
      <div>
        <label htmlFor="city" className="block text-[16px] text-primary font-bold mb-2">
          Stadt
        </label>
        <input
          type="text"
          name="city"
          value={formData.city}
          onChange={onChange}
          className="w-full p-2 border rounded-md border-gray-300 focus:ring-1 focus:outline-[#C2DBFE] bg-gray-50"
          placeholder="Automatisch ausgefüllt"
          readOnly
        />
      </div>
    </div>

    <div className="grid grid-cols-2 gap-4 mt-4 xsm:grid-cols-1">
      <div>
        <label htmlFor="phone" className="block text-[16px] text-primary font-bold mb-2">
          Telefonnummer
        </label>
        <input
          type="text"
          name="phone"
          value={formData.phone}
          onChange={onChange}
          className="w-full p-2 border rounded-md border-gray-300 focus:ring-1 focus:outline-[#C2DBFE]"
          placeholder="Telefonnummer eingeben"
        />
      </div>
      <div>{/* spacing */}</div>
    </div>

    <div className="mt-6">
      <SubmitButton isSubmitting={isSubmitting} />
    </div>
  </form>
);

export default CompanyTab;
