/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import React, { useEffect, useRef, useState } from "react";
import { Editor as PrimeEditor } from "primereact/editor";
import InvitePopup from "./InvitePopup";
import AppointmentModel from "./AppointmentModel";
import TransferAgencyModel from "./TransferAgencyModel";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch } from "@/redux/store";
import {
  updateCustomerProfile,
  updateComprehensiveCustomerProfile,
  updateCustomerStatus,
} from "@/redux/slices/customersSlice";
import {
  createLeadTracking,
  fetchLeadTrackingsByUserId,
} from "@/redux/slices/leadTrackingSlice";
import {
  Appointment as CalendarAppointment,
  deleteAppointment,
  fetchAllAppointments,
  fetchAppointmentById,
} from "@/redux/slices/appointmentsSlice";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import LeadTrackingActivities from "./LeadTrackingActivities";
import { RootState } from "@/redux/store";
import { fetchStagesByPipeline } from "@/redux/slices/stageSlice";
import {
  CalendarDays,
  CheckSquare,
  FileText,
  List,
  Star,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { ratingsApi } from "@/hooks/reviewApi";
import api from "@/redux/api/axiosConfig";
import ConsultationDialog from "../ConsultationDialog";
import ConfirmationDialog from "@/components/shared/ConfirmationDialouge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardDescription, CardTitle } from "@/components/ui/card";

// Formats a date/time string to: DD.MM.YYYY - HH:MM Uhr
const formatDateTimeDE = (value?: string) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${day}.${month}.${year} - ${hours}:${minutes} Uhr`;
};

// Helper function to parse additional data
const parseAdditionalData = (data: any) => {
  if (!data) return {};

  const flattenFieldData = (obj: any) => {
    if (!obj || typeof obj !== "object") return obj;
    const fieldArray = (obj as any).field_data;
    if (!Array.isArray(fieldArray)) return obj;

    const flat: Record<string, unknown> = {};
    for (const entry of fieldArray) {
      if (!entry || typeof entry !== "object") continue;
      const name = (entry as any).name as string | undefined;
      const values = (entry as any).values as unknown[] | undefined;
      if (!name) continue;
      const value = Array.isArray(values) && values.length > 0 ? values[0] : undefined;
      if (value !== undefined && value !== null && value !== "") {
        flat[name] = value;
      }
    }
    // Avoid mixing legacy top-level keys with field_data question labels.
    // Merging both can produce duplicate or misleading visible headers.
    if (Object.keys(flat).length > 0) {
      return flat;
    }

    return obj;
  };

  try {
    // If it's already an object, return it (after flattening Meta-style field_data)
    if (typeof data === "object" && data !== null) {
      return flattenFieldData(data);
    }

    // If it's a string, try to parse it (handle multiple levels of escaping)
    if (typeof data === "string") {
      let parsedData: any = data;

      // Handle multiple levels of JSON escaping
      try {
        // First attempt - direct parse
        parsedData = JSON.parse(data);
        if (typeof parsedData === "object") {
          return flattenFieldData(parsedData);
        }
      } catch {
        // If that fails, try unescaping first
        try {
          // Remove extra backslashes and unescape
          const unescaped = data
            .replace(/\\\\/g, "\\") // Replace double backslashes with single
            .replace(/\\"/g, '"'); // Replace escaped quotes

          parsedData = JSON.parse(unescaped);
          if (typeof parsedData === "object") {
            return flattenFieldData(parsedData);
          }
        } catch {
          // If still fails, try more aggressive unescaping
          try {
            const moreUnescaped = data
              .replace(/\\\\\\\\/g, "\\") // Handle quadruple backslashes
              .replace(/\\\\"/g, '"') // Handle double-escaped quotes
              .replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => {
                return String.fromCharCode(parseInt(code, 16));
              });

            parsedData = JSON.parse(moreUnescaped);
            return flattenFieldData(parsedData);
          } catch (finalError) {
            console.warn(
              "Failed to parse additional_data after all attempts:",
              finalError
            );
            return {};
          }
        }
      }
    }

    return {};
  } catch (error) {
    console.warn("Failed to parse additional_data:", error);
    return {};
  }
};

// Helper function to format field names for display
const formatFieldName = (key: string) => {
  const normalized = key
    .replace(/[_\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return "";
  return normalized.charAt(0).toLocaleUpperCase("de-DE") + normalized.slice(1);
};

// Helper function to format field values for display
const formatFieldValue = (value: any) => {
  if (value === null || value === undefined) return "-";

  if (typeof value === "string") {
    return value
      .replace(/[_\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return String(value);
};

// Normalize platform/source so modal uses canonical lead-source values.
// Legacy "meta" entries are clustered into fb/ig based on available source hints.
const normalizePlatform = (val?: string | null, additionalData?: any): string => {
  const v = (val || "").toString().toLowerCase();
  if (v === "fb" || v === "facebook") return "fb";
  if (v === "ig" || v === "instagram") return "ig";
  if (v === "meta") {
    const parsed = parseAdditionalData(additionalData);
    const sourceHints = [
      String((parsed as any)?.meta_platform_raw || ""),
      String((parsed as any)?.platform || ""),
      String((parsed as any)?.source || ""),
      String((parsed as any)?.meta_source || ""),
    ]
      .join(" ")
      .toLowerCase();

    if (sourceHints.includes("ig") || sourceHints.includes("insta")) return "ig";
    return "fb";
  }
  if (v === "funnel" || v === "form" || v === "form builder") return "funnel";
  if (v === "profile" || v === "profile leads" || v === "profile_leads") return "profile";
  return "manual";
};

// Additional Data Section Component
// Remove noisy campaign fields from the detail view (Meta Campaign / Meta Campaign Name / Meta Campaign Typ[e])
const hiddenAdditionalFieldKeys = new Set([
  // Meta campaign fields
  'metacampaign',
  'metacampaignname',
  'metacampaigntype',
  'metacampaigntyp',
  // Internal lead metadata (should not be shown in UI detail list)
  'leadid',
  'leadtype',
  // Meta technical tracking fields (must not be shown in lead detail)
  'metaadid',
  'metaformid',
  'metaplatformraw',
  // Generic campaign fields (sometimes sent without the meta_ prefix)
  'campaign',
  'campaignname',
  'campaigntype',
  'campaigntyp',
]);

const isHiddenAdditionalField = (key: string) => {
  const normalized = key.toLowerCase().replace(/[\s_-]/g, '');
  return hiddenAdditionalFieldKeys.has(normalized);
};

const AdditionalDataSection: React.FC<{ additionalData: any }> = ({
  additionalData,
}) => {
  const parsedData = parseAdditionalData(additionalData);
  const dataKeys = Object.keys(parsedData).filter((key) =>
    key !== "created_time" &&
    key !== "id" &&
    key !== "form_id" &&
    key !== "campaign_id" &&
    key !== "meta_campaign_id" &&
    !isHiddenAdditionalField(key)
  );

  if (dataKeys.length === 0) {
    return null;
  }

  return (
    <div className="bg-gray-50 p-4 rounded mb-4">
      <h3 className="font-bold mb-4">Additional Information</h3>
      <div className="grid grid-cols-1 gap-2">
        {dataKeys.map((key) => (
          <div key={key} className="flex items-start gap-2">
            <p className="text-sm text-gray-500 min-w-0 flex-shrink-0">
              {formatFieldName(key)}:
            </p>
            <p className="text-sm break-words">
              {formatFieldValue(parsedData[key])}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  contact: Contact | null;
  currentPipelineId: string | undefined;
  currentStageId?: string; // Add this optional prop
  onStatusUpdate?: () => Promise<void>;
}
interface Contact {
  id: number | string;
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  email: string;
  stage: string;
  leadSource: string;
  createdAt: string;
  updatedAt?: string;
  last_login?: string;
  pipeline_id: string;
  stage_id: string;
  email_verified?: boolean;
  lead_type?: "ceo" | "customer" | string;
  additional_data?: any; // Added additional_data field
  customer: {
    id: string;
    company_name: string | null;
    website: string;
    status: string;
    is_converted?: boolean;
    platform?: string;
    lead_type?: "ceo" | "customer" | string;
    additional_data?: any; // Added additional_data field to customer
  };
  stage_assignment?: {
    id: string;
    user_id: string;
  };
  user?: {
    id: string;
  };
  pipeline?: string;
  lead_email?: string;
  lead_phone?: string;
  platform?: string;
}

const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  contact,
  currentPipelineId,
  currentStageId,
  onStatusUpdate,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "activity">(
    "overview"
  );
  const [activeActivityTab, setActiveActivityTab] = useState<
    "contact" | "activity" | "note"
  >("contact");
  // Single invite popup state to avoid rendering multiple modals at once
  const [showInvitePopup, setShowInvitePopup] = useState(false);
  const [showAppointment, setAppointment] = useState(false);
  const [transferAgency, settransferAgency] = useState(false);
  const [testEmailContent, setTestEmailContent] = useState<string>("");
  const dispatch = useDispatch<AppDispatch>();
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [activityType, setActivityType] = useState("By Telefonisch");
  const [reached, setReached] = useState("Ja");
  const [activityDate, setActivityDate] = useState("");
  const [activityTime, setActivityTime] = useState("");
  const [activityPhone, setActivityPhone] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [isAddingActivity, setIsAddingActivity] = useState(false);
  const [trackedAppointmentToEdit, setTrackedAppointmentToEdit] =
    useState<CalendarAppointment | null>(null);
  const [isTrackedAppointmentDialogOpen, setIsTrackedAppointmentDialogOpen] =
    useState(false);
  const [trackedAppointmentToDelete, setTrackedAppointmentToDelete] =
    useState<CalendarAppointment | null>(null);
  const [isDeletingTrackedAppointment, setIsDeletingTrackedAppointment] =
    useState(false);

  // New state for status update functionality
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [localContact, setLocalContact] = useState<Contact | null>(contact);
  const [isSendingReviewInvitation, setIsSendingReviewInvitation] =
    useState(false);
  const [hasExistingRating, setHasExistingRating] = useState(false);
  const [checkingRating, setCheckingRating] = useState(false);
  const { user: currentUser } = useSelector((state: RootState) => state.auth);
  const allAppointments = useSelector(
    (state: RootState) => state.appointments.allAppointments,
  );

  // Determine if current user is any financial-advisor role
  const isFinancialAdvisorRole =
    !!currentUser &&
    [
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
    ].includes(currentUser.role);

  // Determine if the contact is a registered user
  // A user is considered registered if they have verified their email,
  // have been converted on the customer, or have any last_login timestamp.
  const isRegisteredUser = Boolean(
    contact?.email_verified ||
    contact?.customer?.is_converted ||
    contact?.last_login
  );
  const rawLeadType = String(
    localContact?.lead_type ||
      contact?.lead_type ||
      localContact?.customer?.lead_type ||
      contact?.customer?.lead_type ||
      "",
  )
    .trim()
    .toLowerCase();
  const leadTypeLabel = rawLeadType.includes("ceo")
    ? "CEO Lead"
    : rawLeadType.includes("customer") ||
      rawLeadType.includes("normal") ||
      rawLeadType.includes("advisor") ||
      rawLeadType.includes("user") ||
      rawLeadType.includes("role11") ||
      rawLeadType.includes("role_11") ||
      rawLeadType.includes("role 11") ||
      rawLeadType === "11"
      ? "Kunden Lead"
      : isRegisteredUser
        ? "Kunden Lead"
        : "Kunden Lead";

  // Check if customer has already submitted a rating when modal opens
  useEffect(() => {
    const checkExistingRating = async () => {
      if (!isOpen || !contact?.customer?.is_converted || !currentUser?.id || !contact?.id) {
        return;
      }

      setCheckingRating(true);
      try {
        // Get all ratings from the advisor to check if this specific customer has rated
        const ratingsData = await ratingsApi.getAdvisorRatings(currentUser.id, 1, 1000);

        // Check if there's a rating from this customer (contact.id is the user_id)
        const customerRating = ratingsData.ratings?.find(
          (rating: any) =>
            (rating.rating_by === String(contact.id) || rating.user_id === String(contact.id)) &&
            (rating.invitation_status === 'submitted' || (rating.stars && rating.stars > 1))
        );

        setHasExistingRating(!!customerRating);
      } catch (error) {
        console.error("Error checking rating status:", error);
        setHasExistingRating(false);
      } finally {
        setCheckingRating(false);
      }
    };

    void checkExistingRating();
  }, [isOpen, contact?.customer?.is_converted, contact?.id, currentUser?.id]);

  // Update local contact when contact prop changes or modal reopens
  useEffect(() => {
    if (contact && isOpen) {
      setLocalContact(contact);
    }
  }, [contact?.id, contact?.platform, contact?.customer?.platform, isOpen]);

  // Load existing note (customers.news) for the currently opened contact so
  // each lead keeps its own note content instead of reusing the last one.
  useEffect(() => {
    const loadNote = async () => {
      if (!isOpen || !contact?.id) return;

      try {
        const response = await api.get(`/customers/profile/${contact.id}`);
        const existingNote = (response.data as any)?.news ?? "";
        setTestEmailContent(existingNote || "");
      } catch (error) {
        console.error("Failed to load note for contact", contact.id, error);
        // Fallback to empty note if loading fails so we don't leak previous content
        setTestEmailContent("");
      }
    };

    void loadNote();
  }, [isOpen, contact?.id]);

  useEffect(() => {
    if (!isOpen) return;
    dispatch(fetchAllAppointments());
  }, [dispatch, isOpen]);

  const getAppointmentByIdFromStore = (appointmentId: string) =>
    (allAppointments || []).find(
      (appointment) => String(appointment.id) === String(appointmentId),
    );

  const resolveAppointmentById = async (
    appointmentId: string,
  ): Promise<CalendarAppointment | null> => {
    const existingAppointment = getAppointmentByIdFromStore(appointmentId);
    if (existingAppointment) return existingAppointment as CalendarAppointment;

    try {
      const fetchedAppointment = await dispatch(
        fetchAppointmentById(appointmentId),
      ).unwrap();
      return (fetchedAppointment || null) as CalendarAppointment | null;
    } catch (error) {
      console.error("Failed to fetch appointment for activity action:", error);
      return null;
    }
  };

  const handleEditTrackedAppointment = async (appointmentId: string) => {
    const appointment = await resolveAppointmentById(appointmentId);
    if (!appointment?.id) {
      toast.error("Termin nicht gefunden.");
      return;
    }

    setTrackedAppointmentToEdit(appointment);
    setIsTrackedAppointmentDialogOpen(true);
  };

  const handleDeleteTrackedAppointment = async (appointmentId: string) => {
    const appointment = await resolveAppointmentById(appointmentId);
    if (!appointment?.id) {
      toast.error("Termin nicht gefunden.");
      return;
    }

    setTrackedAppointmentToDelete(appointment);
  };

  const handleTrackedAppointmentDialogClose = () => {
    setIsTrackedAppointmentDialogOpen(false);
    setTrackedAppointmentToEdit(null);
  };

  const handleTrackedAppointmentUpdated = (
    _updatedAppointment?: CalendarAppointment,
  ) => {
    handleTrackedAppointmentDialogClose();
    dispatch(fetchAllAppointments());
    if (contact?.id) {
      dispatch(fetchLeadTrackingsByUserId(String(contact.id)));
    }
  };

  const handleConfirmTrackedAppointmentDelete = async (
    appointmentIdParam?: string,
  ) => {
    const appointmentId = String(
      appointmentIdParam || trackedAppointmentToDelete?.id || "",
    );
    if (!appointmentId) return;

    try {
      setIsDeletingTrackedAppointment(true);
      await dispatch(deleteAppointment(appointmentId)).unwrap();
      toast.success("Termin erfolgreich gelöscht");
      setTrackedAppointmentToDelete(null);
      dispatch(fetchAllAppointments());
      if (contact?.id) {
        dispatch(fetchLeadTrackingsByUserId(String(contact.id)));
      }
    } catch (error: any) {
      const message =
        typeof error === "string" ? error : "Fehler beim Löschen des Termins";
      toast.error(message);
    } finally {
      setIsDeletingTrackedAppointment(false);
    }
  };

  const { pipelines } = useSelector((state: RootState) => state.pipeline);
  const stages = useSelector((state: RootState) => state.stage.stages) || [];

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    lead_phone: "",
    lead_email: "",
    website: "",
    company_name: "",
    pipeline_id: pipelines[0]?.id?.toString() || "",
    stage_id: stages[0]?.id || "",
    status: "",
    platform: "",
  });
  const [saving, setSaving] = useState(false);

  // Auto-load stages when pipeline changes OR when modal opens
  // This ensures fresh stage data is fetched every time the modal is opened
  useEffect(() => {
    if (form.pipeline_id && isOpen) {
      dispatch(fetchStagesByPipeline(form.pipeline_id));
    }
  }, [dispatch, form.pipeline_id, isOpen]);

  // When stages update, ensure selected stage belongs to list
  useEffect(() => {
    if (stages.length === 0) return;
    const exists = stages.some((s) => s.id === form.stage_id);
    if (!exists) {
      setForm((prev) => ({ ...prev, stage_id: stages[0]?.id || "" }));
    }
  }, [stages]);

  useEffect(() => {
    if (!contact || !isOpen) return;

    // Use the currentStageId if provided, otherwise fall back to contact's stage_id
    const stageId = currentStageId || contact.stage_id || stages[0]?.id || "";
    const pipelineId = contact.pipeline_id || pipelines[0]?.id?.toString() || "";

    setForm({
      first_name: contact.firstName || "",
      last_name: contact.lastName || "",
      lead_phone: contact.phone || "",
      lead_email: contact.lead_email || contact.email || "",
      website: contact.customer?.website || "",
      company_name: contact.customer?.company_name || "",
      pipeline_id: pipelineId,
      stage_id: stageId,
      status: contact.customer?.status || "",
      // Always use fresh contact prop for platform — never stale localContact
      platform: normalizePlatform(
        (contact.platform as string) ||
        (contact.customer?.platform as string) ||
        "",
        contact.additional_data ||
          contact.customer?.additional_data,
      ),
    });

    // Fetch fresh stages for the contact's pipeline when contact data loads
    if (pipelineId) {
      dispatch(fetchStagesByPipeline(pipelineId));
    }
  }, [contact?.id, contact?.platform, contact?.customer?.platform, currentStageId, isOpen, dispatch]);

  // Resolve a friendly stage name for display
  const currentStageName = React.useMemo(() => {
    if (localContact?.stage) return localContact.stage;
    if (contact?.stage) return contact.stage;
    const stage = stages.find((s) => s.id === form.stage_id);
    return stage?.name || "";
  }, [localContact?.stage, contact?.stage, stages, form.stage_id]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "fb":
        return "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjvzC_QRv6moAhgNb5C6e3yicKgFND1g2RwA&s";
      case "ig":
        return "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Instagram_icon.png/2048px-Instagram_icon.png";
      default:
        return "";
    }
  };

  const getPlatformLabel = (platform: string) => {
    switch (platform) {
      case "fb":
        return "Facebook";
      case "ig":
        return "Instagram";
      case "funnel":
        return "Funnel";
      case "profile":
        return "Öffentliches Profil";
      case "meta":
        return "Facebook";
      default:
        return "Manuell";
    }
  };

  const getPlatformBadgeColor = (platform: string) => {
    switch (platform) {
      case "fb":
        return "bg-blue-500 text-white";
      case "ig":
        return "bg-pink-500 text-white";
      case "meta":
        return "bg-gray-600 text-white";
      default:
        return "bg-gray-400 text-white";
    }
  };

  // Persist platform in backend-compatible format while keeping UI labels stable.
  // Some deployments enforce customers.platform check constraints with legacy values.
  const mapPlatformForSave = (platform: string) => {
    const normalized = (platform || "").toLowerCase().trim();
    if (normalized === "facebook") return "fb";
    if (normalized === "instagram") return "ig";
    if (
      normalized === "fb" ||
      normalized === "ig" ||
      normalized === "manual" ||
      normalized === "funnel" ||
      normalized === "profile"
    ) {
      return normalized;
    }
    return "manual";
  };

  const handleSave = async () => {
    setSaving(true);

    // Debug logs removed

    try {
      const isRealUser = Boolean(contact?.email_verified || contact?.customer?.is_converted);

      // Use the correct user_id - try multiple sources
      const userId =
        contact?.user?.id ||
        contact?.stage_assignment?.user_id ||
        String(contact!.id);

      //

      // Build payload; omit basic fields if real user
      const payload: Record<string, unknown> = { ...form };
      payload.platform = mapPlatformForSave(String(form.platform || "manual"));
      if (isRealUser) {
        delete (payload as any).first_name;
        delete (payload as any).last_name;
        delete (payload as any).lead_phone;
        delete (payload as any).lead_email;
      }

      // Remove empty-string fields so backend validators (e.g., URL) don't fail
      Object.keys(payload).forEach((key) => {
        const v = (payload as any)[key];
        if (v === "" || v === null || v === undefined) {
          delete (payload as any)[key];
        }
      });

      await dispatch(
        updateComprehensiveCustomerProfile({
          user_id: userId,
          profileData: payload,
        })
      ).unwrap();

      // Update local contact state to reflect the changes immediately
      if (localContact) {
        const selectedPipeline = pipelines.find(
          (p) => p.id.toString() === form.pipeline_id
        );
        const selectedStage = stages.find((s) => s.id === form.stage_id);

        setLocalContact((prev) =>
          prev
            ? {
              ...prev,
              firstName: form.first_name,
              lastName: form.last_name,
              lead_phone: form.lead_phone,
              phone: form.lead_phone,
              website: form.website,
              company: form.company_name,
              customer: {
                ...prev.customer,
                company_name: form.company_name,
                website: form.website,
                status: form.status,
                platform: form.platform || prev.customer?.platform,
              },
              platform: form.platform || (prev as any).platform,
              pipeline: selectedPipeline?.name || prev.pipeline,
              stage: selectedStage?.name || prev.stage,
              pipeline_id: form.pipeline_id,
              stage_id: form.stage_id,
            }
            : null
        );
      }

      toast.success("Customer profile updated successfully");

      // Close the modal immediately after successful save
      onClose();

      // Refresh table data in background (non-blocking) so save feels instant
      if (onStatusUpdate) {
        void onStatusUpdate();
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : (error as { response?: { data?: { message?: string } } })?.response
            ?.data?.message || "Failed to update customer profile";
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  // Add a separate state to force re-rendering of status display
  const [statusForceUpdate, setStatusForceUpdate] = useState(0);

  // Helper function to get current status consistently
  const getCurrentStatus = () => {
    const status = localContact?.customer?.status || contact?.customer?.status || "Terminiert";
    /*console.log("getCurrentStatus called:", {
      localContactStatus: localContact?.customer?.status,
      contactStatus: contact?.customer?.status,
      finalStatus: status,
      statusForceUpdate
    });*/
    return status;
  };

  // Function to update customer status using Redux action
  const handleUpdateCustomerStatus = async (newStatus: string) => {
    if (!contact?.customer?.id) {
      //
      toast.error("Customer ID is missing");
      return;
    }

    try {
      setUpdatingStatus(newStatus);

      await dispatch(
        updateCustomerStatus({
          customerId: contact.customer.id,
          status: newStatus,
        })
      ).unwrap();

      // Update local contact state with the new status immediately
      setLocalContact((prev) => {
        if (!prev) return null;

        return {
          ...prev,
          customer: {
            ...prev.customer,
            status: newStatus,
          },
        };
      });

      // Force re-render of status displays
      setStatusForceUpdate((prev) => prev + 1);

      // Call the refresh callback to update the main table
      if (onStatusUpdate) {
        await onStatusUpdate();
      }

      toast.success(`Status updated to: ${newStatus}`);
    } catch (error: unknown) {
      //
      const errorMessage =
        typeof error === "string" ? error : "Failed to update status";

      toast.error(errorMessage);

      // Revert local state on error
      setLocalContact(contact);
    } finally {
      setUpdatingStatus(null);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node) &&
        !showInvitePopup &&
        !showAppointment &&
        !transferAgency &&
        !isTrackedAppointmentDialogOpen &&
        !trackedAppointmentToDelete
      ) {
        onClose();
      }
    };

    const handleEscKey = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !showInvitePopup &&
        !showAppointment &&
        !transferAgency &&
        !isTrackedAppointmentDialogOpen &&
        !trackedAppointmentToDelete
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscKey);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscKey);
    };
  }, [
    isOpen,
    onClose,
    showInvitePopup,
    showAppointment,
    transferAgency,
    isTrackedAppointmentDialogOpen,
    trackedAppointmentToDelete,
  ]);

  if (!isOpen || !contact) return null;

  const fullName = `${localContact?.firstName || contact.firstName || ""} ${localContact?.lastName || contact.lastName || ""
    }`;
  const normalizedLeadSource = normalizePlatform(
    form.platform ||
    (localContact?.platform as string) ||
      (localContact?.customer?.platform as string) ||
      (contact.platform as string) ||
      (contact.customer?.platform as string) ||
      "",
    localContact?.additional_data ||
      localContact?.customer?.additional_data ||
      contact.additional_data ||
      contact.customer?.additional_data,
  );
  const sharedActionButtonClass =
    "h-9 rounded-md bg-[#002d51] px-4 text-sm font-medium text-white hover:bg-[#001f36] disabled:opacity-50 disabled:cursor-not-allowed";

  const renderActivityContent = () => {
    switch (activeActivityTab) {
      case "contact":
        return (
          <div className="bg-gray-50 p-6 rounded-lg h-full min-h-0 overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">Kontakt</h3>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Deal Name
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  value={`${form.first_name} - Deal`}
                  readOnly
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Pipelines
                </label>
                <div className="relative">
                  <select
                    className="w-full p-2 border rounded appearance-none bg-white"
                    name="pipeline_id"
                    value={form.pipeline_id}
                    onChange={handleChange}
                  >
                    {pipelines.length > 0 ? (
                      pipelines.map((pipeline) => (
                        <option
                          key={pipeline.id}
                          value={pipeline.id.toString()}
                        >
                          {pipeline.name}
                        </option>
                      ))
                    ) : (
                      <option>Keine Pipelines</option>
                    )}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M7 10l5 5 5-5z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Stage
                </label>
                <div className="relative">
                  <select
                    className="w-full p-2 border rounded appearance-none bg-white"
                    name="stage_id"
                    value={form.stage_id}
                    onChange={handleChange}
                  >
                    {stages.length > 0 ? (
                      stages.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.name}
                        </option>
                      ))
                    ) : (
                      <option>Keine Stages</option>
                    )}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M7 10l5 5 5-5z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Vorname
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  name="first_name"
                  value={form.first_name}
                  onChange={handleChange}
                  disabled={Boolean(contact.email_verified || contact.customer?.is_converted)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Nachname
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  name="last_name"
                  value={form.last_name}
                  onChange={handleChange}
                  disabled={Boolean(contact.email_verified || contact.customer?.is_converted)}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Telefon-Nr.
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  name="lead_phone"
                  value={form.lead_phone}
                  onChange={handleChange}
                  disabled={Boolean(contact.email_verified || contact.customer?.is_converted)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Firma
                </label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  name="company_name"
                  value={form.company_name}
                  onChange={handleChange}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  E-Mail
                </label>
                <input
                  type="email"
                  className="w-full p-2 border rounded"
                  name="lead_email"
                  value={form.lead_email}
                  onChange={handleChange}
                  disabled={Boolean(contact.email_verified || contact.customer?.is_converted)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Website</label>
                <input
                  type="text"
                  className="w-full p-2 border rounded"
                  name="website"
                  value={form.website || contact.customer?.website || ""}
                  onChange={handleChange}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Quelle</label>
                <div className="relative">
                  <select
                    className="w-full p-2 border rounded appearance-none bg-white"
                    name="platform"
                    value={form.platform}
                    onChange={handleChange}
                  >
                    <option value="manual">Manuell</option>
                    <option value="funnel">Funnel</option>
                    <option value="profile">Öffentliches Profil</option>
                    <option value="fb">Facebook</option>
                    <option value="ig">Instagram</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M7 10l5 5 5-5z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-4">
              <Button
                type="button"
                className={sharedActionButtonClass}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Speichern..." : "Speichern"}
              </Button>
            </div>
          </div>
        );

      case "activity":
        return (
          <div className="bg-gray-50 p-4 rounded-lg h-full min-h-0 flex flex-col">
            <div className="shrink-0">
              <h3 className="text-base font-semibold mb-3">Aktivitäten</h3>
              <div className="flex items-center justify-between w-full mb-3">
                <div className="relative">
                  <select
                    className="w-[220px] h-9 px-3 text-sm border rounded appearance-none bg-white"
                    value={activityType}
                    onChange={(e) => setActivityType(e.target.value)}
                  >
                    <option value="By Telefonisch">Telefonisch</option>
                    <option value="By Email">E-Mail</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M7 10l5 5 5-5z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">
                    Erreicht?
                  </label>
                  <div className="relative">
                    <select
                      className="w-full h-9 px-3 text-sm border rounded appearance-none bg-white"
                      value={reached}
                      onChange={(e) => setReached(e.target.value)}
                    >
                      <option>Ja</option>
                      <option>Nein</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                        <path d="M7 10l5 5 5-5z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Datum</label>
                  <input
                    type="date"
                    className="w-full h-9 px-3 text-sm border rounded"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Uhrzeit</label>
                  <input
                    type="time"
                    className="w-full h-9 px-3 text-sm border rounded"
                    value={activityTime}
                    onChange={(e) => setActivityTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">
                    Telefonisch
                  </label>
                  <input
                    type="text"
                    className="w-full h-9 px-3 text-sm border rounded"
                    placeholder="Telefonnummer eingeben..."
                    value={activityPhone}
                    onChange={(e) => setActivityPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="block text-sm text-gray-600 mb-1">
                  Beschreibung
                </label>
                <textarea
                  className="w-full p-2 border rounded h-24 text-sm"
                  placeholder="Beschreibung hinzufügen..."
                  value={activityDescription}
                  onChange={(e) => setActivityDescription(e.target.value)}
                ></textarea>
              </div>
              <div className="flex justify-end mt-2">
                <Button
                  type="button"
                  className={sharedActionButtonClass}
                  disabled={isAddingActivity}
                  onClick={async () => {
                    if (!contact?.id) {
                      toast.error("Contact ID is missing!");
                      return;
                    }
                    setIsAddingActivity(true);
                    const html = `<div class="relative mb-6">
  <div class="absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]"></div>
  <div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
    <div class="flex items-center mb-2">
      <p class="font-bold mr-2">Erreicht:</p>
      <span class="bg-red-500 text-white px-2 py-0.5 rounded text-xs">${reached}</span>
      <p class="ml-auto">Typ: ${activityType}</p>
    </div>
    <p>Datum: ${activityDate} - ${activityTime} Uhr</p>
    <p>Telefonisch: ${activityPhone}</p>
    <p>Aktualisierung des Deal-Status auf: ${activityDescription}</p>
    <p>Erstellt bei: ${activityTime} Uhr</p>
  </div>
</div>`;

                    const htmlEmail = `<div class="relative mb-6">
<div class="absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]"></div>
<div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
  <div class="flex items-center mb-2">
    <p class="ml-auto"><span class="font-bold mr-1">Typ:</span>${activityType}</p>
  </div>
  <p>E-Mail wurde erfolgreich versendet an ${contact.lead_email || contact.email
                      }</p>
  <p>Message: ${activityDescription}</p>
  <p>Erstellt bei: ${activityDate} - ${activityTime} Uhr</p>
</div>
</div>`;

                    try {
                      await dispatch(
                        createLeadTracking({
                          userId: String(contact.id),
                          activity:
                            activityType === "By Telefonisch"
                              ? html
                              : activityType === "By Email"
                                ? htmlEmail
                                : "",
                        })
                      );
                      toast.success("Aktivität erfolgreich erstellt");
                    } finally {
                      setIsAddingActivity(false);
                    }
                  }}
                >
                  {isAddingActivity ? "Wird hinzugefügt..." : "Hinzufügen"}
                </Button>
              </div>
            </div>
            <div className="mt-3 flex-1 min-h-0 border-t border-gray-200 pt-3 flex flex-col">
              <p className="mb-2 text-sm font-semibold text-gray-800">Vergangene Aktivitäten</p>
              <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                <LeadTrackingActivities
                  userId={String(contact.id)}
                  contactCreatedAt={contact.createdAt}
                  onEditAppointment={handleEditTrackedAppointment}
                  onDeleteAppointment={handleDeleteTrackedAppointment}
                />
              </div>
            </div>
          </div>
        );
      case "note":
        return (
          <div className="bg-gray-50 p-6 rounded-lg h-full min-h-0 overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4">Notiz</h3>
            <div className="mb-4">
              <PrimeEditor
                value={testEmailContent}
                onTextChange={(e) => setTestEmailContent(e.htmlValue ?? "")}
                style={{ height: "200px" }}
              />
            </div>
            <div className="flex justify-end mt-4">
              <Button
                type="button"
                className={sharedActionButtonClass}
                disabled={isSavingNote}
                onClick={async () => {
                  if (!contact || !contact.id) {
                    toast.error("No user selected or user ID is missing!");
                    return;
                  }
                  setIsSavingNote(true);
                  try {
                    await dispatch(
                      updateCustomerProfile({
                        userId: String(contact.id),
                        profileData: { news: testEmailContent },
                      })
                    );
                    toast.success("Notiz wurde erfolgreich gespeichert!");
                  } catch {
                    toast.error("Fehler beim Speichern der Notiz. Bitte versuche es erneut.");
                  } finally {
                    setIsSavingNote(false);
                  }
                }}
              >
                {isSavingNote ? "Speichere..." : "Speichern"}
              </Button>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center z-50 p-4 overflow-y-auto">
        <div
          ref={modalRef}
          className="relative bg-[#EBEBEB] rounded-lg shadow-xl w-full max-w-6xl h-[90vh] max-h-[90vh] "
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="absolute top-3 right-3 z-20 text-gray-500 hover:text-gray-700 hover:bg-transparent"
          >
            <X className="h-6 w-6" />
          </Button>

          <div className="flex h-full bg-[#EBEBEB] rounded-lg overflow-hidden">
            {/* Left sidebar */}
            <div className="w-full max-w-sm md:w-[30%] bg-gray-50 p-4 pt-16 border-r overflow-y-auto">
              <div className="flex flex-col items-center mb-6">
                <div className="w-24 h-24 bg-gray-200 rounded-full mb-3 flex items-center justify-center overflow-hidden">
                  <div className="text-3xl font-bold text-gray-600">
                    {contact.firstName ? contact.firstName.charAt(0) : ""}
                    {contact.lastName ? contact.lastName.charAt(0) : ""}
                  </div>
                </div>
                <h3 className="text-lg font-bold text-center flex items-center justify-center gap-2">
                  {fullName}{" "}
                  {isRegisteredUser && (
                    <CheckSquare className="text-[#2CB52C] h-[22px] w-[22px]" />
                  )}
                </h3>
                <p
                  className={`text-gray-500 font-medium mt-1 ${leadTypeLabel === "CEO Lead" ? "text-base" : "text-sm"}`}
                >
                  {leadTypeLabel}
                </p>

                <div className="mt-4 flex flex-col items-center justify-center w-full">
                  {/* Show these buttons only for non-registered leads */}
                  {!isRegisteredUser && (
                    <Button
                      type="button"
                      onClick={() => setShowInvitePopup(true)}
                      className={`${sharedActionButtonClass} cursor-pointer justify-center gap-2 max-w-[250px] mb-2 h-auto`}
                    >
                      <User className="h-4 w-4" />
                      {" "}Fixfinanz Vertragssevice
                    </Button>
                  )}
                  {!isFinancialAdvisorRole && (
                    <Button
                      type="button"
                      onClick={() => settransferAgency(true)}
                      className={`${sharedActionButtonClass} !bg-black hover:!bg-[#002d51] w-full max-w-[270px] justify-center h-auto`}
                    >
                      <User className="mr-2 h-4 w-4" />
                      Übertragung an die Agentur
                    </Button>
                  )}
                </div>

                <div className="mt-4 w-full text-sm">
                  <p className="mb-2 text-center text-gray-500">
                    Deal wurde erstellt: {formatDateTimeDE(contact.createdAt)}
                  </p>

                  {/* Email Verification Status */}
                  {isRegisteredUser && (
                    <div className="my-3 flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs">✓</span>
                        </div>
                        <span className="text-sm font-medium text-green-700">
                          Registrierter Benutzer
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs">✓</span>
                        </div>
                        <span className="text-sm font-medium text-green-700">
                          Email verifiziert
                        </span>
                      </div>
                    </div>
                  )}

                  <CardTitle className="!text-sm !leading-normal !tracking-normal font-bold mt-4 mb-2">
                    Informationen
                  </CardTitle>
                  <div className="space-y-1">
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        E-Mail:
                      </CardDescription>{" "}
                      <a
                        href={`mailto:${contact.lead_email || contact.email || ""
                          }`}
                        className="text-blue-500"
                      >
                        {contact.lead_email || contact.email || ""}
                      </a>
                    </div>
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Telefonnummer:
                      </CardDescription>{" "}
                      {localContact?.lead_phone ||
                        localContact?.phone ||
                        contact.phone ||
                        contact.lead_phone ||
                        "-"}
                    </div>
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Firma:
                      </CardDescription>{" "}
                      {localContact?.company ||
                        localContact?.customer?.company_name ||
                        contact.company ||
                        "-"}
                    </div>
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Pipeline:
                      </CardDescription>{" "}
                      {localContact?.pipeline || contact.pipeline || "Termin"}
                    </div>
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Stage:
                      </CardDescription>{" "}
                      <span className="bg-[#FFC107] px-2 py-0.5 rounded text-xs">
                        {currentStageName}
                      </span>
                    </div>
                    <div>
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Status:
                      </CardDescription>{" "}
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold ${getCurrentStatus() === "Terminiert"
                          ? "bg-[#157347] text-white"
                          : getCurrentStatus() === "Nicht erreicht"
                            ? "bg-[#0D6EFD] text-white"
                            : getCurrentStatus() === "Follow up"
                              ? "bg-[#FFC107] text-black"
                              : getCurrentStatus() === "Ungeeignet"
                                ? "bg-[#DC3545] text-white"
                                : "bg-gray-500 text-white"
                          }`}
                      >
                        {getCurrentStatus()}
                      </span>
                    </div>
                  </div>

                  <CardTitle className="!text-sm !leading-normal !tracking-normal font-bold mt-4 mb-2">
                    Lead Status:
                  </CardTitle>

                  <div className="w-full flex items-center gap-1">
                    <Button
                      type="button"
                      onClick={() => handleUpdateCustomerStatus("Terminiert")}
                      disabled={updatingStatus !== null}
                      className="flex-[1.05] min-w-0 text-white text-[9px] font-semibold px-1 py-0.5 rounded leading-tight whitespace-nowrap h-auto !bg-[#157347] hover:!bg-[#0f5132] !shadow-none disabled:opacity-100 disabled:!bg-[#157347]"
                    >
                      {updatingStatus === "Terminiert"
                        ? "Updating..."
                        : "Terminiert"}
                    </Button>
                    <Button
                      type="button"
                      onClick={() =>
                        handleUpdateCustomerStatus("Nicht erreicht")
                      }
                      disabled={updatingStatus !== null}
                      className="flex-[1.35] min-w-0 text-white text-[9px] font-semibold px-1 py-0.5 rounded leading-tight whitespace-nowrap h-auto !bg-[#0D6EFD] hover:!bg-[#0a58ca] !shadow-none disabled:opacity-100 disabled:!bg-[#0D6EFD]"
                    >
                      {updatingStatus === "Nicht erreicht"
                        ? "Updating..."
                        : "Nicht erreicht"}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => handleUpdateCustomerStatus("Follow up")}
                      disabled={updatingStatus !== null}
                      className="flex-1 min-w-0 !text-black text-[9px] font-semibold px-1 py-0.5 rounded leading-tight whitespace-nowrap h-auto !bg-[#FFC107] hover:!bg-[#ffca2c] !shadow-none disabled:opacity-100 disabled:!bg-[#FFC107] disabled:!text-black"
                    >
                      {updatingStatus === "Follow up"
                        ? "Updating..."
                        : "Follow up"}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => handleUpdateCustomerStatus("Ungeeignet")}
                      disabled={updatingStatus !== null}
                      className="flex-[1.2] min-w-0 text-white text-[9px] font-semibold px-1 py-0.5 rounded leading-tight whitespace-nowrap h-auto !bg-[#DC3545] hover:!bg-[#bb2d3b] !shadow-none disabled:opacity-100 disabled:!bg-[#DC3545]"
                    >
                      {updatingStatus === "Ungeeignet"
                        ? "Updating..."
                        : "Ungeeignet"}
                    </Button>
                  </div>

                  <div className="mt-4">

                    <CardTitle className="!text-sm !leading-normal !tracking-normal font-bold mt-4 mb-1">
                      Weitere Informationen
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <CardDescription className="inline text-sm font-medium text-gray-700">
                        Lead - Herkunft:
                      </CardDescription>
                      <span className="flex items-center gap-1">
                        {(normalizedLeadSource === "fb" ||
                          normalizedLeadSource === "ig") && (
                            <img
                              src={getPlatformIcon(normalizedLeadSource)}
                              alt={getPlatformLabel(normalizedLeadSource)}
                              className="w-4 h-4 rounded"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          )}
                        <span className="text-blue-600">
                          {getPlatformLabel(normalizedLeadSource)}
                        </span>
                      </span>
                    </div>
                  </div>
                  {/* Additional Data Display - Form Style */}
                  {(() => {
                    const additionalData =
                      contact.additional_data ||
                      contact.customer?.additional_data;
                    const parsedData = parseAdditionalData(additionalData);
                    const dataKeys = Object.keys(parsedData).filter((key) =>
                      key !== "created_time" &&
                      key !== "id" &&
                      key !== "form_id" &&
                      key !== "campaign_id" &&
                      key !== "meta_campaign_id" &&
                      !isHiddenAdditionalField(key)
                    );

                    if (dataKeys.length === 0) {
                      return null;
                    }

                    return (
                      <div className="mt-4">
                        <div className="p-3 text-sm">
                          <div className="space-y-3">
                            {dataKeys.map((key, index) => (
                              <div key={key}>
                                <p className="text-gray-800 font-medium mb-1">
                                  {formatFieldName(key)}
                                </p>
                                <p className="text-blue-600 font-semibold">
                                  Antwort: {formatFieldValue(parsedData[key])}
                                </p>
                                {index < dataKeys.length - 1 && (
                                  <div className="border-b border-gray-100 mt-2"></div>
                                )}
                              </div>
                            ))}
                          </div>

                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Right content area */}
            <div className="w-full md:w-[70%] p-4 pt-16 pr-14 border-b h-full min-h-0 flex flex-col">
              <div className="flex items-center border-b mb-4 pb-2">
                <Tabs
                  value={activeTab}
                  onValueChange={(value) =>
                    setActiveTab(value === "activity" ? "activity" : "overview")
                  }
                  className="w-auto"
                >
                  <TabsList className="bg-gray-100 h-auto p-1 gap-1 rounded-xl">
                    <TabsTrigger
                      value="overview"
                      className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow"
                    >
                      Überblick
                    </TabsTrigger>
                    <TabsTrigger
                      value="activity"
                      className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow"
                    >
                      Aktivität
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="ml-auto flex justify-end space-x-2">
                  {contact?.customer?.is_converted && (
                    <Button
                      type="button"
                      onClick={async () => {
                        if (hasExistingRating) {
                          toast.info("Customer has already submitted a rating");
                          return;
                        }
                        if (!contact?.customer?.id || !currentUser?.id) {
                          toast.error(
                            "Unable to send review invitation. Missing customer or user ID."
                          );
                          return;
                        }
                        setIsSendingReviewInvitation(true);
                        try {
                          await ratingsApi.sendReviewInvitationDirect(
                            currentUser.id,
                            contact.customer.id
                          );
                          toast.success("Review invitation sent successfully!");
                          // Recheck rating status after sending invitation
                          try {
                            const ratingsData = await ratingsApi.getAdvisorRatings(currentUser.id, 1, 1000);
                            const customerRating = ratingsData.ratings?.find(
                              (rating: any) =>
                                (rating.rating_by === String(contact.id) || rating.user_id === String(contact.id)) &&
                                (rating.invitation_status === 'submitted' || (rating.stars && rating.stars > 1))
                            );
                            setHasExistingRating(!!customerRating);
                          } catch (recheckError) {
                            console.error("Error rechecking rating:", recheckError);
                          }
                        } catch (error: any) {
                          toast.error(
                            error.message || "Failed to send review invitation"
                          );
                        } finally {
                          setIsSendingReviewInvitation(false);
                        }
                      }}
                      disabled={isSendingReviewInvitation || checkingRating || hasExistingRating}
                      className={`h-9 rounded-md px-3 text-sm font-medium ${hasExistingRating
                        ? "bg-green-500 text-white cursor-default hover:bg-green-500"
                        : "bg-[#FFC107] text-black hover:bg-[#ffd451]"
                        }`}
                    >
                      <Star className="h-4 w-4" />{" "}
                      {checkingRating
                        ? "Checking..."
                        : isSendingReviewInvitation
                          ? "Sending..."
                          : hasExistingRating
                            ? "Already Received Rating"
                            : "Customer Receive"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={() => setAppointment(true)}
                    className={`${sharedActionButtonClass} !bg-black hover:!bg-[#111827] flex items-center gap-2`}
                  >
                    <CalendarDays className="h-4 w-4" /> Termin
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0">
                {activeTab === "overview" ? (
                  <div className="h-full min-h-0 flex flex-col">
                    <CardTitle className="text-base font-bold mb-4 shrink-0">
                      Vergangene Aktivitäten
                    </CardTitle>
                    <div className="flex-1 min-h-0 overflow-y-auto pr-2 pb-6">
                      <LeadTrackingActivities
                        userId={String(contact.id)}
                        contactCreatedAt={contact.createdAt}
                        onEditAppointment={handleEditTrackedAppointment}
                        onDeleteAppointment={handleDeleteTrackedAppointment}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-3 rounded-lg shadow-sm h-full min-h-0 flex flex-col">
                    <div className="mb-2">
                      <div className="flex flex-wrap items-center gap-2 mb-0 border-b pb-2">
                        <Tabs
                          value={activeActivityTab}
                          onValueChange={(value) =>
                            setActiveActivityTab(
                              value === "activity"
                                ? "activity"
                                : value === "note"
                                  ? "note"
                                  : "contact",
                            )
                          }
                          className="w-auto"
                        >
                          <TabsList className="bg-gray-100 h-auto p-1 gap-1 rounded-xl">
                            <TabsTrigger
                              value="contact"
                              className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow"
                            >
                              <User className="h-4 w-4 mr-1" />
                              Kontakt
                            </TabsTrigger>
                            <TabsTrigger
                              value="activity"
                              className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow"
                            >
                              <List className="h-4 w-4 mr-1" />
                              Aktivität
                            </TabsTrigger>
                            <TabsTrigger
                              value="note"
                              className="text-sm px-4 py-1.5 rounded-md data-[state=active]:bg-white data-[state=active]:shadow"
                            >
                              <FileText className="h-4 w-4 mr-1" />
                              Notiz
                            </TabsTrigger>
                            {/* Only show Invite Leads button for non-registered users */}
                            {!isRegisteredUser && (
                              <Button
                                type="button"
                                className="text-sm px-4 py-1.5 rounded-md h-auto bg-transparent text-slate-700 hover:bg-white hover:shadow"
                                onClick={() => setShowInvitePopup(true)}
                              >
                                <UserPlus className="h-4 w-4 mr-1" />
                                Lead einladen
                              </Button>
                            )}
                          </TabsList>
                        </Tabs>
                      </div>
                    </div>

              <div className="flex-1 min-h-0">
                      {renderActivityContent()}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <InvitePopup
        isOpen={showInvitePopup}
        onClose={() => setShowInvitePopup(false)}
        userId={String(contact?.customer?.id)}
        leadUserId={String(contact?.id)}
        instanceId="contact-modal"
      />
      <AppointmentModel
        emailContact={contact.email || contact.lead_email || ""}
        nameContact={`${contact.firstName} ${contact.lastName}` || ""}
        idContact={String(contact.id) || ""}
        pipelineId={contact.pipeline_id || currentPipelineId || form.pipeline_id || ""}
        stageId={contact.stage_id || currentStageId || form.stage_id || ""}
        userId={currentUser?.id || ""}
        isOpen={showAppointment}
        onClose={() => setAppointment(false)}
      />
      <TransferAgencyModel
        isOpen={transferAgency}
        onClose={() => settransferAgency(false)}
        selectedCustomerIds={contact ? [String(contact.id)] : []}
      />

      <ConsultationDialog
        isOpen={isTrackedAppointmentDialogOpen}
        onClose={handleTrackedAppointmentDialogClose}
        onBookAppointment={handleTrackedAppointmentUpdated}
        initialData={trackedAppointmentToEdit}
        editMode
      />

      <ConfirmationDialog
        isOpen={Boolean(trackedAppointmentToDelete)}
        title="Termin löschen"
        message={`Möchtest du den Termin "${trackedAppointmentToDelete?.title || "Termin"}" wirklich löschen?`}
        confirmText="Ja, löschen"
        cancelText="Abbrechen"
        onConfirm={() =>
          handleConfirmTrackedAppointmentDelete(
            String(trackedAppointmentToDelete?.id || ""),
          )
        }
        onCancel={() => setTrackedAppointmentToDelete(null)}
        isLoading={isDeletingTrackedAppointment}
      />
    </>
  );
};

export default ContactModal;
