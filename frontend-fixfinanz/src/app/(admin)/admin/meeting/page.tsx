"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Copy, Check, Link } from "lucide-react";

import type { AppDispatch, RootState } from "@/redux/store";
import DeleteConfirmationModal from "../../../../components/modal/DeleteConfirmationModal";
import EventTypeModal from "@/components/modal/EventTypeModal";
import {
  fetchEventTypes,
  fetchEventTypeById,
  createEventType,
  updateEventType,
  deleteEventType,
  getEventTypeOwnerId,
  type EventType,
} from "@/redux/slices/eventTypesSlice";

const getPlaceLabel = (source: string) => {
  switch (source) {
    case "Phone":
      return "Telefon";
    case "Office Location":
      return "Vor Ort";
    default:
      return source;
  }
};

const getPlaceBadgeClass = (source: string) => {
  switch (source) {
    case "Google Meet":
      return "bg-[#002d51]/10 text-[#002d51] border border-[#002d51]/20";
    case "Zoom":
      return "bg-sky-50 text-sky-700 border border-sky-200";
    case "Microsoft Teams":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    case "Office Location":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    case "Phone":
      return "bg-gray-50 text-gray-700 border border-gray-200";
    default:
      return "bg-gray-50 text-gray-700 border border-gray-200";
  }
};

const getPlaceValue = (et: EventType) => {
  if (et.source === "Office Location") {
    const parts: string[] = [];
    if (et.address1) parts.push(String(et.address1));
    if (et.city) parts.push(String(et.city));
    if (et.zip) parts.push(String(et.zip));
    return parts.filter(Boolean).join(", ");
  }
  if (et.source === "Phone") return "";
  return et.link ? String(et.link) : "";
};

const normalizeOptionalString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized ? normalized : null;
};

const normalizeDescriptionValue = (value: unknown): string | null => {
  const html = normalizeOptionalString(value);
  if (!html) return null;

  const plainText = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();

  return plainText ? html : null;
};

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return fallback;
};

const extractEventType = (value: unknown): EventType | null => {
  if (!value || typeof value !== "object") return null;
  const direct = value as Record<string, unknown>;
  if (direct.id) return direct as unknown as EventType;

  const nested = direct.data;
  if (!nested || typeof nested !== "object") return null;
  const nestedObj = nested as Record<string, unknown>;
  return nestedObj.id ? (nestedObj as unknown as EventType) : null;
};

