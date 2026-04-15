// components/notification/TestEmailDialog.tsx
import React, { useState } from "react";
import { IoClose } from "react-icons/io5";
import { Editor as PrimeEditor } from "primereact/editor";
import { toast } from "react-toastify";
import api from "@/redux/api/axiosConfig";
import { EmailTemplate } from "./TemplateCard";
import { Button } from "@/components/ui/button";

interface TestEmailDialogProps {
  setEffectChange: (value: string) => void;
  editorRef: React.RefObject<PrimeEditor>;
  template: EmailTemplate | null;
  isOpen: boolean;
  onClose: () => void;
  subject: string;
  setbodyContent: (value: string) => void;
  emailContent: string;
  emails: string[];
  // Rendered HTML of the currently selected advisor signature (if any).
  signatureHtml?: string | null;
}

// Helper to determine a safe base URL for links inside test emails.
// Priority:
// 1) window.location.origin if it is http(s)
// 2) NEXT_PUBLIC_FRONTEND_URL if it is http(s)
// 3) Hardcoded HTTPS fallback for production environment.
const getEmailBaseUrl = (): string => {
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    if (/^https?:\/\//i.test(origin)) {
      return origin.replace(/\/$/, '');
    }
  }

  const envBase = process.env.NEXT_PUBLIC_FRONTEND_URL || '';
  if (/^https?:\/\//i.test(envBase)) {
    return envBase.replace(/\/$/, '');
  }

  // Final fallback: public web app URL used in production.
  return 'https://app.fixfinanz.de';
};

