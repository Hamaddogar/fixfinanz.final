"use client";

import { useEffect, useState } from "react";
import api from "@/redux/api/axiosConfig";

interface LegalDocument {
  id: string;
  content: string;
  version: string;
  published_at: string | null;
}

export default function AvContractPage() {
  const [doc, setDoc] = useState<LegalDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDoc = async () => {
      try {
        const response = await api.get("/legal-documents/latest", {
          params: { type: "data_processing_agreement" },
        });
        setDoc(response.data as LegalDocument);
      } catch (err) {
        console.error("Failed to load AV contract", err);
        setError("AV-Vertrag konnte nicht geladen werden.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDoc();
  }, []);

  if (isLoading) {
    return (
      <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
        <div className="text-center text-lg">Lädt AV-Vertrag...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
        <div className="text-center text-red-600">
          <p className="text-xl font-semibold mb-2">Fehler beim Laden</p>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!doc || !doc.content) {
    return (
      <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
        <div className="text-center text-gray-600">
          <p className="text-xl">Kein AV-Vertrag verfügbar.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
      <h1 className="text-4xl font-bold text-gray-900 mb-10 text-center">
        Auftragsverarbeitungsvertrag (AV-Vertrag)
      </h1>
      <div
        className="prose prose-lg max-w-none [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mb-4 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mb-3 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mb-2 [&_p]:mb-4 [&_ul]:mb-4 [&_li]:mb-2"
        dangerouslySetInnerHTML={{ __html: doc.content }}
      />
      {doc.published_at && (
        <p className="text-sm text-gray-500 mt-8 text-center border-t pt-4">
          Version {doc.version} - Veröffentlicht am:{" "}
          {new Date(doc.published_at).toLocaleDateString("de-DE")}
        </p>
      )}
    </div>
  );
}
