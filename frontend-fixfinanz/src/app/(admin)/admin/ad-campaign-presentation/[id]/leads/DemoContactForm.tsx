'use client';

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';

interface Campaign {
  id: string;
  name: string;
  type: string;
}

interface DemoContactFormProps {
  lead: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    mobilePhone: string;
    officePhone?: string;
    company?: string;
    campaignId?: string;
  };
  campaignName?: string;
  campaignId?: string;
  isB2B?: boolean;
  onSave?: (updatedLead: any) => void;
  onCancel?: () => void;
}

const DemoContactForm: React.FC<DemoContactFormProps> = ({
  lead,
  campaignName = 'Demo Campaign',
  campaignId,
  isB2B = false,
  onSave,
  onCancel,
}) => {
  const [form, setForm] = useState({
    first_name: lead.firstName || '',
    last_name: lead.lastName || '',
    email: lead.email || '',
    mobile_phone: lead.mobilePhone || '',
    office_phone: isB2B ? lead.officePhone || '' : '',
    company_name: isB2B ? lead.company || '' : '',
    campaign_id: campaignId || lead.campaignId || '',
  });

  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);

  // Fetch available campaigns
  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          setCampaigns(data);
        }
      } catch (error) {
        console.error('Error fetching campaigns:', error);
      } finally {
        setLoadingCampaigns(false);
      }
    };

    fetchCampaigns();
  }, []);

  // Only update form when lead actually changes (not when parent re-renders)
  useEffect(() => {
    // Don't reset form if user has unsaved changes
    if (!hasUnsavedChanges) {
      setForm({
        first_name: lead.firstName || '',
        last_name: lead.lastName || '',
        email: lead.email || '',
        mobile_phone: lead.mobilePhone || '',
        office_phone: isB2B ? lead.officePhone || '' : '',
        company_name: isB2B ? lead.company || '' : '',
        campaign_id: lead.campaignId || campaignId || '',
      });
    }
  }, [lead.id, isB2B]); // Only depend on lead.id to prevent unnecessary resets

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setHasUnsavedChanges(true); // Mark that user has made changes
  };

  const handleSave = async () => {
    // Validate required fields
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      // Call backend API to update the lead
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/leads/${lead.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          body: JSON.stringify({
            firstName: form.first_name,
            lastName: form.last_name,
            email: form.email,
            mobilePhone: form.mobile_phone,
            officePhone: isB2B ? form.office_phone || '' : '',
            company: isB2B ? form.company_name || '' : '',
            campaignId: form.campaign_id,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Update failed:', errorData);
        throw new Error(errorData.message || 'Failed to update contact');
      }

      const updatedLead = await response.json();
      
      // Get the selected campaign name
      const selectedCampaign = campaigns.find(c => c.id === form.campaign_id);
      const newCampaignName = selectedCampaign?.name || campaignName;
      toast.success('Contact updated successfully!');
      
      // Reset unsaved changes flag after successful save
      setHasUnsavedChanges(false);
      
      // Notify parent component with updated lead data
      const leadToReturn = {
        ...lead,
        id: lead.id,
        campaignId: form.campaign_id,
        campaignName: newCampaignName,
        firstName: form.first_name,
        lastName: form.last_name,
        email: form.email,
        mobilePhone: form.mobile_phone,
        officePhone: isB2B ? form.office_phone : '',
        company: isB2B ? form.company_name : '',
      };
      if (onSave) {
        onSave(leadToReturn);
      }
    } catch (error) {
      console.error('Error updating contact:', error);
      toast.error('Failed to update contact');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-gray-50 p-6 rounded-lg mb-4">
      <h3 className="text-lg font-semibold mb-4">Kontaktinformationen</h3>
      
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            Deal Name
          </label>
          <input
            type="text"
            className="w-full p-2 border rounded bg-gray-100"
            value={`${form.first_name} ${form.last_name} - Deal`}
            readOnly
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            Pipeline
          </label>
          <div className="relative">
            <select
              className="w-full p-2 border rounded appearance-none bg-white"
              name="campaign_id"
              value={form.campaign_id}
              onChange={handleChange}
              disabled={loadingCampaigns}
            >
              {loadingCampaigns ? (
                <option>Lade Kampagnen...</option>
              ) : campaigns.length > 0 ? (
                campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </option>
                ))
              ) : (
                <option>Keine Kampagnen verfügbar</option>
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
            Vorname <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="first_name"
            className="w-full p-2 border rounded"
            value={form.first_name}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            Nachname <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="last_name"
            className="w-full p-2 border rounded"
            value={form.last_name}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            E-Mail <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            name="email"
            className="w-full p-2 border rounded"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            Telefon-Nr. (Mobil)
          </label>
          <input
            type="tel"
            name="mobile_phone"
            className="w-full p-2 border rounded"
            value={form.mobile_phone}
            onChange={handleChange}
          />
        </div>
      </div>

      {isB2B && (
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Office Phone</label>
            <input
              type="tel"
              name="office_phone"
              className="w-full p-2 border rounded"
              value={form.office_phone}
              onChange={handleChange}
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Company Name</label>
            <input
              type="text"
              name="company_name"
              className="w-full p-2 border rounded"
              value={form.company_name}
              onChange={handleChange}
            />
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 mt-4">
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-6 py-2 rounded border border-gray-300 hover:bg-gray-100 transition-colors"
            disabled={saving}
          >
            Abbrechen
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className={`px-6 py-2 rounded text-white transition-colors ${
            saving
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-green-600 hover:bg-green-700'
          }`}
        >
          {saving ? 'Speichern...' : 'Speichern'}
        </button>
      </div>
    </div>
  );
};

export default DemoContactForm;
