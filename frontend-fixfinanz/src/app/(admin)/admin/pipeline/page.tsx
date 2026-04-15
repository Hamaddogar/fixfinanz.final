/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { FaTools, FaUserFriends } from "react-icons/fa";
import { FiMenu } from "react-icons/fi";
import { IoIosAdd, IoMdArrowDropdown } from "react-icons/io";
import Link from "next/link";
import { PiExportBold } from "react-icons/pi";
import { useSearchParams, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchUsersByConsultant,
  fetchPipelinesWithCustomerCount,
  clearUsers,
} from "@/redux/slices/usersSlice";
import { fetchPipelineById } from "@/redux/slices/pipelineSlice";
import {
  fetchStagesByPipeline,
  createStage,
  updateStage,
  deleteStage,
  clearStages,
  Stage,
  reorderStages,
} from "@/redux/slices/stageSlice";
import PipelineModal from "../../components/pipeline/ManagePiplelineDialouge";
import PropertiesModal from "../../components/pipeline/PropertiesDialouge";
import NewDealModal from "../../components/pipeline/NewDealModel";
import ImportContactModal from "../../components/pipeline/ImportContactModel";
import MobileHeader from "../../components/pipeline/MobileHeader";
import ContactModal from "../../components/pipeline/ContactModel";
import ManageStageModal from "../../components/pipeline/ManageStageModal";
import { Contact } from "@/types/Contact";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import TransferAgencyModel from "../../components/pipeline/TransferAgencyModel";

