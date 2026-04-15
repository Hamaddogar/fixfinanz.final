// src/components/meta/campaigns/AddCampaignModal.tsx
/* eslint-disable  @typescript-eslint/no-explicit-any */
'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '@/redux/store';
import { createCampaign, updateCampaign, MetaCampaign } from '@/redux/slices/campaignSlice';
import { createUserWithConsultant } from '@/redux/slices/usersSlice';
import {
  fetchAccounts,
  fetchCampaigns as fetchMetaCampaigns,
  fetchLeads,
  clearLeadState,
} from '@/redux/slices/metaGraphSlice';

type CreateUserWithConsultantArg = Parameters<typeof createUserWithConsultant>[0];
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Progress } from '../ui/Progress';
import { 
  Users, 
  Target, 
  ChevronRight, 
  Check, 
  Download, 
  Loader2,
  AlertCircle,
  User,
  Building2,
  BarChart3,
  Database,
  X,
  Plus
} from 'lucide-react';
import api from '../../../redux/api/axiosConfig';
import { toast } from 'react-toastify';

interface AddCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'create' | 'edit';
  campaign?: MetaCampaign; // required when mode === 'edit'
}

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role?: string;
}

interface Pipeline {
  id: string;
  name: string;
  type: string;
  description?: string;
  user_id: string;
} 

interface Stage {
  id: string;
  name: string;
  pipeline_id: string;
}

interface Account {
  id: string;
  name: string;
  account_status: number;
  currency: string;
  timezone_name: string;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  account_id: string;
}

interface Lead {
  id: string;
  created_time: string;
  form_id: string;
  field_data: Array<{
    name: string;
    values: string[];
  }>;
  // Comes from Meta API; can be missing at first.
  platform?: string;
  campaign_id?: string;
  ad_id?: string;
  // Allow any extra meta fields without breaking typechecks.
  [key: string]: any;
}

