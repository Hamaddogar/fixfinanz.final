// components/notification/TemplateEditor.tsx
import React, { useState, useEffect, useRef, useMemo } from "react";
import { IoClose } from "react-icons/io5";
import Link from "next/link";
import { Editor as PrimeEditor } from "primereact/editor";
import Quill from "quill";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/redux/store";
import {
  createPipelineNotificationTemplate,
  updatePipelineNotificationTemplate,
  createEventTypeNotificationTemplate,
  updateEventTypeNotificationTemplate,
  NotificationCategory,
  NotificationType,
} from "@/redux/slices/notificationTemplateSlice";
import { EmailSignature, fetchEmailSignatures } from "@/redux/slices/emailSignatureSlice";
import { toast } from "react-toastify";
import { EmailTemplate } from "./TemplateCard";
import TestEmailDialog from "./TestEmailDialog";
import { Button } from "@/components/ui/button";

interface TemplateEditorProps {
  setEffectChange: (value: string) => void;
  effectChange: string;
  isOpen: boolean;
  onClose: () => void;
  template: EmailTemplate | null;
  /** Pass one of pipelineId OR eventTypeId to determine save target */
  pipelineId?: string;
  eventTypeId?: string;
}

type PlaceholderInfo = {
  value: string;
  display: string;
  colorClass: string;
  borderColorClass: string;
  hoverBgClass: string;
};

// Template mapping for backend integration
const templateMapping = {
  "video-confirmation": {
    category: "video_consultation",
    type: "appointment_confirmation",
  },
  "video-change": { category: "video_consultation", type: "date_change" },
  "video-cancellation": {
    category: "video_consultation",
    type: "appointment_cancellation",
  },
  "video-reminder": {
    category: "video_consultation",
    type: "appointment_reminder",
  },
  "phone-confirmation": {
    category: "telephone_appointments",
    type: "appointment_confirmation",
  },
  "lead-advisor": { category: "lead_notification", type: "for_advisor" },
  // Normal lead customer confirmation (BC2 leads)
  "lead-customer": { category: "lead_notification", type: "for_customer" },
  // CEO leads customer confirmation
  "lead-customer-ceo": {
    category: "ceo_lead_notification",
    type: "for_customer",
  },
};

