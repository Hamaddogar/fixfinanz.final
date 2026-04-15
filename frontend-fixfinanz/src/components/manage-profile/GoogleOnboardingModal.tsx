/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React from "react";
import { FcGoogle } from "react-icons/fc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import { TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { stripGoogleTranslation } from "@/lib/utils";

interface GoogleOnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  googleStep: number;
  setGoogleStep: React.Dispatch<React.SetStateAction<number>>;
  googleStepStatus: Record<number, boolean>;
  setGoogleStepStatus: React.Dispatch<React.SetStateAction<Record<number, boolean>>>;
  googleStepResult: Record<number, "completed" | "skipped" | "failed" | null>;
  setGoogleStepResult: React.Dispatch<
    React.SetStateAction<Record<number, "completed" | "skipped" | "failed" | null>>
  >;
  googleOnboardingLoading: boolean;
  googleStatus: any;
  gmbLocations: any[];
  setGmbLocations: React.Dispatch<React.SetStateAction<any[]>>;
  gmbLocationsLoading: boolean;
  gmbLocationsFetched: boolean;
  setGmbLocationsFetched: React.Dispatch<React.SetStateAction<boolean>>;
  gmbLinkingName: string | null;
  gmbAccountName: string;
  gmbLinkedLocation: any;
  setGmbLinkedLocation: React.Dispatch<React.SetStateAction<any>>;
  gmbReviewStats: { total_reviews: number; average_rating: number } | null;
  gmbReviewPreview: any[];
  gmbImportedTotal: number;
  gmbImporting: boolean;
  gmbImportProgress: number;
  gmbImportError: string | null;
  setGmbImportError: React.Dispatch<React.SetStateAction<string | null>>;
  googleCalendars: any[];
  googleCalendarsLoading: boolean;
  googleCalendarSelecting: string | null;
  googleCalendarMessage: { type: "success" | "error"; message: string } | null;
  onGoogleStep1: () => void;
  onFetchGmbLocations: () => void;
  onLinkGmbOffice: (locationName: string, locationData?: any) => void;
  onImportReviews: () => void;
  onFetchGoogleCalendars: () => void;
  onSelectGoogleCalendar: (calendarId: string) => void;
}