// Reuse the same modern layout as the backend for Meta lead emails.
const buildLeadEmailTestHtml = (
  title: string,
  bodyText: string,
  signatureHtml?: string | null,
  options?: { isCeoMagic?: boolean; magicLink?: string },
): string => {
  // Match backend behaviour: strip the platform disclaimer line from the
  // advisor signature so it is only shown once in the global footer.
  const cleanSignature = (raw?: string | null): string | null => {
    if (!raw) return null;
    const paragraphRegex =
      /<p[^>]*>[^<]*Diese E-Mail wird im Auftrag von[\s\S]*?FixFinanz-Plattform versendet\.[^<]*<\/p>/i;

    let cleaned = raw.replace(paragraphRegex, '');
    cleaned = cleaned.replace(
      /Diese E-Mail wird im Auftrag von[\s\S]*?FixFinanz-Plattform versendet\./i,
      '',
    );
    return cleaned.trim() || null;
  };

  const normalizedSignature = cleanSignature(signatureHtml);

  // If we are previewing the hardcoded CEO MitarbeiterPro invitation, build
  // the same structure as the backend and ignore the generic paragraph
  // formatter above.
  if (options?.isCeoMagic) {
    const magicLink =
      options.magicLink ||
      `${getEmailBaseUrl()}/registration?type=User&token=TEST-TOKEN`;

    return `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,'Open Sans','Helvetica Neue',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;box-shadow:0 10px 30px rgba(15,23,42,0.08);overflow:hidden;">
            <tr>
              <td style="padding:24px 24px 16px 24px;border-bottom:1px solid #e5e7eb;" align="left">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="background-color:#002d51;border-radius:9999px;padding:10px 16px;display:inline-block;">
                    <span style="color:#ffffff;font-weight:700;font-size:16px;letter-spacing:0.04em;">FixFinanz</span>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 24px 8px 24px;" align="left">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">${title}</h1>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">Hallo <span style="font-weight:600;">Max Mustermann</span>,</p>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">wie versprochen, erhälst du hiermit deinen kostenlosen Zugang zu unserem Tool <strong>MitarbeiterPro</strong>. Messe kostenlos die tatsächliche Stimmung deiner Mitarbeiter.</p>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">Klicke jetzt auf den folgenden Button, um direkt zu deinem persönlichen Dashboard zu gelangen und dein Passwort zu vergeben:</p>
                <div style="text-align:center;margin:24px 0;">
                  <a href="${magicLink}" style="display:inline-block;background-color:#10b981;color:#ffffff;padding:12px 28px;border-radius:9999px;font-weight:600;font-size:15px;text-decoration:none;">Jetzt Zugang zu MitarbeiterPro aktivieren</a>
                </div>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">Nach dem Login findest du sofort dein erstes fertiges Analyse-Formular, das du direkt mit deinem Team teilen kannst. Ich freue mich darauf, die Ergebnisse gemeinsam mit dir auszuwerten.</p>
                <p style="margin:16px 0 0 0;font-size:14px;line-height:1.6;color:#111827;">Beste Grüße<br/>dein Team Fixfinanz</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px 24px;" align="left">
                ${normalizedSignature || ''}
              </td>
            </tr>
          </table>
          <div style="margin-top:16px;font-size:11px;color:#6b7280;text-align:center;max-width:640px;">
            Dieser Link führt dich auf die Registrierungsseite, auf der du dein Passwort zweimal eingibst, um die Registrierung abzuschließen.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  }

  // Merge multiple short lines into proper paragraphs so content doesn't
  // appear in narrow columns in the preview.
  const rawLines = bodyText.split(/\r?\n/).map((line) => line.trim());
  const paragraphTexts: string[] = [];
  let current = '';

  for (const line of rawLines) {
    if (!line) {
      if (current) {
        paragraphTexts.push(current);
        current = '';
      }
      continue;
    }

    current = current ? `${current} ${line}` : line;
  }

  if (current) {
    paragraphTexts.push(current);
  }

  const paragraphs = paragraphTexts
    .map(
      (text) =>
        `<p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">${text}</p>`,
    )
    .join('');

  const signatureBlock = normalizedSignature
    ? `<div style="margin-top:24px;border-top:1px solid #e5e7eb;padding-top:20px;">${normalizedSignature}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,'Open Sans','Helvetica Neue',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;box-shadow:0 10px 30px rgba(15,23,42,0.08);overflow:hidden;">
            <tr>
              <td style="padding:24px 24px 16px 24px;border-bottom:1px solid #e5e7eb;" align="left">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="background-color:#002d51;border-radius:9999px;padding:10px 16px;display:inline-block;">
                    <span style="color:#ffffff;font-weight:700;font-size:16px;letter-spacing:0.04em;">FixFinanz</span>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 24px 8px 24px;" align="left">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">${title}</h1>
                ${paragraphs}
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px 24px;" align="left">
                ${signatureBlock}
              </td>
            </tr>
          </table>
          <div style="margin-top:16px;font-size:11px;color:#6b7280;text-align:center;max-width:640px;">
            Diese E-Mail wurde automatisch über die FixFinanz-Plattform versendet.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

// Sample values shown in test emails so recipients can see a realistic preview.
const PLACEHOLDER_SAMPLES: Record<string, string> = {
  '[customer_name]': 'Max Mustermann',
  '[appointment_date]': '15.04.26',
  '[appointment_time]': '14:00 Uhr',
  '[duration]': '60 Minuten',
  '[meeting_type]': 'Video-Beratung',
  '[meeting_link]': 'https://meet.fixfinanz.de/test-session',
  '[registration_link]': 'https://app.fixfinanz.de/registration',
  '[customer_email]': 'max.mustermann@beispiel.de',
  '[lead_number]': 'LEAD-2026-001',
  '[Magic_Registration_Link]': 'https://app.fixfinanz.de/registration?type=User&token=TEST-TOKEN',
};

const addMinutes = (date: Date, minutes: number): Date => {
  return new Date(date.getTime() + minutes * 60_000);
};

const formatDateDe = (d: Date): string =>
  d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

const formatTimeDe = (d: Date): string =>
  d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

const setClock = (value: Date, hours: number, minutes: number): Date => {
  const next = new Date(value);
  next.setHours(hours, minutes, 0, 0);
  return next;
};

const inferMeetingTypeSample = (template: EmailTemplate | null): string => {
  const identity = `${template?.id || ''} ${template?.category || ''}`.toLowerCase();
  if (identity.includes('phone') || identity.includes('telephone')) return 'Telefon-Beratung';
  if (
    identity.includes('video') ||
    identity.includes('zoom') ||
    identity.includes('google meet') ||
    identity.includes('teams')
  ) {
    return 'Video-Beratung';
  }
  return 'Beratungsgespräch';
};

const buildPlaceholderSamples = (template: EmailTemplate | null): Record<string, string> => {
  const now = new Date();
  const identity = `${template?.id || ''} ${template?.type || ''}`.toLowerCase();
  const oneDayMinutes = 24 * 60;

  let appointmentStart = setClock(addMinutes(now, oneDayMinutes), 14, 0);
  let oldStart = setClock(addMinutes(now, oneDayMinutes), 10, 0);

  if (identity.includes('reminder')) {
    appointmentStart = addMinutes(now, 60);
  } else if (identity.includes('date_change') || identity.includes('change')) {
    oldStart = setClock(addMinutes(now, oneDayMinutes), 10, 0);
    appointmentStart = setClock(addMinutes(now, oneDayMinutes * 3), 15, 30);
  } else if (identity.includes('cancellation')) {
    appointmentStart = setClock(addMinutes(now, oneDayMinutes * 2), 13, 0);
  }

  const appointmentEnd = addMinutes(appointmentStart, 60);
  const oldEnd = addMinutes(oldStart, 60);

  const appointmentDate = formatDateDe(appointmentStart);
  const oldDate = formatDateDe(oldStart);
  const startTime = formatTimeDe(appointmentStart);
  const endTime = formatTimeDe(appointmentEnd);
  const appointmentTime = `${startTime} – ${endTime}`;
  const oldStartTime = formatTimeDe(oldStart);
  const oldEndTime = formatTimeDe(oldEnd);
  const oldTime = `${oldStartTime} – ${oldEndTime}`;
  const duration = `${Math.max(15, Math.round((appointmentEnd.getTime() - appointmentStart.getTime()) / 60000))} Minuten`;
  const meetingType = inferMeetingTypeSample(template);
  const baseUrl = getEmailBaseUrl();
  const magicRegistrationLink = `${baseUrl}/registration?type=User&token=TEST-TOKEN`;

  return {
    customer_name: 'Max Mustermann',
    customerName: 'Max Mustermann',
    customer_email: 'max.mustermann@beispiel.de',
    advisor_name: 'Sophie Schneider',
    advisorName: 'Sophie Schneider',
    lead_number: `LEAD-${appointmentStart.getFullYear()}-${String(appointmentStart.getMonth() + 1).padStart(2, '0')}${String(appointmentStart.getDate()).padStart(2, '0')}`,
    appointment_date: appointmentDate,
    date: appointmentDate,
    new_date: appointmentDate,
    newDate: appointmentDate,
    appointment_time: appointmentTime,
    time: appointmentTime,
    new_time: appointmentTime,
    newTime: appointmentTime,
    start_time: startTime,
    startTime,
    end_time: endTime,
    endTime,
    old_date: oldDate,
    oldDate: oldDate,
    old_time: oldTime,
    oldTime: oldStartTime,
    old_start_time: oldStartTime,
    oldStartTime: oldStartTime,
    duration,
    meeting_type: meetingType,
    meetingType,
    type: meetingType,
    meeting_link: `${baseUrl}/meeting/test-${appointmentStart.getTime()}`,
    registration_link: `${baseUrl}/registration`,
    Magic_Registration_Link: magicRegistrationLink,
    eventTypeTitle: 'Finanzberatung Erstgespräch',
    event_type_title: 'Finanzberatung Erstgespräch',
  };
};

/** Replace known [placeholder] tags with realistic dynamic sample values. */
const replacePlaceholders = (
  html: string,
  samples: Record<string, string>,
): string =>
  html.replace(/\[([A-Za-z0-9_]+)\]/g, (fullMatch, rawKey: string) => {
    if (Object.prototype.hasOwnProperty.call(samples, rawKey)) {
      return samples[rawKey];
    }

    const lowerKey = rawKey.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(samples, lowerKey)) {
      return samples[lowerKey];
    }

    return fullMatch;
  });

const header = () => {
  return `<div class="lop" style="background-color: #101d48; pointer-events: none; color: white; padding: 8px; margin-bottom: 16px; text-align: center;"><h3 class="lop" style="font-weight: bold; padding: 8px; width: 100%;">FixFinanz</h3></div>`;
}

const footer = () => {
  return `<div style="background-color: #101d48; pointer-events: none; color: white; padding: 16px 8px 8px 8px; text-align: center; margin-top: 24px;">
  <div style="margin-bottom: 4px;">Best regards,</div>
  <div>The FixFinanz Team</div>
  <div style="font-size: 13px;">Copyright © 2024 FixFinanz. All rights reserved.</div>
</div>`;
}

const TestEmailDialog: React.FC<TestEmailDialogProps> = ({
  editorRef,
  setbodyContent,
  isOpen,
  onClose,
  subject,
  emailContent,
  emails,
  template,
  signatureHtml,
}) => {
  const [recipient, setRecipient] = useState("");
  // Plain-text body that the user can still edit in the dialog (for lead templates).
  const [editableBody, setEditableBody] = useState(emailContent);
  // Local copy of the final HTML body used only for the test email dialog.
  const [testBody, setTestBody] = useState("");

  const isLeadNotificationTemplate =
    template?.id === "lead-advisor" ||
    template?.id === "lead-customer" ||
    template?.id === "lead-customer-ceo" ||
    ((template?.category === "lead_notification" ||
      template?.category === "ceo_lead_notification") &&
      (template?.type === "for_advisor" || template?.type === "for_customer"));

  // Keep editableBody in sync when dialog opens or template content changes.
  React.useEffect(() => {
    if (!isOpen) return;
    setEditableBody(emailContent || "");
  }, [isOpen, emailContent]);

  // Whenever the dialog opens or the source content changes, (re)build the HTML
  // used for the preview and test email.
  React.useEffect(() => {
    if (!isOpen) return;

    const source = isLeadNotificationTemplate ? editableBody || "" : emailContent || "";
    const sampleValues = buildPlaceholderSamples(template);
    // Apply sample data so the preview shows realistic content instead of raw tokens.
    const replaced = replacePlaceholders(source, sampleValues);
    const isCeoMagic =
      template?.id === 'lead-customer-ceo' ||
      (template?.category === 'ceo_lead_notification' &&
        template?.type === 'for_customer');

    setTestBody(
      buildLeadEmailTestHtml(subject, replaced, signatureHtml, {
        isCeoMagic,
        magicLink: sampleValues.Magic_Registration_Link,
      }),
    );
  }, [isOpen, emailContent, editableBody, subject, template, signatureHtml, isLeadNotificationTemplate]);

  if (!isOpen) return null;

  const handleOutsideClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const sendTestEmail = () => {
    if (!recipient) {
      toast.error("Please enter a recipient email address.");
      return;
    }

    api.post("/notifications/test-notification", {
      email: recipient,
      subject: subject,
      body: testBody || emailContent,
      ccEmails: emails,
    })
      .then((response) => {
        console.log(response.data);
        toast.success("Test email sent successfully!");
        onClose();
      })
      .catch((error) => {
        console.error(error);
        toast.error("Failed to send test email");
      });
  }

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 overflow-y-auto py-10"
      onClick={handleOutsideClick}
    >
      <div className="bg-white rounded-md shadow-lg w-full max-w-xl my-auto">
        <div className="flex justify-between items-center border-b p-4 bg-white z-10">
          <h2 className="text-2xl font-medium text-[#32325D]">
            Send test Email
          </h2>
          <Button
            type="button"
            onClick={onClose}
            variant="ghost"
            size="icon"
            className="text-gray-500 hover:text-gray-700"
          >
            <IoClose size={24} />
          </Button>
        </div>

        <div className="p-4">
          <div className="mb-4">
            <label className="block text-sm mb-2 text-primary">
              Recipient:
            </label>
            <input
              type="email"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="empfang@email.de"
              className="w-full p-[6px] border border-gray-300 outline-none rounded"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm mb-2 text-primary">Reference:</label>
            <input
              type="text"
              value={subject}
              className="w-full p-[6px] border border-gray-300 outline-none rounded"
              readOnly
            />
          </div>

          {isLeadNotificationTemplate && (
            <div className="mb-4">
              <label className="block text-sm mb-2 text-primary">Email text (editable):</label>
              <textarea
                className="w-full min-h-[120px] p-2 border border-gray-300 rounded text-sm"
                value={editableBody}
                onChange={(e) => {
                  const value = e.target.value;
                  setEditableBody(value);
                  // Keep the underlying template body in sync with what is sent.
                  setbodyContent(value);
                }}
              />
              <p className="mt-1 text-xs text-gray-500">
                Layout and advisor signature are fixed; here you only edit the
                email text that is wrapped into the template.
              </p>
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm mb-2 text-primary">Email preview:</label>
            <div className="border border-gray-200 rounded-md bg-gray-50 overflow-auto max-h-[360px]">
              <div className="px-3 py-2 border-b border-gray-200 text-[11px] uppercase tracking-wide text-gray-500 bg-white">
                This is exactly how the email will be rendered for the recipient.
              </div>
              <div className="p-4 text-sm leading-relaxed">
                <div
                  className="bg-white max-w-full mx-auto"
                  dangerouslySetInnerHTML={{ __html: testBody }}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="h-10 px-5"
            >
              Close
            </Button>
            <Button type="button" onClick={sendTestEmail} className="h-10 px-5 bg-[#002d51] hover:bg-[#003d61] text-white">
              Submit
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestEmailDialog;