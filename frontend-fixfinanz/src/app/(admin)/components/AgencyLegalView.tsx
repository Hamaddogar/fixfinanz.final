import React, { useState, useRef, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Editor } from "primereact/editor";
import "primereact/resources/themes/lara-light-indigo/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";
import { RootState, AppDispatch } from "@/redux/store";
import { toast } from "react-toastify";
import {
  LegalDocumentType,
  LegalDocumentVersion,
  fetchLegalDocumentsByType,
  createLegalDocumentVersion,
  downloadLegalDocumentPdf,
} from "@/redux/slices/legalDocumentsSlice";
import { FaFilePdf, FaEye, FaTimes } from "react-icons/fa";

interface Placeholder {
  key: string;
  label: string;
  description: string;
  example: string;
}

const LEGAL_DOCUMENT_TABS: {
  type: LegalDocumentType;
  label: string;
  description: string;
}[] = [
  {
    type: "terms_and_conditions",
    label: "AGB / Terms & Conditions",
    description: "Allgemeine Geschäftsbedingungen der Plattform.",
  },
  {
    type: "privacy_policy",
    label: "Datenschutz / Privacy Policy",
    description: "Informationen zur Verarbeitung personenbezogener Daten.",
  },
  {
    type: "data_processing_agreement",
    label: "AV-Vertrag / Data Processing Agreement",
    description: "Vertrag über die Verarbeitung von Daten im Auftrag.",
  },
];

