/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import api from "@/redux/api/axiosConfig";

const CompleteRegistrationForm = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [token, setToken] = useState("");
  const [tokenValid, setTokenValid] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    // Get token from URL params
    let tokenParam = searchParams.get("token");
    
    if (!tokenParam) {
      // Fallback: try to extract from URL directly (for Gmail wrapping)
      const fullUrl = window.location.href;
      const decodedUrl = decodeURIComponent(fullUrl);
      const tokenMatch = decodedUrl.match(/(?:token=?)([a-f0-9]{32,}|[a-f0-9-]{36,})/i);
      
      if (tokenMatch && tokenMatch[1]) {
        tokenParam = tokenMatch[1].split('&')[0].split('?')[0].split('%').join('');
      }
    }
    
    if (!tokenParam) {
      toast.error("Invalid or missing invitation token. Please contact support.");
      setTimeout(() => router.push("/login"), 3000);
      return;
    }

    setToken(tokenParam);
    setTokenValid(true);
    setIsLoading(false);
  }, [searchParams, router]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!password || !confirmPassword) {
      toast.error("Please fill in all fields");
      return;
    }

    if (password.length < 8) {
      toast.error("Passwort muss mindestens 8 Zeichen lang sein");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwörter stimmen nicht überein");
      return;
    }

    if (!acceptTerms) {
      toast.error("Bitte akzeptieren Sie die Allgemeinen Geschäftsbedingungen");
      return;
    }

    if (!acceptPrivacy) {
      toast.error("Bitte akzeptieren Sie die Datenschutzerklärung");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await api.post("/auth/complete-registration", {
        token,
        password,
        accept_terms: acceptTerms,
        accept_privacy_policy: acceptPrivacy,
      });

      if (response.data) {
        toast.success("Registrierung erfolgreich abgeschlossen! Bitte melden Sie sich an.");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Registrierung konnte nicht abgeschlossen werden";
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!tokenValid) {
    return (
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Ungültiges Token
          </h2>
          <p className="text-gray-600">
            Dieser Einladungslink ist ungültig oder abgelaufen.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Registrierung abschließen
        </h2>
        <p className="text-gray-600">
          Willkommen bei FixFinanz! Bitte legen Sie Ihr Passwort fest, um die Registrierung abzuschließen.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Passwort
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            minLength={8}
            autoComplete="new-password"
          />
          <p className="mt-1 text-sm text-gray-500">
            Muss mindestens 8 Zeichen lang sein
          </p>
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Passwort bestätigen
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>

        <div className="space-y-3">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-1"
              required
            />
            <span className="text-sm text-gray-700">
              Ich akzeptiere die{" "}
              <Link
                href="/agb"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline hover:text-blue-800"
              >
                Allgemeinen Geschäftsbedingungen
              </Link>{" "}
              <span className="text-red-500">*</span>
            </span>
          </label>

          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              className="mt-1"
              required
            />
            <span className="text-sm text-gray-700">
              Ich habe die{" "}
              <Link
                href="/datenschutz"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline hover:text-blue-800"
              >
                Datenschutzerklärung
              </Link>{" "}
              gelesen und akzeptiere sie <span className="text-red-500">*</span>
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full py-3 px-4 rounded-md text-white font-medium transition-colors ${
            isSubmitting
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {isSubmitting ? (
            <span className="flex items-center justify-center">
              <svg
                className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Registrierung wird abgeschlossen...
            </span>
          ) : (
            "Registrierung abschließen"
          )}
        </button>
      </form>

      <ToastContainer position="top-right" />
    </div>
  );
};

export default CompleteRegistrationForm;

