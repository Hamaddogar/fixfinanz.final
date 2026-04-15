"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Eye,
  Edit,
  Trash2,
  Calendar,
  TrendingUp,
  FileText,
  X,
} from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import CampaignPreviewModal from './CampaignPreviewModal';

interface DemoCampaign {
  id: string;
  name: string;
  type: string;
  ad_image: string | null;
  // Legacy field (old logic)
  number_of_leads: number;
  // New budget-based field
  daily_budget?: number;
  actual_lead_count?: number; // Actual count from backend (range-aware)
  cost_per_lead: number;
  period: string;
  created_at: string;
  advisor_id?: string | null;
  advisor?: {
    name: string;
    email: string;
    avatar_url?: string;
  };
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Must match backend safety cap to avoid showing huge numbers that will never load.
const MAX_DEMO_LEADS_PER_RANGE = 1000;

const getDefaultRangeForPeriodMonths = (periodInMonths: number) => {
  const months = Math.max(1, periodInMonths || 1);
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
  const start = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (months - 1), 1, 0, 0, 0, 0),
  );
  return { start, end };
};

const daysInclusiveUtc = (start: Date, end: Date) => {
  const diff = Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
  return Math.max(1, diff);
};

const computeBudgetTotalsForDefaultRange = (campaign: DemoCampaign) => {
  const dailyBudget = Number(campaign.daily_budget ?? 0);
  const cpl = Number(campaign.cost_per_lead ?? 0);
  const months = Math.max(1, parseInt(String(campaign.period || '1'), 10) || 1);

  const { start, end } = getDefaultRangeForPeriodMonths(months);
  const days = daysInclusiveUtc(start, end);
  const totalCost = days * (Number.isFinite(dailyBudget) ? dailyBudget : 0);
  const rawLeads = cpl > 0 ? Math.max(0, Math.round(totalCost / cpl)) : 0;
  const computedLeads = Math.min(MAX_DEMO_LEADS_PER_RANGE, rawLeads);

  return { days, totalCost, computedLeads };
};