// Default template bodies
const getDefaultTemplateBody = (templateId: string): string => {
  const defaultBodies: Record<string, string> = {
    "video-confirmation": `Hallo [customer_name],

Deine Video-Beratung wurde bestätigt.

Details:
- Datum: [appointment_date]
- Zeit: [appointment_time]
- Dauer: [duration]
- Meeting Link: [meeting_link]

Bitte erscheine pünktlich zum Termin. Solltest du den Termin verschieben müssen oder Fragen haben, kontaktiere uns bitte.

Beste Grüße
dein Team Fixfinanz`,

    "video-change": `Hallo [customer_name],

Deine Video-Beratung wurde verschoben.

Neue Details:
- Datum: [appointment_date]
- Zeit: [appointment_time]
- Dauer: [duration]
- Meeting Link: [meeting_link]

Bitte beachte die neue Zeit und erscheine pünktlich zum aktualisierten Termin. Solltest du Fragen haben, kontaktiere uns bitte.

Beste Grüße
dein Team Fixfinanz`,

    "video-cancellation": `Hallo [customer_name],

Leider müssen wir deinen Termin für die Video-Beratung am [appointment_date] um [appointment_time] absagen.

Wir entschuldigen uns und bitten um dein Verständnis. Bitte kontaktiere uns, um deinen Termin nach Belieben neu zu vereinbaren.

Beste Grüße
dein Team Fixfinanz`,

    "video-reminder": `Hallo [customer_name],

Dies ist eine Erinnerung an deine bevorstehende Video-Beratung in 1 Stunde.

Details:
- Datum: [appointment_date]
- Zeit: [appointment_time]
- Dauer: [duration]
- Meeting Link: [meeting_link]

Bitte erscheine pünktlich zum Termin. Solltest du den Termin verschieben müssen oder Fragen haben, kontaktiere uns bitte.

Beste Grüße
dein Team Fixfinanz`,

    "phone-confirmation": `Hallo [customer_name],

Deine telefonische Beratung wurde bestätigt.

Details:
- Datum: [appointment_date]
- Zeit: [appointment_time]
- Dauer: [duration]

Wir rufen dich zur vereinbarten Zeit an. Solltest du den Termin verschieben müssen oder Fragen haben, kontaktiere uns bitte.

Beste Grüße
dein Team Fixfinanz`,

    "lead-advisor": `Du hast eine neue Kundenanfrage von [customer_name] erhalten.

Lead-Nummer: [lead_number]
Lead-E-Mail: [customer_email]

Logge dich jetzt direkt bei www.fixfinanz.de ein und überprüfe deine neue Kundenanfrage.`,

    "lead-customer": `Hallo [customer_name],

Danke für dein Interesse an unseren Dienstleistungen. Wir haben deine Anfrage erhalten und werden uns in Kürze bei dir melden.

Einer unserer Finanzberater wird sich innerhalb von 24 Stunden mit dir in Verbindung setzen, um deine Bedürfnisse zu besprechen.

Beste Grüße
dein Team Fixfinanz`,

    "lead-customer-ceo": `Hallo [customer_name]

wie versprochen, erhälst du du hiermit deinen kostenlosen Zugang zu unserem Tool MitarbeiterPro.
Messe kostenlos die tatsächliche Stimmung deiner Mitarbeiter

Klicke jetzt hier, um in dein persönlicher Dashboard zu gelangen:

[Magic_Registration_Link]

Nach dem Login findest du sofort dein erstes fertiges Analyse-Formular, das du direkt mit deinem Team teilen kannst.
Ich freue mich darauf, die Ergebnisse gemeinsam mit dir auszuwerten.

Beste Grüße
dein Team Fixfinanz`,

    // ── Event-type notification templates ──
    "appointment_confirmation": `Hallo [customer_name],

Ihr Termin wurde erfolgreich bestätigt.

Details:
- Datum: [appointment_date]
- Uhrzeit: [appointment_time]
- Dauer: [duration]
- Art des Gesprächs: [meeting_type]

Bei Fragen oder falls Sie den Termin verschieben müssen, kontaktieren Sie uns bitte.

Beste Grüße
dein Team Fixfinanz`,

    "date_change": `Hallo [customer_name],

Ihr Termin wurde auf einen neuen Zeitpunkt verlegt.

Neue Details:
- Datum: [appointment_date]
- Uhrzeit: [appointment_time]
- Dauer: [duration]
- Art des Gesprächs: [meeting_type]

Bitte notieren Sie sich den neuen Termin. Sollten Sie Fragen haben, stehen wir Ihnen gerne zur Verfügung.

Beste Grüße
dein Team Fixfinanz`,

    "appointment_reminder": `Hallo [customer_name],

Dies ist eine Erinnerung an Ihren bevorstehenden Termin.

Details:
- Datum: [appointment_date]
- Uhrzeit: [appointment_time]
- Dauer: [duration]
- Art des Gesprächs: [meeting_type]

Bitte erscheinen Sie pünktlich. Falls Sie den Termin nicht wahrnehmen können, benachrichtigen Sie uns bitte rechtzeitig.

Beste Grüße
dein Team Fixfinanz`,

    "appointment_cancellation": `Hallo [customer_name],

leider müssen wir Ihren Termin absagen.

Termin: [appointment_date] [appointment_time] Uhr

Wir entschuldigen uns für die entstandenen Unannehmlichkeiten.
Bitte kontaktieren Sie uns, damit wir einen neuen Termin vereinbaren können.

Vielen Dank für Ihr Verständnis.

Beste Grüße
Dein Team Fixfinanz`,
  };

  return defaultBodies[templateId] || `Hallo [customer_name],

Dies ist eine Vorlage für ${templateId}.

Passe den Inhalt nach Bedarf an.

Beste Grüße
dein Team Fixfinanz`;
};

