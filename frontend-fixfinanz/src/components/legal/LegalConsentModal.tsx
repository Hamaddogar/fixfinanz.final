"use client";

import React, { useState } from "react";

type LegalDocumentType =
  | "terms_and_conditions"
  | "privacy_policy"
  | "data_processing_agreement";

interface LatestDocInfo {
  id?: string;
  version?: string;
}

interface LegalConsentModalProps {
  requiredTypes: LegalDocumentType[];
  latestDocs?: Partial<Record<LegalDocumentType, LatestDocInfo>>;
  onConfirm: () => Promise<void> | void;
  onReject?: () => void;
}

const LABELS: Record<LegalDocumentType, { title: string; link: string }> = {
  terms_and_conditions: {
    title: "Allgemeine Geschäftsbedingungen (AGB)",
    link: "/agb",
  },
  privacy_policy: {
    title: "Datenschutzerklärung",
    link: "/datenschutz",
  },
  data_processing_agreement: {
    title: "Auftragsverarbeitungsvertrag (AV-Vertrag)",
    link: "/av-vertrag",
  },
};

const LegalConsentModal: React.FC<LegalConsentModalProps> = ({
  requiredTypes,
  latestDocs,
  onConfirm,
  onReject,
}) => {
  const [accepted, setAccepted] = useState<Record<LegalDocumentType, boolean>>(
    () => {
      const initial: Partial<Record<LegalDocumentType, boolean>> = {};
      requiredTypes.forEach((t) => {
        initial[t] = false;
      });
      return initial as Record<LegalDocumentType, boolean>;
    }
  );
  const [submitting, setSubmitting] = useState(false);

  const allChecked = requiredTypes.every((t) => accepted[t]);

  const singleType = requiredTypes.length === 1 ? requiredTypes[0] : null;

  const description = singleType
    ? (() => {
        const info = LABELS[singleType];
        const version = latestDocs?.[singleType]?.version;
        if (version) {
          return `${info.title} wurde aktualisiert. Bitte akzeptieren Sie die neue Version (Version ${version}), um FixFinanz weiter nutzen zu können.`;
        }
        return `${info.title} wurde aktualisiert. Bitte akzeptieren Sie die neue Version, um FixFinanz weiter nutzen zu können.`;
      })()
    : "Bitte bestätige kurz die folgenden rechtlichen Rahmenbedingungen, um FixFinanz nutzen zu können.";

  const handleToggle = (type: LegalDocumentType) => {
    setAccepted((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handleSubmit = async () => {
    if (!allChecked || submitting) return;
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60">
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full overflow-hidden">
        {/* Header */}
        <div className="bg-[#03254c] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Nutzungsbedingungen &amp; Datenschutz
            </h2>
            <p className="text-xs text-slate-200 mt-1">
              Bitte bestätige kurz die rechtlichen Rahmenbedingungen, um FixFinanz nutzen zu können.
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow-400 text-[#03254c] font-extrabold text-xl">
            !
          </div>
        </div>

        <div className="px-6 py-6 bg-[#f5f6fa]">
          <p className="text-sm text-slate-700 mb-4 leading-relaxed">{description}</p>

          <div className="space-y-4 mb-6">
            {requiredTypes.map((type) => {
              const info = LABELS[type];
              const version = latestDocs?.[type]?.version;
              return (
                <label
                  key={type}
                  className="flex items-start gap-3 text-sm text-slate-800"
                >
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    checked={!!accepted[type]}
                    onChange={() => handleToggle(type)}
                  />
                  <span className="leading-relaxed">
                    Ich habe die{" "}
                    <a
                      href={info.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 underline font-medium"
                    >
                      {info.title}
                    </a>
                    {version && ` (Version ${version})`} vollständig gelesen und
                    stimme den Bedingungen zu.
                  </span>
                </label>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!allChecked || submitting}
            className={`w-full py-2.5 px-4 rounded-md text-sm font-semibold text-white text-center transition-colors ${
              allChecked && !submitting
                ? "bg-[#28a745] hover:bg-[#218838]"
                : "bg-gray-300 text-gray-500 cursor-not-allowed"
            }`}
          >
            {submitting ? "Wird gespeichert..." : "Zustimmen und weiter"}
          </button>

          {onReject && (
            <>
              <div className="my-4 border-t border-gray-300"></div>
              <button
                type="button"
                className="w-full text-center text-xs sm:text-sm font-medium bg-[#f5f6fa] text-gray-600 hover:bg-gray-200 hover:text-gray-800 transition-colors py-2 px-4 rounded-md"
                onClick={onReject}
              >
                Ich stimme nicht zu und will umgehend abgemeldet werden (Logout)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LegalConsentModal;