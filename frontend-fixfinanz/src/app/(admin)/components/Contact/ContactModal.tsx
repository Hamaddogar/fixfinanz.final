import Link from "next/link";
import { useState, useEffect } from "react";
import { IoClose } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchStagesByPipeline } from "@/redux/slices/stageSlice";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { fetchPipelines } from "@/redux/slices/pipelineSlice";
import { createUserWithConsultant } from "@/redux/slices/usersSlice";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContactAdded?: (payload?: {
    stageId?: string;
    pipelineId?: string;
    leadType?: "normal" | "ceo" | "advisor";
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<void>;
}

const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  onContactAdded,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    pipeline: "",
    stage: "",
    email: "",
    firstName: "",
    surname: "",
    telephone: "",
  });
  // Lead type: normal vs CEO vs Advisor (required, mirrors Meta campaign lead type)
  const [leadType, setLeadType] = useState<"normal" | "ceo" | "advisor" | "">("");
  const [leadTypeTouched, setLeadTypeTouched] = useState(false);
  const dispatch = useDispatch<AppDispatch>();

  // Get data from Redux store
  const pipelines = useSelector((state: RootState) => state.pipeline.pipelines);
  const stages = useSelector((state: RootState) => state.stage.stages);
  const currentUser = useSelector((state: RootState) => state.auth.user);

  // Fetch pipelines and companies when modal opens
  useEffect(() => {
    if (isOpen) {
      dispatch(fetchPipelines());
    }
  }, [isOpen, dispatch]);

  // Fetch stages when pipeline is selected OR when modal opens
  // This ensures fresh stage data is fetched every time
  useEffect(() => {
    if (formData.pipeline && isOpen) {
      dispatch(fetchStagesByPipeline(formData.pipeline));
    }
  }, [formData.pipeline, dispatch, isOpen]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setFormData({
        pipeline: "",
        stage: "",
        email: "",
        firstName: "",
        surname: "",
        telephone: "",
      });
      setLeadType("");
      setLeadTypeTouched(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    // If pipeline changes, reset the stage
    if (name === "pipeline") {
      setFormData({
        ...formData,
        [name]: value,
        stage: "", // Reset stage when pipeline changes
      });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const isFormValid = () => {
    return (
      formData.firstName.trim() &&
      formData.surname.trim() &&
      formData.email.trim() &&
      formData.email.includes("@") &&
      formData.telephone.trim() &&
      formData.pipeline &&
      formData.stage &&
      !!leadType
    );
  };

  const handleSubmit = async () => {
    // Require explicit lead type selection (Normal vs CEO vs Advisor lead)
    if (!leadType) {
      setLeadTypeTouched(true);
      toast.error("Please select a lead type (Normal, CEO, or Advisor)");
      return;
    }

    // If auth state isn't ready yet, the first click can fail because consultant_id is missing.
    if (!currentUser?.id) {
      toast.error("Your user session is still loading. Please wait 1–2 seconds and try again.");
      return;
    }

    setIsLoading(true);
    try {
      // Create user + link to consultant/pipeline/stage in one API call
      await dispatch(
        createUserWithConsultant({
          first_name: formData.firstName,
          last_name: formData.surname,
          email: formData.email,
          phone: formData.telephone,
          pipeline_id: formData.pipeline,
          stage_id: formData.stage,
          consultant_id: String(currentUser.id),
          platform: 'manual',
          // Mark manual leads as normal/ceo/advisor so backend can promote them
          // correctly when they complete invitation registration.
          lead_type: leadType === 'ceo' ? 'ceo' : leadType === 'advisor' ? 'advisor' : 'normal',
          // Also persist it into additional_data because some list endpoints
          // don't return lead_type directly, but do return additional_data.
          additional_data: {
            // Keep BOTH keys for compatibility across list endpoints and DB backfills
            lead_type:
              leadType === 'ceo'
                ? 'ceo'
                : leadType === 'advisor'
                  ? 'advisor'
                  : 'normal',
            meta_campaign_type:
              leadType === 'ceo'
                ? 'ceo'
                : leadType === 'advisor'
                  ? 'advisor'
                  : 'normal',
            meta_campaign: {
              type:
                leadType === 'ceo'
                  ? 'ceo'
                  : leadType === 'advisor'
                    ? 'advisor'
                    : 'normal',
            },
            source: 'manual',
          },
        })
      ).unwrap();

      toast.success("Customer erfolgreich erstellt!");

      // If you need to update additional profile data, you can use:
      // await dispatch(updateCustomerProfile({
      //   userId: result.id,
      //   profileData: { /* additional profile data */ }
      // })).unwrap();

      // Or update comprehensive profile:
      // await dispatch(updateComprehensiveCustomerProfile({
      //   user_id: result.id,
      //   profileData: { /* comprehensive data */ }
      // })).unwrap();

      // Notify parent so it can refresh AND (if backend doesn't return lead_type)
      // still label the new contact correctly.
      if (onContactAdded) {
        await onContactAdded({
          stageId: formData.stage || undefined,
          pipelineId: formData.pipeline || undefined,
          leadType: leadType || undefined,
          email: formData.email || undefined,
          phone: formData.telephone || undefined,
          firstName: formData.firstName || undefined,
          lastName: formData.surname || undefined,
        });
      }

      // Reset form data after successful submission
      setFormData({
        pipeline: "",
        stage: "",
        email: "",
        firstName: "",
        surname: "",
        telephone: "",
      });
      setLeadType("");
      setLeadTypeTouched(false);

      onClose();
    } catch (error: unknown) {
      console.log(error);
      const message =
        (typeof error === "string" && error) ||
        (error as any)?.message ||
        (error as any)?.payload ||
        "Failed to create customer";
      toast.error(String(message));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-3xl">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-bold">Neuen Kontakt anlegen</h2>
          <Link
            href=""
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <IoClose size={24} />
          </Link>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-2">Pipeline</label>
              <select
                name="pipeline"
                value={formData.pipeline}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded"
              >
                <option value="">Pipeline auswählen</option>
                {pipelines.map((pipeline) => (
                  <option key={pipeline.id} value={pipeline.id}>
                    {pipeline.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-2">Stages</label>
              <select
                name="stage"
                value={formData.stage}
                onChange={handleChange}
                disabled={!formData.pipeline}
                className={`w-full p-2 border border-gray-300 rounded ${
                  !formData.pipeline ? "bg-gray-100 cursor-not-allowed" : ""
                }`}
              >
                <option value="">
                  {formData.pipeline ? "Stage auswählen" : "Zuerst Pipeline auswählen"}
                </option>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-2">E-Mail-Adresse</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded"
                placeholder="E-Mail-Adresse eingeben"
              />
            </div>

            <div>
              <label className="block mb-2">Vorname</label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded"
                placeholder="Vorname eingeben"
              />
            </div>

            <div>
              <label className="block mb-2">Nachname</label>
              <input
                type="text"
                name="surname"
                value={formData.surname}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded"
                placeholder="Nachname eingeben"
              />
            </div>

            <div>
              <label className="block mb-2">Telefonnummer</label>
              <input
                type="tel"
                name="telephone"
                value={formData.telephone}
                onChange={handleChange}
                className="w-full p-2 border border-gray-300 rounded"
                placeholder="Telefonnummer eingeben"
              />
            </div>

            <div className="col-span-2 mt-4">
              <label className="block mb-2 font-medium">Lead-Typ</label>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="leadType"
                    value="normal"
                    checked={leadType === "normal"}
                    onChange={() => setLeadType("normal")}
                  />
                  <span>Normaler Lead</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="leadType"
                    value="ceo"
                    checked={leadType === "ceo"}
                    onChange={() => setLeadType("ceo")}
                  />
                  <span>CEO Lead</span>
                </label>
                {currentUser?.role === "admin" && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="leadType"
                      value="advisor"
                      checked={leadType === "advisor"}
                      onChange={() => setLeadType("advisor")}
                    />
                    <span>Finanzberater Lead</span>
                  </label>
                )}
              </div>
              {leadTypeTouched && !leadType && (
                <p className="mt-1 text-xs text-red-500">
                  Bitte wähle, ob es sich um einen normalen, CEO- oder Finanzberater-Lead handelt.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 border-t flex justify-end">
          <button
            onClick={onClose}
            disabled={isLoading}
            className={`px-4 py-2 mr-2 bg-gray-500 text-white rounded hover:bg-gray-600 ${
              isLoading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            Schließen
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || !isFormValid()}
            className={`px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center ${
              isLoading || !isFormValid() ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Hinzufügen...
              </>
            ) : (
              "Kontakt hinzufügen"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ContactModal;