const GoogleOnboardingModal: React.FC<GoogleOnboardingModalProps> = ({
  open,
  onOpenChange,
  googleStep,
  setGoogleStep,
  googleStepStatus,
  setGoogleStepStatus,
  googleStepResult,
  setGoogleStepResult,
  googleOnboardingLoading,
  googleStatus,
  gmbLocations,
  setGmbLocations,
  gmbLocationsLoading,
  gmbLocationsFetched,
  setGmbLocationsFetched,
  gmbLinkingName,
  gmbAccountName,
  gmbLinkedLocation,
  setGmbLinkedLocation,
  gmbReviewStats,
  gmbReviewPreview,
  gmbImportedTotal,
  gmbImporting,
  gmbImportProgress,
  gmbImportError,
  setGmbImportError,
  googleCalendars,
  googleCalendarsLoading,
  googleCalendarSelecting,
  googleCalendarMessage,
  onGoogleStep1,
  onFetchGmbLocations,
  onLinkGmbOffice,
  onImportReviews,
  onFetchGoogleCalendars,
  onSelectGoogleCalendar,
}) => (
  <Dialog open={open} onOpenChange={(o) => { if (!o) onOpenChange(false); }}>
    <DialogContent className="max-w-2xl pr-10 pt-10">
      <VisuallyHidden><DialogTitle>Google Onboarding</DialogTitle></VisuallyHidden>

      {/* Step indicator */}
      <TabsList className="w-full h-auto gap-1 p-1 mb-6">
        {([1, 2, 3, 4, 5] as const).map((step) => {
          const result = googleStepResult[step];
          const isCurrent = googleStep === step;
          return (
            <div
              key={step}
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
              {step}
            </div>
          );
        })}
      </TabsList>

      {/* Step 1 – Connect Google Account */}
      {googleStep === 1 && (
        <div>
          <h2 className="text-lg font-semibold mb-1">Mit Google Account verbinden</h2>
          <p className="text-sm text-gray-500 mb-4">
            Autorisiere den Zugriff auf deine Google-Dienste.
          </p>
          {googleStepStatus[1] ? (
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
                    {googleStatus?.google_email || "Google Account"}
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 text-xs text-blue-600 hover:underline whitespace-nowrap"
                  onClick={() => {
                    sessionStorage.removeItem("google_onboarding_state");
                    setGoogleStepStatus({ 1: false, 2: false, 3: false, 4: false, 5: false });
                    setGoogleStepResult({ 1: null, 2: null, 3: null, 4: null, 5: null });
                    setGmbLinkedLocation(null);
                    setGmbLocations([]);
                    setGmbLocationsFetched(false);
                    onGoogleStep1();
                  }}
                >
                  Anderen Account
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-60"
              onClick={onGoogleStep1}
              disabled={googleOnboardingLoading}
            >
              <FcGoogle className="h-5 w-5 bg-white rounded-full" />
              {googleOnboardingLoading ? "Verbinde..." : "Mit Google verbinden"}
            </button>
          )}
          <div className="mt-4 flex items-center justify-end">
            {googleStepStatus[1] && (
              <Button
                onClick={() => {
                  setGoogleStepResult((prev) => ({ ...prev, 1: "completed" }));
                  setGoogleStep(2);
                }}
              >
                Weiter
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Step 2 – Link Google My Business */}
      {googleStep === 2 && (
        <div>
          <h2 className="text-lg font-semibold mb-1">
            Google My Business – Standort verknüpfen
          </h2>
          {googleStatus?.linked_office ? (
            <>
              <p className="text-sm text-gray-500 mb-3">
                Folgender Standort ist mit deinem Profil verknüpft:
              </p>
              {(() => {
                const office = googleStatus.linked_office as any;
                const addr = office?.address_json || {};
                const lines: string[] = Array.isArray(addr.addressLines)
                  ? addr.addressLines.filter(Boolean)
                  : [];
                const fullAddr = [
                  lines.join(", "),
                  [addr.postalCode, addr.locality].filter(Boolean).join(" "),
                  addr.administrativeArea,
                  addr.regionCode,
                ]
                  .filter(Boolean)
                  .join(", ");
                const rows = [
                  { label: "Unternehmensname", value: office.title },
                  { label: "Adresse", value: fullAddr || null },
                  { label: "Telefon", value: office.phone },
                  { label: "Verifikation", value: office.verification_state },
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
                Wähle den Google My Business Standort aus, der mit deinem Profil verknüpft werden
                soll.
              </p>
              <button
                type="button"
                className="mb-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-60"
                disabled={gmbLocationsLoading}
                onClick={onFetchGmbLocations}
              >
                {gmbLocationsLoading
                  ? "Lädt..."
                  : gmbLocationsFetched
                    ? "Erneut laden"
                    : "Standorte laden"}
              </button>
              {gmbLocationsFetched && !gmbLocationsLoading && gmbLocations.length === 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 mb-4 text-sm text-amber-800 space-y-2">
                  <p className="font-medium">Keine Standorte gefunden</p>
                  <p>Die Berechtigungen sind korrekt erteilt. Mögliche Ursachen:</p>
                  <ul className="list-disc pl-4 space-y-1 text-amber-800">
                    <li>
                      Das Google-Konto ist im Google Business Profile nur als{" "}
                      <strong>Nutzer</strong> (nicht Inhaber/Manager) eingetragen
                    </li>
                    <li>
                      Der Standort ist noch <strong>nicht verifiziert</strong>
                    </li>
                    <li>
                      Das Business Profile ist einem{" "}
                      <strong>anderen Google-Konto</strong> zugeordnet als dem hier verbundenen (
                      <strong>{googleStatus?.google_email}</strong>)
                    </li>
                  </ul>
                </div>
              )}
              {gmbLocations.length > 0 && (
                <div className="space-y-2 mb-4">
                  {gmbLocations.map((loc: any) => {
                    const locId: string = loc.location_name || loc.name || "";
                    const phone: string = loc.phone || loc.phoneNumbers?.primaryPhone || "";
                    const addr = loc.storefront_address || loc.storefrontAddress || {};
                    const lines: string[] = Array.isArray(addr.addressLines)
                      ? addr.addressLines.filter(Boolean)
                      : [];
                    const fullAddr = [
                      lines.join(", "),
                      [addr.postalCode, addr.locality].filter(Boolean).join(" "),
                      addr.administrativeArea,
                      addr.regionCode,
                    ]
                      .filter(Boolean)
                      .join(", ");
                    const accountPrefix = loc.account_name || gmbAccountName;
                    const fullLocationName = locId.startsWith("accounts/")
                      ? locId
                      : accountPrefix
                        ? `${accountPrefix}/${locId}`
                        : locId;
                    return (
                      <div
                        key={locId}
                        className="flex items-start justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">
                            {loc.title || locId}
                          </p>
                          {fullAddr && (
                            <p className="text-xs text-gray-500 mt-0.5 truncate">{fullAddr}</p>
                          )}
                          {phone && <p className="text-xs text-gray-500">{phone}</p>}
                        </div>
                        <button
                          type="button"
                          className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded font-medium disabled:opacity-60"
                          disabled={gmbLinkingName === fullLocationName}
                          onClick={() => onLinkGmbOffice(fullLocationName, loc)}
                        >
                          {gmbLinkingName === fullLocationName ? "..." : "Verknüpfen"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          {googleStepStatus[2] ? (
            <div>
              <div className="flex items-center gap-2 text-green-600 mb-4 text-sm font-medium">
                <span className="text-xl">✓</span>
                <span>
                  Standort erfolgreich verknüpft
                  {googleStatus?.linked_office && (googleStatus.linked_office as any).title
                    ? ` – ${(googleStatus.linked_office as any).title}`
                    : ""}
                </span>
              </div>
              {(() => {
                const office = (gmbLinkedLocation || googleStatus?.linked_office) as any;
                if (!office) return null;
                const addr =
                  office.address_json ||
                  office.storefront_address ||
                  office.storefrontAddress ||
                  {};
                const lines: string[] = Array.isArray(addr.addressLines)
                  ? addr.addressLines.filter(Boolean)
                  : [];
                const phone: string =
                  office.phone ||
                  office.primary_phone ||
                  office.phoneNumbers?.primaryPhone ||
                  office.phone_numbers?.primary_phone ||
                  "";
                const fmtTime = (t: any): string => {
                  if (typeof t === "string") return t;
                  if (t && typeof t === "object") {
                    const h = String(t.hours || 0).padStart(2, "0");
                    const m = String(t.minutes || 0).padStart(2, "0");
                    return `${h}:${m}`;
                  }
                  return "";
                };
                const dayMap: Record<string, string> = {
                  MONDAY: "Mo", TUESDAY: "Di", WEDNESDAY: "Mi",
                  THURSDAY: "Do", FRIDAY: "Fr", SATURDAY: "Sa", SUNDAY: "So",
                };
                const rawHours = office.regular_hours || office.regularHours;
                const periods: any[] = rawHours?.periods || [];
                const formattedHours =
                  periods.length > 0
                    ? periods
                        .map(
                          (p: any) =>
                            `${dayMap[p.openDay] || p.openDay}: ${fmtTime(p.openTime)} – ${fmtTime(p.closeTime)} Uhr`,
                        )
                        .join(" | ")
                    : null;
                const dataFields = [
                  { label: "Unternehmensname", value: office.title || office.storefront_name || office.storefrontName || null },
                  { label: "Straße + Nr", value: lines.join(", ") || null },
                  { label: "PLZ", value: addr.postalCode || addr.postal_code || null },
                  { label: "Stadt", value: addr.locality || null },
                  { label: "Bundesland", value: addr.administrativeArea || addr.administrative_area || null },
                  { label: "Telefonnummer", value: phone || null },
                  { label: "Öffnungszeiten", value: formattedHours },
                ];
                const available = dataFields.filter((f) => f.value);
                const unavailable = dataFields.filter((f) => !f.value);
                return (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-4 mb-4">
                    <p className="text-xs font-semibold text-green-800 uppercase tracking-wide mb-3">
                      Folgende Daten werden automatisch aus Google My Business in dein
                      FixFinanz-Profil übernommen:
                    </p>
                    <div className="divide-y divide-green-100">
                      {available.map(({ label, value }) => (
                        <div key={label} className="flex items-start gap-3 py-2 text-sm">
                          <span className="text-green-500 shrink-0 mt-0.5">✓</span>
                          <span className="w-36 shrink-0 text-gray-600">{label}</span>
                          <span className="font-medium text-gray-800 break-all">{value}</span>
                        </div>
                      ))}
                    </div>
                    {unavailable.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-green-200">
                        <p className="text-xs text-gray-500 mb-1">
                          Im Google Business Profile nicht hinterlegt:
                        </p>
                        <p className="text-xs text-gray-400">
                          {unavailable.map((f) => f.label).join(", ")}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : googleStatus?.linked_office ? (
            <button
              type="button"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm"
              onClick={() => setGoogleStepStatus((prev) => ({ ...prev, 2: true }))}
            >
              Daten übernehmen
            </button>
          ) : null}
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" onClick={() => setGoogleStep(1)}>
              Zurück
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setGoogleStepResult((prev) => ({ ...prev, 2: "skipped" }));
                  setGoogleStep(3);
                }}
              >
                Überspringen
              </Button>
              {googleStepStatus[2] && (
                <Button
                  onClick={() => {
                    setGoogleStepResult((prev) => ({ ...prev, 2: "completed" }));
                    setGoogleStep(3);
                  }}
                >
                  Weiter
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 3 – Import Reviews */}
      {googleStep === 3 && (
        <div>
          <h2 className="text-lg font-semibold mb-1">
            Google My Business – Bewertungen
          </h2>
          <p className="text-sm text-gray-500 mb-3">
            Importiere deine Google-Bewertungen in dein FixFinanz-Profil.
          </p>

          {/* Success message above the stats container */}
          {googleStepStatus[3] && (
            <div className="flex items-center gap-2 text-green-600 mb-3 text-sm font-medium">
              <span className="text-xl">✓</span>
              <span>{gmbImportedTotal} Bewertungen erfolgreich importiert</span>
            </div>
          )}

          {/* Rating stats container – only show once there's actual data */}
          {gmbReviewStats && gmbReviewStats.total_reviews > 0 && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-700">
                    {gmbReviewStats.total_reviews} Bewertungen auf Google My Business
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-yellow-500 text-sm">
                      {"★".repeat(Math.round(gmbReviewStats.average_rating))}
                      {"☆".repeat(5 - Math.round(gmbReviewStats.average_rating))}
                    </span>
                    <span className="text-xs text-gray-500">
                      {gmbReviewStats.average_rating.toFixed(1)} / 5
                    </span>
                  </div>
                </div>
                <FcGoogle className="h-7 w-7 shrink-0" />
              </div>
              {gmbReviewPreview.length > 0 && (() => {
                const r = gmbReviewPreview[0];
                return (
                  <>
                    <div className="mt-3 rounded border border-gray-200 bg-white px-3 py-2 text-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-gray-800 text-xs">
                          {r.rating_user?.first_name || r.author_name || "Anonym"}{" "}
                          {r.rating_user?.last_name || ""}
                        </span>
                        <span className="text-yellow-500 text-xs">
                          {"★".repeat(r.stars || r.star_rating || 0)}
                        </span>
                      </div>
                      {(r.message || r.comment) && (
                        <p className="text-gray-600 text-xs line-clamp-2">{stripGoogleTranslation(r.message || r.comment)}</p>
                      )}
                    </div>
                    {gmbReviewStats.total_reviews > 1 && (
                      <p className="text-xs text-gray-400 pl-1 mt-1.5">
                        + {gmbReviewStats.total_reviews - 1} weitere Bewertungen
                      </p>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {!googleStepStatus[3] && gmbImportError === "google_404" ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 mb-3 text-sm">
              <p className="font-medium text-amber-800 mb-1">Bewertungen nicht verfügbar</p>
              <p className="text-amber-700 text-xs mb-2">
                Die Google Reviews API meldet, dass für diesen Standort keine Bewertungen abrufbar
                sind.
              </p>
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

          {!googleStepStatus[3] && (
            <div className="flex flex-col gap-3">
              {gmbImporting ? (
                <div className="w-full">
                  <style>{`
                    @keyframes knightrider {
                      0%   { left: -30%; }
                      100% { left: 110%; }
                    }
                    .kr-sweep::after {
                      content: '';
                      position: absolute;
                      top: 0;
                      left: -30%;
                      width: 30%;
                      height: 100%;
                      background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%);
                      animation: knightrider 1.2s ease-in-out infinite;
                    }
                  `}</style>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>Importiere Bewertungen…</span>
                    <span>{Math.round(gmbImportProgress)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="kr-sweep relative h-2 rounded-full bg-blue-600 transition-all duration-300 overflow-hidden"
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
                    onClick={() => {
                      setGmbImportError(null);
                      onImportReviews();
                    }}
                  >
                    Bewertungen importieren
                  </button>
                  {gmbImportError && (
                    <button
                      type="button"
                      className="text-sm text-gray-500 hover:text-gray-700 underline"
                      onClick={() => {
                        setGmbImportError(null);
                        setGoogleStepResult((prev) => ({ ...prev, 3: "failed" }));
                        setGoogleStepStatus((prev) => ({ ...prev, 3: true }));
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
            <Button variant="outline" onClick={() => setGoogleStep(2)}>
              Zurück
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setGoogleStepResult((prev) => ({ ...prev, 3: "skipped" }));
                  setGoogleStep(4);
                }}
              >
                Überspringen
              </Button>
              {googleStepStatus[3] && (
                <Button
                  onClick={() => {
                    setGoogleStepResult((prev) => ({ ...prev, 3: "completed" }));
                    setGoogleStep(4);
                  }}
                >
                  Weiter
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 4 – Connect Google Calendar */}
      {googleStep === 4 && (
        <div>
          <h2 className="text-lg font-semibold mb-1">Google Kalender verbinden</h2>
          <p className="text-sm text-gray-500 mb-3">
            Wähle den Kalender aus, mit dem Termine synchronisiert werden sollen.
          </p>
          {googleCalendarMessage && (
            <div
              className={cn(
                "rounded-lg px-4 py-3 mb-3 text-sm",
                googleCalendarMessage.type === "success"
                  ? "bg-green-50 border border-green-200 text-green-700"
                  : "bg-red-50 border border-red-200 text-red-700",
              )}
            >
              <div className="flex items-center gap-2">
                {googleCalendarMessage.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                {googleCalendarMessage.message}
              </div>
            </div>
          )}
          {googleCalendarsLoading ? (
            <div className="text-sm text-gray-400 mb-3">Lade Kalender…</div>
          ) : googleCalendars.length > 0 ? (
            <div className="space-y-2 mb-4">
              {googleCalendars.map((cal: any) => {
                const isSelected =
                  googleStatus?.calendar?.google_calendar_selected_id === cal.id ||
                  googleStatus?.calendar?.google_calendar_id === cal.id;
                const isConnecting = googleCalendarSelecting === cal.id;
                return (
                  <div
                    key={cal.id}
                    className={[
                      "flex items-center justify-between gap-3 rounded-lg border px-4 py-3",
                      isSelected
                        ? "border-green-300 bg-green-50"
                        : "border-gray-200 bg-gray-50",
                    ].join(" ")}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {cal.summary}
                        {cal.primary ? (
                          <span className="ml-1.5 text-xs text-blue-600 font-normal">
                            (Primär)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-gray-400 truncate">{cal.id}</p>
                    </div>
                    {isSelected ? (
                      <span className="shrink-0 text-green-600 text-sm font-medium">
                        ✓ Ausgewählt
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded font-medium disabled:opacity-60"
                        disabled={!!googleCalendarSelecting}
                        onClick={() => onSelectGoogleCalendar(cal.id)}
                      >
                        {isConnecting ? "…" : "Verbinden"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mb-4">
              <button
                type="button"
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-medium text-sm disabled:opacity-60"
                disabled={googleCalendarsLoading}
                onClick={onFetchGoogleCalendars}
              >
                Kalender laden
              </button>
            </div>
          )}
          {googleStepStatus[4] && (
            <div className="flex items-center gap-2 text-green-600 mb-2 text-sm font-medium">
              <span className="text-xl">✓</span>
              <span>Google Kalender verbunden</span>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" onClick={() => setGoogleStep(3)}>
              Zurück
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setGoogleStepResult((prev) => ({ ...prev, 4: "skipped" }));
                  setGoogleStep(5);
                }}
              >
                Überspringen
              </Button>
              {(googleStepStatus[4] ||
                !!googleStatus?.calendar?.google_calendar_selected_id ||
                !!googleStatus?.calendar?.google_calendar_id) && (
                <Button
                  onClick={() => {
                    setGoogleStepResult((prev) => ({ ...prev, 4: "completed" }));
                    setGoogleStep(5);
                  }}
                >
                  Weiter
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 5 – Summary */}
      {googleStep === 5 && (
        <div>
          <h2 className="text-lg font-semibold mb-1">🎉 Onboarding abgeschlossen</h2>
          <p className="text-sm text-gray-500 mb-4">
            Übersicht aller verbundenen Google-Dienste.
          </p>
          <ul className="text-sm mb-4 space-y-2">
            {(
              [
                { step: 1, label: "Google Account verbunden" },
                { step: 2, label: "Geschäftsprofil-Daten importiert" },
                { step: 3, label: "Bewertungen importiert" },
                { step: 4, label: "Kalender verbunden" },
              ] as const
            ).map(({ step, label }) => {
              const result = googleStepResult[step];
              return (
                <li
                  key={step}
                  className={`flex items-center gap-2 ${
                    result === "completed"
                      ? "text-green-600"
                      : result === "failed"
                        ? "text-red-500"
                        : "text-gray-400"
                  }`}
                >
                  {result === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : result === "failed" ? (
                    <XCircle className="h-4 w-4 shrink-0" />
                  ) : (
                    <MinusCircle className="h-4 w-4 shrink-0" />
                  )}
                  {label}
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" onClick={() => setGoogleStep(4)}>
              Zurück
            </Button>
            <Button
              onClick={() => {
                sessionStorage.removeItem("google_onboarding_state");
                onOpenChange(false);
              }}
            >
              Schließen
            </Button>
          </div>
        </div>
      )}
    </DialogContent>
  </Dialog>
);

export default GoogleOnboardingModal;
