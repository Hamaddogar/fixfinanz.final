"use client";

import React, { useEffect, useState } from "react";
import api from "@/redux/api/axiosConfig";

interface LegalDocument {
  id: string;
  content: string;
  version: string;
  published_at: string | null;
}

const TermsAndConditions: React.FC = () => {
  const [doc, setDoc] = useState<LegalDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDoc = async () => {
      try {
        const response = await api.get("/legal-documents/latest", {
          params: { type: "terms_and_conditions" },
        });
        setDoc(response.data as LegalDocument);
      } catch (err) {
        console.error("Failed to load terms & conditions", err);
        setError("AGB konnten nicht geladen werden.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDoc();
  }, []);

  if (isLoading) {
    return <p>AGB werden geladen...</p>;
  }

  if (error || !doc) {
    return (
      <p className="text-red-600 text-sm">
        {error || "Kein Dokument gefunden. Bitte öffnen Sie die AGB separat unter /agb."}
      </p>
    );
  }

  return (
    <div className="text-gray-800 text-sm">
      <h2 className="text-xl font-semibold mb-2">Terms and Conditions</h2>
      <p className="text-xs text-gray-500 mb-3">
        Version {doc.version}
        {doc.published_at && (
          <>
            {" - (Stand: "}
            {new Date(doc.published_at).toLocaleDateString()}
            {")"}
          </>
        )}
      </p>
      <div
        className="prose max-w-none text-sm"
        dangerouslySetInnerHTML={{ __html: doc.content }}
      />
    </div>
  );
};

export default TermsAndConditions;
