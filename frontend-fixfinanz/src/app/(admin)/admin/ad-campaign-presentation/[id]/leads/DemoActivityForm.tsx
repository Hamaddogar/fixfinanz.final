'use client';

import React, { useState } from 'react';
import { toast } from 'react-toastify';

interface DemoActivityFormProps {
  leadId: string;
  leadName: string;
  leadPhone: string;
  onActivityCreated?: () => void;
}

const DemoActivityForm: React.FC<DemoActivityFormProps> = ({
  leadId,
  leadName,
  leadPhone,
  onActivityCreated,
}) => {
  const [form, setForm] = useState({
    activityType: 'Telefonisch',
    reached: 'Yes',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0, 5),
    phone: leadPhone || '',
    description: '',
  });

  const [submitting, setSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    if (!form.description.trim()) {
      toast.error('Please add a description');
      return;
    }

    const payload = {
      user_id: leadId,
      activity_type: form.activityType,
      reached: form.reached,
      date: form.date,
      time: form.time,
      phone: form.phone,
      description: form.description,
    };

    setSubmitting(true);
    try {
      // Call backend API to create lead activity
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/lead-activities`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Error response:', errorData);
        throw new Error(errorData.message || 'Failed to create activity');
      }
      await response.json();

      toast.success('Activity logged successfully!');
      
      // Reset form
      setForm({
        activityType: 'Telefonisch',
        reached: 'Yes',
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        phone: leadPhone || '',
        description: '',
      });

      // Notify parent to refresh activities
      if (onActivityCreated) {
        onActivityCreated();
      }
    } catch (error: any) {
      console.error('Error creating activity:', error);
      toast.error(error.message || 'Failed to log activity');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-50 p-6 rounded-lg mb-4">
      <h3 className="text-lg font-semibold mb-4">Log Activity for {leadName}</h3>

      <div className="flex items-center justify-between w-full mb-4">
        <div className="w-full">
          <label className="block text-sm text-gray-600 mb-1">
            Activity Type
          </label>
          <select
            name="activityType"
            className="w-full p-2 border rounded appearance-none bg-white"
            value={form.activityType}
            onChange={handleChange}
          >
            <option value="Telefonisch">By Telefonisch</option>
            <option value="Email">By Email</option>
            <option value="Meeting">Meeting</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            Has it been reached?
          </label>
          <select
            name="reached"
            className="w-full p-2 border rounded appearance-none bg-white"
            value={form.reached}
            onChange={handleChange}
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Date</label>
          <input
            type="date"
            name="date"
            className="w-full p-2 border rounded"
            value={form.date}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Time</label>
          <input
            type="time"
            name="time"
            className="w-full p-2 border rounded"
            value={form.time}
            onChange={handleChange}
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            By phone
          </label>
          <input
            type="text"
            name="phone"
            className="w-full p-2 border rounded"
            placeholder="Enter phone"
            value={form.phone}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm text-gray-600 mb-1">
          Description <span className="text-red-500">*</span>
        </label>
        <textarea
          name="description"
          className="w-full p-2 border rounded"
          rows={4}
          placeholder="Describe the activity..."
          value={form.description}
          onChange={handleChange}
          required
        />
      </div>

      <div className="flex justify-end gap-2">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className={`px-6 py-2 rounded text-white transition-colors ${
            submitting
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-[#002D51] hover:bg-[#003D71]'
          }`}
        >
          {submitting ? 'Logging...' : 'Log Activity'}
        </button>
      </div>
    </div>
  );
};

export default DemoActivityForm;