// Updated PipelinesDropdown with proper customer counts from customer_stage table
const PipelinesDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { pipelinesWithCustomerCount } = useSelector(
    (state: RootState) => state.users
  );
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentPipelineId = searchParams.get("id");

  const handlePipelineClick = (pipelineId: string, pipelineType?: string) => {
    const url = pipelineType ?
      `/admin/pipeline?id=${pipelineId}&type=${pipelineType}` :
      `/admin/pipeline?id=${pipelineId}`;
    router.push(url);
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const currentPipeline = pipelinesWithCustomerCount.find(
    (p) => p.id === currentPipelineId
  );

  const pipelineType = searchParams.get("type");

  // Derive display values for current pipeline (name, type, count)
  const currentDisplayName = currentPipeline?.name || "Select Pipeline";
  const currentDisplayType = currentPipeline?.type;
  const currentDisplayCount = currentPipeline?.customer_count ?? 0;

  // Show all pipelines owned by the current user (admin or advisor)
  const filteredPipelines = pipelinesWithCustomerCount;

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        className="flex items-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg px-4 py-2 border border-white border-opacity-20 cursor-pointer hover:opacity-90 transition-opacity"
        onClick={() => setIsOpen(!isOpen)}
      >
        {/* Icon */}
        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center mr-3" style={{ backgroundColor: '#002d51' }}>
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 2 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
          </svg>
        </div>

        {/* Name + type */}
        <div className="flex flex-col mr-3">
          <span className="text-white font-semibold text-sm leading-tight">
            {currentDisplayName}
          </span>
          {currentDisplayType && (
            <span className="mt-0.5 text-xs px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: '#002d51', opacity: 0.8 }}>
              {currentDisplayType}
            </span>
          )}
        </div>

        {/* Count badge */}
        <div className="ml-auto mr-2 flex items-center justify-center">
          <span className="text-black rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm" style={{ backgroundColor: '#FFC107' }}>
            {currentDisplayCount}
          </span>
        </div>

        <IoMdArrowDropdown className="text-white" />
      </div>

      {isOpen && (
        <div className="absolute z-10 mt-2 w-80 bg-[#00528B] text-white rounded-lg shadow-lg max-h-[400px] overflow-y-auto">
          <div className="p-2">
            <div className="text-xs text-gray-300 mb-2 px-2">
              Verfügbare Pipelines ({filteredPipelines.length})
            </div>

            {filteredPipelines.length > 0 ? (
              filteredPipelines.map((pipeline) => (
                <div
                  key={pipeline.id}
                  className={`flex items-center justify-between px-3 py-3 hover:bg-[#1477BC] rounded-lg cursor-pointer transition-colors ${currentPipelineId === pipeline.id ? 'bg-[#1477BC] border-l-4 border-yellow-400' : ''
                    }`}
                  onClick={() => handlePipelineClick(pipeline.id, pipeline.type)}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium">{pipeline.name}</span>
                      {pipeline.type && (
                        <span className="text-xs bg-white bg-opacity-20 px-2 py-1 rounded-full">
                          {pipeline.type}
                        </span>
                      )}
                    </div>

                    {/* Show pipeline stages */}
                    {pipeline.stages && pipeline.stages.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {[...pipeline.stages]
                          .sort((a, b) => a.position - b.position)
                          .slice(0, 3) // Show first 3 stages
                          .map((stage) => (
                            <span
                              key={stage.id}
                              className="text-xs bg-white bg-opacity-10 text-gray-200 px-2 py-0.5 rounded-full border-l-2"
                              style={{ borderLeftColor: stage.color }}
                            >
                              {stage.name}
                            </span>
                          ))}
                        {pipeline.stages.length > 3 && (
                          <span className="text-xs text-gray-300">
                            +{pipeline.stages.length - 3} weitere
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="ml-3">
                    {/* Customer count badge - this represents total customer_stage records for all stages in this pipeline */}
                    <span className="bg-yellow-400 text-black px-3 py-1 rounded-full text-sm font-bold">
                      {pipeline.customer_count || 0}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-3 py-4 text-center">
                <div className="text-gray-300 mb-2">Keine Pipelines verfügbar</div>
                <div className="text-xs text-gray-400">
                  {pipelineType === 'agency'
                    ? 'Keine Agentur-Pipelines gefunden'
                    : 'Keine Pipelines für diesen Benutzer gefunden'
                  }
                </div>
              </div>
            )}
          </div>

          {/* Footer with total count */}
          {filteredPipelines.length > 0 && (
            <div className="border-t border-white border-opacity-20 px-3 py-2">
              <div className="text-xs text-gray-300 text-center">
                Kontakte (Gesamt): {filteredPipelines.reduce((sum, p) => sum + (p.customer_count || 0), 0)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default function PipelinePage() {
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const pipelineId = searchParams.get("id");
  const deepLinkLeadId = searchParams.get("leadId");
  const {
    currentPipeline,
    pipelines,
    error: pipelineError,
  } = useSelector((state: RootState) => state.pipeline);
  const { pipelinesWithCustomerCount } = useSelector(
    (state: RootState) => state.users
  );
  const { stages, error: stageError } = useSelector(
    (state: RootState) => state.stage
  );
  const {
    users,
    error: usersError,
  } = useSelector((state: RootState) => state.users);
  const { user: authUser } = useSelector((state: RootState) => state.auth);
  const [isCreatingPipeline, setIsCreatingPipeline] = useState(false);
  const [isLoadingStages, setIsLoadingStages] = useState(false);
  
  // Add state to track pipeline switching and data loading
  const [currentLoadingPipelineId, setCurrentLoadingPipelineId] = useState<string | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [hasDataLoaded, setHasDataLoaded] = useState(false);
  const [isSwitchingPipeline, setIsSwitchingPipeline] = useState(false);

  const [isPipelineModalOpen, setIsPipelineModalOpen] = useState(false);
  const [isPropertiesModalOpen, setIsPropertiesModalOpen] = useState(false);
  const [isNewDealModalOpen, setIsNewDealModalOpen] = useState(false);
  const [isImportContactModalOpen, setIsImportContactModalOpen] =
    useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [transferAgency, setTransferAgency] = useState(false);
  const [hasOpenedDeepLinkLead, setHasOpenedDeepLinkLead] = useState(false);
  const [draggedStageId, setDraggedStageId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);

  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(
    new Set()
  );

  // Local filter/search + pagination state for table
  const [sourceFilter, setSourceFilter] = useState<"all" | "fb" | "ig">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);


  const userId = currentPipeline?.user_id;

  // Get current pipeline from the customer count API data
  const currentPipelineWithCount = pipelinesWithCustomerCount.find(
    (p) => p.id === pipelineId
  );

  // Stage-wise filtering state
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [activeStageFilter, setActiveStageFilter] = useState<string | null>(null);
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);

  // Helper to format stage contact count so it fits nicely in the bubble
  // < 1000: show full number (e.g. 999)
  // >= 1000: use K notation with german comma, e.g. 1000 -> 1K, 1500 -> 1,5K
  const formatStageCount = (count: number): string => {
    if (!Number.isFinite(count)) return "0";
    if (count < 1000) return String(count);

    const valueInK = count / 1000;
    const rounded = Math.round(valueInK * 10) / 10; // one decimal
    const str = rounded.toString().replace(".", ",");
    return `${str}K`;
  };

  // Initialize stage counts from precomputed backend data (/users/pipelines-with-customer-count)
  useEffect(() => {
    if (!pipelineId || !pipelinesWithCustomerCount?.length) return;

    const p = pipelinesWithCustomerCount.find((pl) => pl.id === pipelineId);
    if (!p || !p.stages || p.stages.length === 0) {
      setStageCounts({});
      return;
    }

    const counts: Record<string, number> = {};
    p.stages.forEach((stage) => {
      counts[stage.id] = (stage as any).customer_count ?? 0;
    });

    setStageCounts(counts);
  }, [pipelineId, pipelinesWithCustomerCount]);

  const firstStageId = useMemo(() => {
    if (!stages.length) return null;
    const ordered = [...stages].sort((a, b) => {
      if (a.position === b.position) {
        return a.name.localeCompare(b.name);
      }
      return a.position - b.position;
    });
    return ordered[0]?.id?.toString() ?? null;
  }, [stages]);

  // Helper function to parse and extract additional data fields
  const parseAdditionalData = (data: any) => {
    if (!data) return {};
    
    const flattenFieldData = (obj: any) => {
      if (!obj || typeof obj !== 'object') return obj;
      const fieldArray = (obj as any).field_data;
      if (!Array.isArray(fieldArray)) return obj;

      const flat: Record<string, unknown> = {};
      for (const entry of fieldArray) {
        if (!entry || typeof entry !== 'object') continue;
        const name = (entry as any).name as string | undefined;
        const values = (entry as any).values as unknown[] | undefined;
        if (!name) continue;
        const value = Array.isArray(values) && values.length > 0 ? values[0] : undefined;
        if (value !== undefined && value !== null && value !== '') {
          flat[name] = value;
        }
      }
      // IMPORTANT:
      // When Meta payload contains both top-level legacy keys and field_data
      // question labels, merging both can produce duplicate/wrong headers in the
      // dynamic additional-data columns (same visible question text twice with
      // different answers). If field_data exists, prefer it as the single source
      // of truth for question columns.
      if (Object.keys(flat).length > 0) {
        return flat;
      }

      return obj;
    };

    try {
      // If it's already an object, return it (after flattening Meta-style field_data)
      if (typeof data === 'object' && data !== null) {
        return flattenFieldData(data);
      }
      
      // If it's a string, try to parse it (handle multiple levels of escaping)
      if (typeof data === 'string') {
        let parsedData: any = data;
        
        // Handle multiple levels of JSON escaping
        try {
          // First attempt - direct parse
          parsedData = JSON.parse(data);
          if (typeof parsedData === 'object') {
            return flattenFieldData(parsedData);
          }
        } catch {
          // If that fails, try unescaping first
          try {
            // Remove extra backslashes and unescape
            const unescaped = data
              .replace(/\\\\/g, '\\')  // Replace double backslashes with single
              .replace(/\\"/g, '"');   // Replace escaped quotes
            
            parsedData = JSON.parse(unescaped);
            if (typeof parsedData === 'object') {
              return flattenFieldData(parsedData);
            }
          } catch {
            // If still fails, try more aggressive unescaping
            try {
              const moreUnescaped = data
                .replace(/\\\\\\\\/g, '\\')  // Handle quadruple backslashes
                .replace(/\\\\"/g, '"')      // Handle double-escaped quotes
                .replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => {
                  return String.fromCharCode(parseInt(code, 16));
                });
              
              parsedData = JSON.parse(moreUnescaped);
              return flattenFieldData(parsedData);
            } catch (finalError) {
              console.warn('Failed to parse additional_data after all attempts:', finalError);
              console.warn('Original data:', data);
              return {};
            }
          }
        }
      }
      
      return {};
    } catch (error) {
      console.warn('Failed to parse additional_data:', error);
      console.warn('Data:', data);
      return {};
    }
  };

  // Helper function to format field names for display
  const formatFieldName = (key: string) => {
    const normalized = key
      .replace(/[_\\]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!normalized) return '';
    return normalized.charAt(0).toLocaleUpperCase('de-DE') + normalized.slice(1);
  };

  // Helper function to format field values for display
  const formatFieldValue = (value: any) => {
    if (value === null || value === undefined) return '-';
    
    if (typeof value === 'string') {
      return value
        .replace(/[_\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    
    return String(value);
  };

  // Helper to derive a stable first/last name for a contact.
  // Priority:
  //   1) user.first_name / user.last_name from the main users table
  //   2) Explicit first/last name fields inside additional_data
  //   3) A single full_name/name field inside additional_data (split on spaces)
  const deriveContactName = (
    user: Record<string, unknown> | undefined,
    additionalData: any
  ) => {
    const blockedNameValues = new Set([
      'angestellt',
      'selbstständig',
      'selbststaendig',
      'arbeitslos',
      'student',
      'schüler',
      'schueler',
      'beamter',
      'rentner',
      'ja',
      'nein',
      'yes',
      'no',
    ]);
    const safeToString = (val: unknown): string => {
      if (typeof val === 'string') return val;
      if (typeof val === 'number') return String(val);
      return '';
    };

    const normalizeRawName = (raw: unknown): string => {
      const s = safeToString(raw).trim();
      if (!s) return '';
      const lower = s.toLowerCase().replace(/[.\s_-]+/g, ' ').trim();
      // Treat obvious placeholders as "no name" so Meta data can override
      if (
        lower === 'unknown' ||
        lower === 'unbekannt' ||
        lower === 'n/a' ||
        lower === 'na' ||
        lower === '-' ||
        blockedNameValues.has(lower) ||
        /[@0-9]/.test(lower) ||
        lower.startsWith('http')
      ) {
        return '';
      }
      return s;
    };

    const getFromAdditional = (keys: string[]): string => {
      if (!additionalData || typeof additionalData !== 'object') return '';
      for (const key of keys) {
        if (
          Object.prototype.hasOwnProperty.call(additionalData, key) &&
          additionalData[key] !== undefined &&
          additionalData[key] !== null &&
          additionalData[key] !== ''
        ) {
          return safeToString(additionalData[key]);
        }
      }
      return '';
    };

    // Direct values from the user row (but ignore placeholders like "Unknown")
    const directFirst = normalizeRawName((user as any)?.first_name);
    const directLast = normalizeRawName((user as any)?.last_name);

    // Fallbacks from additional_data
    const adFirst = normalizeRawName(getFromAdditional([
      'first_name',
      'firstname',
      'First Name',
      'first-name',
      'vorname',
      'Vorname',
    ]));
    const adLast = normalizeRawName(getFromAdditional([
      'last_name',
      'lastname',
      'Last Name',
      'last-name',
      'nachname',
      'Nachname',
    ]));
    const full = normalizeRawName(getFromAdditional([
      'full_name',
      'fullname',
      'Full Name',
      'Full name',
      'full name',
      'full-name',
      // Meta specific: campaign name often contains the person's first name
      'meta_campaign_name',
      'meta campaign name',
      'name',
      'Name',
    ]));

    let firstFromFull = '';
    let lastFromFull = '';
    if (!adFirst && !adLast && full) {
      const parts = full.trim().split(/\s+/);
      if (parts.length === 1) {
        firstFromFull = normalizeRawName(parts[0]);
      } else if (parts.length > 1) {
        firstFromFull = normalizeRawName(parts[0]);
        lastFromFull = normalizeRawName(parts.slice(1).join(' '));
      }
    }

    const firstName =
      (directFirst || adFirst || firstFromFull || '').trim();
    const lastName =
      (directLast || adLast || lastFromFull || '').trim();

    return { firstName, lastName };
  };

  // Helper to avoid duplicated core fields (name / email / phone) as extra columns
  // Also hides Meta-specific technical fields that already exist as dedicated columns
  // in the pipeline table (company, full name, lead id, inbox url, etc.).
  const isDuplicateCoreField = (key: string) => {
    const normalized = key.toLowerCase().replace(/[\s_-]/g, '');
    const duplicatePatterns = [
      'firstname',
      'vorname',
      'givenname',
      'lastname',
      'surname',
      'nachname',
      'email',
      'emailaddress',
      'mail',
      'phone',
      'phonenumber',
      'telefon',
      'telefonnummer',
      'mobile',
      'mobilenumber',
      // Additional Meta / lead fields that should not become extra columns
      'company', // We already have a dedicated Company column
      'fullname', // Normalized form of "full_name" / "Full Name"
      'leadid', // Normalized form of "lead_id" / "Lead ID"
      'inboxurl', // Normalized form of "inbox_url" / "Inbox Url"
      'campaignid', // Hide campaign_id / Meta Campaign Id columns
      'metacampaignid', // Hide meta_campaign_id columns
    ];

    return duplicatePatterns.some((pattern) => normalized.includes(pattern));
  };

  // Explicit list of additional_data fields that we never want to render as
  // dynamic columns in the pipeline table.
  // (Requested removal: Meta Campaign / Meta Campaign Name / Meta Campaign Typ[e])
  const hiddenAdditionalFieldKeys = new Set([
    // Meta campaign fields
    'metacampaign',
    'metacampaignname',
    'metacampaigntype',
    'metacampaigntyp',
    // Meta technical tracking fields (do not render as dynamic columns)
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

  // Update the fetchUsersByConsultant call to include stage + pipeline filtering
  const refreshTableData = async (stageId?: string) => {
    if (!userId || !pipelineId) return;

    try {
      // If no specific stage is provided, refresh current active stage
      const targetStageId = stageId || activeStageFilter || firstStageId;

      if (targetStageId) {
        await dispatch(
          fetchUsersByConsultant({
            consultantId: userId,
            stage_id: targetStageId,
            pipeline_id: pipelineId,
          })
        ).unwrap();
      }

      // Stage counts now come from /users/pipelines-with-customer-count and
      // local optimistic updates, so we no longer re-fetch all contacts just
      // to recompute counts here.
    } catch (error) {
      console.error("Failed to refresh table data:", error);
    }
  };


  // NOTE: We used to recompute stage counts by fetching *all* contacts for
  // each stage via fetchUsersByConsultant. That produced a large number of
  // heavy requests and could hit Axios timeouts when a stage contained many
  // leads. Stage counts are now sourced from the precomputed
  // /users/pipelines-with-customer-count endpoint (see useEffect above), so
  // this helper is no longer needed and has been intentionally removed to
  // avoid those long-running background requests.
  // Handle stage filter click
  const handleStageFilterClick = async (stageId: string) => {

    if (activeStageFilter === stageId) {
      // If clicking the same stage again, do nothing (keep it selected)
      return;
    }

    if (!userId || !pipelineId) return;

    // Select new stage filter
    setActiveStageFilter(stageId);

    // Load contacts for this specific stage within the current pipeline
    await dispatch(
      fetchUsersByConsultant({
        consultantId: userId,
        stage_id: stageId,
        pipeline_id: pipelineId,
      })
    ).unwrap();
  };

  // Set first stage as active when stages load and load its data
  useEffect(() => {
    if (
      userId &&
      pipelineId &&
      firstStageId &&
      pipelineId === currentLoadingPipelineId &&
      !hasDataLoaded
    ) {
      const loadUsers = async () => {
        try {

          // Stage counts are precomputed per pipeline and loaded via
          // fetchPipelinesWithCustomerCount, so we only need to load
          // contacts for the FIRST stage here.

          // Load contacts for the FIRST stage initially
          await dispatch(
            fetchUsersByConsultant({
              consultantId: userId,
              stage_id: firstStageId,
            })
          ).unwrap();

          // Set the first stage as active
          setActiveStageFilter(firstStageId);

          if (pipelineId === currentLoadingPipelineId) {
            setHasDataLoaded(true);
            setIsSwitchingPipeline(false);
          }
        } catch (error) {
          console.error("Failed to load users:", error);
          if (pipelineId === currentLoadingPipelineId) {
            setHasDataLoaded(true);
            setIsSwitchingPipeline(false);
          }
        }
      };

      loadUsers();
    }
  }, [
    userId,
    pipelineId,
    firstStageId,
    dispatch,
    currentLoadingPipelineId,
    hasDataLoaded,
  ]);

  // Fallback: if pipeline + stages finished loading but we cannot auto-load users
  // (no userId or no stages), stop the "infinite" loading state so the UI can
  // show the empty-state message instead of a spinner forever.
  useEffect(() => {
    if (
      pipelineId &&
      pipelineId === currentLoadingPipelineId &&
      !isSwitchingPipeline &&
      !hasDataLoaded &&
      (!userId || stages.length === 0)
    ) {
      setHasDataLoaded(true);
    }
  }, [
    pipelineId,
    currentLoadingPipelineId,
    isSwitchingPipeline,
    hasDataLoaded,
    userId,
    stages.length,
  ]);

  // Reset stage filter when switching pipelines
  useEffect(() => {
    if (pipelineId !== currentLoadingPipelineId) {
      setActiveStageFilter(null);
      setStageCounts({});
    }
  }, [pipelineId, currentLoadingPipelineId]);

  // Fetch pipelines with customer count on component mount
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        await dispatch(fetchPipelinesWithCustomerCount()).unwrap();
        setIsInitialLoad(false);
      } catch (error) {
        console.error("Failed to fetch pipelines:", error);
        setIsInitialLoad(false);
      }
    };
    loadInitialData();
  }, [dispatch]);

  // Handle pipeline switching and data loading
  useEffect(() => {
    if (!pipelineId) {
      setIsSwitchingPipeline(false);
      setHasDataLoaded(false);
      setCurrentLoadingPipelineId(null);
      setSelectedContacts(new Set());
      setActiveStageFilter(null);
      dispatch(clearUsers());
      dispatch(clearStages());
      return;
    }

    // If we're switching to a different pipeline, mark as loading
    if (pipelineId !== currentLoadingPipelineId) {
      setIsSwitchingPipeline(true);
      setCurrentLoadingPipelineId(pipelineId);
      setHasDataLoaded(false);
      setSelectedContacts(new Set());
      setActiveStageFilter(null);
      dispatch(clearUsers());
      dispatch(clearStages());
      
      // Load pipeline and stages data
      const loadPipelineData = async () => {
        try {
          await Promise.all([
            dispatch(fetchPipelineById(pipelineId)).unwrap(),
            dispatch(fetchStagesByPipeline(pipelineId)).unwrap()
          ]);
          setIsSwitchingPipeline(false);
        } catch (error) {
          console.error("Failed to load pipeline data:", error);
          setIsSwitchingPipeline(false);
        }
      };
      
      loadPipelineData();
    }
  }, [pipelineId, dispatch, currentLoadingPipelineId]);

  const handleContactRowClick = (contact: Contact) => {
    setSelectedContact(contact);
    setIsContactModalOpen(true);
  };

  const handleSelectContact = (contactId: string) => {
    const newSelected = new Set(selectedContacts);
    if (newSelected.has(contactId)) {
      newSelected.delete(contactId);
    } else {
      newSelected.add(contactId);
    }
    setSelectedContacts(newSelected);
  };

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobileView(window.innerWidth < 999);
    };
    checkIsMobile();
    window.addEventListener("resize", checkIsMobile);
    return () => {
      window.removeEventListener("resize", checkIsMobile);
    };
  }, []);

  const handleCreateStage = async (data: {
    pipeline_id: string;
    name: string;
    color: string;
    position: number;
  }) => {
    setIsLoadingStages(true);
    try {
      const newStage = await dispatch(createStage(data)).unwrap();
      if (pipelineId) {
        // Fetch updated stages list first
        await dispatch(fetchStagesByPipeline(pipelineId)).unwrap();

        // Initialize count for the new stage immediately
        if (newStage?.id) {
          setStageCounts(prev => ({
            ...prev,
            [newStage.id]: 0 // New stage starts with 0 contacts
          }));
        }

        // Then refresh all stage counts to ensure accuracy
        //await loadAllStageCounts();

        // If this is the first stage, automatically set it as active and load its data
        if (stages.length === 0 && newStage?.id) {
          setActiveStageFilter(newStage.id);
          await dispatch(
            fetchUsersByConsultant({
              consultantId: userId!,
              stage_id: newStage.id,
            })
          ).unwrap();
        }
      }
      toast.success("Stage erfolgreich erstellt");
    } catch (error) {
      toast.error("Fehler beim Erstellen der Stage");
      console.error("Error creating stage:", error);
    } finally {
      setIsLoadingStages(false);
    }
  };

  const handleUpdateStage = async (
    id: string,
    data: { name: string; color: string; position?: number }
  ) => {
    setIsLoadingStages(true);
    try {
      await dispatch(updateStage({ id, data })).unwrap();
      if (pipelineId) {
        await dispatch(fetchStagesByPipeline(pipelineId)).unwrap();
        // Counts do not change when only stage metadata changes; no need to
        // re-fetch all contacts here.
      }
      toast.success("Stage erfolgreich aktualisiert");
    } catch (error) {
      toast.error("Fehler beim Aktualisieren der Stage");
      console.error("Error updating stage:", error);
    } finally {
      setIsLoadingStages(false);
    }
  };

  const handleDeleteStage = async (id: string) => {
    setIsLoadingStages(true);
    try {
      await dispatch(deleteStage(id)).unwrap();
      if (pipelineId) {
        await dispatch(fetchStagesByPipeline(pipelineId)).unwrap();
        // Stage counts for remaining stages stay valid; the deleted stage is
        // removed from UI and from the local stageCounts map when stages are
        // re-rendered.
      }
      toast.success("Stage erfolgreich gelöscht");
    } catch (error) {
      toast.error("Fehler beim Löschen der Stage");
      console.error("Error deleting stage:", error);
    } finally {
      setIsLoadingStages(false);
    }
  };

  const handleReorderStages = async (orderedStages: Stage[]) => {
    if (!pipelineId) return;

    try {
      const stageIds = orderedStages.map((stage) => stage.id);

      await dispatch(
        reorderStages({
          pipelineId,
          stageIds,
        })
      ).unwrap();

      // Refresh stages so UI reflects the new order everywhere. Counts are
      // unaffected by ordering, so we don't recompute them here.
      await dispatch(fetchStagesByPipeline(pipelineId)).unwrap();

      toast.success("Stage-Reihenfolge erfolgreich aktualisiert");
    } catch (error) {
      console.error("Error reordering stages:", error);
      toast.error("Fehler beim Aktualisieren der Stage-Reihenfolge");
    }
  };

  const handleStageChipDrop = async (targetStageId: string) => {
    if (!draggedStageId || !pipelineId || draggedStageId === targetStageId) {
      setDragOverStageId(null);
      return;
    }

    try {
      // Use the current stages array (which is ordered by position from backend)
      const current = [...stages];
      const fromIndex = current.findIndex((s) => s.id === draggedStageId);
      const toIndex = current.findIndex((s) => s.id === targetStageId);

      if (fromIndex === -1 || toIndex === -1) {
        setDraggedStageId(null);
        return;
      }

      const updated = [...current];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);

      await handleReorderStages(updated);
    } finally {
      setDraggedStageId(null);
      setDragOverStageId(null);
    }
  };

  // Disable content-level loading spinner to avoid getting stuck in an
  // indefinite loading state. Pipeline data may still be loading in the
  // background, but the UI will always render either contacts or the
  // empty-state message instead of a forever spinner.
  const isContentLoading = false;

  // Convert users to contacts format - only if data is for current pipeline
  const contacts: Contact[] = useMemo(() => {
    // Always return empty while switching pipelines or when no pipeline is selected
    if (isSwitchingPipeline || !pipelineId) {
      return [];
    }

    // Ensure we only show data for the current pipeline we're loading
    if (pipelineId !== currentLoadingPipelineId) {
      return [];
    }

    // If users array is empty, return empty array (this is valid for pipelines with no contacts)
    if (!users || users.length === 0) {
      return [];
    }
    const mapped = (users as unknown as Array<Record<string, unknown>>).map((item) => {
      // Extract data from the new API structure
      const user =
        ((item as Record<string, unknown>).user as Record<string, unknown>) ||
        item ||
        {};
      const customer =
        ((item as Record<string, unknown>).customer as Record<string, unknown>) ||
        {};
      const rawStage = (item as Record<string, unknown>).stage as
        | Record<string, unknown>
        | Array<Record<string, unknown>>
        | undefined;
      const stage = (Array.isArray(rawStage) ? rawStage[0] : rawStage) || {};

      const rawStagePipeline = (stage as any)?.pipeline as
        | Record<string, unknown>
        | Array<Record<string, unknown>>
        | undefined;
      const stagePipeline =
        (Array.isArray(rawStagePipeline)
          ? rawStagePipeline[0]
          : rawStagePipeline) || {};

      const rawPipeline = (item as Record<string, unknown>).pipeline as
        | Record<string, unknown>
        | Array<Record<string, unknown>>
        | undefined;
      const pipeline =
        (Array.isArray(rawPipeline) ? rawPipeline[0] : rawPipeline) ||
        stagePipeline ||
        {};

      // Parse additional_data and derive both created_time + fallback names
      const additionalData = parseAdditionalData(customer?.additional_data);
      const createdTime = (additionalData as any)?.created_time;
      const { firstName, lastName } = deriveContactName(user, additionalData);

      // Build a raw timestamp for stable sorting
      let createdTimestamp: number | null = null;
      if (createdTime) {
        const d = new Date(createdTime);
        if (!Number.isNaN(d.getTime())) {
          createdTimestamp = d.getTime();
        }
      } else if (customer?.created_at || user?.created_at) {
        const d = new Date(String(customer?.created_at || user?.created_at || ""));
        if (!Number.isNaN(d.getTime())) {
          createdTimestamp = d.getTime();
        }
      }

      const normalizedPlatform = normalizePlatform(customer?.platform as string | null);
      const normalizedLeadType = normalizeLeadType(
        String(
          (customer as any)?.lead_type ??
            (customer as any)?.leadType ??
            (user as any)?.lead_type ??
            (user as any)?.leadType ??
            (item as any)?.lead_type ??
            (item as any)?.leadType ??
            (additionalData as any)?.lead_type ??
            (additionalData as any)?.leadType ??
            (additionalData as any)?.meta_campaign_type ??
            (additionalData as any)?.meta_campaign?.type ??
            "",
        ),
      );

      const resolvedPipelineId = String(
        (pipeline as any)?.id ||
          (stagePipeline as any)?.id ||
          (stage as any)?.pipeline_id ||
          "",
      );
      const resolvedPipelineName = String(
        (pipeline as any)?.name ||
          (stagePipeline as any)?.name ||
          currentPipeline?.name ||
          "",
      );

      const contact: Contact = {
        id: String(user?.id || customer?.id || item?.id || ""),
        firstName,
        lastName,
        company: String(customer?.company_name || ""),
        phone: String(user?.lead_phone || user?.phone || ""),
        email: String(user?.lead_email || user?.email || ""),
        stage: String(stage?.name || ""),
        leadSource: String(resolvedPipelineName || currentPipeline?.source || ""),
        status: String(customer?.status || "Terminiert"),
        platform: normalizedPlatform,
        lead_type: normalizedLeadType,
        // Map registration flags so the contact modal can detect real users
        email_verified: Boolean((user as any)?.email_verified),
        last_login: (user as any)?.last_login ?? null,
        additional_data: customer?.additional_data || null, // Add additional_data field
        createdAt:
          createdTimestamp !== null
            ? new Date(createdTimestamp)
                .toLocaleString("de-DE", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })
                .replace(",", " -")
                .padStart(2, "0") + " Uhr"
            : "",
        createdTimestamp,
        updatedAt:
          customer?.updated_at || user?.updated_at
            ? new Date(String(customer?.updated_at || user?.updated_at || ""))
                .toLocaleString("de-DE", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })
                .replace(",", " -")
                .padStart(2, "0") + " Uhr"
            : "",
        pipeline: resolvedPipelineName,
        pipeline_id: resolvedPipelineId,
        stage_id: String(stage?.id || ""),
        customer: {
          id: String(customer?.id || ""),
          company_name: String(customer?.company_name || ""),
          website: String(customer?.website || user?.website || ""),
          status: String(customer?.status || ""),
          is_converted: Boolean(customer?.is_converted || false),
          platform: normalizedPlatform,
          lead_type: normalizedLeadType,
        },
      };
      return contact;
    });

    // Deduplicate contacts by normalized phone/email so each real lead appears
    // only once, even if multiple technical records exist.
    const normalizePhoneForKey = (phone?: string | null) =>
      (phone || "").toString().replace(/\D/g, "");

    const byLeadKey = new Map<string, Contact>();

    for (const contact of mapped) {
      const phoneKey = normalizePhoneForKey(contact.phone);
      const emailKey = (contact.email || "").toString().toLowerCase().trim();
      const key =
        phoneKey ||
        emailKey ||
        (contact.customer?.id ?? contact.id); // fallback if both missing

      if (!byLeadKey.has(key)) {
        byLeadKey.set(key, contact);
      }
    }
    return Array.from(byLeadKey.values());
  }, [users, pipelineId, currentLoadingPipelineId, currentPipeline, isSwitchingPipeline]);

  // Extract all unique additional data fields from contacts
  const additionalDataFields = useMemo(() => {
    const fields = new Set<string>();
    
    contacts.forEach((contact) => {
      if (contact.additional_data) {
        const parsedData = parseAdditionalData(contact.additional_data);
        Object.keys(parsedData).forEach(key => {
          // Exclude certain meta fields that shouldn't be displayed as columns
          if (
            key !== 'created_time' &&
            key !== 'id' &&
            key !== 'form_id' &&
            !isDuplicateCoreField(key) &&
            !isHiddenAdditionalField(key)
          ) {
            fields.add(key);
          }
        });
      }
    });
    
    return Array.from(fields).sort();
  }, [contacts]);

  // Normalize raw platform/source values from backend into short codes
  // so that table, modal and filters all use the same canonical values.
  function normalizePlatform(val?: string | null): string {
    const v = (val || "").toString().toLowerCase();
    if (v === "fb" || v === "facebook") return "fb";
    if (v === "ig" || v === "instagram") return "ig";
    if (v === "meta") return "meta";
    if (v === "funnel" || v === "form" || v === "form builder") return "funnel";
    if (v === "profile" || v === "profile leads" || v === "profile_leads") return "profile";
    // Fallback: treat anything unknown/empty as manual
    return "manual";
  }

  // Normalize lead type from backend/additional_data into stable values
  // used by the lead detail modal label.
  function normalizeLeadType(val?: string | null): "ceo" | "customer" | undefined {
    const v = (val || "").toString().trim().toLowerCase();
    if (!v) return undefined;
    if (v.includes("ceo")) return "ceo";
    if (
      v.includes("customer") ||
      v.includes("normal") ||
      v.includes("advisor") ||
      v.includes("user")
    ) {
      return "customer";
    }
    return undefined;
  }

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'fb':
        return "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjvzC_QRv6moAhgNb5C6e3yicKgFND1g2RwA&s";
      case 'ig':
        return "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Instagram_icon.png/2048px-Instagram_icon.png";
      case 'meta':
        return "/meta-icon.png";
      default:
        return "";
    }
  };

  const getPlatformLabel = (platform: string) => {
    switch (platform) {
      case 'fb':
        return 'Facebook';
      case 'ig':
        return 'Instagram';
      case 'meta':
        return 'Meta';
      case 'funnel':
        return 'Funnel';
      case 'profile':
        return 'Profile';
      default:
        return 'Manual';
    }
  };

  const handleSelectAll = () => {
    if (selectedContacts.size === contacts.length) {
      setSelectedContacts(new Set());
    } else {
      setSelectedContacts(new Set(contacts.map((contact) => contact.id)));
    }
  };

  const isAllSelected =
    contacts.length > 0 && selectedContacts.size === contacts.length;
  const hasSelectedContacts = selectedContacts.size > 0;

  const isFinancialAdvisorRole =
    !!authUser &&
    [
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
    ].includes(authUser.role);

  // Treat generic Axios network / timeout errors as transient background issues
  // for this page. We don't want to interrupt the user with toasts when the
  // pipeline view is idle and a non-critical background request (e.g. a
  // refetch) happens to hit the global Axios timeout.
  const isTransientNetworkError = (message?: string | null) => {
    if (!message) return false;
    const normalized = message.toLowerCase();
    return (
      normalized === "network error" ||
      normalized.includes("timeout of 60000ms exceeded") ||
      normalized.includes("timeout of 60000 ms exceeded")
    );
  };

  // Some backend calls may legitimately report that a specific customer
  // record no longer exists (e.g. a lead without a customers row). These
  // are not fatal for the pipeline view and should not spam red toasts.
  const isBenignCustomerNotFoundError = (message?: string | null) => {
    if (!message) return false;
    const normalized = message.toLowerCase();
    return normalized.includes("customer not found");
  };

  // When arriving via deep link (?leadId=...), automatically open the contact modal
  // once data for the current pipeline has finished loading.
  useEffect(() => {
    if (
      !deepLinkLeadId ||
      hasOpenedDeepLinkLead ||
      isSwitchingPipeline ||
      !pipelineId ||
      pipelineId !== currentLoadingPipelineId ||
      contacts.length === 0
    ) {
      return;
    }

    const target = contacts.find(
      (c) => String(c.id) === deepLinkLeadId || String(c.customer?.id) === deepLinkLeadId
    );

    if (target) {
      setSelectedContact(target);
      setIsContactModalOpen(true);
      setHasOpenedDeepLinkLead(true);
    }
  }, [
    deepLinkLeadId,
    contacts,
    hasOpenedDeepLinkLead,
    isSwitchingPipeline,
    isContentLoading,
    hasDataLoaded,
    pipelineId,
    currentLoadingPipelineId,
  ]);

  // Show toast for errors instead of error screen.
  // Use stable toastIds so we don't spam multiple identical toasts
  // when background requests (e.g. stage counts) fail or timeout.
  //
  // Additionally, suppress purely transient network/timeout errors here so
  // that leaving the pipeline + lead overview modal open for several minutes
  // does not result in distracting "Network Error" / "timeout 60000ms"
  // toasts for background refetches.
  useEffect(() => {
    if (
      pipelineError &&
      !isTransientNetworkError(pipelineError) &&
      !isBenignCustomerNotFoundError(pipelineError)
    ) {
      toast.error(pipelineError, { toastId: "pipeline-error" });
    }
    if (stageError && !isTransientNetworkError(stageError)) {
      toast.error(stageError, { toastId: "stage-error" });
    }
    if (
      usersError &&
      !isTransientNetworkError(usersError) &&
      !isBenignCustomerNotFoundError(usersError)
    ) {
      toast.error(usersError, { toastId: "users-error" });
    }

    // For debugging purposes, still log suppressed errors to the console so
    // developers can see when background requests time out without showing
    // user-facing toasts.
    if (pipelineError && isTransientNetworkError(pipelineError)) {
      console.warn("Suppressed transient pipeline error:", pipelineError);
    }
    if (stageError && isTransientNetworkError(stageError)) {
      console.warn("Suppressed transient stage error:", stageError);
    }
    if (usersError && isTransientNetworkError(usersError)) {
      console.warn("Suppressed transient users error:", usersError);
    }
    if (usersError && isBenignCustomerNotFoundError(usersError)) {
      console.warn("Suppressed benign customer-not-found error:", usersError);
    }
  }, [pipelineError, stageError, usersError]);

  // Display customer count from the API or fallback to contacts length
  const displayCustomerCount =
    currentPipelineWithCount?.customer_count ?? contacts.length;

  // Sort state for Created column
  const [createdSort, setCreatedSort] = useState<'asc' | 'desc'>('desc');

  const sortedContacts = useMemo(() => {
    const list = [...contacts];

    list.sort((a, b) => {
      const aTime = a.createdTimestamp ?? 0;
      const bTime = b.createdTimestamp ?? 0;

      if (createdSort === 'asc') {
        return aTime - bTime;
      }
      return bTime - aTime;
    });

    return list;
  }, [contacts, createdSort]);

  const handleCreatedSortToggle = () => {
    setCreatedSort((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  // Apply source + text search filters on top of sorted contacts
  const filteredContacts = useMemo(() => {
    let list = [...sortedContacts];

    // Source filter (platform)
    if (sourceFilter !== "all") {
      const target = sourceFilter.toLowerCase();
      list = list.filter(
        (c) => (c.platform || "").toLowerCase() === target
      );
    }

    // Text search across name, email, phone
    const q = searchTerm.trim().toLowerCase();
    if (q) {
      list = list.filter((c) => {
        const fullName = `${c.firstName ?? ""} ${c.lastName ?? ""}`
          .toLowerCase()
          .trim();
        const email = (c.email || "").toLowerCase();
        const phone = (c.phone || "").toLowerCase();
        return (
          fullName.includes(q) || email.includes(q) || phone.includes(q)
        );
      });
    }

    return list;
  }, [sortedContacts, sourceFilter, searchTerm]);

  // Pagination derived values based on filteredContacts
  const totalItems = filteredContacts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Keep currentPage in range whenever filters or pageSize change
  useEffect(() => {
    setCurrentPage((prev) => {
      const next = Math.min(Math.max(prev, 1), totalPages);
      return next;
    });
  }, [totalPages]);

  const paginatedContacts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return filteredContacts.slice(start, end);
  }, [filteredContacts, currentPage, pageSize]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  return (
    <div className="bg-gray-100">
      {isMobileView ? (
        <MobileHeader
          onManagePipelineClick={() => setIsPipelineModalOpen(true)}
          onPropertiesClick={() => setIsPropertiesModalOpen(true)}
          onNewDealClick={() => setIsNewDealModalOpen(true)}
          onImportContactClick={() => setIsImportContactModalOpen(true)}
          contactCount={isContentLoading ? 0 : displayCustomerCount}
        />
      ) : (
        <header className="bg-base text-white p-4">
          <div className="">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-8">
                {/* Single unified pipeline menu: dropdown that shows current pipeline name, type and count */}
                <PipelinesDropdown />

                {/* Manage Pipeline button to the right of the card + dropdown */}
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    setIsPipelineModalOpen(true);
                  }}
                  className={`flex items-center bg-[#FFC107] justify-center hover:bg-[#FFCA2C] text-black font-bold py-2 px-4 rounded ${
                    isCreatingPipeline ? "opacity-75 cursor-not-allowed" : ""
                  }`}
                  disabled={isCreatingPipeline}
                >
                  {isCreatingPipeline ? (
                    <>
                      <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin mr-2"></div>
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <span className="mr-2">
                        <FaTools />
                      </span>
                      <div>
                        <span className="block font-normal text-center">
                          Pipelines verwalten
                        </span>
                      </div>
                    </>
                  )}
                </button>

                <div
                  className="flex items-center cursor-pointer"
                  onClick={() => setIsPropertiesModalOpen(true)}
                >
                  <FiMenu className="mr-2 font-semibold" />
                  <span>Eigenschaften</span>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <Link
                  href=""
                  className="flex items-center font-semibold"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsNewDealModalOpen(true);
                  }}
                >
                  <IoIosAdd size={28} className="mr-1" />
                  <span>Neuer Deal</span>
                </Link>
                
                {/*
                <Link
                  href=""
                  onClick={(e) => {
                    e.preventDefault();
                    setIsImportContactModalOpen(true);
                  }}
                  className="flex items-center font-semibold"
                >
                  <PiExportBold size={24} className="mr-2" />
                  <span>Kontakt importieren</span>
                </Link>*/}
              </div>
            </div>
          </div>
        </header>
      )}

    <main className="my-6 px-4">
      <div className="bg-white shadow rounded-lg w-full px-6 py-4">
        {/* Stages Section */}
        <div className="flex items-center gap-2 mb-4">
          {isContentLoading ? (
            <div className="flex items-center gap-2">
              <div className="animate-pulse bg-gray-200 rounded px-3 py-1 h-8 w-24"></div>
              <div className="animate-pulse bg-gray-200 rounded px-3 py-1 h-8 w-20"></div>
              <div className="animate-pulse bg-gray-200 rounded px-3 py-1 h-8 w-28"></div>
            </div>
          ) : (
            <>
              {/* New stage button first */}
              <button
                onClick={() => setIsStageModalOpen(true)}
                className="flex items-center gap-1 bg-white border border-dashed border-gray-300 rounded-full px-4 py-1.5 text-xs font-medium text-[#002d51] hover:bg-gray-50"
              >
                <span>Neue Stage</span>
                <span className="text-lg">+</span>
              </button>

              {/* Existing stages after */}
              {(() => {
                // Respect the backend order (position) for all stages so that
                // every stage – including the default "Standard" stage – can
                // be reordered via drag & drop.
                const sortedStages = [...stages].sort((a, b) => {
                  if (a.position === b.position) {
                    return a.name.localeCompare(b.name);
                  }
                  return a.position - b.position;
                });

                return sortedStages.map((stage) => {
                  const stageContactCount = stageCounts[stage.id] ?? 0;

                  const isActive = activeStageFilter === stage.id;
                  const isDragged = draggedStageId === stage.id;
                  const isDragOver = dragOverStageId === stage.id;

                  return (
                    <button
                      key={stage.id}
                      onClick={() => handleStageFilterClick(stage.id)}
                      draggable={stages.length > 1}
                      onDragStart={() => setDraggedStageId(stage.id)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (draggedStageId && draggedStageId !== stage.id) {
                          setDragOverStageId(stage.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverStageId === stage.id) {
                          setDragOverStageId(null);
                        }
                      }}
                      onDrop={() => handleStageChipDrop(stage.id)}
                      className={`flex items-center gap-1 border rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer shadow-sm transition-all duration-150 ${
                        isActive
                          ? "bg-[#002d51] text-white border-[#002d51]"
                          : "bg-white border-gray-300 hover:bg-gray-50"
                      } ${
                        isDragged
                          ? "opacity-70 scale-95 border-dashed"
                          : ""
                      } ${
                        isDragOver && !isDragged
                          ? "ring-2 ring-offset-2 ring-[#002d51]/50"
                          : ""
                      }`}
                      style={{
                        borderColor: isActive ? "#002d51" : stage.color,
                        backgroundColor: isActive ? "#002d51" : "white",
                      }}
                      title={`Filter by ${stage.name} stage - ${stageContactCount} contacts`}
                      disabled={isLoadingCounts}
                    >
                      <span className={isActive ? "text-white" : "text-gray-800"}>
                        {stage.name}
                      </span>
                      <span
                        className={`rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center text-[10px] font-semibold ${
                          isActive ? "bg-white text-[#002d51]" : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        {isLoadingCounts ? "..." : formatStageCount(stageContactCount)}
                      </span>
                    </button>
                  );
                });
              })()}

              {/* New stage button after existing stages */}
              {/*
              <button
                      </span>
                    </button>
                  );
                })}

              */}
            </>
          )}
        </div>

        {/* Source + search filter row (All / Facebook / Instagram + text search) */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-600">Quelle:</span>
            {[
              { key: "all", label: "Alle" },
              { key: "fb", label: "Facebook" },
              { key: "ig", label: "Instagram" },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  setSourceFilter(opt.key as "all" | "fb" | "ig")
                }
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  sourceFilter === opt.key
                    ? "bg-[#002d51] text-white border-[#002d51]"
                    : "bg-white text-[#002d51] border-[#002d51] hover:bg-[#f8fafc]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Text search inside table area */}
          <div className="relative">
            <input
              type="text"
              placeholder="Suche nach Name, E-Mail oder Telefon..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white text-gray-800 rounded-md py-2 px-4 w-64 border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-[#002d51] text-sm"
            />
          </div>
        </div>

        {!isContentLoading && !isFinancialAdvisorRole && (
          <div className="flex items-center gap-2 justify-end mb-4">
            <button
              onClick={() => hasSelectedContacts && setTransferAgency(true)}
              disabled={!hasSelectedContacts}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 shadow-sm ${
                hasSelectedContacts
                  ? "bg-[#002d51] hover:bg-[#004080] text-white cursor-pointer"
                  : "bg-slate-200 text-slate-500 cursor-not-allowed"
              }`}
            >
              Ausgewählte übertragen
            </button>
          </div>
        )}

        <div className="w-full overflow-x-auto custom-scrollbar-x">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="py-3 px-3 text-left align-middle">
                  <input
                    type="checkbox"
                    className="mr-2 rounded border-gray-300"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    disabled={contacts.length === 0}
                  />
                </th>
                <th className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider">
                  Name
                </th>
                <th className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider">
                  Kontakt
                </th>
                {/* Dynamic additional data columns */}
                {additionalDataFields.map((field) => (
                  <th
                    key={field}
                    className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider"
                  >
                    {formatFieldName(field)}
                  </th>
                ))}
                <th className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider">
                  Stage
                </th>
                <th className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider">
                  Plattform
                </th>
                <th className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider">
                  Status
                </th>
                <th
                  className="py-3 px-3 text-left text-xs font-bold text-primary whitespace-nowrap tracking-wider cursor-pointer select-none"
                  onClick={handleCreatedSortToggle}
                >
                  <div className="flex items-center gap-1">
                    <span>Erstellt am</span>
                    <span className="text-[10px] text-gray-400">
                      {createdSort === 'asc' ? '▲' : '▼'}
                    </span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
                {isContentLoading ? (
                <tr>
                  <td
                    colSpan={7 + additionalDataFields.length}
                    className="py-16 text-center"
                  >
                    <div className="flex flex-col justify-center items-center">
                      <div className="w-16 h-16 border-4 border-t-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                      <p className="mt-4 text-gray-600">
                        Loading pipeline data...
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (contacts.length === 0 || stages.length === 0) &&
                !isContentLoading &&
                pipelineId === currentLoadingPipelineId ? (
                <tr>
                  <td
                    colSpan={7 + additionalDataFields.length}
                    className="py-16 text-center"
                  >
                    <h2 className="text-2xl font-semibold text-primary mb-2">
                      Noch keine Kundenanfragen
                    </h2>
                    <p className="text-gray-600 text-xs mb-4">
                      You currently have no customer inquiries in this stage.
                    </p>
                    <button className="bg-[#FFC107] hover:bg-[#FFCA2C] border-none text-black font-bold py-3 px-6 rounded-md flex items-center mx-auto">
                      <FaUserFriends className="mr-2" />
                      <span>Neue Kunden erhalten</span>
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedContacts.map((contact) => {
                  const additionalData = parseAdditionalData(contact.additional_data);

                  // Determine row background color based on status
                  const getRowBackgroundColor = (status: string) => {
                    switch (status) {
                      case "Terminiert":
                        return "bg-[#157347]/10"; // subtle green tint
                      case "Nicht erreicht":
                        return "bg-[#0D6EFD]/10"; // subtle blue tint
                      case "Follow up":
                        return "bg-[#FFC107]/10"; // subtle yellow tint
                      case "Ungeeignet":
                        return "bg-[#DC3545]/10"; // subtle red tint
                      default:
                        return ""; // No background for unknown status
                    }
                  };

                  const rowClass = `${getRowBackgroundColor(
                    contact.status
                  )} hover:bg-gray-50 cursor-pointer transition-colors`;

                  return (
                    <tr
                      key={contact.id}
                      className={rowClass}
                      onClick={() => handleContactRowClick(contact)}
                    >
                      <td
                        className="py-3 px-3 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          className="rounded border-gray-300"
                          checked={selectedContacts.has(contact.id)}
                          onChange={() => handleSelectContact(contact.id)}
                        />
                      </td>
                      {/* Name column: first + last name */}
                      <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">
                        {(contact.firstName || contact.lastName)
                          ? `${contact.firstName ?? ''} ${contact.lastName ?? ''}`.trim()
                          : '-'}
                      </td>
                      {/* Contact column: email + phone in two lines */}
                      <td className="py-3 px-3 text-sm text-gray-900">
                        <div className="flex flex-col">
                          <span className="text-sm text-gray-900 break-all">
                            {contact.email || '-'}
                          </span>
                          <span className="text-xs text-gray-500">
                            {contact.phone || 'No phone'}
                          </span>
                        </div>
                      </td>
                      {/* Dynamic additional data columns */}
                      {additionalDataFields.map((field) => (
                        <td key={field} className="py-3 px-3 text-sm text-gray-700">
                          <span>{formatFieldValue(additionalData[field])}</span>
                        </td>
                      ))}
                      <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">
                        <span className="bg-yellow-400 text-black px-2 py-0.5 rounded-full text-xs font-semibold">
                          {contact.stage}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {contact.platform === "fb" || contact.platform === "ig" ? (
                            <img
                              src={getPlatformIcon(contact.platform)}
                              alt={getPlatformLabel(contact.platform)}
                              className="w-5 h-5 rounded"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : contact.platform === "funnel" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                              Funnel
                            </span>
                          ) : contact.platform === "profile" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                              Profil
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
                              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                              Manuell
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-bold ${
                            contact.status === "Terminiert"
                              ? "bg-[#157347] text-white"
                              : contact.status === "Nicht erreicht"
                              ? "bg-[#0D6EFD] text-white"
                              : contact.status === "Follow up"
                              ? "bg-[#FFC107] text-black"
                              : contact.status === "Ungeeignet"
                              ? "bg-[#DC3545] text-white"
                              : "bg-gray-500 text-white"
                          }`}
                        >
                          {contact.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">
                        {contact.createdAt}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-xs sm:text-sm text-gray-600">
            {/* Left: info */}
            <div>
              {(() => {
                const startEntry = (currentPage - 1) * pageSize + 1;
                const endEntry = Math.min(currentPage * pageSize, totalItems);
                return `Zeige ${startEntry}-${endEntry} von ${totalItems} Kontakten`;
              })()}
            </div>

            {/* Right: page size + controls */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span>Show:</span>
                <select
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                  className="border border-gray-300 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-[#002d51]"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span>per page</span>
              </div>

              <div className="flex items-center">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className={`px-3 py-1 border border-gray-300 text-xs sm:text-sm rounded-l ${
                    currentPage === 1
                      ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  Prev
                </button>
                <span className="px-3 py-1 border-t border-b border-gray-300 bg-white text-xs sm:text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className={`px-3 py-1 border border-gray-300 text-xs sm:text-sm rounded-r -ml-px ${
                    currentPage === totalPages
                      ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                      : "bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>

    {/* Modals */}
    <PipelineModal
      isOpen={isPipelineModalOpen}
      onClose={() => setIsPipelineModalOpen(false)}
      setIsCreatingPipeline={setIsCreatingPipeline}
    />
    <PropertiesModal
      isOpen={isPropertiesModalOpen}
      onClose={() => setIsPropertiesModalOpen(false)}
    />
    <NewDealModal
      isOpen={isNewDealModalOpen}
      onClose={() => setIsNewDealModalOpen(false)}
        onContactAdded={async (stageId?: string) => {

          // If stage ID is provided, increment that stage's count immediately
          if (stageId) {
            setStageCounts(prev => {
              const newCounts = {
                ...prev,
                [stageId]: (prev[stageId] || 0) + 1
              };
              return newCounts;
            });
          }

          // Small delay to ensure state update, then refresh
          await new Promise(resolve => setTimeout(resolve, 100));

          // Stage counts are already adjusted optimistically above; we avoid
          // re-fetching all contacts just for counts.

        // Refresh the current stage's contacts if it matches
        if (activeStageFilter && (!stageId || stageId === activeStageFilter)) {
          await dispatch(
            fetchUsersByConsultant({
              consultantId: userId!,
              stage_id: activeStageFilter,
            })
          ).unwrap();
        }
      }}
    />
    <TransferAgencyModel
      isOpen={transferAgency}
      onClose={() => setTransferAgency(false)}
      selectedCustomerIds={Array.from(selectedContacts)}
    />
    <ImportContactModal
      isOpen={isImportContactModalOpen}
      onClose={() => setIsImportContactModalOpen(false)}
      pipelines={pipelines.map((p) => ({
        id: p.id.toString(),
        name: p.name,
      }))}
      stages={stages}
        onImportComplete={async (importedStageId?: string, importedCount?: number) => {
          // If stage ID and count provided, update that stage's count immediately
          if (importedStageId && importedCount) {
            setStageCounts(prev => ({
              ...prev,
              [importedStageId]: (prev[importedStageId] || 0) + importedCount
            }));
          }

          // Stage counts are already adjusted optimistically above; we avoid
          // re-fetching all contacts just for counts.

        // Refresh the current stage's contacts if it matches
        if (activeStageFilter && (!importedStageId || importedStageId === activeStageFilter)) {
          await dispatch(
            fetchUsersByConsultant({
              consultantId: userId!,
              stage_id: activeStageFilter,
            })
          ).unwrap();
        }
      }}
    />
    <ContactModal
      isOpen={isContactModalOpen}
      onClose={() => setIsContactModalOpen(false)}
      contact={
        selectedContact
          ? {
              ...selectedContact,
            pipeline_id: selectedContact.pipeline_id || pipelineId || "",
            stage_id: selectedContact.stage_id || activeStageFilter || "", // Use the filtered stage
              customer: {
                id: selectedContact.customer?.id || "",
                company_name: selectedContact.customer?.company_name || selectedContact.company || "",
                website: selectedContact.customer?.website || "",
                status: selectedContact.status || "",
                is_converted: (selectedContact.customer as any)?.is_converted || false,
                lead_type: (selectedContact.customer as any)?.lead_type || selectedContact.lead_type,
              },
            }
          : null
      }
      currentPipelineId={pipelineId || undefined}
        onStatusUpdate={refreshTableData}
    />
    <ManageStageModal
      isOpen={isStageModalOpen}
      onClose={() => setIsStageModalOpen(false)}
      pipelines={pipelines.map((p) => ({
        id: p.id.toString(),
        name: p.name,
      }))}
      stages={stages}
      onCreateStage={handleCreateStage}
      onUpdateStage={handleUpdateStage}
      onDeleteStage={handleDeleteStage}
      onReorderStages={handleReorderStages}
      currentPipelineId={pipelineId || undefined}
      isLoading={isLoadingStages}
    />
  </div>
);
}