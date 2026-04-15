'use client';

import React, { memo, useEffect, useMemo, useState } from 'react';

const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Search } from 'lucide-react';
import { FaFacebookF, FaInstagram } from 'react-icons/fa';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import DemoLeadModal from './DemoLeadModal';

interface Lead {
  id: string;
  campaignId?: string;
  firstName: string;
  lastName: string;
  company: string;
  email: string;
  mobilePhone: string;
  officePhone: string;
  platform: string;
  status: string;
  createdAt: string;
  questionAnswers?: Record<string, string>;
}

interface Campaign {
  id: string;
  name: string;
  type: string;
  number_of_leads: number;
  cost_per_lead: number;
  period: string;
  created_at: string;
}

interface PipelineType {
  id: string;
  name: string;
  customer_type: 'B2B' | 'B2C';
  firstname_lastname: boolean;
  email: boolean;
  mobile_phone: boolean;
  office_phone: boolean;
  company_name: boolean;
  answer_options: Array<{
    question: string;
    answers: string[];
  }>;
}

type LeadStatusFilter = 'all' | 'Scheduled' | 'Tracked' | 'Not Reached' | 'Unsuitable';

const formatYmdToDeShort = (ymd: string | null) => {
  if (!ymd) return '';
  const m = /^\d{4}-\d{2}-\d{2}$/.exec(ymd);
  if (!m) return ymd;
  const [y, mo, d] = ymd.split('-');
  return `${d}.${mo}.${y.slice(2)}`;
};

type SearchFilterBarProps = {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  statusFilter: LeadStatusFilter;
  onStatusFilterChange: (value: LeadStatusFilter) => void;
  onReset: () => void;
  filteredCount: number;
  totalCount: number;
};

const SearchFilterBar = memo(function SearchFilterBar({
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
  onReset,
  filteredCount,
  totalCount,
}: SearchFilterBarProps) {
  return (
    <div className="max-w-full overflow-x-auto">
      <div className="flex items-center justify-end gap-2 flex-nowrap min-w-max">
        {/* Status */}
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value as LeadStatusFilter)}
          className="h-10 px-3 rounded-lg bg-white border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-[170px]"
        >
          <option value="all">Alle Status</option>
          <option value="Scheduled">Terminiert</option>
          <option value="Tracked">Follow-Up</option>
          <option value="Not Reached">Nicht erreicht</option>
          <option value="Unsuitable">Ungeeignet</option>
        </select>

        {/* Search */}
        <div className="relative w-[240px] sm:w-[280px] md:w-[320px] shrink-0">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={18}
          />
          <input
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Suche nach Name oder E-Mail"
            autoComplete="off"
            spellCheck={false}
            className="w-full h-10 pl-10 pr-3 rounded-lg bg-white text-gray-900 border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Reset */}
        <button
          type="button"
          onClick={onReset}
          className="h-10 px-3 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-900 transition-colors shrink-0"
        >
          Zurücksetzen
        </button>

        {/* Count */}
        <div className="h-10 px-3 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-700 inline-flex items-center whitespace-nowrap shrink-0">
          <span className="font-semibold">{filteredCount}</span>/{' '}
          <span className="font-semibold">{totalCount}</span>
        </div>
      </div>
    </div>
  );
});

const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs = 30000,
) => {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...(init || {}), signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
};

