/* eslint-disable  @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Settings } from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import PipelineManagerModal from '../../../../components/PipelineManagerModal';

interface Advisor {
  id: string;
  user_id: string;
  service_title?: string;
  service_details?: string;
  user?: {
    name: string;
    email: string;
    avatar_url?: string;
  };
}

export default function EditAdCampaignPage() {
  const router = useRouter();
  const params = useParams();
  const campaignId = params.id as string;

  const [formData, setFormData] = useState({
    name: '',
    pipelineType: '',
    advisorId: '',
    adImage: null as File | null,
    adImageUrl: '',
    dailyBudget: 0,
    costPerLead: 0,
    period: '',
  });
  
  const [pipelineTypes, setPipelineTypes] = useState<any[]>([
    { id: '1', name: 'BKV' },
    { id: '2', name: 'BauFi' },
    { id: '3', name: 'PKV' },
    { id: '4', name: 'KFZ' },
    { id: '5', name: 'Altersvorsorge' },
  ]);
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  //const [loadingAdvisors, setLoadingAdvisors] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Selected advisor avatar for preview (fallback when /advisors list doesn't include avatar_url)
  const [selectedAdvisorAvatarUrl, setSelectedAdvisorAvatarUrl] = useState<string | null>(null);

  // Fetch campaign data
  useEffect(() => {
    const fetchCampaign = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${campaignId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          setFormData({
            name: data.name || '',
            pipelineType: data.type || '',
            advisorId: data.advisor_id || '',
            adImage: null,
            adImageUrl: data.ad_image || '',
            dailyBudget: data.daily_budget || 0,
            costPerLead: data.cost_per_lead || 0,
            period: data.period || '',
          });
        } else {
          toast.error('Failed to load campaign');
          router.push('/admin/ad-campaign-presentation');
        }
      } catch (error) {
        console.error('Error fetching campaign:', error);
        toast.error('Failed to load campaign');
        router.push('/admin/ad-campaign-presentation');
      } finally {
        setInitialLoading(false);
      }
    };

    fetchCampaign();
  }, [campaignId, router]);

  // Fetch pipeline types and advisors
  useEffect(() => {
    const fetchDemoTypes = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-types`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data && data.length > 0) {
            setPipelineTypes(data);
          }
        }
      } catch (error) {
        console.error('Error fetching demo types:', error);
      }
    };
    
    const fetchAdvisors = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/advisors?limit=100`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          const advisorArray = data.advisors || data;
          setAdvisors(Array.isArray(advisorArray) ? advisorArray : [advisorArray]);
        }
      } catch (error) {
        console.error('Error fetching advisors:', error);
      }
    };
    
    fetchDemoTypes();
    fetchAdvisors();
  }, []);

  // Keep preview avatar in sync with selected advisor
  useEffect(() => {
    let cancelled = false;

    const advisorId = formData.advisorId;
    if (!advisorId) {
      setSelectedAdvisorAvatarUrl(null);
      return;
    }

    const selectedAdvisor = advisors.find((a) => a.user_id === advisorId);
    const avatarFromList = selectedAdvisor?.user?.avatar_url;
    if (avatarFromList && avatarFromList.trim() !== '') {
      setSelectedAdvisorAvatarUrl(avatarFromList);
      return;
    }

    (async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/users/${advisorId}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          },
        );

        if (!response.ok) return;
        const userData = await response.json();
        const avatar = userData.avatar_url || userData?.profiles?.avatar_url || null;
        if (!cancelled) setSelectedAdvisorAvatarUrl(avatar);
      } catch {
        if (!cancelled) setSelectedAdvisorAvatarUrl(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [formData.advisorId, advisors]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFormData(prev => ({
        ...prev,
        adImage: file,
        adImageUrl: URL.createObjectURL(file)
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      let imageUrl = formData.adImageUrl;
      
      // Upload new image if provided
      if (formData.adImage) {
        const imageFormData = new FormData();
        imageFormData.append('file', formData.adImage);
        
        const uploadResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/upload-image`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
          },
          body: imageFormData,
        });
        
        if (!uploadResponse.ok) {
          throw new Error('Failed to upload image');
        }
        
        const uploadData = await uploadResponse.json();
        imageUrl = uploadData.imageUrl;
      }
      
      // Update campaign
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${campaignId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          name: formData.name,
          type: formData.pipelineType,
          advisor_id: formData.advisorId || null,
          ad_image: imageUrl,
          daily_budget: Number(formData.dailyBudget),
          cost_per_lead: Number(formData.costPerLead),
          period: formData.period,
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update campaign');
      }
      
      const result = await response.json();
      console.debug('Campaign updated successfully:', result);
      
      toast.success('Campaign updated successfully!');
      
      setTimeout(() => {
        router.push('/admin/ad-campaign-presentation');
      }, 1500);
      
    } catch (error: any) {
      console.error('Error updating campaign:', error);
      toast.error(error.message || 'Failed to update campaign. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const calculateEstimatedLeadsPerDay = () => {
    const dailyBudget = Number(formData.dailyBudget) || 0;
    const cpl = Number(formData.costPerLead) || 0;
    if (dailyBudget <= 0 || cpl <= 0) return '0';
    const value = dailyBudget / cpl;
    return value % 1 === 0 ? value.toFixed(0) : value.toFixed(2);
  };

  if (initialLoading) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading campaign...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <ToastContainer position="top-right" autoClose={3000} />
      
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <h1 className="text-2xl font-bold text-gray-900">Werbekampagnen-Präsentation bearbeiten</h1>
          </div>
          
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            style={{ backgroundColor: '#002d51', color: 'white', border: 'none' }}
          >
            <Settings className="w-4 h-4" />
            Pipelines verwalten
          </button>
        </div>

        {/* Split View - Form and Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Side - Form */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Details</h2>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Campaign Name */}
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Name der Kampagne eingeben"
                  required
                />
              </div>

              {/* Pipeline Type */}
              <div>
                <label htmlFor="pipelineType" className="block text-sm font-medium text-gray-700 mb-2">
                  Pipeline Typ *
                </label>
                <select
                  id="pipelineType"
                  name="pipelineType"
                  value={formData.pipelineType}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Pipeline Typ auswählen</option>
                  {pipelineTypes.map((type) => (
                    <option key={type.id} value={type.name}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Advisor Selection */}
              <div>
                <label htmlFor="advisorId" className="block text-sm font-medium text-gray-700 mb-2">
                  Finanzberater *
                </label>
                <select
                  id="advisorId"
                  name="advisorId"
                  value={formData.advisorId}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                  key={`advisor-select-${advisors.length}`}
                >
                  <option value="">Select an advisor</option>
                  {advisors.map((advisor) => (
                    <option key={advisor.id} value={advisor.user_id}>
                      {advisor.user?.name || advisor.service_title || 'Unnamed Advisor'} 
                      {advisor.user?.email ? `(${advisor.user.email})` : ''}
                    </option>
                    ))}
                </select>
              </div>

              {/* Ad Image */}
              <div>
                <label htmlFor="adImage" className="block text-sm font-medium text-gray-700 mb-2">
                  Anzeigenbild (600x95px)
                </label>
                {formData.adImageUrl && !formData.adImage && (
                  <div className="mb-2">
                    <img src={formData.adImageUrl} alt="Current" className="w-full h-auto rounded border" />
                    <p className="text-xs text-gray-500 mt-1">Aktuelles Bild (zum Ersetzen neues hochladen)</p>
                  </div>
                )}
                <input
                  type="file"
                  id="adImage"
                  name="adImage"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                <p className="mt-1 text-xs text-gray-500">Empfohlene Größe: 600x95 Pixel</p>
              </div>

              {/* Daily Budget */}
              <div>
                <label htmlFor="dailyBudget" className="block text-sm font-medium text-gray-700 mb-2">
                  Daily Budget (€) *
                </label>
                <input
                  type="number"
                  id="dailyBudget"
                  name="dailyBudget"
                  value={formData.dailyBudget}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter daily budget"
                  step="0.01"
                  min="0"
                  required
                />
              </div>

              {/* Cost per Lead */}
              <div>
                <label htmlFor="costPerLead" className="block text-sm font-medium text-gray-700 mb-2">
                  Kosten pro Lead (€)
                </label>
                <input
                  type="number"
                  id="costPerLead"
                  name="costPerLead"
                  value={formData.costPerLead}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Kosten pro Lead eingeben"
                  step="0.01"
                  min="0"
                />
              </div>

              {/* Period */}
              <div>
                <label htmlFor="period" className="block text-sm font-medium text-gray-700 mb-2">
                  Kampagnenzeitraum (Monate) *
                </label>
                <select
                  id="period"
                  name="period"
                  value={formData.period}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Zeitraum auswählen</option>
                  <option value="3">3 Monate</option>
                  <option value="4">4 Monate</option>
                  <option value="5">5 Monate</option>
                  <option value="6">6 Monate</option>
                </select>
              </div>

              {/* Budget-based helper */}
              {Number(formData.dailyBudget) > 0 && Number(formData.costPerLead) > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-blue-900">Estimated Leads / Day:</span>
                    <span className="text-2xl font-bold text-blue-700">{calculateEstimatedLeadsPerDay()}</span>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ backgroundColor: '#002d51' }}
                >
                  {loading ? 'Aktualisieren...' : 'Kampagne aktualisieren'}
                </button>
                <button
                  type="button"
                  onClick={() => router.back()}
                  disabled={loading}
                  className="px-6 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Abbrechen
                </button>
              </div>
            </form>
          </div>

          {/* Right Side - Preview */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Vorschau</h2>
            
            <div className="space-y-4">
              {/* Selected Advisor Preview */}
              {formData.advisorId && advisors.find(a => a.user_id === formData.advisorId) ? (() => {
                const selectedAdvisor = advisors.find(a => a.user_id === formData.advisorId);
                const displayName = selectedAdvisor?.user?.name || selectedAdvisor?.service_title || 'Advisor';
                const profilePic = selectedAdvisorAvatarUrl || selectedAdvisor?.user?.avatar_url;
                return (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
                  <div className="w-14 h-14 rounded-full overflow-hidden bg-gray-200 flex-shrink-0 ring-2 ring-white shadow-md">
                    <img
                      src={profilePic || '/images/agent-2.jpg'}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = '/images/agent-2.jpg';
                      }}
                    />
                  </div>
                    <div>
                      <p className="font-semibold text-gray-900">{displayName}</p>
                      <p className="text-sm text-gray-600">Finanzberater</p>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex items-center justify-center p-6 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p className="text-gray-500 text-sm">Wähle einen Berater aus, um eine Vorschau zu sehen</p>
                </div>
              )}

              {/* Uploaded Image */}
              {formData.adImageUrl ? (
                <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Kampagnen-Banner Vorschau</p>
                  <div className="rounded-lg overflow-hidden shadow-sm border border-gray-200">
                    <img
                      src={formData.adImageUrl}
                      alt="Ad preview"
                      className="w-full h-auto"
                    />
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center bg-gray-50">
                  <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-gray-400 text-sm">Kein Bild hochgeladen</p>
                  <p className="text-gray-400 text-xs mt-1">Lade ein 600×95px Banner hoch</p>
                </div>
              )}

              {/* Campaign Card */}
              <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
                <div className="space-y-4">
                  {/* Pipeline Type & Status */}
                  <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Pipeline Typ</p>
                      <p className="text-lg font-bold text-gray-900">
                        {formData.pipelineType || 'Nicht ausgewählt'}
                      </p>
                    </div>
                    <div>
                      <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                        Aktiv
                      </span>
                    </div>
                  </div>

                  {/* Campaign Stats */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Daily Budget</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formData.dailyBudget || 0}€
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Kosten pro Lead</p>
                      <p className="text-2xl font-bold text-blue-600">
                        {formData.costPerLead || 0}€
                      </p>
                    </div>
                  </div>

                  {/* Estimated leads/day */}
                  {Number(formData.dailyBudget) > 0 && Number(formData.costPerLead) > 0 && (
                    <div className="pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Estimated Leads / Day</p>
                      <p className="text-3xl font-bold text-green-600">
                        {calculateEstimatedLeadsPerDay()}
                      </p>
                    </div>
                  )}

                  {/* Period */}
                  {formData.period && (
                    <div className="pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Kampagnenzeitraum</p>
                      <p className="text-sm text-gray-900 font-medium">{formData.period} Monate</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Preview Info */}
              <p className="text-center text-sm text-gray-500 mt-4">
                So wird deine Kampagne für Nutzer aussehen
              </p>
            </div>
          </div>
        </div>
      </div>
      
      <PipelineManagerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTypeAdded={() => {
          // Refresh pipeline types when a new type is added
          const fetchDemoTypes = async () => {
            try {
              const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-types`, {
                headers: {
                  'Authorization': `Bearer ${localStorage.getItem('token')}`,
                },
              });
              
              if (response.ok) {
                const data = await response.json();
                if (data && data.length > 0) {
                  setPipelineTypes(data);
                }
              }
            } catch (error) {
              console.error('Error fetching demo types:', error);
            }
          };
          fetchDemoTypes();
        }}
      />
    </main>
  );
}
