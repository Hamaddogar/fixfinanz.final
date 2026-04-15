import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";
import { FaFilePdf, FaEye } from "react-icons/fa";

export type LegalDocumentType =
  | "terms_and_conditions"
  | "privacy_policy"
  | "data_processing_agreement";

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

const AVVertagView = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const [consents, setConsents] = useState<UserConsent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingConsentId, setDownloadingConsentId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const loadConsents = async () => {
      if (!user?.id) return;
      try {
        setIsLoading(true);
        setError(null);
        const response = await api.get(`/legal-documents/consents/user/${user.id}`);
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

  const handlePreviewConsentPdf = async (consent: UserConsent) => {
    try {
      // Fetch the PDF as a blob so we can always open it in a new tab regardless of base URL config
      const response = await api.get(
        `/legal-documents/consents/${consent.id}/pdf`,
        { responseType: "blob" },
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);

      const newWindow = window.open(url, "_blank");
      if (!newWindow) {
        toast.error(
          "Popup-Blocker aktiv: Bitte erlaube Popups für diese Seite, um die Vorschau zu sehen.",
        );
      }

      // Revoke the URL after a short delay to avoid memory leaks but keep preview working
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 10000);
    } catch (err) {
      console.error("Failed to preview consent PDF", err);
      toast.error("PDF-Vorschau konnte nicht geöffnet werden.");
    }
  };

  const rows: { type: LegalDocumentType; label: string }[] = [
    { type: "terms_and_conditions", label: documentTypeLabels.terms_and_conditions },
    { type: "privacy_policy", label: documentTypeLabels.privacy_policy },
    {
      type: "data_processing_agreement",
      label: documentTypeLabels.data_processing_agreement,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            Rechtliches – Meine Rechtstexte
          </h1>
          <p className="mt-1 text-sm text-gray-600 max-w-2xl">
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
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left">Dokument</th>
                <th className="px-4 py-2 text-left">document_type</th>
                <th className="px-4 py-2 text-left">version</th>
                <th className="px-4 py-2 text-left">acceptance (Yes/No)</th>
                <th className="px-4 py-2 text-left">accepted_at</th>
                <th className="px-4 py-2 text-left">Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ type, label }) => {
                const latestConsent = getLatestConsentForType(type);
                return (
                  <tr key={type} className="border-t">
                    <td className="px-4 py-2">{label}</td>
                    <td className="px-4 py-2 font-mono text-xs">{type}</td>
                    <td className="px-4 py-2">
                      {latestConsent ? latestConsent.version : "-"}
                    </td>
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border" 
                        style={{
                          backgroundColor: latestConsent ? "#ecfdf3" : "#fef2f2",
                          borderColor: latestConsent ? "#22c55e" : "#f97373",
                          color: latestConsent ? "#15803d" : "#b91c1c",
                        }}
                      >
                        <span
                          className={`inline-block w-1.5 h-1.5 rounded-full ${
                            latestConsent ? "bg-green-500" : "bg-red-500"
                          }`}
                        />
                        {latestConsent ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {latestConsent
                        ? new Date(latestConsent.accepted_at).toLocaleString()
                        : "-"}
                    </td>
                    <td className="px-4 py-2">
                      {latestConsent ? (
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => handlePreviewConsentPdf(latestConsent)}
                            className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded bg-gray-100 hover:bg-gray-200 text-gray-800"
                          >
                            <FaEye className="w-3 h-3" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadConsentPdf(latestConsent)}
                            disabled={downloadingConsentId === latestConsent.id}
                            className={`inline-flex items-center gap-1 px-3 py-1 text-xs rounded text-white ${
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
                        <span className="text-xs text-gray-500">
                          Noch nicht akzeptiert
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AVVertagView;