export default function CampaignLeadsPage() {
  const router = useRouter();
  const params = useParams();
  const campaignId = params.id as string;

  // Check if we're in preview mode
  const isPreviewMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === 'true';

  const rangeStart =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('startDate')
      : null;
  const rangeEnd =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('endDate')
      : null;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [pipelineType, setPipelineType] = useState<PipelineType | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatusFilter>('all');

  // pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);

  useEffect(() => {
    fetchCampaignAndLeads();
  }, [campaignId, rangeStart, rangeEnd]);

  const fetchCampaignAndLeads = async () => {
    setLoading(true);
    try {
      // Fetch campaign details
      const campaignResponse = await fetchWithTimeout(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${campaignId}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        },
      );

      if (campaignResponse.ok) {
        const campaignData = await campaignResponse.json();
        setCampaign(campaignData);

        // Fetch pipeline type to determine customer_type (B2B/B2C)
        const pipelineTypeResponse = await fetchWithTimeout(
          `${process.env.NEXT_PUBLIC_API_URL}/demo-types`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          },
        );

        if (pipelineTypeResponse.ok) {
          const pipelineTypes = await pipelineTypeResponse.json();
          const matchingType = pipelineTypes.find((pt: PipelineType) => pt.name === campaignData.type);
          if (matchingType) {
            setPipelineType(matchingType);
          }
        }

        // Fetch leads for this campaign
        const qs = new URLSearchParams();
        if (rangeStart) qs.set('startDate', rangeStart);
        if (rangeEnd) qs.set('endDate', rangeEnd);

        const leadsResponse = await fetchWithTimeout(
          `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${campaignId}/leads${
            qs.toString() ? `?${qs.toString()}` : ''
          }`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          },
        );

        if (leadsResponse.ok) {
          const leadsData = await leadsResponse.json();

          // In preview mode (iframe), inform the cockpit about the currently-loaded range count
          if (isPreviewMode && typeof window !== 'undefined') {
            window.parent?.postMessage(
              {
                type: 'DEMO_CAMPAIGN_PREVIEW_RANGE_TOTAL_LEADS',
                count: Array.isArray(leadsData) ? leadsData.length : 0,
                startDate: rangeStart,
                endDate: rangeEnd,
              },
              '*',
            );
          }
          // Sort leads by createdAt descending (newest first)
          const sortedLeads = leadsData.sort((a: Lead, b: Lead) => 
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setLeads(sortedLeads);
        } else {
          console.error('Failed to fetch leads:', await leadsResponse.text());
        }
      } else {
        toast.error('Failed to load campaign');
        router.push('/admin/ad-campaign-presentation');
      }
    } catch (error: any) {
      console.error('Error fetching data:', error);
      if (error?.name === 'AbortError') {
        toast.error('Loading timed out. Please try again.');
      } else {
        toast.error('Failed to load campaign leads');
      }
    } finally {
      setLoading(false);
    }
  };

  // Map status to German names
  const mapStatusToGerman = (status: string) => {
    switch (status) {
      case 'Scheduled':
        return 'Terminiert';
      case 'Tracked':
        return 'Follow-Up';
      case 'Not Reached':
        return 'Nicht erreicht';
      case 'Unsuitable':
        return 'Ungeeignet';
      default:
        return status; // Return as-is if unknown
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Scheduled':
        return 'bg-[#157347] text-white'; // Green (Terminiert)
      case 'Tracked':
        return 'bg-[#FFC107] text-black'; // Yellow (Follow up)
      case 'Not Reached':
        return 'bg-[#0D6EFD] text-white'; // Blue (Nicht erreicht)
      case 'Unsuitable':
        return 'bg-[#DC3545] text-white'; // Red (Ungeeignet)
      default:
        return 'bg-gray-500 text-white';
    }
  };

  const getRowBackgroundColor = (status: string) => {
    switch (status) {
      case 'Scheduled':
        return 'bg-[#157347] bg-opacity-30';
      case 'Not Reached':
        return 'bg-[#0D6EFD] bg-opacity-30';
      case 'Tracked':
        return 'bg-[#FFC107] bg-opacity-40';
      case 'Unsuitable':
        return 'bg-[#DC3545] bg-opacity-30';
      default:
        return '';
    }
  };


  const parsePlatformFlags = (platform: string) => {
    const p = String(platform || '').toLowerCase();
    const fb = p === 'fb' || p.includes('fb') || p.includes('face');
    const ig = p === 'ig' || p.includes('ig') || p.includes('insta');

    if (p.includes('meta') || p.includes('both')) {
      return { fb: true, ig: true };
    }

    return { fb, ig };
  };

  const getPlatformLabel = (platform: string) => {
    const flags = parsePlatformFlags(platform);
    if (flags.fb && flags.ig) return 'Facebook + Instagram';
    if (flags.fb) return 'Facebook';
    if (flags.ig) return 'Instagram';
    return 'Manual';
  };

  const getTableColumnCount = () => {
    let count = 0;

    // Campaign name
    count += 1;

    // Name (first + last)
    if (pipelineType?.firstname_lastname !== false) {
      count += 1;
    }

    // Company + office phone only for B2B
    if (pipelineType?.customer_type === 'B2B' && pipelineType?.company_name) {
      count += 1;
    }

    // Kontakt (email + mobile)
    if (pipelineType?.email !== false || pipelineType?.mobile_phone !== false) {
      count += 1;
    }

    // Office phone only for B2B
    if (pipelineType?.customer_type === 'B2B' && pipelineType?.office_phone) {
      count += 1;
    }

    // Dynamic questions
    count += pipelineType?.answer_options?.length || 0;

    // Platform / status / created
    count += 3;

    return count;
  };

  const handleLeadClick = (lead: Lead) => {
    setSelectedLead(lead);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedLead(null);
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      // Persist status change to backend
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/leads/${leadId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to update lead status');
      }

      // Update local state after successful backend update
      setLeads(prevLeads => 
        prevLeads.map(lead => 
          lead.id === leadId ? { ...lead, status: newStatus } : lead
        )
      );
      
      // Also update the selected lead if it's still open
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead({ ...selectedLead, status: newStatus });
      }
      
      toast.success('Status updated and saved!');
    } catch (error) {
      console.error('Error updating lead status:', error);
      toast.error('Failed to save status change');
    }
  };

  const handleLeadUpdate = (updatedLead: Lead) => {

    // Check if lead was moved to a different campaign
    if (updatedLead.campaignId && updatedLead.campaignId !== campaignId) {
      // Lead was moved to different campaign, remove it from this list
      toast.info('Lead moved to different campaign!');
      setLeads((prevLeads) => prevLeads.filter((lead) => lead.id !== updatedLead.id));
      handleCloseModal();
    } else {
      // Lead stays in same campaign, just update it
      setLeads((prevLeads) =>
        prevLeads.map((lead) => (lead.id === updatedLead.id ? updatedLead : lead)),
      );

      // Also update the selected lead
      setSelectedLead(updatedLead);
    }
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return leads.filter((lead) => {
      const name = `${lead.firstName || ''} ${lead.lastName || ''}`.trim().toLowerCase();
      const email = (lead.email || '').toLowerCase();

      const matchesQuery = !q || name.includes(q) || email.includes(q);
      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;

      return matchesQuery && matchesStatus;
    });
  }, [leads, searchQuery, statusFilter]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  }, [filteredLeads.length, pageSize]);

  // Keep current page within bounds
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return filteredLeads.slice(start, end);
  }, [filteredLeads, currentPage, pageSize]);

  const getPageNumbers = () => {
    const pages: (number | null)[] = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1);

    let startPage = Math.max(2, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) endPage = Math.min(5, totalPages - 1);
    if (currentPage >= totalPages - 2) startPage = Math.max(2, totalPages - 4);

    if (startPage > 2) pages.push(null);
    for (let i = startPage; i <= endPage; i++) pages.push(i);
    if (endPage < totalPages - 1) pages.push(null);

    pages.push(totalPages);
    return pages;
  };

  const startEntry = filteredLeads.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = Math.min(currentPage * pageSize, filteredLeads.length);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading leads...</p>
        </div>
      </main>
    );
  }

  return (
    <div className={isPreviewMode ? 'bg-white' : 'bg-gray-100'}>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />

      {/* Header - Hidden in preview mode */}
      {!isPreviewMode && (
        <header className="bg-[#002d51] text-white p-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-[#003d61] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold">{campaign?.name}</h1>
              <p className="text-sm text-gray-300 mt-1">
                {campaign?.type} Campaign • {leads.length} Leads
              </p>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={isPreviewMode ? 'px-6 md:px-10 lg:px-12 2xl:px-16 py-6' : 'p-6'}>
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {/* Search + filter bar should live inside the white section (for both normal + preview) */}
          <div className="px-4 py-3 border-b border-gray-200 bg-white">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              {rangeStart && rangeEnd ? (
                <div className="text-xs text-gray-500">
                  Zeitraum: {formatYmdToDeShort(rangeStart)} - {formatYmdToDeShort(rangeEnd)}
                </div>
              ) : (
                <div />
              )}

              <SearchFilterBar
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onReset={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                filteredCount={filteredLeads.length}
                totalCount={leads.length}
              />
            </div>
          </div>

          <div className="overflow-x-auto p-4">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                    Kampagne
                  </th>
                  {pipelineType?.firstname_lastname !== false && (
                    <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                      Name
                    </th>
                  )}
                  {pipelineType?.customer_type === 'B2B' && pipelineType?.company_name && (
                    <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                      Firma
                    </th>
                  )}
                  {(pipelineType?.email !== false || pipelineType?.mobile_phone !== false) && (
                    <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51] min-w-[220px]">
                      Kontakt
                    </th>
                  )}
                  {pipelineType?.customer_type === 'B2B' && pipelineType?.office_phone && (
                    <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                      Telefon-Nr. (Büro)
                    </th>
                  )}
                  {pipelineType?.answer_options?.map((qObj, idx) => (
                    <th key={idx} className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                      {qObj.question}
                    </th>
                  ))}
                  <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51]">
                    Plattform
                  </th>
                  <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51] min-w-[140px]">
                    Status
                  </th>
                  <th className="py-4 px-4 text-left font-bold text-sm text-[#002d51] min-w-[160px]">
                    Erstellt
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={getTableColumnCount()} className="py-16 text-center">
                      <h2 className="text-2xl font-semibold text-[#002d51] mb-2">
                        Keine passenden Leads
                      </h2>
                      <p className="text-gray-600 text-xs">
                        {leads.length === 0
                          ? 'You currently have no leads in this campaign.'
                          : 'No leads match your current search/filter.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedLeads.map((lead) => {
                    const rowClass = `${getRowBackgroundColor(lead.status)} hover:bg-opacity-50 cursor-pointer transition-colors`;

                    return (
                      <tr
                        key={lead.id}
                        className={rowClass}
                        onClick={() => handleLeadClick(lead)}
                      >
                        <td className="py-5 px-4 text-sm text-gray-700">
                          {campaign?.name || 'Demo Campaign'}
                        </td>
                        {pipelineType?.firstname_lastname !== false && (
                          <td className="py-5 px-4 text-sm text-gray-700">
                            {`${lead.firstName || ''} ${lead.lastName || ''}`.trim() || '-'}
                          </td>
                        )}
                        {pipelineType?.customer_type === 'B2B' && pipelineType?.company_name && (
                          <td className="py-5 px-4 text-sm text-gray-700">{lead.company || '-'}</td>
                        )}
                        {(pipelineType?.email !== false || pipelineType?.mobile_phone !== false) && (
                          <td className="py-5 px-4 text-sm text-gray-700">
                            {pipelineType?.email !== false && (
                              <div className="font-medium">{lead.email || '-'}</div>
                            )}
                            {pipelineType?.mobile_phone !== false && (
                              <div className="text-xs text-gray-600 mt-1">
                                {lead.mobilePhone || '-'}
                              </div>
                            )}
                          </td>
                        )}
                        {pipelineType?.customer_type === 'B2B' && pipelineType?.office_phone && (
                          <td className="py-5 px-4 text-sm text-gray-700">{lead.officePhone || '-'}</td>
                        )}
                        {pipelineType?.answer_options?.map((qObj, idx) => (
                          <td key={idx} className="py-5 px-4 text-sm text-gray-700">
                            {lead.questionAnswers?.[qObj.question] || '-'}
                          </td>
                        ))}
                        <td className="py-5 px-4">
                          <div className="flex items-center gap-2">
                            {(() => {
                              const { fb, ig } = parsePlatformFlags(lead.platform);
                              const label = getPlatformLabel(lead.platform);

                              if (fb && ig) {
                                return (
                                  <>
                                    <FaFacebookF
                                      size={18}
                                      className="text-[#1877F2] drop-shadow-sm"
                                      title={label}
                                    />
                                    <FaInstagram
                                      size={18}
                                      className="text-[#E1306C] drop-shadow-sm"
                                      title={label}
                                    />
                                  </>
                                );
                              }

                              if (fb) {
                                return (
                                  <FaFacebookF
                                    size={18}
                                    className="text-[#1877F2] drop-shadow-sm"
                                    title={label}
                                  />
                                );
                              }

                              if (ig) {
                                return (
                                  <FaInstagram
                                    size={18}
                                    className="text-[#E1306C] drop-shadow-sm"
                                    title={label}
                                  />
                                );
                              }

                              return (
                                <div
                                  className="w-6 h-6 bg-gray-200 rounded flex items-center justify-center"
                                  title="Manual"
                                >
                                  <span className="text-xs text-gray-500">M</span>
                                </div>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="py-5 px-4">
                          <span
                            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${getStatusColor(
                              lead.status
                            )}`}
                          >
                            {mapStatusToGerman(lead.status)}
                          </span>
                        </td>
                        <td className="py-5 px-4 text-sm text-gray-700 whitespace-nowrap">
                          {(() => {
                            const d = new Date(lead.createdAt);
                            const date = d.toLocaleDateString('de-DE', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                            });
                            const time =
                              d.toLocaleTimeString('de-DE', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              }) + ' Uhr';

                            return (
                              <>
                                <div>{date}</div>
                                <div className="text-xs text-gray-600">{time}</div>
                              </>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination */}
            {filteredLeads.length > 0 && (
              <div className="pt-4 border-t border-gray-200">
                <div className="max-w-full overflow-x-auto">
                  <div className="flex items-center justify-center gap-4 flex-nowrap min-w-max">
                    {/* Info */}
                    <div className="text-xs sm:text-sm text-gray-600 whitespace-nowrap">
                      Showing {startEntry}-{endEntry} of {filteredLeads.length} leads
                    </div>

                    {/* Page size */}
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <span className="text-xs sm:text-sm text-gray-600">Show:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setPageSize(next);
                          setCurrentPage(1);
                        }}
                        className="border border-gray-300 rounded px-2 py-1 bg-white text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-[#002d51]"
                      >
                        {PAGE_SIZE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      <span className="text-xs sm:text-sm text-gray-600">per page</span>
                    </div>

                    {/* Pager */}
                    {totalPages > 1 && (
                      <div className="flex items-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          className={`px-3 py-1 border border-gray-300 text-xs sm:text-sm rounded-l ${
                            currentPage === 1
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                              : 'bg-white text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          Prev
                        </button>
                        <span className="px-3 py-1 border-t border-b border-gray-300 bg-white text-xs sm:text-sm text-gray-600 -ml-px">
                          Page {currentPage} of {totalPages}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                          className={`px-3 py-1 border border-gray-300 text-xs sm:text-sm rounded-r -ml-px ${
                            currentPage === totalPages
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                              : 'bg-white text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Lead Detail Modal */}
      <DemoLeadModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        lead={selectedLead}
        campaignName={campaign?.name || 'Demo Campaign'}
        campaignId={campaignId}
        isB2B={pipelineType?.customer_type === 'B2B'}
        onStatusChange={handleStatusChange}
        onLeadUpdate={handleLeadUpdate}
      />
    </div>
  );
};