export default function MeetingPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { eventTypes, loading, error } = useSelector(
    (state: RootState) => state.eventTypes
  );
  const authUser = useSelector((state: RootState) => state.auth.user);

  // Track which event type's link was just copied (by id)
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toAdvisorSlug = (user: typeof authUser): string | null => {
    if (!user) return null;
    if (user.username) return user.username;
    if (user.first_name && user.last_name)
      return `${user.first_name} ${user.last_name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return user.id ? String(user.id) : null;
  };

  const getBookingUrl = (et: EventType): string | null => {
    // Use the auth user's human-readable slug (username / name / uuid fallback)
    const advisor = toAdvisorSlug(authUser) || getEventTypeOwnerId(et);
    if (!advisor || !et.slug) return null;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/${advisor}/${et.slug}`;
  };

  const handleCopyLink = (et: EventType) => {
    const url = getBookingUrl(et);
    if (!url) {
      toast.info("Speichern Sie zuerst diesen Ereignistyp.");
      return;
    }
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(et.id);
      toast.success("Link kopiert!");
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const [preferredLang, setPreferredLang] = useState<"de" | "en">("de");

  useEffect(() => {
    try {
      const stored =
        window.localStorage.getItem("language") ||
        window.localStorage.getItem("locale");
      if (stored && stored.toLowerCase().startsWith("en")) {
        setPreferredLang("en");
        return;
      }

      const htmlLang = document.documentElement.lang;
      if (htmlLang && htmlLang.toLowerCase().startsWith("en")) {
        setPreferredLang("en");
        return;
      }

      if (navigator.language && navigator.language.toLowerCase().startsWith("en")) {
        setPreferredLang("en");
      }
    } catch {
      // ignore
    }
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<EventType | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [eventTypeToDelete, setEventTypeToDelete] = useState<EventType | null>(null);

  useEffect(() => {
    dispatch(fetchEventTypes())
      .unwrap()
      .catch((e) => toast.error(String(e)));
  }, [dispatch]);

  useEffect(() => {
    if (error) toast.error(String(error));
  }, [error]);

  const sortedEventTypes = useMemo(() => {
    const list = Array.isArray(eventTypes) ? [...eventTypes] : [];
    const role = String(authUser?.role || "").toLowerCase();
    const me = authUser?.id != null ? String(authUser.id) : "";

    // Admin/advisors should only see their own event types (including their default).
    const shouldRestrictToOwned = Boolean(me) && (role === "admin" || role.includes("advisor"));

    const visible = shouldRestrictToOwned
      ? list.filter((et) => {
          const ownerId = getEventTypeOwnerId(et);
          return ownerId ? ownerId === me : false;
        })
      : list;

    // Default first
    return visible.sort((a, b) => Number(Boolean(b.is_default)) - Number(Boolean(a.is_default)));
  }, [eventTypes, authUser?.id, authUser?.role]);

  const handleNew = () => {
    setEditing(null);
    setIsModalOpen(true);
  };

  const handleEdit = async (et: EventType) => {
    try {
      const freshResponse = await dispatch(fetchEventTypeById(et.id)).unwrap();
      const freshEventType = extractEventType(freshResponse);
      setEditing(freshEventType || et);
    } catch {
      setEditing(et);
    }
    setIsModalOpen(true);
  };

  const handleSave = async (payload: any) => {
    const expectedDescription = normalizeDescriptionValue(payload?.description);
    const expectedPipelineId = normalizeOptionalString(payload?.pipeline_id);
    const expectedStageId = normalizeOptionalString(payload?.stage_id);

    try {
      let savedResponse: unknown;

      if (payload.id) {
        const { id, ...data } = payload;
        savedResponse = await dispatch(updateEventType({ id, data })).unwrap();
      } else {
        savedResponse = await dispatch(createEventType(payload)).unwrap();
      }

      const savedEventType = extractEventType(savedResponse);
      const savedEventTypeId = savedEventType?.id || payload.id;
      if (!savedEventTypeId) {
        throw new Error("Speichern fehlgeschlagen: Ereignistyp-ID fehlt in der Antwort.");
      }

      const persistedResponse = await dispatch(fetchEventTypeById(savedEventTypeId)).unwrap();
      const persisted = extractEventType(persistedResponse);
      if (!persisted) {
        throw new Error("Speichern fehlgeschlagen: Ereignistyp konnte nicht erneut geladen werden.");
      }

      const persistedDescription = normalizeDescriptionValue(persisted?.description);
      const persistedPipelineId = normalizeOptionalString(persisted?.pipeline_id);
      const persistedStageId = normalizeOptionalString(persisted?.stage_id);

      const mismatchedFields: string[] = [];
      if (persistedDescription !== expectedDescription) mismatchedFields.push("Beschreibung");
      if (persistedPipelineId !== expectedPipelineId) mismatchedFields.push("Pipeline");
      if (persistedStageId !== expectedStageId) mismatchedFields.push("Stage");

      if (mismatchedFields.length > 0) {
        throw new Error(
          `Speichern fehlgeschlagen: ${mismatchedFields.join(", ")} wurde nicht korrekt gespeichert.`,
        );
      }

      dispatch(fetchEventTypes());
      toast.success(payload.id ? "Ereignistyp gespeichert" : "Ereignistyp erstellt");
      setIsModalOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, "Ereignistyp konnte nicht gespeichert werden"));
    }
  };

  const requestDelete = (et: EventType) => {
    setEventTypeToDelete(et);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (!eventTypeToDelete?.id) return;

    dispatch(deleteEventType(eventTypeToDelete.id))
      .unwrap()
      .then(() => {
        toast.success("Ereignistyp gelöscht");
        setIsDeleteModalOpen(false);
        setEventTypeToDelete(null);
      })
      .catch((e) => toast.error(String(e)));
  };

  return (
    <div className="py-6 px-[20px]">
      <ToastContainer position="top-right" autoClose={3000} />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        title="Ereignistyp löschen"
        message="Bist du sicher?"
      />

      <EventTypeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        eventType={editing}
        onSave={handleSave}
      />

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[32px] font-medium text-primary">Ereignistypen</h1>
          <p className="text-sm text-gray-500">
            Erstellen Sie Termin-Vorlagen, die andere Personen buchen können.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNew}
          className="bg-[#002d51] text-white px-4 py-2 rounded-lg hover:bg-[#003d61]"
        >
          + Neuer Ereignistyp
        </button>
      </div>

      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
        {sortedEventTypes.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">
            {loading ? "Lade..." : "Keine Ereignistypen gefunden."}
          </div>
        ) : (
          <div className="divide-y">
            {sortedEventTypes.map((et) => {
              const placeValue = getPlaceValue(et);
              return (
                <div key={et.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900 truncate">{et.title}</p>
                      {et.is_default && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          Standard
                        </span>
                      )}
                    </div>

                    <div className="mt-1 text-sm text-gray-600 flex flex-wrap gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <span className="text-gray-500">Dauer:</span>
                        <span>{et.duration_minutes} min</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="text-gray-500">Ort:</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getPlaceBadgeClass(
                            et.source
                          )}`}
                        >
                          {getPlaceLabel(et.source)}
                        </span>
                      </span>
                      {placeValue && (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <span className="text-gray-500">Details:</span>
                          <span className="truncate max-w-[520px]">{placeValue}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 shrink-0 items-center">
                    {/* Copy booking link */}
                    <button
                      type="button"
                      onClick={() => handleCopyLink(et)}
                      title="Buchungslink kopieren"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-600 text-sm border border-sky-200 transition-colors font-medium"
                    >
                      {copiedId === et.id ? <Check className="h-4 w-4 text-green-500" /> : <Link className="h-4 w-4" />}
                      <span>{copiedId === et.id ? "Kopiert" : "Link kopieren"}</span>
                    </button>

                    {!et.is_default && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(et)}
                          className="px-3 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-sm"
                        >
                          Bearbeiten
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(et)}
                          className="px-3 py-2 rounded-md text-sm bg-red-50 text-red-700 hover:bg-red-100"
                        >
                          Löschen
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