const AgencyLegalView = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { byType, isLoading } = useSelector(
    (state: RootState) => state.legalDocuments,
  );

  const [selectedType, setSelectedType] = useState<LegalDocumentType>(
    "terms_and_conditions",
  );

  // Available abbreviation variables for the AV-Vertrag template (still supported for that type)
  const placeholders: Placeholder[] = [
    // Double-brace placeholders used in the AV contract template
    {
      key: "{{advisor_first_name}}",
      label: "advisor_first_name",
      description: "Vorname des Finanzberaters",
      example: "Max",
    },
    {
      key: "{{advisor_last_name}}",
      label: "advisor_last_name",
      description: "Nachname des Finanzberaters",
      example: "Mustermann",
    },
    {
      key: "{{advisor_full_name}}",
      label: "advisor_full_name",
      description: "Voller Name des Finanzberaters",
      example: "Max Mustermann",
    },
    {
      key: "{{advisor_email}}",
      label: "advisor_email",
      description: "E-Mail des Finanzberaters",
      example: "max.mustermann@email.de",
    },
    {
      key: "{{advisor_phone}}",
      label: "advisor_phone",
      description: "Telefonnummer des Finanzberaters",
      example: "+49 123 456789",
    },
    {
      key: "{{advisor_address}}",
      label: "advisor_address",
      description: "Adresse des Finanzberaters",
      example: "Musterstraße 1, 12345 Berlin",
    },
    {
      key: "{{company_name}}",
      label: "company_name",
      description: "Name des Unternehmens",
      example: "Digitale Neukunden GmbH",
    },
    {
      key: "{{company_address}}",
      label: "company_address",
      description: "Adresse des Unternehmens",
      example: "Krönerstraße 44, Leipzig, 04318",
    },
    {
      key: "{{company_ceo}}",
      label: "company_ceo",
      description: "Geschäftsführer des Unternehmens",
      example: "Martin Zenner",
    },
    {
      key: "{{current_date_long}}",
      label: "current_date_long",
      description: "Aktuelles Datum (z. B. 09. November 2025)",
      example: "09. November 2025",
    },
    // Bracket-style placeholders used in older AV contract templates
    {
      key: "[first_name]",
      label: "first_name",
      description: "Vorname des Finanzberaters (ehemalige Syntax)",
      example: "Max",
    },
    {
      key: "[last_name]",
      label: "last_name",
      description: "Nachname des Finanzberaters (ehemalige Syntax)",
      example: "Mustermann",
    },
    {
      key: "[email]",
      label: "email",
      description: "E-Mail des Finanzberaters (ehemalige Syntax)",
      example: "max.mustermann@email.de",
    },
    {
      key: "[number]",
      label: "number",
      description: "Telefonnummer des Finanzberaters (ehemalige Syntax)",
      example: "+49 123 456789",
    },
    {
      key: "[address]",
      label: "address",
      description: "Adresse des Finanzberaters (ehemalige Syntax)",
      example: "Musterstraße 1, 12345 Berlin",
    },
    {
      key: "[company]",
      label: "company",
      description: "Name des Unternehmens (ehemalige Syntax)",
      example: "Digitale Neukunden GmbH",
    },
    {
      key: "[place]",
      label: "place",
      description: "Ort (ehemalige Syntax)",
      example: "04318 Leipzig",
    },
    {
      key: "[date]",
      label: "date",
      description: "Datum (ehemalige Syntax)",
      example: "21.03.2025",
    },
  ];

  const defaultContent = `
    <h1>Neues rechtliches Dokument</h1>
    <p>
      Bitte passen Sie diesen Text an, um Ihre rechtlichen Bedingungen zu definieren.
    </p>
  `;

  const [text, setText] = useState(defaultContent);
  const [lastSavedText, setLastSavedText] = useState<string>(defaultContent);
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<LegalDocumentVersion | null>(
    null,
  );
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const versionsForSelectedType: LegalDocumentVersion[] =
    byType[selectedType] || [];
  const activeVersion = versionsForSelectedType.find((v) => v.is_active) || null;

  // When selected type or versions change, load latest active content into editor
  useEffect(() => {
    if (!versionsForSelectedType.length) {
      // No versions yet: show default template as starting point
      setText(defaultContent);
      setLastSavedText(defaultContent);
      setIsDirty(false);
      return;
    }

    const latest = activeVersion || versionsForSelectedType[0];
    const latestContent =
      latest && typeof latest.content === "string" && latest.content.trim().length > 0
        ? latest.content
        : defaultContent;

    setText(latestContent);
    setLastSavedText(latestContent);
    setIsDirty(false);
  }, [selectedType, versionsForSelectedType.length]);

  // Helper: apply placeholder samples for preview (works for all document types)
  const applyPreviewPlaceholders = (html: string) => {
    let processed = html;

    placeholders.forEach((p) => {
      const escapedKey = p.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escapedKey, "g");
      processed = processed.replace(regex, p.example);
    });

    return processed;
  };

  const previewHtml = useMemo(() => {
    // Always show at least the default content in preview for the currently edited version
    const base = text && text.trim().length > 0 ? text : defaultContent;
    return applyPreviewPlaceholders(base);
  }, [text]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);

  // Load all versions when type changes
  useEffect(() => {
    dispatch(fetchLegalDocumentsByType(selectedType));
  }, [dispatch, selectedType]);

  const insertPlaceholder = (placeholder: string) => {
    if (editorRef.current) {
      const editor = editorRef.current.getQuill();
      const range = editor.getSelection();
      if (range) {
        editor.insertText(range.index, placeholder, {
          color: "#ff0000",
          underline: true,
        });
      }
    }
  };

  // Custom toolbar for the rich-text editor (H1, H2, paragraph, bold, italic, lists)
  const editorHeader = (
    <span className="ql-formats">
      <select className="ql-header" defaultValue="">
        <option value="1">H1</option>
        <option value="2">H2</option>
        <option value="">P</option>
      </select>
      <button className="ql-bold" />
      <button className="ql-italic" />
      <button className="ql-list" value="ordered" />
      <button className="ql-list" value="bullet" />
    </span>
  );

  const handleSaveNewVersion = async () => {
    if (!isDirty) return;
    setIsSaving(true);
    try {
      const created = await dispatch(
        createLegalDocumentVersion({
          type: selectedType,
          content: text,
        }),
      ).unwrap();

      setLastSavedText(created.content || "");
      setIsDirty(false);
      toast.success("Neue Version des Rechtstextes wurde gespeichert.");
    } catch (error) {
      console.error("Failed to create legal document version:", error);
      toast.error(
        "Fehler beim Speichern des Rechtstextes. Bitte erneut versuchen.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreviewVersion = (version: LegalDocumentVersion) => {
    setPreviewVersion(version);
    setIsPreviewModalOpen(true);
  };

  const handleDownloadPdf = async (id: string) => {
    setDownloadingPdfId(id);
    try {
      const url = await dispatch(downloadLegalDocumentPdf(id)).unwrap();
      if (url && typeof url === "string") {
        // Preferred path: trigger a file download without leaving the current page
        const link = document.createElement("a");
        link.href = url;
        link.download = `legal-document-${id}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        throw new Error("Kein gültiger PDF-Link zurückgegeben");
      }
    } catch (error) {
      console.error("Failed to download legal document PDF:", error);
      toast.error(
        "PDF konnte nicht direkt heruntergeladen werden – wir öffnen den Download in einem neuen Tab.",
      );

      // Robust fallback: open API endpoint directly in a new tab
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || "";
        const directUrl = base
          ? `${base.replace(/\/$/, "")}/legal-documents/${id}/pdf`
          : `/legal-documents/${id}/pdf`;
        window.open(directUrl, "_blank");
      } catch (fallbackError) {
        console.error("Fallback PDF download also failed:", fallbackError);
      }
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const selectedTabMeta = LEGAL_DOCUMENT_TABS.find(
    (t) => t.type === selectedType,
  );

  const olderVersions = versionsForSelectedType.filter((v) => !v.is_active);

  const previewVersionHtml = useMemo(() => {
    if (!previewVersion) return "";
    const base =
      previewVersion.content && previewVersion.content.trim().length > 0
        ? previewVersion.content
        : defaultContent;
    return applyPreviewPlaceholders(base);
  }, [previewVersion]);

  return (
    <div className="max-w-7xl mx-auto p-4">
      <h1 className="text-xl font-semibold mb-6">
        Rechtliches – Rechtstexte verwalten
      </h1>

      <div className="flex gap-6">
        {/* LEFT: Document types */}
        <aside className="w-64 flex-shrink-0 border rounded-md bg-gray-50">
          <h2 className="text-md font-semibold px-4 py-3 border-b">
            Dokument-Typen
          </h2>
          <ul className="divide-y">
            {LEGAL_DOCUMENT_TABS.map((tab) => (
              <li key={tab.type}>
                <button
                  type="button"
                  onClick={() => setSelectedType(tab.type)}
                  className={`w-full text-left px-4 py-3 text-sm ${
                    selectedType === tab.type
                      ? "bg-[#002D51] text-white"
                      : "bg-transparent text-gray-800 hover:bg-gray-100"
                  }`}
                >
                  <div className="flex flex-col items-start">
                    <span className="font-medium text-sm mb-1">
                      {tab.label}
                    </span>
                    <span className="text-xs opacity-80">
                      {tab.description}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* RIGHT: Editor + versions */}
        <section className="flex-1 space-y-4">
          {/* Header with current type + editor/preview toggle */}
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-medium mb-1">
                {selectedTabMeta?.label || "Rechtstext"}
              </h2>
              <p className="text-xs text-gray-600">
                Bearbeiten Sie hier die aktuell aktive Version dieses Rechtstextes.
              </p>
              {activeVersion && (
                <p className="text-xs text-gray-500 mt-1">
                  Aktive Version: <strong>{activeVersion.version}</strong>{" "}
                  {activeVersion.published_at && (
                    <>
                      (veröffentlicht am{" "}
                      {new Date(activeVersion.published_at).toLocaleString()}
                      )
                    </>
                  )}
                </p>
              )}
              {isDirty && (
                <p className="text-xs text-orange-600 mt-2">
                  Änderungen wurden vorgenommen. Bitte speichern Sie, um eine neue
                  Version anzulegen.
                </p>
              )}
            </div>

            <div className="flex-shrink-0 flex gap-2">
              <button
                type="button"
                onClick={() => setIsPreviewMode(false)}
                className={`px-4 py-2 rounded text-sm font-medium border ${
                  !isPreviewMode
                    ? "bg-[#002D51] text-white border-[#002D51]"
                    : "bg-white text-[#002D51] border-gray-300"
                }`}
              >
                Editor-Modus
              </button>
              <button
                type="button"
                onClick={() => setIsPreviewMode(true)}
                className={`px-4 py-2 rounded text-sm font-medium border ${
                  isPreviewMode
                    ? "bg-[#002D51] text-white border-[#002D51]"
                    : "bg-white text-[#002D51] border-gray-300"
                }`}
              >
                Vorschau-Modus
              </button>
            </div>
          </div>

          {/* Placeholder legend – available for all document types */}
          <div className="mb-2">
            <h3 className="text-sm font-medium mb-1">Abkürzungs-Variablen</h3>
            <p className="text-xs text-gray-600 mb-2">
              Klicken Sie auf eine Variable, um sie an der aktuellen Cursor-Position
              in den Rechtstext einzufügen.
            </p>
            <div className="flex flex-wrap gap-2 mb-3">
              {placeholders.map((placeholder) => (
                <button
                  key={placeholder.key}
                  type="button"
                  onClick={() => insertPlaceholder(placeholder.key)}
                  className="bg-[#002D51] hover:bg-[#004272] text-white px-2 py-1 text-xs font-bold rounded"
                >
                  {placeholder.key}
                </button>
              ))}
            </div>
          </div>

          {/* Editor / Preview */}
          {!isPreviewMode ? (
            <div className="border border-gray-300 rounded-md">
              <Editor
                ref={editorRef}
                headerTemplate={editorHeader}
                value={text && text.trim().length > 0 ? text : defaultContent}
                onTextChange={(e) => {
                  const next = e.htmlValue || "";
                  setText(next);
                  // Mark as dirty on any manual change; reset only on load/save
                  if (!isDirty) {
                    setIsDirty(true);
                  }
                }}
                style={{ height: "400px" }}
              />
            </div>
          ) : (
            <div className="border border-gray-300 rounded-md bg-gray-50 p-4 max-h-[500px] overflow-auto">
              <h2 className="text-base font-semibold mb-2">Vorschau</h2>
              <div
                className="prose max-w-none text-sm"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          )}

          {/* Save button */}
          <div className="flex justify-end mt-4">
            <button
              className="bg-[#002D51] text-white py-2 px-8 rounded disabled:opacity-50"
              onClick={handleSaveNewVersion}
              disabled={isSaving || isLoading || !isDirty}
            >
              {isSaving ? "Speichern..." : "Neue Version speichern"}
            </button>
          </div>

          {/* Versions tables: current + old versions */}
          <div className="border border-gray-200 rounded-md mt-6">
            <div className="px-4 py-3 border-b flex justify-between items-center">
              <h2 className="text-md font-semibold">
                Versionen – {selectedTabMeta?.label}
              </h2>
            </div>
            <div className="p-4 space-y-6">
              {/* Current active version */}
              <div>
                <h3 className="text-sm font-semibold mb-2">Aktueller Vertrag</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left">Version</th>
                        <th className="px-4 py-2 text-left">Veröffentlicht am</th>
                        <th className="px-4 py-2 text-left">Status</th>
                        <th className="px-4 py-2 text-left">Aktionen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!activeVersion ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-4 text-center text-gray-500"
                          >
                            Noch kein aktiver Vertrag für diesen Dokument-Typ
                            vorhanden.
                          </td>
                        </tr>
                      ) : (
                        <tr className="border-t bg-green-50">
                          <td className="px-4 py-2 font-semibold">
                            {activeVersion.version}
                          </td>
                          <td className="px-4 py-2">
                            {activeVersion.published_at
                              ? new Date(activeVersion.published_at).toLocaleString()
                              : "-"}
                          </td>
                          <td className="px-4 py-2">
                            <span className="text-green-700 font-semibold">
                              Aktiv
                            </span>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                title="Preview"
                                className="text-blue-600 hover:text-blue-800 bg-transparent p-1"
                                onClick={() => handlePreviewVersion(activeVersion)}
                              >
                                <FaEye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Download PDF"
                                className="text-red-600 hover:text-red-800 bg-transparent p-1 disabled:opacity-50"
                                onClick={() => handleDownloadPdf(activeVersion.id)}
                                disabled={downloadingPdfId === activeVersion.id}
                              >
                                {downloadingPdfId === activeVersion.id ? (
                                  <span className="inline-block w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <FaFilePdf className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Old versions */}
              <div>
                <h3 className="text-sm font-semibold mb-2">Alte Versionen</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left">Version</th>
                        <th className="px-4 py-2 text-left">Veröffentlicht am</th>
                        <th className="px-4 py-2 text-left">Status</th>
                        <th className="px-4 py-2 text-left">Aktionen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {olderVersions.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-4 text-center text-gray-500"
                          >
                            Noch keine älteren Versionen vorhanden.
                          </td>
                        </tr>
                      ) : (
                        olderVersions.map((v) => (
                          <tr key={v.id} className="border-t">
                            <td className="px-4 py-2">{v.version}</td>
                            <td className="px-4 py-2">
                              {v.published_at
                                ? new Date(v.published_at).toLocaleString()
                                : "-"}
                            </td>
                            <td className="px-4 py-2 text-gray-500">Inaktiv</td>
                            <td className="px-4 py-2">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  title="Preview"
                                  className="text-blue-600 hover:text-blue-800 bg-transparent p-1"
                                  onClick={() => handlePreviewVersion(v)}
                                >
                                  <FaEye className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Download PDF"
                                  className="text-red-600 hover:text-red-800 bg-transparent p-1 disabled:opacity-50"
                                  onClick={() => handleDownloadPdf(v.id)}
                                  disabled={downloadingPdfId === v.id}
                                >
                                  {downloadingPdfId === v.id ? (
                                    <span className="inline-block w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <FaFilePdf className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Preview modal for historical versions */}
      {isPreviewModalOpen && previewVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[80vh] overflow-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">
                Vorschau – Version {previewVersion.version}
              </h2>
              <button
                type="button"
                title="Close preview"
                className="text-gray-500 hover:text-gray-800 bg-transparent p-1"
                onClick={() => setIsPreviewModalOpen(false)}
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>
            <div
              className="prose max-w-none text-sm"
              dangerouslySetInnerHTML={{ __html: previewVersionHtml }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AgencyLegalView;