export default function AdCampaignPresentationPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<DemoCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [previewCampaign, setPreviewCampaign] = useState<DemoCampaign | null>(null);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`Failed to fetch campaigns (${response.status}): ${errText}`);
      }

      const data = (await response.json()) as DemoCampaign[];

      // IMPORTANT:
      // Previously we called `/demo-campaigns/:id/leads` for every campaign just to
      // get a count. That endpoint performs seeding/quota enforcement and can be
      // expensive, causing the admin page to hang and the backend to degrade.
      //
      // On the list view we instead show the computed lead count (budget-based)
      // and only fetch full leads when the user opens a specific campaign.

      const advisorIds = Array.from(
        new Set(
          data
            .map((c) => c.advisor_id)
            .filter((id): id is string => Boolean(id))
        )
      );

      // Fetch each advisor once (some campaigns may share the same advisor)
      const advisorById = new Map<string, DemoCampaign["advisor"]>();

      await Promise.all(
        advisorIds.map(async (advisorId) => {
          try {
            const advisorResponse = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/users/${advisorId}`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            if (!advisorResponse.ok) return;

            const advisorData = await advisorResponse.json();
            advisorById.set(advisorId, {
              name:
                `${advisorData.first_name || ""} ${advisorData.last_name || ""}`.trim() ||
                "Advisor",
              email: advisorData.email || "",
              avatar_url:
                advisorData.avatar_url ||
                advisorData?.profiles?.avatar_url ||
                undefined,
            });
          } catch (error) {
            console.error("Error fetching advisor:", error);
          }
        })
      );

      const campaignsWithAdvisor = data.map((campaign) => ({
        ...campaign,
        advisor: campaign.advisor_id
          ? advisorById.get(campaign.advisor_id) ?? campaign.advisor
          : campaign.advisor,
      }));

      setCampaigns(campaignsWithAdvisor);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      toast.error("Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (response.ok) {
        toast.success("Campaign deleted successfully");
        fetchCampaigns();
      } else {
        throw new Error("Failed to delete");
      }
    } catch (error) {
      toast.error('Failed to delete campaign ' + error);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <ToastContainer position="top-right" autoClose={3000} />

      <div className="p-6">
        {/* Header Section */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Werbekampagnen Präsentation
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Verwalten und präsentieren von Werbekampagnen
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/admin/ad-campaign-presentation/new")}
              className="text-white px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors duration-200 hover:opacity-90"
              style={{ backgroundColor: "#002d51" }}
            >
              <Plus className="w-4 h-4" />
              Neue Kampagne
            </button>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="flex justify-center items-center min-h-[400px]">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900"></div>
          </div>
        ) : campaigns.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-lg shadow-sm p-12">
            <div className="max-w-md">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Plus className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Keine Kampagnen gefunden
              </h3>
              <p className="text-gray-600 mb-6">
                Beginnen Sie mit der Erstellung Ihrer ersten Werbekampagne
              </p>
            </div>
          </div>
        ) : (
          /* Campaigns List */
          <div className="space-y-6">
            {campaigns.map((campaign) => (
              <div
                key={campaign.id}
                className="bg-gray-100 rounded-lg shadow-sm hover:shadow-md transition-shadow p-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Part 1: Advisor Profile & Campaign Image */}
                  <div className="flex flex-col items-center space-y-0 bg-gray-100 p-4 rounded-lg">
                    {/* Advisor Profile - Inline */}
                    <div className="w-full p-3">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-gray-200 flex-shrink-0">
                          <img
                            src={campaign.advisor?.avatar_url || "/images/agent-2.jpg"}
                            alt={campaign.advisor?.name || "Advisor"}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.src = "/images/agent-2.jpg";
                            }}
                          />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">
                            {campaign.advisor?.name || "Advisor"}
                          </h3>
                        </div>
                      </div>
                    </div>

                    {/* Campaign Image */}
                    {campaign.ad_image ? (
                      <div
                        onClick={() => setSelectedImage(campaign.ad_image)}
                        className="w-full max-w-[280px] rounded-lg overflow-hidden border-2 border-gray-200 cursor-pointer hover:border-blue-500 hover:shadow-lg transition-all bg-white"
                      >
                        <img
                          src={campaign.ad_image}
                          alt={campaign.name}
                          className="w-full h-auto object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-full max-w-[280px] h-40 rounded-lg bg-white flex items-center justify-center border-2 border-gray-200">
                        <span className="text-gray-400 text-sm">Kein Bild</span>
                      </div>
                    )}
                  </div>

                  {/* Part 2: Leads Card with Statistics */}
                  <div className="space-y-4 bg-gray-100 p-4 rounded-lg">
                    {/* Pipeline Type - Outside card */}
                    <div className="text-sm font-semibold text-gray-700">
                      Pipeline Typ:{" "}
                      <span className="text-blue-600">{campaign.type}</span>
                    </div>

                    {/* Leads Info Card */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp className="w-4 h-4 text-gray-600" />
                        <h4 className="text-sm font-bold text-gray-700 uppercase">
                          Leads
                        </h4>
                      </div>
                      <hr className="border-gray-200 mb-4" />

                      {/* Campaign Name with Image */}
                      <div className="mb-4">
                        <div className="flex items-center gap-3 mb-2">
                          {campaign.ad_image ? (
                            <div className="w-12 h-12 rounded border-2 border-gray-300 overflow-hidden flex-shrink-0 bg-gray-50">
                              <img
                                src={campaign.ad_image}
                                alt={campaign.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 bg-blue-600 rounded flex items-center justify-center flex-shrink-0">
                              <svg
                                className="w-6 h-6 text-white"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                                />
                              </svg>
                            </div>
                          )}
                          <h3 className="text-lg font-bold text-gray-900">
                            {campaign.name}
                          </h3>
                        </div>
                      </div>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-[1fr_1.6fr_1fr] gap-2">
                        <button
                          onClick={() =>
                            router.push(
                              `/admin/ad-campaign-presentation/${campaign.id}/leads`
                            )
                          }
                          className="bg-white p-1 hover:bg-blue-50 focus:outline-none focus:ring-0 border-none"
                        >
                          <div className="text-center">
                            <p className=" text-gray-900 mb-2">
                              {campaign.actual_lead_count ?? computeBudgetTotalsForDefaultRange(campaign).computedLeads}
                            </p>
                            <p className="text-xs text-gray-600 text-center leading-tight">
                              Leads
                            </p>
                          </div>
                        </button>
                        <div className="bg-white p-1rounded-lg">
                          <div className="text-center">
                            <p className="mb-2">
                              {campaign.cost_per_lead.toLocaleString('en-US', {
                                minimumFractionDigits: 0,
                                maximumFractionDigits: 0,
                              })}
                              €
                            </p>
                            <p className="text-xs text-gray-600 text-center leading-tight">
                              Kosten pro Lead <br /> (CPL)
                            </p>
                          </div>
                        </div>
                        <div className="bg-white p-1 rounded-lg">
                          <div className="text-center">
                            <p className="mb-2">
                              {(() => {
                                const { totalCost } = computeBudgetTotalsForDefaultRange(campaign);
                                return totalCost.toLocaleString('en-US', {
                                  minimumFractionDigits: 0,
                                  maximumFractionDigits: 0,
                                });
                              })()}
                              €
                            </p>
                            <p className="text-xs text-gray-600 text-center leading-tight">
                              Gesamtkosten
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Statistics Card */}
                    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                      <h4 className="text-sm font-bold text-gray-700 uppercase mb-3">
                        Statistik
                      </h4>
                      <button
                        onClick={() =>
                          router.push(
                            `/admin/ad-campaign-presentation/${campaign.id}/details`
                          )
                        }
                        className="w-full px-4 py-2 text-white rounded-lg hover:opacity-90 transition-opacity font-medium"
                        style={{ backgroundColor: "#002d51" }}
                      >
                        Details
                      </button>
                    </div>
                  </div>

                  {/* Part 3: Action Buttons */}
                  <div className="flex flex-col gap-3 justify-center bg-gray-100 p-4 rounded-lg">
                    <button
                      onClick={() => setPreviewCampaign(campaign)}
                      className="w-full px-6 py-3 text-white rounded-lg hover:opacity-90 transition-opacity font-medium flex items-center justify-center gap-2"
                      style={{ backgroundColor: "#002d51" }}
                    >
                      <Eye className="w-5 h-5" />
                      Vorschau
                    </button>
                    <button
                      onClick={() =>
                        router.push(
                          `/admin/ad-campaign-presentation/${campaign.id}/edit`
                        )
                      }
                      className="w-full px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium flex items-center justify-center gap-2"
                    >
                      <Edit className="w-5 h-5" />
                      Bearbeiten
                    </button>
                    <button
                      onClick={() => handleDelete(campaign.id, campaign.name)}
                      className="w-full px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-5 h-5" />
                      Löschen
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Image Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-7xl max-h-full">
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-12 right-0 text-white hover:text-gray-300 transition-colors"
            >
              <X className="w-8 h-8" />
            </button>
            <div className="bg-white rounded-lg shadow-2xl overflow-hidden">
              <img
                src={selectedImage}
                alt="Campaign ad"
                className="max-w-full max-h-[90vh] object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal - Show selected campaign */}
      {previewCampaign && (
        <CampaignPreviewModal
          campaigns={[previewCampaign]}
          onClose={() => setPreviewCampaign(null)}
        />
      )}
    </main>
  );
}