const header = () => {
  return `<div class="lop" style="background-color: #101d48; pointer-events: none; color: white; padding: 8px; margin-bottom: 16px; text-align: center;"><h3 class="lop" style="font-weight: bold; padding: 8px; width: 100%;">FixFinanz</h3></div>`;
}

const footer = () => {
  return `<div style="background-color: #101d48; pointer-events: none; color: white; padding: 16px 8px 8px 8px; text-align: center; margin-top: 24px;">
  <div style="margin-bottom: 4px;">Beste Grüße</div>
  <div>dein Team Fixfinanz</div>
  <div style="font-size: 13px;">Copyright © ${new Date().getFullYear()} Fixfinanz. Alle Rechte vorbehalten.</div>
</div>`;
}

const TemplateEditor: React.FC<TemplateEditorProps> = ({
  setEffectChange,
  isOpen,
  onClose,
  template,
  pipelineId,
  eventTypeId,
}) => {
  const isEventTypeMode = Boolean(eventTypeId) && !pipelineId;
  // Special handling for lead notification templates
  const isLeadAdvisorTemplate = !!template &&
    (template.id === "lead-advisor" ||
      ((template.category === "lead_notification" ||
        template.category === "ceo_lead_notification") &&
        template.type === "for_advisor"));

  const isLeadCustomerTemplate = !!template &&
    (template.id === "lead-customer" ||
      template.id === "lead-customer-ceo" ||
      ((template.category === "lead_notification" ||
        template.category === "ceo_lead_notification") &&
        template.type === "for_customer"));

  const isLeadNotificationTemplate =
    isLeadAdvisorTemplate || isLeadCustomerTemplate;

  const [bodyContent, setBodyContent] = useState("");
  const bodyContentRef = useRef(bodyContent);
  // Incrementing this key forces PrimeEditor to remount after bodyContent is set,
  // guaranteeing Quill always initialises with real content (never an empty string).
  const [editorKey, setEditorKey] = useState(0);
  // editorReady gates PrimeEditor's presence in the DOM.
  // Set true only by loadTemplateData (after content is ready),
  // set false only by the reset effect (on close) — never by Quill events.
  const [editorReady, setEditorReady] = useState(false);
  const signatures = useSelector((state: RootState) => state.emailSignature.signatures);

  useEffect(() => {
    bodyContentRef.current = bodyContent;
  }, [bodyContent]);
  const editorValue = useMemo(() => {
    // Return empty string for empty content
    if (!bodyContent.trim()) {
      return '';
    }

    // If content already contains HTML (from Quill or saved backend), return as-is
    if (/<[a-z][\s\S]*>/i.test(bodyContent)) {
      return bodyContent;
    }

    // Format plain text into paragraphs
    return bodyContent
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => `<p style="font-size: medium; color: rgb(0, 0, 0); font-family: -apple-system, BlinkMacSystemFont, sans-serif;">${line}</p>`)
      .join('\n');
  }, [bodyContent]);

  const [subjectText, setSubjectText] = useState("");
  const [testEmailOpen, setTestEmailOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const [apiTemplate, setApiTemplate] = useState<{
    id: string;
    user_id: string;
    category: string;
    type: string;
    title: string;
    body: string;
    cc_emails: string[];
    signature_id: string | null;
    is_default: boolean;
    created_at: string;
    updated_at: string;
  } | null>(null);
  const [ccEmails, setCcEmails] = useState<string>("");
  const [selectedSignatureId, setSelectedSignatureId] = useState<string | null>(null);

  const editorRef = useRef<PrimeEditor | null>(null);

  const placeholders: PlaceholderInfo[] = [
    {
      value: "[customer_name]",
      display: "Kundenname",
      colorClass: "text-gray-600",
      borderColorClass: "border-gray-600",
      hoverBgClass: "hover:bg-gray-600",
    },
    {
      value: "[appointment_date]",
      display: "Date",
      colorClass: "text-green-600",
      borderColorClass: "border-green-600",
      hoverBgClass: "hover:bg-green-600",
    },
    {
      value: "[appointment_time]",
      display: "Appointment Time",
      colorClass: "text-red-600",
      borderColorClass: "border-red-600",
      hoverBgClass: "hover:bg-red-600",
    },
    {
      value: "[duration]",
      display: "Duration",
      colorClass: "text-yellow-600",
      borderColorClass: "border-yellow-600",
      hoverBgClass: "hover:bg-yellow-600",
    },
    {
      value: "[meeting_link]",
      display: "Meeting Link",
      colorClass: "text-cyan-600",
      borderColorClass: "border-cyan-600",
      hoverBgClass: "hover:bg-cyan-600",
    },
    {
      value: "[meeting_type]",
      display: "Meeting Type",
      colorClass: "text-blue-600",
      borderColorClass: "border-blue-600",
      hoverBgClass: "hover:bg-blue-600",
    },
    {
      value: "[registration_link]",
      display: "Registration Link",
      colorClass: "text-gray-800",
      borderColorClass: "border-gray-800",
      hoverBgClass: "hover:bg-gray-800",
    },
    {
      value: "[customer_email]",
      display: "Lead Email",
      colorClass: "text-blue-600",
      borderColorClass: "border-blue-600",
      hoverBgClass: "hover:bg-blue-600",
    },
    {
      value: "[lead_number]",
      display: "Lead Nummer",
      colorClass: "text-indigo-600",
      borderColorClass: "border-indigo-600",
      hoverBgClass: "hover:bg-indigo-600",
    },
  ];

  // For lead notification emails (advisor + customer), only these placeholders are relevant
  const leadNotificationAllowedPlaceholders = ["[customer_name]", "[lead_number]", "[customer_email]", "[Magic_Registration_Link]"];

  const insertPlaceholder = (placeholder: string) => {
    try {
      console.log("Inserting placeholder:", placeholder);

      if (!editorRef.current) {
        console.error("Editor ref is not available");
        setBodyContent((prev) => prev + " " + placeholder);
        return;
      }

      const editorInstance = editorRef.current?.getQuill() as Quill | undefined;

      if (!editorInstance) {
        console.error("Could not get Quill instance from ref");
        setBodyContent((prev) => prev + " " + placeholder);
        return;
      }

      console.log("Quill instance found");
      editorInstance.focus();

      let range = editorInstance.getSelection();
      console.log("Initial range:", range);

      if (!range) {
        console.log("No selection found, setting cursor at end");
        const length = editorInstance.getLength();
        editorInstance.setSelection(length - 1, 0);
        range = editorInstance.getSelection();
        console.log("Created range:", range);
      }

      if (!range) {
        console.log("Still no range, using default position");
        range = { index: 0, length: 0 };
      }

      console.log("Inserting at position:", range.index);
      editorInstance.insertText(range.index, placeholder);
      editorInstance.setSelection(range.index + placeholder.length, 0);

      const htmlContent = editorInstance.root.innerHTML;
      console.log("New content generated");
      setBodyContent(htmlContent);
    } catch (error) {
      console.error("Error inserting placeholder:", error);
      setBodyContent((prev) => prev + " " + placeholder);
    }
  };

  const [emails, setEmails] = useState<string[]>([]);

  // Reset all state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setBodyContent("");
      setSubjectText("");
      setApiTemplate(null);
      setEmails([]);
      setCcEmails("");
      setSelectedSignatureId(null);
      setTestEmailOpen(false);
      setLoading(true);
      setEditorReady(false);
      // NOTE: editorKey is intentionally NOT reset here.
      // loadTemplateData always increments it, so the key is always unique
      // on each open and PrimeEditor always remounts with real content.
    }
  }, [isOpen]);

  // Load template data when modal opens
  useEffect(() => {
    const loadTemplateData = async () => {
      if (!isOpen || !template) return;

      setLoading(true);
      try {
        dispatch(fetchEmailSignatures());

        // Check if template has backend data already
        if (template.backendId && template.body) {
          // Template exists in backend, load it directly
          setApiTemplate({
            id: template.backendId,
            user_id: "",
            category: template.category || "",
            type: template.type || "",
            title: template.title,
            body: template.body,
            cc_emails: template.cc_emails || [],
            signature_id: template.signature_id || null,
            is_default: false,
            created_at: "",
            updated_at: ""
          });

          setSelectedSignatureId(template.signature_id || null);

          const rawBody = template.body || "";

          if (isLeadNotificationTemplate) {
            // For lead-notification templates, we want plain text in the small textarea
            let normalizedBody = rawBody;

            // If it looks like HTML (Quill/header/footer), strip tags to get readable text
            if (/<[a-z][\s\S]*>/i.test(normalizedBody)) {
              normalizedBody = normalizedBody
                .replace(/<[^>]+>/g, "\n")
                .replace(/\n{2,}/g, "\n")
                .trim();
            }

            // For advisor: enforce fixed subject and migrate from old English default to new German default
            if (
              isLeadAdvisorTemplate &&
              (rawBody.includes("New Lead Notification") ||
                rawBody.includes("A new customer request has been received."))
            ) {
              normalizedBody = getDefaultTemplateBody(template.id);
            }

            // For customer request: if result is empty, fall back to its default body
            if (isLeadCustomerTemplate && !normalizedBody) {
              normalizedBody = getDefaultTemplateBody(template.id);
            }

            if (isLeadAdvisorTemplate) {
              // Advisor notification subject stays fixed, per product requirements.
              setSubjectText("Neue Kundenanfrage - Fixfinanz");
            } else {
              // For customer-facing lead emails (including CEO leads), always use
              // the subject from the saved template so it is truly editable.
              setSubjectText(template.title);
            }

            setBodyContent(normalizedBody);
          } else {
            // Non lead-notification templates keep existing rich-text HTML behavior
            setSubjectText(template.title);
            setBodyContent(template.body);
            setEditorKey((k) => k + 1);
            setEditorReady(true);
          }

          setEmails(template.cc_emails || []);
        } else {
          // Template doesn't exist in backend, use default content
          setApiTemplate(null);
          setSelectedSignatureId(null);

          // For the lead notification to the financial advisor, use a fixed default subject
          if (isLeadAdvisorTemplate) {
            setSubjectText("Neue Kundenanfrage - Fixfinanz");
          } else if (isLeadCustomerTemplate && template.id === "lead-customer-ceo") {
            // Default subject for CEO leads customer notification
            setSubjectText("Dein kostenloser Mitarbeiter-Check - MitarbeiterPro");
          } else {
            setSubjectText(template.title);
          }

          const rawDefault = getDefaultTemplateBody(template.id);
          // Pre-format plain-text defaults as HTML so PrimeEditor receives
          // ready-to-render HTML content on mount (never a plain-text string).
          const defaultBody = /<[a-z][\s\S]*>/i.test(rawDefault)
            ? rawDefault
            : rawDefault
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0)
                .map((line) => `<p>${line}</p>`)
                .join('');
          setBodyContent(defaultBody);
          setEditorKey((k) => k + 1);
          setEditorReady(true);
          setEmails([]);
        }
      } catch (err) {
        console.log("Error loading template:", err);
        setApiTemplate(null);
        setSelectedSignatureId(null);

        if (isLeadAdvisorTemplate) {
          setSubjectText("Neue Kundenanfrage - Fixfinanz");
        } else if (isLeadCustomerTemplate && template.id === "lead-customer-ceo") {
          setSubjectText("Dein kostenloser Mitarbeiter-Check - MitarbeiterPro");
        } else {
          setSubjectText(template.title);
        }

        const defaultBody = getDefaultTemplateBody(template.id);
        setBodyContent(defaultBody);
        setEmails([]);
      } finally {
        setLoading(false);
      }
    };

    loadTemplateData();
  }, [isOpen, template, dispatch]);

  if (!isOpen || !template) return null;

  const handleOutsideClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleSave = async (opt?: boolean, redpEmail?: string) => {
    const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
    const user = userStr ? JSON.parse(userStr) : null;
    const userId = user?.id;

    // Update emails array
    const updatedEmails = opt
      ? ccEmails.trim()
        ? [...emails, ccEmails.trim()]
        : [...emails]
      : emails.filter((e: string) => e !== redpEmail);

    // Get category and type from template
    const { category, type } = template.category && template.type
      ? { category: template.category, type: template.type }
      : templateMapping[template.id as keyof typeof templateMapping] || { category: "", type: "" };

    if (!category || !type) {
      toast.error("Invalid template configuration");
      return;
    }

    try {
      setLoading(true);

    // Check if template exists in backend (has backendId or apiTemplate with id)
      const isExistingTemplate = template.backendId || (apiTemplate?.id);

      if (isExistingTemplate) {
        // Update existing template
        const templateId = template.backendId || apiTemplate!.id;

        let resultAction;
        if (isEventTypeMode) {
          resultAction = await dispatch(updateEventTypeNotificationTemplate({
            eventTypeId: eventTypeId!,
            templateId,
            title: subjectText,
            body: bodyContent,
            cc_emails: updatedEmails.flat().filter(email => email && email.trim()),
            signature_id: selectedSignatureId || null,
          }));
        } else {
          resultAction = await dispatch(updatePipelineNotificationTemplate({
            pipelineId: pipelineId!,
            templateId,
            title: subjectText,
            body: bodyContent,
            cc_emails: updatedEmails.flat().filter(email => email && email.trim()),
            signature_id: selectedSignatureId || null,
          }));
        }

        const isSuccess = isEventTypeMode
          ? updateEventTypeNotificationTemplate.fulfilled.match(resultAction)
          : updatePipelineNotificationTemplate.fulfilled.match(resultAction);

        if (isSuccess) {
          const updatedTemplate = resultAction.payload;

          if (updatedTemplate) {
            setApiTemplate({
              id: updatedTemplate.id || templateId,
              user_id: updatedTemplate.user_id || userId || "",
              category: updatedTemplate.category || category,
              type: updatedTemplate.type || type,
              title: updatedTemplate.title || subjectText,
              body: updatedTemplate.body || bodyContent,
              cc_emails: updatedTemplate.cc_emails || updatedEmails.flat().filter(email => email && email.trim()),
              signature_id: updatedTemplate.signature_id ?? selectedSignatureId ?? null,
              is_default: updatedTemplate.is_default || false,
              created_at: updatedTemplate.created_at || apiTemplate?.created_at || new Date().toISOString(),
              updated_at: updatedTemplate.updated_at || new Date().toISOString()
            });
          }

          toast.success("Template updated successfully!");
          onClose();

        } else {
          throw new Error(
            typeof resultAction.payload === "string"
              ? resultAction.payload
              : "Failed to update template"
          );
        }
      } else {
        // Create new template
        let resultAction;
        if (isEventTypeMode) {
          resultAction = await dispatch(createEventTypeNotificationTemplate({
            eventTypeId: eventTypeId!,
            type: type,
            title: subjectText,
            body: bodyContent,
            cc_emails: updatedEmails.flat().filter(email => email && email.trim()),
            signature_id: selectedSignatureId || null,
          }));
        } else {
          resultAction = await dispatch(createPipelineNotificationTemplate({
            pipelineId: pipelineId!,
            category: category as NotificationCategory,
            type: type as NotificationType,
            title: subjectText,
            body: bodyContent,
            cc_emails: updatedEmails.flat().filter(email => email && email.trim()),
            signature_id: selectedSignatureId || null,
          }));
        }

        const isSuccess = isEventTypeMode
          ? createEventTypeNotificationTemplate.fulfilled.match(resultAction)
          : createPipelineNotificationTemplate.fulfilled.match(resultAction);

        if (isSuccess) {
          const savedTemplate = resultAction.payload;

          if (savedTemplate && savedTemplate.id) {
            setApiTemplate({
              id: savedTemplate.id,
              user_id: savedTemplate.user_id || userId || "",
              category: savedTemplate.category || category,
              type: savedTemplate.type || type,
              title: savedTemplate.title || subjectText,
              body: savedTemplate.body || bodyContent,
              cc_emails: savedTemplate.cc_emails || updatedEmails.flat().filter(email => email && email.trim()),
              signature_id: savedTemplate.signature_id ?? selectedSignatureId ?? null,
              is_default: savedTemplate.is_default || false,
              created_at: savedTemplate.created_at || new Date().toISOString(),
              updated_at: savedTemplate.updated_at || new Date().toISOString()
            });
          }

          toast.success("Template created successfully!");
          onClose();

        } else {
          throw new Error(
            typeof resultAction.payload === "string"
              ? resultAction.payload
              : "Failed to create template"
          );
        }
      }

      // Update emails state
      setEmails(updatedEmails.flat().filter(email => email && email.trim()));
      setCcEmails("");

      // Optional: Refresh data without closing modal
      // You can uncomment the next line if you want to refresh the page
      // window.location.reload();

    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "An error occurred while saving the template."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-[100] overflow-y-auto py-10"
      onClick={handleOutsideClick}
      translate="no"
    >
      <div className="bg-white rounded-md shadow-lg w-full max-w-4xl my-auto">
        <div className="flex justify-between items-center border-b p-4 bg-white z-10">
          <h2 className="text-lg font-bold text-[#32325D]">
            {template.title}
            {template.isFromBackend && (
              <span className="ml-2 text-xs  text-white px-2 py-1 rounded-full">
                {/* Backend Template */}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-6">
            <Button
              type="button"
              onClick={() => setTestEmailOpen(true)}
              className="h-10 px-5 bg-[#002d51] hover:bg-[#003d61] text-white"
            >
              E-Mail testen
            </Button>
            <Button
              type="button"
              onClick={onClose}
              variant="ghost"
              size="icon"
              className="text-gray-500 hover:text-gray-700"
            >
              <IoClose size={28} />
            </Button>
          </div>
        </div>

        <div className="p-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-gray-600">Loading template data...</p>
            </div>
          ) : (
            <>
              <div className="my-3 flex items-center flex-wrap gap-2">
                {emails.length > 0 && emails.map((email: string, i: number) => (
                  <span key={i} className="bg-[#002d51] flex items-center justify-between gap-1 text-white border border-gray-300 rounded-xl px-2 py-1 mr-2">
                    {email}
                    <IoClose className="text-[red] font-extrabold cursor-pointer" size={20} onClick={() => {
                      setEmails(emails.filter((e: string) => e !== email));
                    }} />
                  </span>
                ))}
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                if (ccEmails.trim()) {
                  // Add the email and clear the input
                  setEmails([...emails, ccEmails.trim()]);
                  setCcEmails("");
                }
              }} className="mb-4">
                <div className="flex items-stretch gap-2">
                  <input
                    type="email"
                    placeholder="CC E-Mail hinzufügen"
                    className="flex-1 h-10 px-3 border border-gray-300 outline-none rounded"
                    value={ccEmails}
                    onChange={(e) => setCcEmails(e.target.value)}
                  />
                  <Button
                    type="submit"
                    disabled={!ccEmails.trim()}
                    className="h-10 px-5 shrink-0 bg-[#002d51] hover:bg-[#003d61] text-white whitespace-nowrap"
                  >
                    Hinzufügen
                  </Button>
                </div>
              </form>

              <div className="mb-4">
                <p className="text-base font-bold mb-2 text-[#4D5B65]">
                  {template.description}
                </p>
              </div>

              <div className="mb-4">
                <div>
                  <p className="font-bold mb-1">Betreff:</p>
                  <input
                    type="text"
                    className="w-full p-2 outline-none border rounded"
                    value={subjectText}
                    onChange={(e) => setSubjectText(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-4">
                <p className="font-bold mb-1">Platzhalter</p>
                <div className="flex flex-wrap gap-2">
                  {placeholders
                    .filter((placeholder) =>
                      !isLeadNotificationTemplate
                        ? true
                        : leadNotificationAllowedPlaceholders.includes(placeholder.value)
                    )
                    .map((placeholder, index) => (
                      <button
                        key={index}
                        onClick={(e) => {
                          e.preventDefault();
                          insertPlaceholder(placeholder.value);
                        }}
                        className={`bg-white ${placeholder.colorClass} duration-150 border ${placeholder.borderColorClass} ${placeholder.hoverBgClass} hover:text-white rounded-md text-sm py-1 px-2`}
                      >
                        {placeholder.display}
                      </button>
                    ))}
                </div>
              </div>

              <div className="mb-4">
                <p className="font-bold mb-1">Signatur</p>
                {signatures.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    Keine E-Mail-Signaturen gefunden. Erstellen Sie zuerst eine Signatur unter
                    <span className="mx-1" />
                    <Link href="/admin/signatures" className="text-blue-600 underline">
                      Verwaltung &gt; E-Mail-Signatur
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <select
                      className="flex-1 p-2 border border-gray-300 rounded"
                      value={selectedSignatureId || ""}
                      onChange={(e) => {
                        const value = e.target.value || null;
                        setSelectedSignatureId(value);
                      }}
                    >
                      <option value="">Keine Signatur anhängen</option>
                      {signatures.map((signature: EmailSignature) => (
                        <option key={signature.id} value={signature.id ?? ""}>
                          {signature.title}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-gray-500">
                      Die ausgewählte Signatur wird automatisch am Ende der E-Mail angehängt.
                    </span>
                  </div>
                )}
              </div>

              <div className="mb-4">
                <p className="font-bold mb-1">E-Mail Text</p>
                {isLeadNotificationTemplate ? (
                  // For lead-notification templates, use a simple textarea without header/footer
                  <textarea
                    className="w-full p-2 border rounded min-h-[120px]"
                    value={bodyContent}
                    onChange={(e) => setBodyContent(e.target.value)}
                  />
                ) : (
                  <div className="border rounded">
                    {/* Gate: mount PrimeEditor only after loadTemplateData signals
                        editorReady=true. Using a dedicated flag (not bodyContent)
                        means PrimeEditor stays mounted even when the user clears
                        all text, preventing the infinite-spinner bug. */}
                    {editorReady ? (
                      <PrimeEditor
                        key={editorKey}
                        ref={editorRef}
                        value={editorValue}
                      onTextChange={(e) => {
                        if (e.htmlValue !== bodyContentRef.current) {
                          setBodyContent(e.htmlValue || "");
                        }
                      }}
                        style={{ height: "320px" }}
                        pt={{
                          content: { className: "editor-content" },
                        }}
                      />
                    ) : (
                      <div
                        style={{ height: "320px" }}
                        className="flex items-center justify-center"
                      >
                        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-5"
                  onClick={onClose}
                  disabled={loading}
                >
                  Abbrechen
                </Button>
                <Button
                  type="button"
                  className="h-10 px-5 bg-[#002d51] hover:bg-[#003d61] text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => { handleSave(false, "") }}
                  disabled={loading}
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Speichern...
                    </div>
                  ) : (
                    // Check if template exists in backend
                    (template.backendId || apiTemplate?.id) ? "Vorlage aktualisieren" : "Vorlage speichern"
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      <TestEmailDialog
        editorRef={editorRef as React.RefObject<PrimeEditor>}
        isOpen={testEmailOpen}
        onClose={() => setTestEmailOpen(false)}
        subject={subjectText}
        setbodyContent={setBodyContent}
        emailContent={bodyContent}
        setEffectChange={setEffectChange}
        template={template}
        emails={emails}
        signatureHtml={
          selectedSignatureId
            ? (signatures.find((s: EmailSignature) => s.id === selectedSignatureId)?.signature ?? null)
            : null
        }
      />
    </div>
  );
};

export default TemplateEditor;