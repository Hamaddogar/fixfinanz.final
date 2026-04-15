"use client";

import { useEffect, useState } from "react";
import api from "@/redux/api/axiosConfig";

interface LegalDocument {
  id: string;
  content: string;
  version: string;
  published_at: string | null;
}

export default function DataProtection() {
  const [doc, setDoc] = useState<LegalDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDoc = async () => {
      try {
        console.log("Fetching privacy policy from API...");
        const response = await api.get("/legal-documents/latest", {
          params: { type: "privacy_policy" },
        });
        console.log("Privacy policy response:", response.data);
        
        if (response.data && response.data.content) {
          setDoc(response.data as LegalDocument);
          console.log("Privacy policy loaded successfully");
        } else {
          console.warn("No content in privacy policy response");
          setError("Keine Inhalte verfügbar.");
        }
      } catch (err: any) {
        console.error("Failed to load privacy policy:", err);
        console.error("Error details:", err.response?.data || err.message);
        setError("Datenschutzerklärung konnte nicht geladen werden.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDoc();
  }, []);

  if (isLoading) {
    return (
      <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
        <div className="text-center text-lg">Lädt Datenschutzerklärung...</div>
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
          <p className="text-xl">Keine Datenschutzerklärung verfügbar.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-40 pb-32 px-4 max-w-4xl mx-auto">
      <h1 className="text-4xl font-bold text-gray-900 mb-10 text-center">
        Datenschutzerklärung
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
