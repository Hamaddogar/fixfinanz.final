/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useState, useEffect } from "react";
import { FcGoogle } from "react-icons/fc";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { stripGoogleTranslation } from "@/lib/utils";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass the caller's current google status so step 1 can reflect an already-connected account */
  googleStatus: any;
  /** Called after a successful review import so the parent can refresh its data */
  onSuccess?: () => void;
  /** Called when the modal is closed (success or manual close) */
  onClose?: () => void;
}

const STEPS = [
  { n: 1, label: "Google Account" },
  { n: 2, label: "Standort" },
  { n: 3, label: "Bewertungen" },
] as const;

type StepN = (typeof STEPS)[number]["n"];
type StepResult = "completed" | "skipped" | "failed" | null;

const GoogleReviewsConnectModal: React.FC<Props> = ({
  open,
  onOpenChange,
  googleStatus: externalGoogleStatus,
  onSuccess,
  onClose,
}) => {
  const [step, setStep] = useState<number>(1);
  const [stepStatus, setStepStatus] = useState<Record<number, boolean>>({ 1: false, 2: false, 3: false });
  const [stepResult, setStepResult] = useState<Record<number, StepResult>>({ 1: null, 2: null, 3: null });
  const [internalStatus, setInternalStatus] = useState<any>(externalGoogleStatus);

  // GMB state
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [gmbLocations, setGmbLocations] = useState<any[]>([]);
  const [gmbLocationsLoading, setGmbLocationsLoading] = useState(false);
  const [gmbLocationsFetched, setGmbLocationsFetched] = useState(false);
  const [gmbLinkingName, setGmbLinkingName] = useState<string | null>(null);
  const [gmbAccountName, setGmbAccountName] = useState<string>("");
  const [gmbLinkedLocation, setGmbLinkedLocation] = useState<any>(null);
  const [gmbReviewPreview, setGmbReviewPreview] = useState<any[]>([]);
  const [gmbImportedTotal, setGmbImportedTotal] = useState<number>(0);
  const [gmbImporting, setGmbImporting] = useState(false);
  const [gmbImportProgress, setGmbImportProgress] = useState(0);
  const [gmbImportError, setGmbImportError] = useState<string | null>(null);

  // Reset step to 1 when the modal closes so the next open starts fresh
  // (at which point the auto-advance effect will skip completed steps again).
  useEffect(() => {
    if (!open) {
      setStep(1);
      setStepStatus({ 1: false, 2: false, 3: false });
      setStepResult({ 1: null, 2: null, 3: null });
    }
  }, [open]);

  // Sync external status changes (e.g. when parent refreshes after OAuth return)
  useEffect(() => {
    setInternalStatus(externalGoogleStatus);
    if (externalGoogleStatus?.connected && !stepStatus[1]) {
      setStepStatus((p) => ({ ...p, 1: true }));
    }
    if (externalGoogleStatus?.linked_office && !stepStatus[2]) {
      setStepStatus((p) => ({ ...p, 2: true }));
    }
  }, [externalGoogleStatus]);

  // When the modal opens (or status arrives after open), skip already-completed
  // steps so the user lands at the first actionable step.
  // Runs on both `open` and `internalStatus?.connected` to handle the race
  // between opening the modal and the external status propagating into state.
  useEffect(() => {
    if (!open || step !== 1) return;
    const connected = internalStatus?.connected;
    const linked = internalStatus?.linked_office;
    if (!connected) return;
    setStepStatus((p) => ({ ...p, 1: true }));
    setStepResult((p) => ({ ...p, 1: "completed" }));
    if (linked) {
      setStepStatus((p) => ({ ...p, 2: true }));
      setStepResult((p) => ({ ...p, 2: "completed" }));
      setStep(3);
    } else {
      setStep(2);
    }
  }, [open, internalStatus?.connected]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshStatus = async () => {
    try {
      const res = await api.get("/google-integrations/status");
      setInternalStatus(res.data);
      if (res.data?.connected) setStepStatus((p) => ({ ...p, 1: true }));
      if (res.data?.linked_office) setStepStatus((p) => ({ ...p, 2: true }));
    } catch {/* silent */}
  };

  // ── Step 1 handlers ──────────────────────────────────────────────────────
  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    try {
      const res = await api.post("/google-integrations/oauth/url", {
        returnPath: "/admin/ratings",
      });
      const url = res?.data?.url;
      if (!url) throw new Error("No OAuth URL returned");
      sessionStorage.setItem("google_reviews_onboarding", "1");
      // Store the return path on the frontend as a fallback so the callback
      // page can redirect correctly even if the backend returnPath is missing.
      sessionStorage.setItem("google_reviews_return_path", "/admin/ratings");
      window.location.href = url;
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Google-Verbindung konnte nicht gestartet werden");
      setConnectingGoogle(false);
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await api.post("/google-integrations/disconnect");
    } catch {/* ignore */}
    sessionStorage.removeItem("google_reviews_onboarding");
    setStepStatus({ 1: false, 2: false, 3: false });
    setStepResult({ 1: null, 2: null, 3: null });
    setGmbLinkedLocation(null);
    setGmbLocations([]);
    setGmbLocationsFetched(false);
    setInternalStatus(null);
    handleConnectGoogle();
  };

  // ── Step 2 handlers ──────────────────────────────────────────────────────
  const handleFetchGmbLocations = async () => {
    setGmbLocationsLoading(true);
    try {
      const res = await api.get("/google-integrations/business/locations");
      const locs = res?.data?.locations || [];
      setGmbLocations(locs);
      const accountName =
        res?.data?.account_name || res?.data?.accountName || res?.data?.account?.name ||
        locs[0]?.account_name || locs[0]?.accountName || "";
      if (accountName) setGmbAccountName(accountName);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Standorte konnten nicht geladen werden");
      setGmbLocations([]);
    } finally {
      setGmbLocationsLoading(false);
      setGmbLocationsFetched(true);
    }
  };

  const handleLinkGmbOffice = async (locationName: string, locationData?: any) => {
    setGmbLinkingName(locationName);
    try {
      const loc = locationData as any;
      const phone: string =
        loc?.phone || loc?.primary_phone || loc?.phoneNumbers?.primaryPhone ||
        loc?.phone_numbers?.primary_phone || "";
      await api.post("/google-integrations/business/link", {
        location_name: locationName,
        title: loc?.title || null,
        phone: phone || null,
        address_json: loc?.storefront_address || loc?.storefrontAddress || loc?.address_json || null,
        opening_hours_json: loc?.regular_hours || loc?.regularHours || null,
        verification_state: loc?.verification_state || null,
        user_role: loc?.user_role || null,
      });
      toast.success("Standort verknüpft");
      if (locationData) setGmbLinkedLocation(locationData);
      await refreshStatus();
      setStepStatus((p) => ({ ...p, 2: true }));
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ||
        (typeof e?.response?.data === "string" ? e.response.data : null) ||
        e?.message || "Verknüpfung fehlgeschlagen";
      toast.error(`Fehler: ${msg}`);
    } finally {
      setGmbLinkingName(null);
    }
  };

  // ── Step 3 handlers ──────────────────────────────────────────────────────
  const handleImportReviews = async () => {
    setGmbImporting(true);
    setGmbImportError(null);
    setGmbImportProgress(0);
    const interval = setInterval(() => {
      setGmbImportProgress((p) => {
        if (p >= 85) { clearInterval(interval); return 85; }
        return Math.min(85, p + Math.random() * 8 + 2);
      });
    }, 400);
    try {
      const res = await api.post("/google-integrations/reviews/import-now");
      clearInterval(interval);
      setGmbImportProgress(100);
      const total = res?.data?.totalReviews || 0;
      setGmbImportedTotal(total);
      toast.success(`${total} Bewertungen importiert`);
      try {
        const preview = await api.get(`/ratings/advisor/me?page=1&limit=3`);
        const list = preview?.data?.ratings || preview?.data?.reviews || preview?.data || [];
        setGmbReviewPreview(Array.isArray(list) ? list.slice(0, 3) : []);
      } catch {/* preview is non-critical */}
      setStepStatus((p) => ({ ...p, 3: true }));
    } catch (e: any) {
      const msg: string =
        e?.response?.data?.message || e?.response?.data?.error ||
        (typeof e?.response?.data === "string" ? e.response.data : null) ||
        e?.message || "Import fehlgeschlagen";
      clearInterval(interval);
      setGmbImportProgress(0);
      const isGoogle404 = msg.includes("404") || msg.toLowerCase().includes("not found");
      setGmbImportError(isGoogle404 ? "google_404" : msg);
      if (!isGoogle404) toast.error(`Bewertungs-Import fehlgeschlagen: ${msg}`);
    } finally {
      setGmbImporting(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    onClose?.();
  };

  const handleFinish = async () => {
    sessionStorage.removeItem("google_reviews_onboarding");
    if (stepStatus[3]) onSuccess?.();
    handleClose();
  };

  // ── Shared helpers ───────────────────────────────────────────────────────
  const formatAddr = (addr: any): string => {
    const lines: string[] = Array.isArray(addr?.addressLines) ? addr.addressLines.filter(Boolean) : [];
    return [
      lines.join(", "),
      [addr?.postalCode, addr?.locality].filter(Boolean).join(" "),
      addr?.administrativeArea,
      addr?.regionCode,
    ].filter(Boolean).join(", ");
  };

  const isConnected = internalStatus?.connected;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="max-w-2xl pr-10 pt-10">
        <VisuallyHidden><DialogTitle>Google Bewertungen verbinden</DialogTitle></VisuallyHidden>

        {/* Step indicator */}
        <TabsList className="w-full h-auto gap-1 p-1 mb-6">
          {STEPS.map(({ n, label }) => {
            const result = stepResult[n];
            const isCurrent = step === n;
            return (
              <div
                key={n}
                className={cn(
                  "flex-1 inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-all",
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow"
                    : result === "completed"
                      ? "bg-green-500 text-white"
                      : result === "failed"
                        ? "bg-red-500 text-white"
                        : result === "skipped"
                          ? "bg-gray-300 text-gray-500"
                          : "text-muted-foreground",
                )}
              >
                {result === "completed" && !isCurrent && <CheckCircle2 className="h-3 w-3" />}
                {result === "failed" && !isCurrent && <XCircle className="h-3 w-3" />}
                {result === "skipped" && !isCurrent && <MinusCircle className="h-3 w-3" />}
                {n}. {label}
              </div>
            );
          })}
        </TabsList>

        {/* ── Step 1: Connect Google Account ─────────────────────────────── */}
        {step === 1 && (
          <div>
            <h2 className="text-lg font-semibold mb-1">Mit Google Account verbinden</h2>
            <p className="text-sm text-gray-500 mb-4">
              Autorisiere den Zugriff auf dein Google-Konto, um Bewertungen zu importieren.
            </p>

            {isConnected ? (
              <div className="mb-4">
                <div className="flex items-center gap-2 text-green-600 mb-3 text-sm font-medium">
                  <span className="text-xl">✓</span>
                  <span>Google Account erfolgreich verbunden</span>
                </div>
                <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
                  <FcGoogle className="h-6 w-6 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-500">Verbunden als</p>
                    <p className="text-sm font-medium text-gray-800">
                      {internalStatus?.google_email || "Google Account"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 text-xs text-blue-600 hover:underline whitespace-nowrap"
                    onClick={handleSwitchAccount}
                  >
                    Anderen Account
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-60"
                onClick={handleConnectGoogle}
                disabled={connectingGoogle}
              >
                <FcGoogle className="h-5 w-5 bg-white rounded-full" />
                {connectingGoogle ? "Verbinde…" : "Mit Google verbinden"}
              </button>
            )}

            <div className="mt-4 flex justify-end">
              {isConnected && (
                <Button
                  onClick={() => {
                    setStepStatus((p) => ({ ...p, 1: true }));
                    setStepResult((p) => ({ ...p, 1: "completed" }));
                    setStep(2);
                  }}
                >
                  Weiter
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ── Step 2: Link GMB Location ───────────────────────────────────── */}
        {step === 2 && (
          <div>
            <h2 className="text-lg font-semibold mb-1">
              Google My Business – Standort verknüpfen
            </h2>

            {internalStatus?.linked_office ? (
              <>
                <p className="text-sm text-gray-500 mb-3">
                  Folgender Standort ist bereits mit deinem Profil verknüpft:
                </p>
                {(() => {
                  const office = internalStatus.linked_office as any;
                  const rows = [
                    { label: "Unternehmensname", value: office.title },
                    { label: "Adresse", value: formatAddr(office?.address_json) || null },
                    { label: "Telefon", value: office.phone },
                  ].filter((r) => r.value);
                  return (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 divide-y divide-gray-100 mb-4 text-sm">
                      {rows.map(({ label, value }) => (
                        <div key={label} className="flex gap-3 px-4 py-2.5">
                          <span className="w-36 shrink-0 text-gray-500">{label}</span>
                          <span className="font-medium text-gray-800 break-all">{value}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </>
            ) : (
              <>
                <p className="text-sm text-gray-500 mb-3">
                  Wähle den Google My Business Standort aus, dessen Bewertungen importiert werden sollen.
                </p>
                <button
                  type="button"
                  className="mb-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-60"
                  disabled={gmbLocationsLoading}
                  onClick={handleFetchGmbLocations}
                >
                  {gmbLocationsLoading ? "Lädt…" : gmbLocationsFetched ? "Erneut laden" : "Standorte laden"}
                </button>

                {gmbLocationsFetched && !gmbLocationsLoading && gmbLocations.length === 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 mb-4 text-sm text-amber-800 space-y-2">
                    <p className="font-medium">Keine Standorte gefunden</p>
                    <ul className="list-disc pl-4 space-y-1 text-amber-800 text-xs">
                      <li>Das Google-Konto ist als Nutzer (nicht Inhaber/Manager) eingetragen</li>
                      <li>Der Standort ist noch nicht verifiziert</li>
                      <li>Das Business Profile ist einem anderen Google-Konto ({internalStatus?.google_email}) zugeordnet</li>
                    </ul>
                  </div>
                )}

                {gmbLocations.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {gmbLocations.map((loc: any) => {
                      const locId: string = loc.location_name || loc.name || "";
                      const phone: string = loc.phone || loc.phoneNumbers?.primaryPhone || "";
                      const fullAddr = formatAddr(loc.storefront_address || loc.storefrontAddress || {});
                      const accountPrefix = loc.account_name || gmbAccountName;
                      const fullLocationName = locId.startsWith("accounts/")
                        ? locId
                        : accountPrefix ? `${accountPrefix}/${locId}` : locId;
                      return (
                        <div
                          key={locId}
                          className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">{loc.title || locId}</p>
                            {fullAddr && <p className="text-xs text-gray-500 mt-0.5 truncate">{fullAddr}</p>}
                            {phone && <p className="text-xs text-gray-500">{phone}</p>}
                          </div>
                          <button
                            type="button"
                            className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded font-medium disabled:opacity-60"
                            disabled={gmbLinkingName === fullLocationName}
                            onClick={() => handleLinkGmbOffice(fullLocationName, loc)}
                          >
                            {gmbLinkingName === fullLocationName ? "…" : "Verknüpfen"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {stepStatus[2] && (
              <div className="flex items-center gap-2 text-green-600 mb-2 text-sm font-medium">
                <span className="text-xl">✓</span>
                <span>
                  Standort erfolgreich verknüpft
                  {(internalStatus?.linked_office as any)?.title ? ` – ${(internalStatus.linked_office as any).title}` : ""}
                </span>
              </div>
            )}

            {!stepStatus[2] && internalStatus?.linked_office && (
              <button
                type="button"
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm"
                onClick={() => setStepStatus((p) => ({ ...p, 2: true }))}
              >
                Daten übernehmen
              </button>
            )}

            <div className="mt-4 flex items-center justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Zurück</Button>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => { setStepResult((p) => ({ ...p, 2: "skipped" })); setStep(3); }}
                >
                  Überspringen
                </Button>
                {stepStatus[2] && (
                  <Button onClick={() => { setStepResult((p) => ({ ...p, 2: "completed" })); setStep(3); }}>
                    Weiter
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: Import Reviews ──────────────────────────────────────── */}
        {step === 3 && (
          <div>
            <h2 className="text-lg font-semibold mb-1">Google My Business – Bewertungen</h2>
            <p className="text-sm text-gray-500 mb-3">
              Importiere deine Google-Bewertungen in dein FixFinanz-Profil.
            </p>

            {stepStatus[3] ? (
              <div className="mb-4">
                <div className="flex items-center gap-2 text-green-600 mb-3 text-sm font-medium">
                  <span className="text-xl">✓</span>
                  <span>{gmbImportedTotal} Bewertungen erfolgreich importiert</span>
                </div>
                {gmbReviewPreview.length > 0 && (
                  <div className="space-y-2">
                    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm">
                      {(() => {
                        const r = gmbReviewPreview[0];
                        return (
                          <>
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-gray-800">
                                {r.rating_user?.first_name || r.author_name || "Anonym"}{" "}
                                {r.rating_user?.last_name || ""}
                              </span>
                              <span className="text-yellow-500 text-xs">{"★".repeat(r.stars || 0)}</span>
                            </div>
                            {(r.message || r.comment) && (
                              <p className="text-gray-600 text-xs line-clamp-2">{stripGoogleTranslation(r.message || r.comment)}</p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    {gmbImportedTotal > 1 && (
                      <p className="text-xs text-gray-400 pl-1">+ {gmbImportedTotal - 1} weitere Bewertungen</p>
                    )}
                  </div>
                )}
              </div>
            ) : gmbImportError === "google_404" ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 mb-3 text-sm">
                <p className="font-medium text-amber-800 mb-1">Bewertungen nicht verfügbar</p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-amber-700">
                  <li>Das Google Business Profile hat noch keine Bewertungen</li>
                  <li>Der Standort ist nicht für die Reviews API freigegeben</li>
                  <li>Die Bewertungsfunktion ist für diesen Standort deaktiviert</li>
                </ul>
              </div>
            ) : gmbImportError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 mb-3 text-xs text-red-700">
                <p className="font-medium mb-1">Fehler beim Import</p>
                <p>{gmbImportError}</p>
              </div>
            ) : null}

            {!stepStatus[3] && (
              <div className="flex flex-col gap-3">
                {gmbImporting ? (
                  <div className="w-full">
                    <style>{`
                      @keyframes kr-ratings { 0% { left: -30%; } 100% { left: 110%; } }
                      .kr-ratings-sweep::after {
                        content: '';
                        position: absolute; top: 0; left: -30%; width: 30%; height: 100%;
                        background: linear-gradient(90deg,transparent 0%,rgba(255,255,255,.55) 50%,transparent 100%);
                        animation: kr-ratings 1.2s ease-in-out infinite;
                      }
                    `}</style>
                    <div className="flex justify-between text-xs text-gray-600 mb-1">
                      <span>Importiere Bewertungen…</span>
                      <span>{Math.round(gmbImportProgress)}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                      <div
                        className="kr-ratings-sweep relative h-2 rounded-full bg-blue-600 transition-all duration-300 overflow-hidden"
                        style={{ width: `${Math.max(gmbImportProgress, 8)}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1.5">
                      Google-Bewertungen werden abgerufen – das kann einen Moment dauern…
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm"
                      onClick={() => { setGmbImportError(null); handleImportReviews(); }}
                    >
                      Bewertungen importieren
                    </button>
                    {gmbImportError && (
                      <button
                        type="button"
                        className="text-sm text-gray-500 hover:text-gray-700 underline"
                        onClick={() => {
                          setGmbImportError(null);
                          setStepResult((p) => ({ ...p, 3: "failed" }));
                          setStepStatus((p) => ({ ...p, 3: true }));
                        }}
                      >
                        Schritt überspringen
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>Zurück</Button>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => { setStepResult((p) => ({ ...p, 3: "skipped" })); setStep(4); }}
                >
                  Überspringen
                </Button>
                {stepStatus[3] && (
                  <Button onClick={() => { setStepResult((p) => ({ ...p, 3: "completed" })); setStep(4); }}>
                    Weiter
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 4: Summary ─────────────────────────────────────────────── */}
        {step === 4 && (
          <div>
            <h2 className="text-lg font-semibold mb-1">🎉 Einrichtung abgeschlossen</h2>
            <p className="text-sm text-gray-500 mb-4">Übersicht der verbundenen Google-Dienste.</p>
            <ul className="text-sm mb-4 space-y-2">
              {([
                { n: 1, label: "Google Account verbunden" },
                { n: 2, label: "Google My Business Standort verknüpft" },
                { n: 3, label: "Bewertungen importiert" },
              ] as const).map(({ n, label }) => {
                const result = stepResult[n];
                return (
                  <li
                    key={n}
                    className={`flex items-center gap-2 ${
                      result === "completed" ? "text-green-600" :
                      result === "failed" ? "text-red-500" : "text-gray-400"
                    }`}
                  >
                    {result === "completed" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> :
                     result === "failed" ? <XCircle className="h-4 w-4 shrink-0" /> :
                     <MinusCircle className="h-4 w-4 shrink-0" />}
                    {label}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex items-center justify-between">
              <Button variant="outline" onClick={() => setStep(3)}>Zurück</Button>
              <Button onClick={handleFinish}>Schließen</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default GoogleReviewsConnectModal;