const LeadsList = ({ leads }: { leads: Lead[] }) => {
  const getFieldValue = (lead: Lead, fieldName: string) => {
    const field = lead.field_data.find(f => f.name === fieldName);
    return field?.values?.[0] || 'N/A';
  };
  
  const getLeadName = (lead: Lead): string => {
    // Try to get full_name first
    const fullName = getFieldValue(lead, 'full_name');
    if (fullName !== 'N/A') return fullName;
    
    // Try combining first_name and last_name
    const firstName = getFieldValue(lead, 'first_name');
    const lastName = getFieldValue(lead, 'last_name');
    
    if (firstName !== 'N/A' || lastName !== 'N/A') {
      const name = `${firstName !== 'N/A' ? firstName : ''} ${lastName !== 'N/A' ? lastName : ''}`.trim();
      if (name) return name;
    }
    
    // Fallback: try to find any field that might contain a name
    const nameField = lead.field_data.find(f => 
      f.name.toLowerCase().includes('name') && f.values?.[0]
    );
    if (nameField?.values?.[0]) return nameField.values[0];
    
    // Last resort
    return 'Unknown Name';
  };

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden max-h-96 overflow-y-auto">
      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 sticky top-0">
        <h3 className="font-medium text-gray-700">Leads ({leads.length})</h3>
      </div>
      <div className="divide-y divide-gray-200">
        {leads.map((lead) => (
          <div key={lead.id} className="px-4 py-3 hover:bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">
                  {getLeadName(lead)}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-gray-600">
                  <span>{getFieldValue(lead, 'email')}</span>
                  <span>{getFieldValue(lead, 'phone_number')}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {lead.platform === 'fb' ? (
                  <img
                    src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjvzC_QRv6moAhgNb5C6e3yicKgFND1g2RwA&s"
                    alt="Facebook"
                    className="w-6 h-6 rounded"
                  />
                ) : (
                  <img
                    src="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Instagram_icon.png/2048px-Instagram_icon.png"
                    alt="Instagram"
                    className="w-6 h-6 rounded"
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};


export const getPlatformLabel = (platform: 'fb' | 'ig' | 'meta' | undefined): string => {
  switch (platform) {
    case 'fb':
      return 'Facebook';
    case 'ig':
      return 'Instagram';
    case 'meta':
      return 'Meta';
    default:
      return 'Unknown';
  }
};

export const getPlatformIcon = (platform: 'fb' | 'ig' | 'meta' | undefined): string => {
  switch (platform) {
    case 'fb':
      return 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjvzC_QRv6moAhgNb5C6e3yicKgFND1g2RwA&s';
    case 'ig':
      return 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Instagram_icon.png/2048px-Instagram_icon.png';
    default:
      return '';
  }
};

export const AddCampaignModal: React.FC<AddCampaignModalProps> = ({
  isOpen,
  onClose,
  mode = 'create',
  campaign,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  
  // Redux state
  const metaAllAccounts = useSelector((state: RootState) => state.metaGraph.accounts);
  const metaAllCampaigns = useSelector((state: RootState) => state.metaGraph.campaigns);
  const metaLeads = useSelector((state: RootState) => state.metaGraph.leads);
  const loading = useSelector((state: RootState) => state.metaGraph.loading);

  // Local state
  const [users, setUsers] = useState<User[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [campaignName, setCampaignName] = useState('');

  // Lead type selection: "normal" | "ceo" | "advisor" (required)
  const [leadType, setLeadType] = useState<'normal' | 'ceo' | 'advisor' | ''>('');
  const [leadTypeTouched, setLeadTypeTouched] = useState(false);
  
  // Selection state
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedPipeline, setPipeline] = useState<Pipeline | null>(null);
  const [selectedStage, setSelectedStage] = useState<Stage | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  
  // Pipeline creation state
  const [pipelineOption, setPipelineOption] = useState<'existing' | 'new'>('existing');
  const [newPipelineName, setNewPipelineName] = useState('');
  const [newStageName, setNewStageName] = useState('Standard');
  
  // Export state
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResults, setExportResults] = useState<{
    success: number;
    skipped: number;
    failed?: Array<{lead: Lead, error: string}>
    duplicates?: Array<{lead: Lead, email: string}>
  } | null>(null);
  
  // Loading states
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingPipelines, setIsLoadingPipelines] = useState(false);
  const [isLoadingStages, setIsLoadingStages] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Error states
  const [error, setError] = useState<string | null>(null);

  const isEditMode = mode === 'edit';

  // --- Edit prefill (stores target ids; actual objects are selected once lists load)
  const [prefillIds, setPrefillIds] = useState<{
    userId?: string;
    pipelineId?: string;
    stageId?: string;
    accountId?: string;
    adsId?: string;
    type?: 'normal' | 'ceo' | 'advisor' | '';
    name?: string;
  } | null>(null);

  // --- Unsaved changes confirmation
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  const [userHasEdited, setUserHasEdited] = useState(false);
  const isInitializingRef = useRef(false);
  const initialSnapshotRef = useRef<string>('');
  const initStartedAtRef = useRef<number>(0);

  const markUserEdited = () => {
    // Don't mark edits while we are still prefilling/initializing
    if (isInitializingRef.current) return;
    setUserHasEdited(true);
  };

  // Track async Meta data loads to avoid marking prefill as "user edits"
  const [metaAccountsLoaded, setMetaAccountsLoaded] = useState(false);
  const [metaCampaignsLoadedForAccountId, setMetaCampaignsLoadedForAccountId] = useState<string | null>(null);

  const buildFormSnapshot = () =>
    JSON.stringify({
      campaignName,
      leadType,
      selectedUserId: selectedUser?.id || '',
      pipelineOption,
      selectedPipelineId: selectedPipeline?.id || '',
      selectedStageId: selectedStage?.id || '',
      newPipelineName,
      newStageName,
      selectedAccountId: selectedAccount?.id || '',
      selectedCampaignId: selectedCampaign?.id || '',
    });

  const isDirty = useMemo(() => {
    if (!isOpen) return false;
    if (isInitializingRef.current) return false;
    if (!initialSnapshotRef.current) return false;
    return initialSnapshotRef.current !== buildFormSnapshot();
  }, [
    isOpen,
    campaignName,
    leadType,
    selectedUser?.id,
    pipelineOption,
    selectedPipeline?.id,
    selectedStage?.id,
    newPipelineName,
    newStageName,
    selectedAccount?.id,
    selectedCampaign?.id,
  ]);

  // Fetch initial data + initialize edit prefill
  useEffect(() => {
    if (!isOpen) {
      // Reset internal close/dirty state when the modal is fully closed
      isInitializingRef.current = false;
      initialSnapshotRef.current = '';
      initStartedAtRef.current = 0;
      setShowUnsavedConfirm(false);
      setUserHasEdited(false);
      setPrefillIds(null);
      setMetaAccountsLoaded(false);
      setMetaCampaignsLoadedForAccountId(null);
      return;
    }

    // Start initialization phase; while initializing we keep updating the snapshot
    // to avoid treating async-prefill as user edits.
    isInitializingRef.current = true;
    initStartedAtRef.current = Date.now();
    initialSnapshotRef.current = '';
    setShowUnsavedConfirm(false);
    setUserHasEdited(false);
    setMetaAccountsLoaded(false);
    setMetaCampaignsLoadedForAccountId(null);

    const ensureUserId = isEditMode && campaign ? String((campaign as any)?.user_id || '').trim() : undefined;

    fetchUsers(ensureUserId);
    dispatch(fetchAccounts())
      .unwrap()
      .then(() => setMetaAccountsLoaded(true))
      .catch(() => setMetaAccountsLoaded(true));
    resetExportState();

    if (isEditMode && campaign) {
      setCampaignName(campaign.name || '');
      // Older records may not have type; default to 'normal' for edit reliability.
      setLeadType((campaign as any)?.type || 'normal');
      setLeadTypeTouched(false);
      setPrefillIds({
        userId: (campaign as any)?.user_id,
        pipelineId: (campaign as any)?.pipeline_id,
        stageId: (campaign as any)?.stage_id,
        accountId: (campaign as any)?.account_id,
        adsId: (campaign as any)?.ads_id,
        type: (campaign as any)?.type || 'normal',
        name: campaign.name || '',
      });
    }
  }, [isOpen, dispatch, isEditMode, campaign]);

  // Fetch pipelines when user changes
  useEffect(() => {
    if (selectedUser?.id) {
      fetchPipelines(selectedUser.id);
    } else {
      setPipelines([]);
      setPipeline(null);
      if (!isEditMode || isInitializingRef.current) {
        setPipelineOption('existing');
      }
    }
  }, [selectedUser, isEditMode]);

  // --- Prefill: advisor
  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    const targetUserId = prefillIds?.userId;
    if (!targetUserId) return;

    // Don't override user changes.
    if (selectedUser && selectedUser.id !== targetUserId) return;

    const u = users.find((x) => x.id === targetUserId);
    if (u) setSelectedUser(u);
  }, [isOpen, isEditMode, prefillIds?.userId, users, selectedUser]);

  // --- Prefill: account
  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    const targetAccountId = prefillIds?.accountId;
    if (!targetAccountId) return;

    if (selectedAccount && selectedAccount.id !== targetAccountId) return;

    const a = metaAllAccounts.find((x) => x.id === targetAccountId);
    if (a) setSelectedAccount(a);
  }, [isOpen, isEditMode, prefillIds?.accountId, metaAllAccounts, selectedAccount]);

  // --- Prefill: pipeline
  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    const targetPipelineId = prefillIds?.pipelineId;
    if (!targetPipelineId) return;

    if (selectedPipeline && selectedPipeline.id !== targetPipelineId) return;

    const p = pipelines.find((x) => x.id === targetPipelineId);
    if (p) setPipeline(p);
  }, [isOpen, isEditMode, prefillIds?.pipelineId, pipelines, selectedPipeline]);

  // --- Prefill: stage
  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    const targetStageId = prefillIds?.stageId;
    if (!targetStageId) return;

    if (selectedStage && selectedStage.id !== targetStageId) return;

    const s = stages.find((x) => x.id === targetStageId);
    if (s) setSelectedStage(s);
  }, [isOpen, isEditMode, prefillIds?.stageId, stages, selectedStage]);

  // --- Prefill: meta campaign (depends on selectedAccount)
  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    const targetAdsId = prefillIds?.adsId;
    if (!targetAdsId) return;

    // Ensure we are looking at the campaigns list for the currently selected account.
    if (selectedAccount?.id && metaCampaignsLoadedForAccountId !== selectedAccount.id) return;

    if (selectedCampaign && selectedCampaign.id !== targetAdsId) return;

    const c = metaAllCampaigns.find((x) => x.id === targetAdsId);
    if (c) setSelectedCampaign(c);
  }, [
    isOpen,
    isEditMode,
    prefillIds?.adsId,
    metaAllCampaigns,
    selectedCampaign,
    selectedAccount?.id,
    metaCampaignsLoadedForAccountId,
  ]);

  // While initializing (prefill + async loads), keep updating the "initial" snapshot so
  // we only prompt for unsaved changes after everything has settled.
  useEffect(() => {
    if (!isOpen) return;
    if (!isInitializingRef.current) return;
    initialSnapshotRef.current = buildFormSnapshot();
  }, [
    isOpen,
    campaignName,
    leadType,
    selectedUser?.id,
    pipelineOption,
    selectedPipeline?.id,
    selectedStage?.id,
    newPipelineName,
    newStageName,
    selectedAccount?.id,
    selectedCampaign?.id,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    if (!isInitializingRef.current) return;

    const timedOut =
      initStartedAtRef.current > 0 && Date.now() - initStartedAtRef.current > 6000;

    const usersLoaded = !isLoadingUsers;
    const pipelinesLoaded = !isLoadingPipelines;
    const stagesLoaded = !isLoadingStages;

    // Meta campaigns list is per-account; consider it "loaded" once our request resolves.
    const metaCampaignsLoaded =
      !selectedAccount || metaCampaignsLoadedForAccountId === selectedAccount.id;

    const targetUserId = prefillIds?.userId;
    const targetPipelineId = prefillIds?.pipelineId;
    const targetStageId = prefillIds?.stageId;
    const targetAccountId = prefillIds?.accountId;
    const targetAdsId = prefillIds?.adsId;

    const userDone =
      !isEditMode ||
      !targetUserId ||
      (!!selectedUser && selectedUser.id === targetUserId) ||
      (usersLoaded && users.length > 0 && !users.some((u) => u.id === targetUserId)) ||
      (usersLoaded && users.length === 0);

    const pipelineDone =
      !isEditMode ||
      !targetPipelineId ||
      pipelineOption === 'new' ||
      (!!selectedPipeline && selectedPipeline.id === targetPipelineId) ||
      (pipelinesLoaded && pipelines.length > 0 && !pipelines.some((p) => p.id === targetPipelineId)) ||
      (pipelinesLoaded && pipelines.length === 0);

    const stageDone =
      !isEditMode ||
      !targetStageId ||
      pipelineOption === 'new' ||
      (!!selectedStage && selectedStage.id === targetStageId) ||
      (stagesLoaded && stages.length > 0 && !stages.some((s) => s.id === targetStageId)) ||
      (stagesLoaded && stages.length === 0);

    const accountDone =
      !isEditMode ||
      !targetAccountId ||
      (!!selectedAccount && selectedAccount.id === targetAccountId) ||
      (metaAccountsLoaded && metaAllAccounts.length > 0 && !metaAllAccounts.some((a) => a.id === targetAccountId)) ||
      (metaAccountsLoaded && metaAllAccounts.length === 0);

    const metaCampaignDone =
      !isEditMode ||
      !targetAdsId ||
      (!!selectedCampaign && selectedCampaign.id === targetAdsId) ||
      (metaCampaignsLoaded && metaAllCampaigns.length > 0 && !metaAllCampaigns.some((c) => c.id === targetAdsId)) ||
      (metaCampaignsLoaded && metaAllCampaigns.length === 0);

    const createModeReady = usersLoaded && metaAccountsLoaded;
    const editModeReady =
      userDone &&
      pipelineDone &&
      stageDone &&
      accountDone &&
      metaCampaignDone &&
      usersLoaded &&
      pipelinesLoaded &&
      stagesLoaded &&
      metaAccountsLoaded &&
      metaCampaignsLoaded;

    const done = isEditMode ? editModeReady : createModeReady;

    if (done || timedOut) {
      isInitializingRef.current = false;
      initialSnapshotRef.current = buildFormSnapshot();
    }
  }, [
    isOpen,
    isEditMode,
    prefillIds?.userId,
    prefillIds?.pipelineId,
    prefillIds?.stageId,
    prefillIds?.accountId,
    prefillIds?.adsId,
    users,
    pipelines,
    stages,
    metaAllAccounts,
    metaAllCampaigns,
    selectedUser?.id,
    selectedPipeline?.id,
    selectedStage?.id,
    selectedAccount?.id,
    selectedCampaign?.id,
    pipelineOption,
    isLoadingUsers,
    isLoadingPipelines,
    isLoadingStages,
    metaAccountsLoaded,
    metaCampaignsLoadedForAccountId,
    campaignName,
    leadType,
    newPipelineName,
    newStageName,
  ]);

  // Fetch stages when pipeline is selected
  useEffect(() => {
    if (selectedPipeline && pipelineOption === 'existing') {
      fetchStages(selectedPipeline.id);
    }
  }, [selectedPipeline, pipelineOption]);

  // Fetch campaigns when account is selected
  useEffect(() => {
    if (!selectedAccount) return;

    setMetaCampaignsLoadedForAccountId(null);
    dispatch(fetchMetaCampaigns(selectedAccount.id))
      .unwrap()
      .then(() => setMetaCampaignsLoadedForAccountId(selectedAccount.id))
      .catch(() => setMetaCampaignsLoadedForAccountId(selectedAccount.id));
  }, [selectedAccount, dispatch]);

  // Fetch leads when campaign is selected (create mode only)
  useEffect(() => {
    if (isEditMode) return;
    if (selectedCampaign) {
      fetchCampaignLeads(selectedCampaign.id);
      resetExportState();
    }
  }, [selectedCampaign, isEditMode]);

  const fetchUsers = async (ensureUserId?: string) => {
    setIsLoadingUsers(true);
    try {
        let allUsers: User[] = [];
        let page = 1;
        let hasNextPage = true;

        // Fetch all pages of users
        while (hasNextPage) {
          const response = await api.get(
            `/users/financial-advisor?page=${page}&limit=50&role=${encodeURIComponent('agency-financial-advisor')}`,
          );
          const { data, hasNextPage: hasNext } = response.data;

          // Add users from current page to the collection
          allUsers = [...allUsers, ...data];

          // Update pagination info
          hasNextPage = hasNext;
          page++;
        }

        // Safety net: even if backend filtering changes, never show non-agency advisors here.
        let agencyUsers = allUsers.filter(
          (u) => u.role === 'agency-financial-advisor',
        );

        // In edit mode, ensure the currently assigned advisor is selectable even
        // if they are not an agency advisor (or role changed).
        const ensureId = String(ensureUserId || '').trim();
        if (ensureId && !agencyUsers.some((u) => u.id === ensureId)) {
          try {
            const res = await api.get(`/users/${ensureId}`);
            const u = res?.data as any;
            if (u?.id) {
              agencyUsers = [
                ...agencyUsers,
                {
                  id: String(u.id),
                  first_name: String(u.first_name || ''),
                  last_name: String(u.last_name || ''),
                  email: String(u.email || ''),
                  role: String(u.role || ''),
                } as User,
              ];
            }
          } catch {
            // ignore; user might have been deleted
          }
        }

        agencyUsers.sort((a, b) => {
          const nameA = `${a.first_name || ''} ${a.last_name || ''}`.trim().toLowerCase();
          const nameB = `${b.first_name || ''} ${b.last_name || ''}`.trim().toLowerCase();
          return nameA.localeCompare(nameB);
        });

        setUsers(agencyUsers);
    } catch (err) {
      setError(`Failed to fetch users: ${err}`);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const fetchPipelines = async (userId: string) => {
    setIsLoadingPipelines(true);
    try {
      const response = await api.get(`/pipeline/user/${userId}`);
      const metaPipelines = response.data.filter((pipeline: Pipeline) => pipeline.type === 'meta');
      setPipelines(metaPipelines);

      const shouldAutoSetOption = !isEditMode || isInitializingRef.current;
      const hasPrefillPipeline = Boolean(prefillIds?.pipelineId);

      // If no meta pipelines exist, auto-switch only for create mode (or edit mode when campaign has no pipeline)
      if (metaPipelines.length === 0) {
        if (shouldAutoSetOption) {
          setPipelineOption(!isEditMode || !hasPrefillPipeline ? 'new' : 'existing');
        }
      } else {
        if (shouldAutoSetOption) {
          setPipelineOption('existing');
        }
      }
    } catch (err) {
      setError(`Failed to fetch pipelines: ${err}`);
      setPipelines([]);

      const shouldAutoSetOption = !isEditMode || isInitializingRef.current;
      const hasPrefillPipeline = Boolean(prefillIds?.pipelineId);
      if (shouldAutoSetOption) {
        setPipelineOption(!isEditMode || !hasPrefillPipeline ? 'new' : 'existing');
      }
    } finally {
      setIsLoadingPipelines(false);
    }
  };

  const fetchStages = async (pipelineId: string) => {
    setIsLoadingStages(true);
    try {
      const response = await api.get(`/stage/pipelines/${pipelineId}`);
      setStages(response.data);
    } catch (err) {
      setError(`Failed to fetch stages: ${err}`);
    } finally {
      setIsLoadingStages(false);
    }
  };

  const fetchCampaignLeads = async (campaignId: string) => {
    try {
      // Clear existing leads before fetching new ones
      dispatch(clearLeadState());
      
      const adsResponse = await api.get(`/meta-graph/campaigns/${campaignId}/ads`);
      const ads = adsResponse.data;
      
      const leadsPromises = ads.map(async (ad: any) => {
        try {
          const formId = ad.form_id || ad.id;
          const leads = await dispatch(fetchLeads(formId)).unwrap();
          // Debug: Log the field_data for the first lead
          if (leads && leads.length > 0) {
            console.log('Lead field_data sample:', leads[0].field_data);
          }
          return leads;
        } catch (error) {
          console.error(`Error fetching leads for ad ${ad.id}:`, error);
          return [];
        }
      });

      await Promise.all(leadsPromises);
    } catch (err) {
      setError(`Failed to fetch campaign leads: ${err}`);
    }
  };

  const createPipelineForUser = async (pipelineData: any, userId: string) => {
    try {
      const response = await api.post(`/pipeline/for-user/${userId}`, pipelineData);
      return response.data;
    } catch (error) {
      throw error;
    }
  };

  const createStageForPipeline = async (stageData: any, pipelineId: string) => {
    try {
      const response = await api.post(`/stage/for-pipeline/${pipelineId}`, stageData);
      return response.data;
    } catch (error) {
      throw error;
    }
  };


  const transformFieldDataToObject = (
    lead: Lead,
  ): Record<string, any> => {
    const result: Record<string, any> = {};

    const fieldData = lead.field_data || [];

    // Fields to exclude from additional_data (since they're stored in user/customer tables)
    const excludeFields = ['full_name', 'email', 'phone_number', 'name_des_unternehmens'];

    // Transform field_data array to key-value pairs, excluding standard fields
    fieldData.forEach((field) => {
      if (field.values && field.values.length > 0 && !excludeFields.includes(field.name)) {
        result[field.name] = field.values[0];
      }
    });

    // Always persist Meta identifiers for later backfills/debugging
    // (do NOT rely on them being present in field_data)
    result.meta_lead_id = lead.id;
    result.meta_form_id = lead.form_id;
    if (lead.campaign_id) result.meta_campaign_id = lead.campaign_id;
    if (lead.ad_id) result.meta_ad_id = lead.ad_id;
    if (lead.created_time) result.created_time = lead.created_time;
    if (lead.platform) result.meta_platform_raw = String(lead.platform);

    return result;
  };

  // --- Lead platform/source resolution ---
  // Meta leads should be tagged as fb/ig whenever possible. Only fall back to "manual"
  // if we cannot resolve any platform after retries.
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const normalizePlatform = (value: unknown): 'fb' | 'ig' | null => {
    if (!value) return null;
    const v = String(value).trim().toLowerCase();

    if (v === 'fb' || v === 'facebook') return 'fb';
    if (v === 'ig' || v === 'instagram') return 'ig';

    // Handle common substrings
    if (v.includes('facebook')) return 'fb';
    if (v.includes('instagram')) return 'ig';

    return null;
  };

  const inferPlatformFromLead = (
    lead: Lead,
    additionalData?: Record<string, any> | null,
  ): 'fb' | 'ig' | null => {
    // 1) Direct fields from backend/Meta API
    const direct =
      normalizePlatform((lead as any)?.platform) ||
      normalizePlatform((lead as any)?.publisher_platform) ||
      normalizePlatform((lead as any)?.source) ||
      normalizePlatform((lead as any)?.ad_platform);

    if (direct) return direct;

    // 2) Try field_data keys
    const fields = lead.field_data || [];
    for (const f of fields) {
      const name = String(f?.name || '').toLowerCase();
      if (!name) continue;

      const looksLikePlatform =
        name.includes('platform') ||
        name.includes('publisher') ||
        name.includes('source') ||
        name.includes('utm_source');

      if (!looksLikePlatform) continue;

      const val = f?.values?.[0];
      const normalized = normalizePlatform(val);
      if (normalized) return normalized;
    }

    // 3) Try additionalData (already derived from field_data)
    const ad = additionalData || {};
    const candidates = [
      ad.platform,
      ad.publisher_platform,
      ad.source,
      ad.ad_platform,
      ad.utm_source,
    ];
    for (const c of candidates) {
      const normalized = normalizePlatform(c);
      if (normalized) return normalized;
    }

    return null;
  };

  const resolvePlatformWithRetries = async (
    lead: Lead,
    additionalData?: Record<string, any> | null,
  ): Promise<'fb' | 'ig' | 'meta'> => {
    const inferred = inferPlatformFromLead(lead, additionalData);
    if (inferred) return inferred;

    // Retry fetching lead details; sometimes platform isn't ready immediately
    // when connecting a campaign that already has existing leads.
    const leadId = String(lead.id || '');
    if (!leadId) return 'meta';

    // More aggressive backoff (total wait ~10s)
    const delays = [300, 700, 1200, 2000, 2800, 3200];
    for (let i = 0; i < delays.length; i++) {
      try {
        await sleep(delays[i]);
        const { data } = await api.get(`/meta-graph/leads/${leadId}`);

        const normalized =
          normalizePlatform((data as any)?.platform) ||
          normalizePlatform((data as any)?.publisher_platform) ||
          normalizePlatform((data as any)?.source) ||
          normalizePlatform((data as any)?.ad_platform);

        if (normalized) return normalized;
      } catch {
        // keep retrying
      }
    }

    // Never write "manual" for Meta-originated leads.
    return 'meta';
  };


  const handleCreateAndExport = async () => {
    // Validate required fields
    if (!campaignName || !selectedUser || !selectedAccount || !selectedCampaign) {
      setError('Please fill in all required fields');
      return;
    }

    // Important: before creating a NEW pipeline/stage, check if this Meta ads_id
    // is already used by an active campaign. Otherwise we can end up creating
    // orphan pipelines when campaign creation fails.
    try {
      const { data } = await api.get(
        `/meta-campaigns/validate/ads-id?ads_id=${selectedCampaign.id}`,
      );
      if (data && data.available === false) {
        const msg = 'ads_id already used by an active campaign.';
        setError(msg);
        toast.error(msg);
        return;
      }
    } catch {
      // If validation fails, we still allow the create attempt; backend will
      // block duplicates and show the conflict message.
    }

    // Lead type is required (Normal vs CEO vs Advisor)
    if (!leadType) {
      setLeadTypeTouched(true);
      setError('Please select a lead type (Normal, CEO, or Advisor leads)');
      return;
    }

    // Validate pipeline selection based on option
    if (pipelineOption === 'existing') {
      if (!selectedPipeline || !selectedStage) {
        setError('Please select a pipeline and stage');
        return;
      }
    } else {
      if (!newPipelineName.trim()) {
        setError('Please enter a pipeline name');
        return;
      }
    }

    // Reset states and show loading indicators
    setIsCreating(true);
    setIsExporting(true);
    setExportProgress(0);
    setExportResults(null);
    setError(null);
    
    const failedLeads: Array<{lead: Lead, error: string}> = [];
    const duplicateLeads: Array<{lead: Lead, email: string}> = [];

    try {
      let finalPipelineId = selectedPipeline?.id;
      let finalStageId = selectedStage?.id;

      // Create new pipeline and stage if needed
      if (pipelineOption === 'new') {
        // Create pipeline for the selected user using the dedicated endpoint
        const newPipeline = await createPipelineForUser({
          name: newPipelineName,
          source: 'meta',
          type: 'meta'
        }, selectedUser.id);

        finalPipelineId = newPipeline.id.toString();

        // Create new stage for the pipeline using the new endpoint
        const newStage = await createStageForPipeline({
          name: newStageName || 'Standard',
          color: '#10b981',
          position: 1
        }, finalPipelineId || '');

        finalStageId = newStage.id;
      }

      // Create the campaign with final pipeline and stage IDs
      const campaignData = {
        name: campaignName,
        user_id: selectedUser.id,
        pipeline_id: finalPipelineId!,
        stage_id: finalStageId!,
        account_id: selectedAccount.id,
        ads_id: selectedCampaign.id,
        // Persist the *current* Meta status at creation time.
        // UI still uses real-time sync on the list view.
        status: String(selectedCampaign.status || '').toLowerCase() === 'active' ? 'active' : 'inactive',
        // Map selection to backend meta_campaigns.type field
        type: (leadType || 'normal'),
      };

      const createdCampaign = await dispatch(createCampaign(campaignData)).unwrap();
      console.log('Campaign created:', createdCampaign);

      // Process leads in batches if we have any
      if (metaLeads.length > 0) {
        let successCount = 0;
        const batchSize = 5; // Optimal batch size for performance

        for (let i = 0; i < metaLeads.length; i += batchSize) {
          const batch = metaLeads.slice(i, i + batchSize);
          
        // Update the lead processing section in your handleCreateAndExport function
        const results = await Promise.allSettled(
          batch.map(async (lead) => {
            try {
              const fieldData = lead.field_data || [];
              const nameField = fieldData.find(field => field.name === 'full_name');
              const emailField = fieldData.find(field => field.name === 'email');
              const phoneField = fieldData.find(field => field.name === 'phone_number');
              const companyField = fieldData.find(field => field.name === 'name_des_unternehmens');

              const additionalData = transformFieldDataToObject(lead);
              const companyId = companyField?.values?.[0];

              // Aggressively resolve platform from Meta lead metadata.
              // Only fall back to "manual" if nothing can be resolved after retries.
              const resolvedPlatform = await resolvePlatformWithRetries(lead, additionalData);
              const platform: CreateUserWithConsultantArg['platform'] = resolvedPlatform;

              const userData: CreateUserWithConsultantArg = {
                first_name: nameField?.values[0]?.split(' ')[0] || '',
                last_name: nameField?.values[0]?.split(' ').slice(1).join(' ') || '',
                email: emailField?.values[0] || '',
                phone: phoneField?.values[0] || '',
                ...(companyId ? { company_id: companyId } : {}),
                pipeline_id: finalPipelineId!,
                stage_id: finalStageId!,
                consultant_id: selectedUser.id,
                platform,
                additional_data: additionalData as CreateUserWithConsultantArg['additional_data'],
                // Propagate campaign lead type into created customers so the
                // All Users view can separate normal / CEO / advisor leads.
                lead_type: leadType as 'normal' | 'ceo' | 'advisor',
              };

              // Try to create the user
              await dispatch(createUserWithConsultant(userData)).unwrap();
              return { status: 'success' };
              
            } catch (error: any) {
              const errorMsg = error.payload || error.message || 'Failed to create user';
              
              // Check if this is a duplicate user error
              if (errorMsg.includes('User already exists')) {
                const email = lead.field_data.find(f => f.name === 'email')?.values[0] || '';
                duplicateLeads.push({ 
                  lead: { 
                    ...lead, 
                    platform: lead.platform === 'fb'
                      ? 'fb'
                      : lead.platform === 'ig'
                      ? 'ig'
                      : undefined
                  } as Lead, 
                  email 
                });
                return { status: 'duplicate', error: errorMsg };
              }
              
              // For other errors
              failedLeads.push({ 
                lead: { 
                    ...lead, 
                    platform: lead.platform === 'fb'
                      ? 'fb'
                      : lead.platform === 'ig'
                      ? 'ig'
                      : undefined
                  } as Lead, 
                error: errorMsg 
              });
              return { status: 'failed', error: errorMsg };
            }
          })
        );

          // Process the batch results
          results.forEach(result => {
            if (result.status === 'fulfilled') {
              if (result.value.status === 'success') {
                successCount++;
              }
            }
          });

          // Update progress
          setExportProgress(Math.round(((i + batchSize) / metaLeads.length) * 100));
        }

        // Set final results
        setExportResults({
          success: successCount,
          skipped: duplicateLeads.length,
          failed: failedLeads,
          duplicates: duplicateLeads
        });

        // Show appropriate toast messages
        if (duplicateLeads.length > 0 && failedLeads.length > 0) {
          toast.error(
            `Erfolgreich ${successCount} Leads verarbeitet, ${duplicateLeads.length} Duplikate übersprungen, und ${failedLeads.length} Leads konnten nicht importiert werden`
          );
        } else if (duplicateLeads.length > 0) {
          toast.warning(
            `Erfolgreich ${successCount} Leads verarbeitet (${duplicateLeads.length} Duplikate übersprungen)`
          );
        } else if (failedLeads.length > 0) {
          toast.error(
            `Erfolgreich ${successCount} Leads verarbeitet, aber ${failedLeads.length} Leads konnten nicht importiert werden`
          );
        } else {
          toast.success(`Erfolgreich ${successCount} Leads verarbeitet`);
        }
      } else {
        // No leads to process - campaign created without leads
        if (pipelineOption === 'new') {
          toast.success(`Kampagne erfolgreich erstellt mit neuer Pipeline: ${newPipelineName}. Noch keine Leads zum Importieren.`);
        } else {
          toast.success('Kampagne erfolgreich erstellt. Noch keine Leads zum Importieren.');
        }
      }

      // Success message for pipeline creation with leads
      if (metaLeads.length > 0) {
        if (pipelineOption === 'new') {
          toast.success(`Kampagne erfolgreich erstellt mit neuer Pipeline: ${newPipelineName}`);
        } else {
          toast.success('Kampagne erfolgreich erstellt');
        }
      }

      // Close modal if everything went well
      resetForm();
      onClose();

    } catch (err: any) {
      console.error('Fehler beim Erstellen und Exportieren:', err);
      
      // Handle different error types
      const errorMsg = err.payload || err.message || 'Fehler beim Erstellen der Kampagne';
      
      if (errorMsg.includes('User already exists')) {
        setError('Einige Leads wurden übersprungen, da sie bereits im System existieren');
        toast.warning('Einige Leads existieren bereits und wurden übersprungen');
      } else {
        setError(errorMsg);
        toast.error(errorMsg);
      }
      
    } finally {
      setIsCreating(false);
      setIsExporting(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!campaign) {
      setError('Missing campaign to edit');
      return;
    }

    // In edit mode we allow partial edits. Minimum required: name + lead type.
    if (!campaignName) {
      setError('Please enter a campaign name');
      return;
    }

    if (!leadType) {
      setLeadTypeTouched(true);
      setError('Please select a lead type (Normal, CEO, or Advisor leads)');
      return;
    }

    const currentAccountId = String((campaign as any)?.account_id || '').trim();

    // Only require selecting a Meta campaign when the user changes the Meta account.
    if (selectedAccount && selectedAccount.id !== currentAccountId && !selectedCampaign) {
      setError('Please select a campaign for the selected Meta account');
      return;
    }

    // Only validate ads_id uniqueness when user actually selected/changed it.
    const currentAdsId = String((campaign as any)?.ads_id || '').trim();
    if (selectedCampaign?.id && selectedCampaign.id !== currentAdsId) {
      try {
        const { data } = await api.get(
          `/meta-campaigns/validate/ads-id?ads_id=${selectedCampaign.id}`,
        );
        if (data && data.available === false) {
          const msg = 'ads_id already used by an active campaign.';
          setError(msg);
          toast.error(msg);
          return;
        }
      } catch {
        // allow the update attempt; backend will block duplicates and return a conflict message.
      }
    }

    // Validate pipeline selection only if the user is changing it.
    const pipelineChanged =
      !!selectedPipeline && selectedPipeline.id !== String((campaign as any)?.pipeline_id || '').trim();
    const stageChanged =
      !!selectedStage && selectedStage.id !== String((campaign as any)?.stage_id || '').trim();

    if (pipelineOption === 'new') {
      if (!selectedUser) {
        setError('Please select an advisor for the new pipeline');
        return;
      }
      if (!newPipelineName.trim()) {
        setError('Please enter a pipeline name');
        return;
      }
    } else {
      if (pipelineChanged && !selectedStage) {
        setError('Please select a stage for the selected pipeline');
        return;
      }
      if (stageChanged && !selectedPipeline) {
        setError('Please select a pipeline for the selected stage');
        return;
      }
    }

    setIsSaving(true);
    setError(null);

    try {
      const campaignData: any = {
        name: campaignName,
        type: leadType || 'normal',
      };

      // Advisor change (optional)
      if (selectedUser?.id && selectedUser.id !== String((campaign as any)?.user_id || '').trim()) {
        campaignData.user_id = selectedUser.id;
      }

      // Meta account/campaign change (optional)
      const accountChanged = Boolean(selectedAccount?.id && selectedAccount.id !== currentAccountId);

      if (accountChanged) {
        campaignData.account_id = selectedAccount!.id;
      }

      // Only set ads_id when user picked a meta campaign (or when account changed and a campaign is picked)
      if (selectedCampaign?.id) {
        const adsChanged = selectedCampaign.id !== currentAdsId;
        if (adsChanged || accountChanged) {
          campaignData.ads_id = selectedCampaign.id;
          // keep status in sync with the selected meta campaign when user changes selection
          campaignData.status =
            String(selectedCampaign.status || '').toLowerCase() === 'active'
              ? 'active'
              : 'inactive';
        }
      }

      // Pipeline/stage change (optional)
      if (pipelineOption === 'new') {
        const newPipeline = await createPipelineForUser(
          {
            name: newPipelineName,
            source: 'meta',
            type: 'meta',
          },
          selectedUser!.id,
        );

        const finalPipelineId = newPipeline.id.toString();

        const newStage = await createStageForPipeline(
          {
            name: newStageName || 'Standard',
            color: '#10b981',
            position: 1,
          },
          finalPipelineId || '',
        );

        campaignData.pipeline_id = finalPipelineId;
        campaignData.stage_id = newStage.id;
      } else {
        if (pipelineChanged) campaignData.pipeline_id = selectedPipeline!.id;
        if (stageChanged || (pipelineChanged && selectedStage?.id)) {
          campaignData.stage_id = selectedStage!.id;
        }
      }

      // update endpoint filters by user_id; use the current campaign owner for the query param
      const ownerUserId = String((campaign as any)?.user_id || '').trim();

      await dispatch(
        updateCampaign({
          id: campaign.id,
          userId: ownerUserId,
          campaignData,
        }),
      ).unwrap();

      toast.success('Campaign updated successfully');
      resetForm();
      onClose();
    } catch (err: any) {
      console.error('Error updating campaign:', err);
      const errorMsg = err.payload || err.message || 'Failed to update campaign';
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsSaving(false);
    }
  };
        
  const resetForm = () => {
    setCampaignName('');
    setLeadType('');
    setLeadTypeTouched(false);
    setSelectedUser(null);
    setPipeline(null);
    setSelectedStage(null);
    setSelectedAccount(null);
    setSelectedCampaign(null);
    setStages([]);
    setPipelineOption('existing');
    setNewPipelineName('');
    setNewStageName('');
    setError(null);
    setIsSaving(false);
    setIsCreating(false);
    setIsExporting(false);
    setPrefillIds(null);
    setShowUnsavedConfirm(false);
    setUserHasEdited(false);
    setMetaAccountsLoaded(false);
    setMetaCampaignsLoadedForAccountId(null);
    isInitializingRef.current = false;
    initialSnapshotRef.current = '';
    initStartedAtRef.current = 0;
    resetExportState();
  };

  const resetExportState = () => {
    setExportProgress(0);
    setExportResults(null);
  };

  const forceClose = () => {
    resetForm();
    onClose();
  };

  const handleClose = () => {
    // Only prompt if the user actually changed something (avoids false prompts from async prefill)
    if (userHasEdited && isDirty) {
      setShowUnsavedConfirm(true);
      return;
    }

    forceClose();
  };

  const modalTitle = isEditMode ? 'Edit Campaign' : 'Neue Kampagne hinzufügen';

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={modalTitle} size="xl">
      <div className="space-y-6">
        {showUnsavedConfirm && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-lg bg-white shadow-lg">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900">Discard changes?</h3>
                <p className="mt-2 text-sm text-gray-600">
                  You have unsaved changes. If you close now, your changes will be lost.
                </p>
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowUnsavedConfirm(false)}
                    className="px-4 py-2 text-gray-700 bg-gray-200 rounded hover:bg-gray-300 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUnsavedConfirm(false);
                      forceClose();
                    }}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                  >
                    Discard
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <span className="text-red-700 text-sm">{error}</span>
              <button 
                onClick={() => setError(null)} 
                className="ml-auto text-gray-500 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Side - Selection Forms */}
          <div className="lg:col-span-2 space-y-6">
            {/* Campaign Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Kampagnen Name *
              </label>
              <input
                type="text"
                value={campaignName}
                onChange={(e) => {
                  markUserEdited();
                  setCampaignName(e.target.value);
                }}
                placeholder="Name eingeben..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Lead Type Selection (Normal vs CEO vs Advisor leads) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Lead Typ *
              </label>
              <div className="flex flex-wrap gap-4 items-center">
                <label className="inline-flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="leadType"
                    value="normal"
                    checked={leadType === 'normal'}
                    onChange={() => {
                      markUserEdited();
                      setLeadType('normal');
                    }}
                    onBlur={() => setLeadTypeTouched(true)}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">
                    Normale Leads <span className="text-xs text-gray-500 ml-1">(werden zu Benutzer-Accounts)</span>
                  </span>
                </label>
                <label className="inline-flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="leadType"
                    value="ceo"
                    checked={leadType === 'ceo'}
                    onChange={() => {
                      markUserEdited();
                      setLeadType('ceo');
                    }}
                    onBlur={() => setLeadTypeTouched(true)}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">
                    CEO Leads <span className="text-xs text-gray-500 ml-1">(werden zu CEO-Accounts)</span>
                  </span>
                </label>
                <label className="inline-flex items-center cursor-pointer">
                  <input
                    type="radio"
                    name="leadType"
                    value="advisor"
                    checked={leadType === 'advisor'}
                    onChange={() => {
                      markUserEdited();
                      setLeadType('advisor');
                    }}
                    onBlur={() => setLeadTypeTouched(true)}
                    className="mr-2"
                  />
                  <span className="text-sm text-gray-700">
                    Advisor Leads <span className="text-xs text-gray-500 ml-1">(werden zu Premium-Finanzberater-Accounts)</span>
                  </span>
                </label>
              </div>
              {leadTypeTouched && !leadType && (
                <p className="mt-1 text-xs text-red-600">
                  Bitte wähle einen Lead-Typ aus.
                </p>
              )}
            </div>

            {/* Part 1: Users & Pipeline */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-blue-900 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Nutzer & Pipeline Verwaltung
              </h3>

              {/* Users Selection */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agentur-Finanzberater auswählen *
                </label>
                {isLoadingUsers ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm text-gray-600">Benutzer werden geladen...</span>
                  </div>
                ) : (
                  <select
                    value={selectedUser?.id || ''}
                    onChange={(e) => {
                      markUserEdited();
                      const user = users.find(u => u.id === e.target.value);
                      setSelectedUser(user || null);
                      // Reset dependent selections
                      setPipeline(null);
                      setSelectedStage(null);
                      setStages([]);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Nutzer auswählen...</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>
                        {user.first_name} {user.last_name} ({user.email})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Pipeline Option Selection */}
              {selectedUser && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Pipeline auswählen *
                  </label>
                  <div className="flex gap-4 mb-4">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        value="existing"
                        checked={pipelineOption === 'existing'}
                        onChange={(e) => {
                          markUserEdited();
                          setPipelineOption(e.target.value as 'existing' | 'new');
                        }}
                        disabled={pipelines.length === 0}
                        className="mr-2"
                      />
                      <span className={pipelines.length === 0 ? 'text-gray-400' : 'text-gray-700'}>
                        Vorhandene Meta-Pipeline verwenden
                      </span>
                    </label>
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        value="new"
                        checked={pipelineOption === 'new'}
                        onChange={(e) => {
                          markUserEdited();
                          setPipelineOption(e.target.value as 'existing' | 'new');
                        }}
                        className="mr-2"
                      />
                      <span className="text-gray-700">Neue Meta-Pipeline erstellen</span>
                    </label>
                  </div>

                  {pipelines.length === 0 && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-yellow-600" />
                        <span className="text-yellow-800 text-sm">
                          Für diesen Nutzer wurden keine Meta-Pipelines gefunden. Es wird eine neue Pipeline erstellt.
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Existing Pipeline Selection */}
              {selectedUser && pipelineOption === 'existing' && pipelines.length > 0 && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Meta-Pipeline auswählen *
                    </label>
                    {isLoadingPipelines ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-gray-600">Meta-Pipelines werden geladen...</span>
                      </div>
                    ) : (
                      <select
                        value={selectedPipeline?.id || ''}
                        onChange={(e) => {
                          markUserEdited();
                          const pipeline = pipelines.find(p => p.id === e.target.value);
                          setPipeline(pipeline || null);
                          setSelectedStage(null);
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Meta-Pipeline auswählen...</option>
                        {pipelines.map(pipeline => (
                          <option key={pipeline.id} value={pipeline.id}>
                            {pipeline.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Stages Selection */}
                  {selectedPipeline && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Stage auswählen *
                      </label>
                      {isLoadingStages ? (
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm text-gray-600">Stages werden geladen...</span>
                        </div>
                      ) : (
                        <select
                          value={selectedStage?.id || ''}
                          onChange={(e) => {
                            markUserEdited();
                            const stage = stages.find(s => s.id === e.target.value);
                            setSelectedStage(stage || null);
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Stage auswählen...</option>
                          {stages.map(stage => (
                            <option key={stage.id} value={stage.id}>
                              {stage.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* New Pipeline Creation */}
              {selectedUser && pipelineOption === 'new' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Neuer Pipeline-Name *
                    </label>
                    <input
                      type="text"
                      value={newPipelineName}
                      onChange={(e) => {
                        markUserEdited();
                        setNewPipelineName(e.target.value);
                      }}
                      placeholder="Enter pipeline name"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="text-xs text-gray-500 mt-1">
                      Pipeline Type: Meta (automatisch erstellt für Meta Kampagnen)
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Neuer Stage-Name *
                    </label>
                    <input
                      type="text"
                      value={newStageName}
                      onChange={(e) => {
                        markUserEdited();
                        setNewStageName(e.target.value);
                      }}
                      placeholder="Enter stage name (e.g. Lead, Prospect, Customer)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="text-xs text-gray-500 mt-1">
                      Standardmäßig wird die Stage "Standard" erstellt, wenn kein Name angegeben ist.
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Part 2: Meta Graph Data */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-green-900 mb-4 flex items-center gap-2">
                <Database className="w-5 h-5" />
                Meta Graph Daten Auswahl
              </h3>

              {/* Accounts Selection */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Account auswählen *
                </label>
                {loading.accounts ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm text-gray-600">Accounts werden geladen...</span>
                  </div>
                ) : (
                  <select
                    value={selectedAccount?.id || ''}
                    onChange={(e) => {
                      markUserEdited();
                      const account = metaAllAccounts.find(a => a.id === e.target.value);
                      setSelectedAccount(account || null);
                      setSelectedCampaign(null);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Account auswählen...</option>
                    {metaAllAccounts.map(account => (
                      <option key={account.id} value={account.id}>
                        {account.name} ({account.id})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Campaigns Selection */}
              {selectedAccount && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kampagne auswählen *
                  </label>
                  {loading.campaigns ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm text-gray-600">Kampagnen werden geladen...</span>
                    </div>
                  ) : (
                    <select
                      value={selectedCampaign?.id || ''}
                      onChange={(e) => {
                        markUserEdited();
                        const campaign = metaAllCampaigns.find(c => c.id === e.target.value);
                        setSelectedCampaign(campaign || null);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="">Kampagne auswählen...</option>
                      {metaAllCampaigns.map(campaign => (
                        <option key={campaign.id} value={campaign.id}>
                          {campaign.name} ({campaign.id})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Leads Section (create mode only) */}
            {!isEditMode && selectedCampaign && (
              <div className="space-y-4">
                {metaLeads.length > 0 ? (
                  <>
                    <LeadsList
                      leads={metaLeads.map(lead => ({
                        ...lead,
                        platform: lead.platform === 'fb'
                          ? 'fb'
                          : lead.platform === 'ig'
                          ? 'ig'
                          : undefined
                      }))}
                    />
                    
                    {isExporting && (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm text-gray-600">
                          <span>Leads werden exportiert...</span>
                          <span>{exportProgress}%</span>
                        </div>
                        <Progress value={exportProgress} className="h-2" />
                      </div>
                    )}

                    {exportResults && (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <h4 className="font-medium text-blue-800 mb-2">Ergebnisse exportieren</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white p-2 rounded border border-green-200">
                            <p className="text-sm text-gray-600">Erfolgreich exportiert</p>
                            <p className="text-lg font-bold text-green-600">{exportResults.success}</p>
                          </div>
                          <div className="bg-white p-2 rounded border border-yellow-200">
                            <p className="text-sm text-gray-600">Übersprungen/Fehlgeschlagen</p>
                            <p className="text-lg font-bold text-yellow-600">{exportResults.skipped}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 bg-gray-50 rounded-lg border border-gray-200">
                    <Database className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-sm font-semibold text-gray-900 mb-1">Keine Leads verfügbar</h3>
                    <p className="text-xs text-gray-600">Diese Kampagne hat noch keine Leads</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side - Selected Summary */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Auswahlübersicht</h3>
            
            <div className="space-y-4">
              {/* User Selection */}
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-blue-500" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Benutzer</p>
                  {selectedUser ? (
                    <p className="text-sm text-gray-900">
                      {selectedUser.first_name} {selectedUser.last_name}
                    </p>
                  ) : (
                    <p className="text-sm text-gray-500">Nicht ausgewählt</p>
                  )}
                </div>
              </div>

              {/* Pipeline Selection */}
              <div className="flex items-center gap-3">
                <Target className="w-5 h-5 text-purple-500" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Pipeline</p>
                  {pipelineOption === 'new' && newPipelineName ? (
                    <div>
                      <p className="text-sm text-gray-900">{newPipelineName}</p>
                      <p className="text-xs text-blue-600">Neue Meta Pipeline</p>
                    </div>
                  ) : selectedPipeline ? (
                    <p className="text-sm text-gray-900">{selectedPipeline.name}</p>
                  ) : (
                    <p className="text-sm text-gray-500">Nicht ausgewählt</p>
                  )}
                </div>
              </div>

              {/* Stage Selection */}
              <div className="flex items-center gap-3">
                <ChevronRight className="w-5 h-5 text-orange-500" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Stage</p>
                  {pipelineOption === 'new' && newStageName ? (
                    <div>
                      <p className="text-sm text-gray-900">{newStageName}</p>
                      <p className="text-xs text-blue-600">Neue Stage</p>
                    </div>
                  ) : selectedStage ? (
                    <p className="text-sm text-gray-900">{selectedStage.name}</p>
                  ) : (
                    <p className="text-sm text-gray-500">Nicht ausgewählt</p>
                  )}
                </div>
              </div>

              <hr className="border-gray-300" />

              {/* Account Selection */}
              <div className="flex items-center gap-3">
                <Building2 className="w-5 h-5 text-green-500" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Account</p>
                  {selectedAccount ? (
                    <div>
                      <p className="text-sm text-gray-900">{selectedAccount.name}</p>
                      <p className="text-xs text-gray-500">{selectedAccount.id}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Nicht ausgewählt</p>
                  )}
                </div>
              </div>

              {/* Campaign Selection */}
              <div className="flex items-center gap-3">
                <BarChart3 className="w-5 h-5 text-red-500" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Kampagne</p>
                  {selectedCampaign ? (
                    <div>
                      <p className="text-sm text-gray-900">{selectedCampaign.name}</p>
                      <p className="text-xs text-gray-500">{selectedCampaign.id}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Nicht ausgewählt</p>
                  )}
                </div>
              </div>

              {/* Leads Count (create mode only) */}
              {!isEditMode &&
                (metaLeads.length > 0 ? (
                  <div className="bg-green-100 border border-green-300 rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-green-600" />
                      <span className="text-sm font-medium text-green-800">
                        {metaLeads.length} Leads bereit zum Export
                      </span>
                    </div>
                  </div>
                ) : (
                  selectedCampaign && (
                    <div className="bg-yellow-100 border border-yellow-300 rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-yellow-600" />
                        <span className="text-sm font-medium text-yellow-800">
                          Noch keine Leads verfügbar
                        </span>
                      </div>
                    </div>
                  )
                ))}

              {/* Pipeline Creation Notice */}
              {pipelineOption === 'new' && (
                <div className="bg-blue-100 border border-blue-300 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-800">
                      Neue Pipeline & Stage werden erstellt
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <Button type="button" onClick={handleClose}>Abbrechen</Button>
          <Button
            type="button"
            onClick={isEditMode ? handleSaveChanges : handleCreateAndExport}
            disabled={
              isEditMode
                ? isSaving ||
                  !campaignName ||
                  !leadType ||
                  // Require selecting meta campaign only if user changed account
                  (Boolean(selectedAccount && campaign && selectedAccount.id !== String((campaign as any)?.account_id || '').trim()) &&
                    !selectedCampaign) ||
                  // pipeline validations only when user changes pipeline
                  (pipelineOption === 'new'
                    ? (!selectedUser || !newPipelineName.trim())
                    : (Boolean(selectedPipeline && campaign && selectedPipeline.id !== String((campaign as any)?.pipeline_id || '').trim()) &&
                        !selectedStage))
                : (isExporting ||
                    isCreating ||
                    !campaignName ||
                    !selectedUser ||
                    !selectedAccount ||
                    !selectedCampaign ||
                    (pipelineOption === 'existing' && (!selectedPipeline || !selectedStage)) ||
                    (pipelineOption === 'new' && !newPipelineName.trim()))
            }
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
          >
            {isEditMode ? (
              isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )
            ) : isExporting || isCreating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {isEditMode
              ? 'Save Changes'
              : metaLeads.length === 0
                ? pipelineOption === 'new'
                  ? 'Neue Pipeline & Kampagne erstellen'
                  : 'Kampagne erstellen'
                : pipelineOption === 'new'
                  ? 'Neue Pipeline & Leads exportieren'
                  : 'Leads erstellen & exportieren'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};