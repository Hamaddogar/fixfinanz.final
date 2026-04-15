/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { toast } from "react-toastify";
import { Copy, Check, MoreVertical, X, List, ListOrdered, Link } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/redux/store";
import { fetchPipelines } from "@/redux/slices/pipelineSlice";
import {
  fetchEventTypeNotificationSettings,
  updateEventTypeNotificationSetting,
  type EventType,
} from "@/redux/slices/eventTypesSlice";
import { fetchEventTypeNotificationTemplates } from "@/redux/slices/notificationTemplateSlice";
import TemplateEditor from "@/components/notification/TemplateEditor";
import type { EmailTemplate } from "@/components/notification/TemplateCard";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export interface LocationData {
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  latitude: number;
  longitude: number;
  formatted_address: string;
}

const Map = dynamic(() => import("../../app/(admin)/components/Map"), { ssr: false });

const LOCATION_OPTIONS: Array<{ label: string; value: string }> = [
  { label: "Telefon", value: "Phone" },
  { label: "Zoom", value: "Zoom" },
  { label: "Google Meet", value: "Google Meet" },
  { label: "Microsoft Teams", value: "Microsoft Teams" },
  { label: "Vor Ort", value: "Office Location" },
];

const NOTIF_TYPES = [
  { key: "appointment_confirmation", settingKey: "confirmation", labelDe: "Terminbestätigung", labelEn: "Appointment Confirmation" },
  { key: "date_change",              settingKey: "update",       labelDe: "Terminänderung",    labelEn: "Appointment Update" },
  { key: "appointment_reminder",     settingKey: "reminder",     labelDe: "Terminerinnerung",  labelEn: "Appointment Reminder" },
  { key: "appointment_cancellation", settingKey: "cancellation", labelDe: "Terminabsage",      labelEn: "Appointment Cancellation" },
] as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  eventType: EventType | null;
  onSave: (data: Partial<EventType> & { location?: any }) => void;
}

const toAdvisorSlug = (user: { username?: string | null; first_name?: string | null; last_name?: string | null; id?: string } | null): string | null => {
  if (!user) return null;
  if (user.username) return user.username;
  if (user.first_name && user.last_name)
    return `${user.first_name} ${user.last_name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return user.id || null;
};

export default function EventTypeModal({ isOpen, onClose, eventType, onSave }: Props) {
  const isEdit = Boolean(eventType?.id);
  const dispatch = useDispatch<AppDispatch>();
  const pipelines = useSelector((state: RootState) => state.pipeline.pipelines);
  const authUser = useSelector((state: RootState) => state.auth.user);
  const advisorSlug = toAdvisorSlug(authUser);

  // Language preference (mirrors the pattern used in meeting/page.tsx)
  const [preferredLang, setPreferredLang] = useState<"de" | "en">("de");
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("language") || window.localStorage.getItem("locale");
      if (stored?.toLowerCase().startsWith("en")) setPreferredLang("en");
    } catch { /* ignore */ }
  }, []);

  // Tab
  const [activeTab, setActiveTab] = useState("generally");

  // Generally
  const [title, setTitle]         = useState("");
  const [duration, setDuration]   = useState(30);
  const [source, setSource]       = useState("Phone");
  const [link, setLink]           = useState("");
  const [locationData, setLocationData] = useState<LocationData | null>(null);

  // Description
  const [description, setDescription] = useState("");

  // Pipeline
  const [pipelineId, setPipelineId] = useState("");
  const [stageId, setStageId]       = useState("");

  // Notifications (per-type enabled flag)
  const [notifSettings, setNotifSettings] = useState<Record<string, boolean>>({
    confirmation: true, update: true, reminder: true, cancellation: true,
  });
  // Full template editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTemplate, setEditorTemplate] = useState<EmailTemplate | null>(null);
  const [effectChange, setEffectChange] = useState("");
  // Loaded backend templates for this event type (keyed by notification type)
  const [loadedTemplates, setLoadedTemplates] = useState<Record<string, EmailTemplate>>({});

  // Copy URL feedback
  const [copied, setCopied] = useState(false);

  // Rich-text editor ref for description
  const descRef = useRef<HTMLDivElement>(null);
  const descriptionEditorUserInteractedRef = useRef(false);

  const normalizeDescription = useCallback((value: string | null | undefined): string | null => {
    const html = String(value ?? "").trim();
    if (!html) return null;

    const plainText = html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim();

    return plainText ? html : null;
  }, []);

  const syncDescriptionEditor = useCallback((value: string | null | undefined) => {
    const el = descRef.current;
    if (!el) return;
    const next = String(value ?? "");
    if (el.innerHTML === next) return;
    el.innerHTML = next;
  }, []);

  // Bold / Italic / Underline — execCommand is reliable for these
  const execCmd = useCallback((cmd: string) => {
    const el = descRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    document.execCommand(cmd, false);
  }, []);

  // Lists — custom DOM insertion because execCommand('insertOrderedList') is unreliable
  const toggleList = useCallback((type: 'ol' | 'ul') => {
    const el = descRef.current;
    if (!el) return;
    el.focus();

    const sel = window.getSelection();

    // Walk up from the anchor to see if we're already inside a list of this type
    let inList: Element | null = null;
    if (sel?.anchorNode) {
      let node: Node | null = sel.anchorNode;
      while (node && node !== el) {
        if (node instanceof Element && node.tagName.toLowerCase() === type) {
          inList = node;
          break;
        }
        node = node.parentNode;
      }
    }

    if (inList) {
      // Unwrap: replace every <li> with a plain <div>
      const frag = document.createDocumentFragment();
      inList.querySelectorAll('li').forEach(li => {
        const div = document.createElement('div');
        div.innerHTML = li.innerHTML || '<br>';
        frag.appendChild(div);
      });
      inList.replaceWith(frag);
    } else {
      // Insert a new list with one empty item at the current cursor position
      const list = document.createElement(type);
      const li = document.createElement('li');
      li.innerHTML = '<br>';
      list.appendChild(li);

      if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        range.collapse(true);
        range.insertNode(list);
      } else {
        el.appendChild(list);
      }

      // Move caret inside the new <li>
      const r = document.createRange();
      r.setStart(li, 0);
      r.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(r);
    }

    const html = el.innerHTML;
    setDescription(html === '<br>' || html === '<div><br></div>' ? '' : html);
  }, [setDescription]);

  // ----- Load on open -----
  useEffect(() => {
  if (!isOpen) return;
    descriptionEditorUserInteractedRef.current = false;
    setActiveTab("generally");
    setEditorOpen(false);
    setEditorTemplate(null);
    setLoadedTemplates({});

    if (eventType) {
      setTitle(eventType.title || "");
      setDuration(eventType.duration_minutes || 30);
      setSource(eventType.source || "Phone");
      setLink(eventType.link ? String(eventType.link) : "");
      setDescription(eventType.description ? String(eventType.description) : "");
      setPipelineId(eventType.pipeline_id ? String(eventType.pipeline_id) : "");
      setStageId(eventType.stage_id ? String(eventType.stage_id) : "");

      if (eventType.source === "Office Location") {
        setLocationData({
          address1: String(eventType.address1 || ""),
          address2: String(eventType.address2 || ""),
          city: String(eventType.city || ""),
          state: String(eventType.state || ""),
          zip: String(eventType.zip || ""),
          country: String(eventType.country || ""),
          latitude: Number(eventType.latitude || 0),
          longitude: Number(eventType.longitude || 0),
          formatted_address: String(eventType.address1 || ""),
        });
      } else {
        setLocationData(null);
      }
    } else {
      setTitle(""); setDuration(30); setSource("Phone"); setLink("");
      setDescription(""); setPipelineId(""); setStageId(""); setLocationData(null);
    }

    // Fetch pipelines for the Pipeline tab
    dispatch(fetchPipelines());

    // Fetch notification settings + templates for existing event types
    if (eventType?.id) {
      dispatch(fetchEventTypeNotificationSettings(eventType.id)).then((res: any) => {
        if (res.payload?.settings) {
          const s = res.payload.settings;
          setNotifSettings({
            confirmation: s.confirmation ?? true,
            update: s.update ?? true,
            reminder: s.reminder ?? true,
            cancellation: s.cancellation ?? true,
          });
        }
      });
      // Load saved templates
      dispatch(fetchEventTypeNotificationTemplates(eventType.id)).then((res: any) => {
        if (Array.isArray(res.payload?.data)) {
          const map: Record<string, EmailTemplate> = {};
          for (const t of res.payload.data) {
            map[t.type] = {
              id: t.type,
              title: t.title,
              description: "",
              isActive: t.is_enabled ?? true,
              body: t.body,
              cc_emails: t.cc_emails || [],
              signature_id: t.signature_id || null,
              backendId: t.id,
              category: t.category,
              type: t.type,
              isFromBackend: true,
              is_enabled: t.is_enabled ?? true,
            };
          }
          setLoadedTemplates(map);
        }
      });
    } else {
      setNotifSettings({ confirmation: true, update: true, reminder: true, cancellation: true });
      setLoadedTemplates({});
    }
  }, [isOpen, eventType, dispatch]);

  const showLinkField = useMemo(() =>
    source === "Zoom" || source === "Google Meet" || source === "Microsoft Teams"
  , [source]);
  const showMap = source === "Office Location";

  // NOTE: link/locationData are cleared only in the source onChange handler below,
  // NOT in a useEffect, so they are never wiped when the form is loading from eventType.

  // Sync description HTML into the contentEditable div when the modal opens
  // TabsContent may mount lazily; ensure editor receives current description when Description tab opens.
  useEffect(() => {
    if (!isOpen || activeTab !== "description") return;
    if (descriptionEditorUserInteractedRef.current) return;
    syncDescriptionEditor(description);
  }, [isOpen, activeTab, description, syncDescriptionEditor]);

  // Close on Escape (but not while TemplateEditor is open)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !editorOpen) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, editorOpen, onClose]);

  // Notification toggle (settingKey maps to backend type like 'confirmation', 'update', etc.)
  const handleNotifToggle = useCallback((settingKey: string, enabled: boolean) => {
    setNotifSettings(prev => ({ ...prev, [settingKey]: enabled }));
    toast.success(enabled ? "Benachrichtigung aktiviert" : "Benachrichtigung deaktiviert");
    if (eventType?.id) {
      dispatch(updateEventTypeNotificationSetting({ eventTypeId: eventType.id, type: settingKey, is_enabled: enabled }))
        .unwrap()
        .catch(() => {
          setNotifSettings(prev => ({ ...prev, [settingKey]: !enabled }));
          toast.error("Einstellung konnte nicht gespeichert werden");
        });
    }
  }, [dispatch, eventType]);

  // Open template editor for a notification type
  const handleOpenEditor = useCallback((notifType: { key: string; settingKey: string; labelDe: string; labelEn: string }) => {
    const label = preferredLang === "en" ? notifType.labelEn : notifType.labelDe;
    const existing = loadedTemplates[notifType.key];
    const template: EmailTemplate = existing ?? {
      id: notifType.key,
      title: label,
      description: label,
      isActive: notifSettings[notifType.settingKey] !== false,
      category: "event_type",
      type: notifType.key,
      isFromBackend: false,
    };
    setEditorTemplate(template);
    setEditorOpen(true);
  }, [loadedTemplates, notifSettings, preferredLang]);

  // After editor closes, refresh the templates list
  const handleEditorClose = useCallback(() => {
    setEditorOpen(false);
    setEditorTemplate(null);
    if (eventType?.id) {
      dispatch(fetchEventTypeNotificationTemplates(eventType.id)).then((res: any) => {
        if (Array.isArray(res.payload?.data)) {
          const map: Record<string, EmailTemplate> = {};
          for (const t of res.payload.data) {
            map[t.type] = {
              id: t.type,
              title: t.title,
              description: "",
              isActive: t.is_enabled ?? true,
              body: t.body,
              cc_emails: t.cc_emails || [],
              signature_id: t.signature_id || null,
              backendId: t.id,
              category: t.category,
              type: t.type,
              isFromBackend: true,
              is_enabled: t.is_enabled ?? true,
            };
          }
          setLoadedTemplates(map);
        }
      });
    }
  }, [dispatch, eventType]);

  // Stages of currently selected pipeline
  const selectedPipeline = useMemo(() =>
    pipelines.find((p) => String(p.id) === pipelineId), [pipelines, pipelineId]
  );
  const stages = useMemo(() => selectedPipeline?.stages || [], [selectedPipeline]);

  // Booking URL — show actual slug when saved, or derive a preview from the current title
  const bookingUrl = useMemo(() => {
    const advisor = advisorSlug || eventType?.user_id;
    if (!advisor) return null;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const slug =
      eventType?.slug ||
      (title.trim()
        ? title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        : null);
    if (!slug) return null;
    return `${origin}/${advisor}/${slug}`;
  }, [eventType, advisorSlug, title]);

  const handleCopyUrl = () => {
    if (!bookingUrl) return;
    navigator.clipboard.writeText(bookingUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Main save
  const handleSubmit = () => {
    if (!title.trim()) { toast.warning("Bitte Titel eingeben"); return; }
    if (!duration || duration < 1) { toast.warning("Bitte Dauer angeben"); return; }
    if (showLinkField && !link.trim()) { toast.warning("Bitte Link eingeben"); return; }
    if (showMap && !locationData) { toast.warning("Bitte Standort wählen"); return; }

    const currentDescription = descRef.current?.innerHTML ?? description;
    const normalizedDescription = normalizeDescription(currentDescription);

    const payload: any = {
      ...(eventType?.id ? { id: eventType.id } : {}),
      title: title.trim(),
      duration_minutes: Number(duration),
      source,
      description: normalizedDescription,
      pipeline_id: pipelineId || null,
      stage_id: stageId || null,
    };

    if (showMap) {
      payload.link = null;
      payload.location = {
        address1: locationData!.address1, address2: locationData!.address2,
        city: locationData!.city, state: locationData!.state,
        zip: locationData!.zip, country: locationData!.country,
        latitude: locationData!.latitude, longitude: locationData!.longitude,
      };
    } else if (showLinkField) {
      let fl = link.trim();
      if (!fl.startsWith("http://") && !fl.startsWith("https://")) fl = `https://${fl}`;
      payload.link = fl;
    } else {
      payload.link = null;
    }

    setDescription(currentDescription);
    onSave(payload);
  };

  return (
    <>
      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-50 bg-black/50" onClick={onClose} />
          {/* Modal panel */}
          <div
            className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-lg w-full max-h-[90vh] overflow-y-auto"
            style={{ maxWidth: '42rem' }}
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg font-medium text-[#002d51]">
                {isEdit ? "Ereignistyp bearbeiten" : "Neuer Ereignistyp"}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-sm opacity-70 hover:opacity-100 text-gray-500 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 py-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="w-full justify-start bg-gray-100 h-auto p-1 gap-1 rounded-lg mb-4 overflow-x-auto flex-nowrap">
              <TabsTrigger value="generally"   className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow">Allgemein</TabsTrigger>
              <TabsTrigger value="description" className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow">Beschreibung</TabsTrigger>
              <TabsTrigger value="booking"     className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow">Buchungsseite</TabsTrigger>
              <TabsTrigger value="notification" className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow">Benachrichtigung</TabsTrigger>
              <TabsTrigger value="pipeline"    className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow">Pipeline</TabsTrigger>
            </TabsList>

            {/* ───── Generally ───── */}
            <TabsContent value="generally" className="space-y-5">
              <div>
                <label className="block mb-1.5 text-sm font-medium text-gray-700">Titel</label>
                <input
                  type="text" value={title} onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20"
                  placeholder="z.B. Kennenlerngespräch"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Dauer (Minuten)</label>
                  <input
                    type="number" min={1} value={duration} onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20"
                  />
                </div>
                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Ort / Kanal</label>
                  <select
                    value={source}
                    onChange={(e) => {
                      const newSource = e.target.value;
                      setSource(newSource);
                      // Clear derived fields only when the user manually changes the source
                      if (newSource === "Phone" || newSource === "Office Location") setLink("");
                      if (newSource !== "Office Location") setLocationData(null);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20 bg-white"
                  >
                    {LOCATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>

              {showLinkField && (
                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Meeting-Link</label>
                  <input
                    type="url" value={link} onChange={(e) => setLink(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20"
                    placeholder="https://..."
                  />
                </div>
              )}

              {showMap && (
                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Standort</label>
                  <div className="h-80 border border-gray-300 rounded-md overflow-hidden shadow-sm">
                    <Map onSelectLocation={setLocationData} initialLocation={locationData || undefined} />
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ───── Description ───── */}
            <TabsContent value="description">
              <div className="space-y-3">
                <label className="block mb-2 text-lg font-semibold text-gray-800">Beschreibung</label>

                <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                  {/* Formatting toolbar */}
                  <div className="flex items-center gap-0.5 px-2 py-2 border-b border-gray-100 bg-white">
                    <button
                      type="button"
                      title="Bold"
                      onMouseDown={(e) => { e.preventDefault(); execCmd('bold'); }}
                      className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 text-sm font-bold"
                    >B</button>
                    <button
                      type="button"
                      title="Italic"
                      onMouseDown={(e) => { e.preventDefault(); execCmd('italic'); }}
                      className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600 text-sm italic"
                    >I</button>
                    <button
                      type="button"
                      title="Underline"
                      onMouseDown={(e) => { e.preventDefault(); execCmd('underline'); }}
                      className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 text-sm underline"
                    >U</button>
                    <div className="w-px h-5 bg-gray-200 mx-1" />
                    <button
                      type="button"
                      title="Ordered list"
                      onMouseDown={(e) => { e.preventDefault(); toggleList('ol'); }}
                      className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
                    ><ListOrdered className="h-4 w-4" /></button>
                    <button
                      type="button"
                      title="Unordered list"
                      onMouseDown={(e) => { e.preventDefault(); toggleList('ul'); }}
                      className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700"
                    ><List className="h-4 w-4" /></button>
                  </div>

                  {/* Editable area */}
                  <div className="relative">
                    {!description.replace(/<[^>]*>/g, '').trim() && (
                      <div className="absolute top-3 left-4 text-sm text-gray-400 pointer-events-none select-none">
                        Describe this type of event here in this text...
                      </div>
                    )}
                    <div
                      ref={descRef}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(e) => {
                        descriptionEditorUserInteractedRef.current = true;
                        const html = (e.currentTarget as HTMLDivElement).innerHTML;
                        setDescription(html === '<br>' || html === '<div><br></div>' ? '' : html);
                      }}
                      className="min-h-[200px] px-4 py-3 text-sm text-gray-700 focus:outline-none leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:ml-1"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ───── Booking Page ───── */}
            <TabsContent value="booking">
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Buchungslink</p>
                  {bookingUrl ? (
                    <>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm text-gray-700 break-all">
                          {bookingUrl}
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyUrl}
                          className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-600 text-sm border border-sky-200 transition-colors font-medium"
                        >
                          {copied ? <Check className="h-4 w-4 text-green-500" /> : <Link className="h-4 w-4" />}
                          <span>{copied ? "Kopiert" : "Link kopieren"}</span>
                        </button>
                      </div>
                      {!eventType?.slug && (
                        <p className="text-xs text-amber-600 mt-1.5">
                          Vorschau – der Link wird nach dem Speichern aktiv.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="px-4 py-6 bg-gray-50 border border-dashed border-gray-300 rounded-md text-center">
                      <p className="text-sm text-gray-500">Bitte Titel eingeben, um den Link zu sehen.</p>
                    </div>
                  )}
                </div>
                <div className="text-xs text-gray-400">
                  Teilen Sie diesen Link mit Ihren Kunden, damit diese direkt einen Termin buchen können.
                </div>
              </div>
            </TabsContent>

            {/* ───── Notification ───── */}
            <TabsContent value="notification">
              {!isEdit && (
                <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mb-3">
                  Bitte speichern Sie zuerst diesen Ereignistyp, um Benachrichtigungsvorlagen zu konfigurieren.
                </p>
              )}
              <div className="space-y-1">
                {NOTIF_TYPES.map((notif) => {
                  const { key, settingKey, labelDe, labelEn } = notif;
                  const label = preferredLang === "en" ? labelEn : labelDe;
                  const isEnabled = notifSettings[settingKey] !== false;
                  const hasTemplate = Boolean(loadedTemplates[key]?.backendId);
                  return (
                    <div key={key} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-800">{label}</span>
                        {hasTemplate && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">Vorlage gespeichert</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        {/* Toggle switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isEnabled}
                          onClick={() => handleNotifToggle(settingKey, !isEnabled)}
                          disabled={!isEdit}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
                            isEnabled ? "bg-green-400" : "bg-gray-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform ${
                              isEnabled ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>

                        {/* 3-dot button — directly opens editor */}
                        <button
                          type="button"
                          disabled={!isEdit}
                          onClick={() => handleOpenEditor(notif)}
                          className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-gray-100 text-gray-500 hover:text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </TabsContent>

            {/* ───── Pipeline ───── */}
            <TabsContent value="pipeline">
              <div className="space-y-5">
                <p className="text-sm text-gray-500">
                  Wählen Sie die Pipeline und Phase, in die neue Leads aus diesem Ereignistyp eingetragen werden sollen.
                </p>

                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Pipeline</label>
                  <select
                    value={pipelineId}
                    onChange={(e) => { setPipelineId(e.target.value); setStageId(""); }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20 bg-white"
                  >
                    <option value="">-- Pipeline wählen --</option>
                    {pipelines.map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1.5 text-sm font-medium text-gray-700">Phase</label>
                  <select
                    value={stageId}
                    onChange={(e) => setStageId(e.target.value)}
                    disabled={!pipelineId}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#002d51]/20 bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Phase wählen --</option>
                    {stages.map((s) => (
                      <option key={s.id} value={String(s.id)}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Footer */}
          <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-gray-200">
            <button
              type="button" onClick={onClose}
              className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 text-sm hover:bg-gray-50"
            >
              Abbrechen
            </button>
            {activeTab !== "booking" && activeTab !== "notification" && (
              <button
                type="button" onClick={handleSubmit}
                className="px-4 py-2 rounded-md bg-[#002d51] text-white text-sm hover:bg-[#003d61]"
              >
                {isEdit ? "Speichern" : "Erstellen"}
              </button>
            )}
          </div>
        </div>
          </div>
        </>
      )}
    {typeof window !== "undefined" && createPortal(
      <TemplateEditor
        isOpen={editorOpen}
        onClose={handleEditorClose}
        template={editorTemplate}
        eventTypeId={eventType?.id || ""}
        setEffectChange={setEffectChange}
        effectChange={effectChange}
      />,
      document.body
    )}
    </>
  );
}
