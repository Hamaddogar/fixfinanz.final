import React, { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";
import { FaFilePdf, FaEye, FaTimes } from "react-icons/fa";
import {
  type LegalDocumentType,
  type LegalDocumentVersion,
  fetchLegalDocumentsByType,
} from "@/redux/slices/legalDocumentsSlice";

interface UserConsent {
  id: string;
  user_id: string;
  legal_document_id: string;
  document_type: LegalDocumentType;
  version: string;
  accepted_at: string;
}

const documentTypeLabels: Record<LegalDocumentType, string> = {
  terms_and_conditions: "Allgemeine Geschäftsbedingungen",
  privacy_policy: "Datenschutzerklärung",
  data_processing_agreement: "Auftragsverarbeitungsvertrag",
};

const AdvisorLegalConsentsView = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { byType, isLoading: isLegalLoading } = useSelector(
    (state: RootState) => state.legalDocuments,
  );

  const [consents, setConsents] = useState<UserConsent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingConsentId, setDownloadingConsentId] = useState<string | null>(
    null,
  );
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedConsent, setSelectedConsent] = useState<UserConsent | null>(null);

  // Load active legal document versions so we can compare the user's accepted
  // version vs the currently active version.
  useEffect(() => {
    dispatch(fetchLegalDocumentsByType("terms_and_conditions"));
    dispatch(fetchLegalDocumentsByType("privacy_policy"));
    dispatch(fetchLegalDocumentsByType("data_processing_agreement"));
  }, [dispatch]);

  useEffect(() => {
    const loadConsents = async () => {
      if (!user?.id) return;
      try {
        setIsLoading(true);
        setError(null);
        const response = await api.get("/legal-documents/consents/me");
        setConsents(response.data as UserConsent[]);
      } catch (err) {
        console.error("Failed to load advisor legal consents", err);
        setError("Rechtsdaten konnten nicht geladen werden.");
      } finally {
        setIsLoading(false);
      }
    };

    loadConsents();
  }, [user?.id]);

  const getLatestConsentForType = (
    type: LegalDocumentType,
  ): UserConsent | undefined => {
    const consentsForType = consents.filter((c) => c.document_type === type);
    if (!consentsForType.length) return undefined;
    return consentsForType
      .slice()
      .sort(
        (a, b) =>
          new Date(b.accepted_at).getTime() -
          new Date(a.accepted_at).getTime(),
      )[0];
  };

  const handleDownloadConsentPdf = async (consent: UserConsent) => {
    try {
      setDownloadingConsentId(consent.id);
      const response = await api.get(
        `/legal-documents/consents/${consent.id}/pdf`,
        { responseType: "blob" },
      );
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `legal-consent-${consent.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to download consent PDF", err);
      toast.error("PDF konnte nicht heruntergeladen werden.");
    } finally {
      setDownloadingConsentId(null);
    }
  };

  const handlePreviewConsent = (consent: UserConsent) => {
    setSelectedConsent(consent);
    setIsPreviewOpen(true);
  };

  const rows: { type: LegalDocumentType; label: string }[] = [
    { type: "terms_and_conditions", label: documentTypeLabels.terms_and_conditions },
    { type: "privacy_policy", label: documentTypeLabels.privacy_policy },
    {
      type: "data_processing_agreement",
      label: documentTypeLabels.data_processing_agreement,
    },
  ];

  // When a consent is selected for preview, load the corresponding legal document versions
  useEffect(() => {
    if (!selectedConsent) return;
    dispatch(fetchLegalDocumentsByType(selectedConsent.document_type));
  }, [dispatch, selectedConsent?.document_type]);

  const activeVersionByType = useMemo(() => {
    const types: LegalDocumentType[] = [
      "terms_and_conditions",
      "privacy_policy",
      "data_processing_agreement",
    ];

    const result = {} as Record<LegalDocumentType, string | null>;
    types.forEach((type) => {
      const versions = byType[type] || [];
      const active = versions.find((v) => v?.is_active === true);
      result[type] = active?.version ?? null;
    });

    return result;
  }, [byType]);

  const previewVersion: LegalDocumentVersion | null = useMemo(() => {
    if (!selectedConsent) return null;
    const versionsForType = byType[selectedConsent.document_type] || [];
    return (
      versionsForType.find(
        (v) => v.version === selectedConsent.version,
      ) || null
    );
  }, [byType, selectedConsent]);

  const previewHtml = useMemo(() => {
    if (!previewVersion || !previewVersion.content) return "";
    return previewVersion.content;
  }, [previewVersion]);

  return (
    <div className="max-w-3xl mx-auto p-4 bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            Rechtliches – Meine Rechtstexte
          </h1>
          <p className="mt-1 text-xs text-gray-600 max-w-2xl">
            Übersicht über deine wichtigsten rechtlichen Dokumente (AGB,
            Datenschutzerklärung und Auftragsverarbeitungsvertrag) mit Status,
            Version und Zeitpunkt der Zustimmung.
          </p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-600">Rechtsdaten werden geladen...</p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-1">
            {rows.map(({ type, label }) => {
              const latestConsent = getLatestConsentForType(type);
              const activeVersion = activeVersionByType[type];

              const acceptedLatest = activeVersion
                ? consents.some(
                    (c) => c.document_type === type && c.version === activeVersion,
                  )
                : Boolean(latestConsent);

              return (
                <div
                  key={type}
                  className="flex flex-col justify-between rounded-lg border border-gray-200 bg-white shadow-sm px-3 py-2"
                >
                  <div>
                    <h2 className="text-[13px] font-semibold text-gray-900 mb-1.5">
                      {label}
                    </h2>

                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-500">Status</span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border"
                        style={{
                          backgroundColor: acceptedLatest ? "#ecfdf3" : "#fef2f2",
                          borderColor: acceptedLatest ? "#22c55e" : "#f97373",
                          color: acceptedLatest ? "#15803d" : "#b91c1c",
                        }}
                      >
                        <span
                          className={`inline-block w-1.5 h-1.5 rounded-full ${
                            acceptedLatest ? "bg-green-500" : "bg-red-500"
                          }`}
                        />
                        {acceptedLatest ? "Akzeptiert" : "Nicht akzeptiert"}
                      </span>
                    </div>

                    <dl className="space-y-0.5 text-[11px] text-gray-600">
                      <div className="flex justify-between">
                        <dt className="text-gray-500">Aktive Version</dt>
                        <dd className="font-medium">
                          {activeVersion || "-"}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500">Akzeptierte Version</dt>
                        <dd className="font-medium">
                          {latestConsent ? latestConsent.version : "-"}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-gray-500">Akzeptiert am</dt>
                        <dd className="font-medium text-right">
                          {latestConsent
                            ? new Date(latestConsent.accepted_at).toLocaleString()
                            : "-"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-1.5">
                    <span className="text-[11px] text-gray-400">
                      {/*Dokument-Typ: <span className="font-mono">{type}</span>*/}
                    </span>
                    {latestConsent ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePreviewConsent(latestConsent)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700"
                        >
                          <FaEye className="w-3 h-3" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadConsentPdf(latestConsent)}
                          disabled={downloadingConsentId === latestConsent.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded text-white ${
                            downloadingConsentId === latestConsent.id
                              ? "bg-blue-400 cursor-wait"
                              : "bg-blue-600 hover:bg-blue-700"
                          }`}
                        >
                          <FaFilePdf className="w-3 h-3" />
                          {downloadingConsentId === latestConsent.id
                            ? "Downloading..."
                            : "Download"}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400">
                        Noch keine Zustimmung vorhanden.
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Preview modal for consents – render HTML like agency legal preview */}
          {isPreviewOpen && selectedConsent && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
              <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[80vh] overflow-auto p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Vorschau – {documentTypeLabels[selectedConsent.document_type]}
                  </h2>
                  <button
                    type="button"
                    title="Close preview"
                    className="text-gray-500 hover:text-gray-800 bg-transparent p-1"
                    onClick={() => {
                      setIsPreviewOpen(false);
                      setSelectedConsent(null);
                    }}
                  >
                    <FaTimes className="w-4 h-4" />
                  </button>
                </div>
                {isLegalLoading && !previewVersion ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs text-gray-600">Rechtstext wird geladen...</p>
                  </div>
                ) : previewVersion && previewHtml ? (
                  <div
                    className="prose max-w-none text-sm"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                ) : (
                  <p className="text-xs text-gray-500">
                    Kein Vorschau-Inhalt verfügbar.
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
export default AdvisorLegalConsentsView;
