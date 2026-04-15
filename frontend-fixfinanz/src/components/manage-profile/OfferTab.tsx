"use client";
import React from "react";
import SearchableDropdown from "@/components/dashboard-sections/Dropdown";
import SubmitButton from "@/components/manage-profile/SubmitButton";

interface OfferFormData {
  about: string;
  service_title: string;
  service_details: string;
  service_category_id: string;
}

interface OfferTabProps {
  offerFormData: OfferFormData;
  selectedCategoryId: string;
  categoryOptions: { value: string; label: string }[];
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCategoryChange: (id: string) => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}

const OfferTab: React.FC<OfferTabProps> = ({
  offerFormData,
  selectedCategoryId,
  categoryOptions,
  isSubmitting,
  onSubmit,
  onCategoryChange,
  onChange,
}) => (
  <div className="w-full max-w-xl">
    <form onSubmit={onSubmit}>
      {/* Service Category */}
      <div className="mb-6">
        <label className="block text-primary font-bold text-[16px] mb-2">
          Servicekategorie:
        </label>
        <SearchableDropdown
          label="Title"
          options={categoryOptions}
          value={selectedCategoryId}
          onChange={onCategoryChange}
          placeholder="Select category"
        />
      </div>

      {/* About Me */}
      <div className="mb-6">
        <div className="mb-2">
          <label className="block text-primary font-bold text-[16px] mb-2">Über mich:</label>
          <p className="text-[16px] text-primary">
            Über mich: Beschreibe dich und deinen Werdegang hier. Wir empfehlen dir aus der 3.
            Perspektive zu schreiben. (Singular)
          </p>
        </div>
        <div className="mb-6 text-[16px] text-[#6C757D]">
          &#34;Er / Sie ist seit (Anzahl) Jahren/Jahrzehnten erfolgreich selbstständig tätig und
          verfügt über umfassende Kenntnisse in (Fachgebiet). Er/Sie ist bekannt für seine/ihre
          (positive Eigenschaft) und hat sich einen guten Ruf in der Branche erarbeitet.&#34;
        </div>
        <textarea
          name="about"
          value={offerFormData.about}
          onChange={onChange}
          rows={4}
          className="w-full border border-gray-300 rounded p-2 focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
        />
      </div>

      {/* Offer sentence */}
      <div className="mb-6">
        <div className="mb-2">
          <label className="block text-primary font-bold text-[16px] mb-2">
            Dein Angebotssatz:
          </label>
          <p className="text-[16px] text-primary">
            Beschreibe dein Angebot in einem kurzen Satz.
          </p>
        </div>
        <input
          type="text"
          name="service_title"
          value={offerFormData.service_title}
          onChange={onChange}
          placeholder="z.B. Ich helfe dir bei der Erstellung eines soliden Finanzplans."
          className="w-full border border-gray-300 rounded p-2 focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
        />
      </div>

      {/* Offer description */}
      <div className="mb-6">
        <div className="mb-2">
          <label className="block text-primary font-bold text-[16px] mb-2">
            Angebotsbeschreibung:
          </label>
          <p className="text-[16px] text-primary">
            Hier kannst du dein Angebot im Detail erklären.
          </p>
        </div>
        <textarea
          name="service_details"
          value={offerFormData.service_details}
          onChange={onChange}
          rows={5}
          className="w-full border border-gray-300 rounded p-2 focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
        />
      </div>

      <div className="mt-6">
        <SubmitButton isSubmitting={isSubmitting} />
      </div>
    </form>
  </div>
);

export default OfferTab;
