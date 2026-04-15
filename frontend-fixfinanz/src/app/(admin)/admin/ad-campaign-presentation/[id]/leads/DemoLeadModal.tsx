'use client';

import React, { useRef, useEffect, useState } from 'react';
import { IoClose } from 'react-icons/io5';
import { FaCalendarAlt, FaUser, FaFacebookF, FaInstagram } from 'react-icons/fa';
import { X, Phone, Video, User, Activity, StickyNote, UserPlus } from 'lucide-react';
import DemoContactForm from './DemoContactForm';
import DemoActivityForm from './DemoActivityForm';
import DemoNoteEditor from './DemoNoteEditor';
import DemoInviteLead from './DemoInviteLead';

interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  email: string;
  mobilePhone: string;
  officePhone: string;
  platform: string;
  status: string;
  createdAt: string;
  answerOptions?: Record<string, string>;
  campaignId?: string;
}

interface DemoLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  campaignName: string;
  campaignId?: string;
  isB2B?: boolean;
  onStatusChange?: (leadId: string, newStatus: string) => void;
  onLeadUpdate?: (updatedLead: Lead) => void;
}

// Helper function to format field names for display
const formatFieldName = (key: string) => {
  return key
    .replace(/[_\\]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .replace(/Ü/g, 'Ü')
    .replace(/Ä/g, 'Ä')
    .replace(/Ö/g, 'Ö')
    .replace(/ß/g, 'ß');
};

// Helper function to format field values for display
const formatFieldValue = (value: string) => {
  if (value === null || value === undefined) return '-';
  
  if (typeof value === 'string') {
    return value
      .replace(/[_\\]/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .replace(/Ü/g, 'Ü')
      .replace(/Ä/g, 'Ä')
      .replace(/Ö/g, 'Ö')
      .replace(/ß/g, 'ß');
  }
  
  return String(value);
};

const DemoLeadModal: React.FC<DemoLeadModalProps> = ({
  isOpen,
  onClose,
  lead,
  campaignName,
  campaignId,
  isB2B = false,
  onStatusChange,
  onLeadUpdate,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'activity'>('overview');
  const [activeActivityTab, setActiveActivityTab] = useState<'contact' | 'activity' | 'note' | 'invite'>('contact');
  const [showAppointment, setShowAppointment] = useState(false);
  const [appointmentType, setAppointmentType] = useState<'Telefonisch' | 'Video-Call'>('Telefonisch');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [duration, setDuration] = useState(30);
  const [currentStatus, setCurrentStatus] = useState(lead?.status || 'Scheduled');
  const [localLead, setLocalLead] = useState<Lead | null>(lead);
  const [localCampaignName, setLocalCampaignName] = useState(campaignName);
  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [isInvitePopupOpen, setIsInvitePopupOpen] = useState(false);

  // Update currentStatus, localLead and campaignName when lead changes
  useEffect(() => {
    if (lead) {
      setCurrentStatus(lead.status);
      setLocalLead(lead);
    }
  }, [lead]);
  
  // Update localCampaignName when campaignName prop changes
  useEffect(() => {
    setLocalCampaignName(campaignName);
  }, [campaignName]);

  // Fetch activities for the lead
  const fetchActivities = async () => {
    if (!lead?.id) return;
    setLoadingActivities(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/lead-activities/user/${lead.id}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );
      
      if (response.ok) {
        const data = await response.json();
        setActivities(data);
      } else {
        console.error('Failed to fetch activities, status:', response.status);
      }
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoadingActivities(false);
    }
  };

  // Fetch activities when modal opens or lead changes
  useEffect(() => {
    if (isOpen && lead) {
      fetchActivities();
    }
  }, [isOpen, lead?.id]);

  const handleStatusChange = (newStatus: string) => {
    if (lead && onStatusChange) {
      setCurrentStatus(newStatus);
      onStatusChange(lead.id, newStatus);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node) && !showAppointment) {
        onClose();
      }
    };

    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showAppointment) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscKey);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [isOpen, onClose, showAppointment]);

  // Generate time slots based on duration
  const generateTimeSlots = (durationMinutes: number) => {
    const slots = [];
    const slotGroups = [];
    const minutesInDay = 24 * 60;
    const slotCount = minutesInDay / durationMinutes;

    for (let i = 0; i < slotCount; i++) {
      const startMinutes = i * durationMinutes;
      const endMinutes = startMinutes + durationMinutes;

      const startHour = Math.floor(startMinutes / 60);
      const startMin = startMinutes % 60;
      const endHour = Math.floor(endMinutes / 60) % 24;
      const endMin = endMinutes % 60;

      const formattedStart = `${startHour.toString().padStart(2, '0')}:${startMin
        .toString()
        .padStart(2, '0')}`;
      const formattedEnd = `${endHour.toString().padStart(2, '0')}:${endMin
        .toString()
        .padStart(2, '0')}`;

      slots.push(`${formattedStart} - ${formattedEnd}`);
    }

    for (let i = 0; i < slots.length; i += 6) {
      slotGroups.push(slots.slice(i, i + 6));
    }

    return slotGroups;
  };

  const [timeSlots, setTimeSlots] = useState(generateTimeSlots(30));

  useEffect(() => {
    setTimeSlots(generateTimeSlots(duration));
    setSelectedTimeSlot('');
    setStartTime('');
    setEndTime('');
  }, [duration]);

  const handleTimeSlotSelect = (timeSlot: string) => {
    setSelectedTimeSlot(timeSlot);
    const [start, end] = timeSlot.split(' - ');
    setStartTime(start);
    setEndTime(end);
  };

  if (!isOpen || !lead) return null;

  const currentLead = lead; // Always use the current lead prop
  const fullName = `${currentLead.firstName} ${currentLead.lastName}`;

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

  // Map demo statuses to German statuses used in ContactModel
  const mapStatusToGerman = (status: string) => {
    switch (status) {
      case 'Scheduled':
        return 'Terminiert';
      case 'Tracked':
        return 'Follow up';
      case 'Not Reached':
        return 'Nicht erreicht';
      case 'Unsuitable':
        return 'Ungeeignet';
      default:
        return status; // Return as-is if unknown
    }
  };

  const getStatusColor = (status: string) => {
    const germanStatus = mapStatusToGerman(status);
    switch (germanStatus) {
      case 'Terminiert':
        return 'bg-[#157347] text-white';
      case 'Nicht erreicht':
        return 'bg-[#0D6EFD] text-white';
      case 'Follow up':
        return 'bg-[#FFC107] text-black';
      case 'Ungeeignet':
        return 'bg-[#DC3545] text-white';
      default:
        return 'bg-gray-500 text-white';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div
        ref={modalRef}
        className="bg-[#EBEBEB] rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex justify-between bg-white items-center px-4 py-2 border-b">
          <h2 className="text-xl font-bold">{fullName}</h2>
          <button
            onClick={onClose}
            className="text-gray-500 bg-transparent duration-100 border-none hover:text-gray-700"
          >
            <IoClose size={24} />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex h-auto bg-[#EBEBEB] p-4">
          {/* Left sidebar */}
          <div className="w-full max-w-xs md:w-1/4 rounded-lg bg-gray-50 p-4 border-r">
            <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 bg-gray-200 rounded-full mb-3 flex items-center justify-center overflow-hidden">
                <img
                  src="/images/agent-2.jpg"
                  alt={fullName}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to initials if image fails to load
                    e.currentTarget.style.display = 'none';
                    const parent = e.currentTarget.parentElement;
                    if (parent) {
                      parent.innerHTML = `<div class="text-3xl font-bold text-gray-600">${lead.firstName ? lead.firstName.charAt(0) : ''}${lead.lastName ? lead.lastName.charAt(0) : ''}</div>`;
                    }
                  }}
                />
              </div>
              <h3 className="text-lg font-bold text-center">{fullName}</h3>

              <div className="mt-4 flex flex-col items-center justify-center w-full">
                <div
                  className="bg-[#002d51] cursor-not-allowed text-white py-2 px-4 rounded flex items-center justify-center gap-2 max-w-[250px] mb-2"
                  title="Demo mode - Action disabled"
                >
                  <FaUser /> Fixfinanz Vertragssevice
                </div>
                <button
                  disabled
                  className="bg-[#FFC107] cursor-not-allowed text-black py-2 px-4 rounded w-full flex items-center max-w-[270px] justify-center"
                  title="Demo mode - Action disabled"
                >
                  <span className="mr-2">
                    <FaUser />
                  </span>
                  Übertragung an die Agentur
                </button>
              </div>

              <div className="mt-4 w-full text-sm">
                  <p className="mb-2 text-center text-gray-500">
                    Deal wurde erstellt: {new Date(currentLead.createdAt).toLocaleString('de-DE', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    }).replace(',', ' -') + ' Uhr'}
                  </p>

                  <h4 className="font-bold mt-4 mb-2">Leads Info</h4>
                  <div className="space-y-1">
                    <p>
                      E-Mail:{' '}
                      <a href={`mailto:${currentLead.email}`} className="text-blue-500">
                        {currentLead.email}
                      </a>
                    </p>
                    <p>Telefonnummer: {currentLead.mobilePhone}</p>
                    {isB2B && <p>Company: {currentLead.company}</p>}
                    {isB2B && <p>Office Phone: {currentLead.officePhone || '-'}</p>}
                    <p>
                      Pipeline:{' '}
                      {localCampaignName || 'Demo Campaign'}
                    </p>
                  <p>
                    Stage:{' '}
                    <span className="bg-[#FFC107] px-2 py-0.5 rounded text-xs">
                      Demo Lead
                    </span>
                  </p>

                  <p>
                    Status:{' '}
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold ${
                        getStatusColor(currentStatus)
                      }`}
                    >
                      {mapStatusToGerman(currentStatus)}
                    </span>
                  </p>
                </div>

                <h4 className="font-bold mt-4 mb-2">Lead Status:</h4>

                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => handleStatusChange('Scheduled')}
                    className={`text-white text-xs font-bold px-2 py-1 rounded transition-all cursor-pointer ${
                      currentStatus === 'Scheduled' ? 'bg-[#157347] ring-2 ring-offset-2 ring-[#157347]' : 'bg-[#157347] opacity-60 hover:opacity-100'
                    }`}
                  >
                    Terminiert
                  </button>
                  <button
                    onClick={() => handleStatusChange('Not Reached')}
                    className={`text-white text-xs font-bold px-2 py-1 rounded transition-all cursor-pointer ${
                      currentStatus === 'Not Reached' ? 'bg-[#0D6EFD] ring-2 ring-offset-2 ring-[#0D6EFD]' : 'bg-[#0D6EFD] opacity-60 hover:opacity-100'
                    }`}
                  >
                    Nicht erreicht
                  </button>
                  <button
                    onClick={() => handleStatusChange('Tracked')}
                    className={`text-black text-xs font-bold px-2 py-1 rounded transition-all cursor-pointer ${
                      currentStatus === 'Tracked' ? 'bg-[#FFC107] ring-2 ring-offset-2 ring-[#FFC107]' : 'bg-[#FFC107] opacity-60 hover:opacity-100'
                    }`}
                  >
                    Follow up
                  </button>
                  <button
                    onClick={() => handleStatusChange('Unsuitable')}
                    className={`text-white text-xs font-bold px-2 py-1 rounded transition-all cursor-pointer ${
                      currentStatus === 'Unsuitable' ? 'bg-[#DC3545] ring-2 ring-offset-2 ring-[#DC3545]' : 'bg-[#DC3545] opacity-60 hover:opacity-100'
                    }`}
                  >
                    Ungeeignet
                  </button>
                </div>

                  <div className="mt-4">
                    <p className="font-bold">
                      Anfrage wurde erstellt: {new Date(currentLead.createdAt).toLocaleString('de-DE', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                      })}
                    </p>

                    <h4 className="font-bold mt-4 mb-1">
                      Weitere Informationen
                    </h4>
                    <p>Lead - Herkunft: {localCampaignName}</p>
                  </div>

                {/* Additional Data Display - Answer Options */}
                {lead.answerOptions && Object.keys(lead.answerOptions).length > 0 && (
                  <div className="mt-4">
                    <div className="p-3 text-sm">
                      <div className="space-y-3">
                        {Object.entries(lead.answerOptions).map(([key, value], index) => (
                          <div key={key}>
                            <p className="text-gray-800 font-medium mb-1">
                              {formatFieldName(key)}
                            </p>
                            <p className="text-blue-600 font-semibold">
                              Antwort: {formatFieldValue(value)}
                            </p>
                            {index < Object.keys(lead.answerOptions!).length - 1 && (
                              <div className="border-b border-gray-100 mt-2"></div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Footer with platform info */}
                      <div className="mt-3 pt-2 border-t border-gray-200">
                        <div className="flex items-center gap-2">
                          <p className="text-xs text-gray-600">Lead - Herkunft:</p>
                          {(() => {
                            const { fb, ig } = parsePlatformFlags(lead.platform);
                            const label = getPlatformLabel(lead.platform);

                            if (fb && ig) {
                              return (
                                <div className="flex items-center gap-1">
                                  <FaFacebookF className="h-4 w-4 text-[#1877F2]" title={label} />
                                  <FaInstagram className="h-4 w-4 text-[#E1306C]" title={label} />
                                  <span className="text-xs font-medium text-blue-600">{label}</span>
                                </div>
                              );
                            }

                            if (fb) {
                              return (
                                <div className="flex items-center gap-1">
                                  <FaFacebookF className="h-4 w-4 text-[#1877F2]" title={label} />
                                  <span className="text-xs font-medium text-blue-600">{label}</span>
                                </div>
                              );
                            }

                            if (ig) {
                              return (
                                <div className="flex items-center gap-1">
                                  <FaInstagram className="h-4 w-4 text-[#E1306C]" title={label} />
                                  <span className="text-xs font-medium text-blue-600">{label}</span>
                                </div>
                              );
                            }

                            return <span className="text-xs text-gray-600">Manual</span>;
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right content area */}
          <div className="w-full md:w-3/4 p-4 border-b pb-4">
            <div className="flex border-b mb-4">
              <button
                className={`px-6 py-[6px] text-sm rounded-none duration-0 ${
                  activeTab === 'overview'
                    ? 'bg-[#112A73] text-white'
                    : 'bg-transparent text-black'
                }`}
                onClick={() => setActiveTab('overview')}
              >
                Overview
              </button>
              <button
                className={`px-6 py-[6px] text-sm rounded-none duration-0 ${
                  activeTab === 'activity'
                    ? 'bg-[#112A73] text-white'
                    : 'bg-transparent text-black'
                }`}
                onClick={() => setActiveTab('activity')}
              >
                Activity
              </button>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => setShowAppointment(true)}
                  className="bg-[#FFC107] text-black flex items-center gap-1 border-none p-2 rounded"
                >
                  <FaCalendarAlt /> Termin
                </button>
              </div>
            </div>

            {activeTab === 'activity' ? (
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <div className="mb-4">
                  <div className="flex mb-4 border-b pb-2">
                    <button
                      className={`px-4 py-2 rounded-lg flex items-center mr-2 ${
                        activeActivityTab === 'contact'
                          ? 'bg-[#002D51] text-white'
                          : 'bg-[#002D51] text-white'
                      }`}
                      onClick={() => setActiveActivityTab('contact')}
                    >
                      <span className="mr-1">
                        <User />
                      </span>
                      Contact
                    </button>
                    <button
                      className={`px-4 py-2 rounded-lg flex items-center mr-2 ${
                        activeActivityTab === 'activity'
                          ? 'bg-[#002D51] text-white'
                          : 'bg-[#002D51] text-white'
                      }`}
                      onClick={() => setActiveActivityTab('activity')}
                    >
                      <span className="mr-1">
                        <Activity />
                      </span>
                      Activity
                    </button>
                    <button
                      className={`px-4 py-2 rounded-lg flex items-center mr-2 ${
                        activeActivityTab === 'note'
                          ? 'bg-[#002D51] text-white'
                          : 'bg-[#002D51] text-white'
                      }`}
                      onClick={() => setActiveActivityTab('note')}
                    >
                      <span className="mr-1">
                        <StickyNote />
                      </span>
                      Note
                    </button>
                    <button
                      className="px-4 py-2 rounded-lg flex items-center bg-[#002D51] text-white"
                      onClick={() => {
                        setActiveActivityTab('invite');
                        setIsInvitePopupOpen(true);
                      }}
                    >
                      <span className="mr-1">
                        <UserPlus />
                      </span>
                      Invite Lead
                    </button>
                  </div>
                </div>

                {activeActivityTab === 'contact' ? (
                  <DemoContactForm
                    lead={localLead || lead}
                    campaignName={localCampaignName}
                    campaignId={campaignId}
                    isB2B={isB2B}
                    onSave={(updatedLead: any) => {
                      // Update local state with all updated values
                      const newLead = {
                        ...lead,
                        ...updatedLead,
                        id: lead.id, // Ensure ID stays the same
                      };
                      setLocalLead(newLead);
                      
                      // Update campaign name if it changed
                      if (updatedLead.campaignName) {
                        setLocalCampaignName(updatedLead.campaignName);
                      }
                      
                      // Notify parent component
                      if (onLeadUpdate) {
                        onLeadUpdate(newLead);
                      }
                    }}
                    onCancel={() => setActiveActivityTab('activity')}
                  />
                ) : activeActivityTab === 'note' ? (
                  <DemoNoteEditor
                    leadId={currentLead.id}
                    leadName={`${currentLead.firstName} ${currentLead.lastName}`}
                    onNoteSaved={fetchActivities}
                  />
                ) : activeActivityTab === 'invite' ? (
                  <div className="bg-white p-6 rounded-lg text-center">
                    <p className="text-gray-500">Click the Invite Lead tab to open the invitation dialog.</p>
                  </div>
                ) : (
                  <>
                    <DemoActivityForm
                      key={lead.id}
                      leadId={lead.id}
                      leadName={`${lead.firstName} ${lead.lastName}`}
                      leadPhone={lead.mobilePhone}
                      onActivityCreated={() => {
                        fetchActivities(); // Refresh activities list
                      }}
                    />

                    <div className="mt-6">
                      <h3 className="font-bold mb-4">Vergangene Aktivitäten</h3>
                      {loadingActivities ? (
                        <p className="text-gray-500">Lade Aktivitäten...</p>
                      ) : (
                        <div className="relative pb-12">
                          <div className="absolute h-full left-6 top-0 border-l-2 border-blue-300"></div>
                          
                          {/* Real Activities from Backend */}
                          {activities.length > 0 ? (
                            activities.map((activity, index) => (
                              <div key={activity.id || index} className="relative mb-6">
                                <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-blue-500 border-4 border-white"></div>
                                <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                                  <div className="flex items-center mb-2">
                                    <p className="font-bold mr-2">Erreicht:</p>
                                    <span className={`px-2 py-0.5 rounded text-xs ${
                                      activity.reached === 'Yes' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                                    }`}>
                                      {activity.reached}
                                    </span>
                                    <p className="ml-auto">Typ: {activity.activity_type}</p>
                                  </div>
                                  <p>Datum: {new Date(activity.date).toLocaleDateString('de-DE')} - {activity.time} Uhr</p>
                                  {activity.phone && <p>Telefonisch: {activity.phone}</p>}
                                  <p className="mt-2 text-gray-700">{activity.description}</p>
                                  <p className="text-xs text-gray-500 mt-2">
                                    Erstellt bei: {new Date(activity.created_at).toLocaleString('de-DE')}
                                  </p>
                                </div>
                              </div>
                            ))
                          ) : null}
                          
                          {/* Demo Activity 1 - Phone Call */}
                          <div className="relative mb-6">
                            <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-blue-500 border-4 border-white"></div>
                            <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                              <div className="flex items-center mb-2">
                                <p className="font-bold mr-2">Erreicht:</p>
                                <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs">Yes</span>
                                <p className="ml-auto">Typ: By Telefonisch</p>
                              </div>
                              <p>Datum: {new Date(currentLead.createdAt).toLocaleDateString('de-DE')} - 14:30 Uhr</p>
                              <p>Telefonisch: {currentLead.mobilePhone}</p>
                              <p>Aktualisierung des Deal-Status auf: Interested in product demo</p>
                              <p>Erstellt bei: 14:30 Uhr</p>
                            </div>
                          </div>

                          {/* Demo Activity 2 - Registration */}
                          <div className="relative mb-6">
                            <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-green-500 border-4 border-white"></div>
                            <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                              <div className="flex items-center mb-2">
                                <p className="font-bold mr-2">Lead Registration</p>
                                <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs">System</span>
                              </div>
                              <p className="text-sm text-gray-600">
                                Anfrage wurde erstellt: {new Date(currentLead.createdAt).toLocaleString('de-DE', {
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  hour12: false,
                                }).replace(',', ' -') + ' Uhr'}
                              </p>
                              <p className="text-xs text-gray-500 mt-2">
                                Lead wurde erfolgreich im System registriert
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : activeTab === 'overview' ? (
              <>
                <div className="bg-gray-50 p-4 rounded mb-4">
                  <h3 className="font-bold mb-4">Data Highlights</h3>
                  <div className="grid grid-cols-3 xsm:grid-cols-1 sm:grid-cols-1 gap-4">
                    <div className="flex items-center justify-center flex-col">
                      <p className="text-xs text-black font-semibold">Erstellung</p>
                      <p className="text-sm text-gray-500">
                        {new Date(currentLead.createdAt).toLocaleString('de-DE', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center justify-center flex-col">
                      <p className="text-xs text-black font-semibold">DEAL PHASE</p>
                      <p className="text-sm text-gray-500">Demo Campaign (Demo Lead)</p>
                    </div>
                    <div className="flex items-center justify-center flex-col">
                      <p className="text-xs text-black font-semibold">Die letzte Aktivität</p>
                      <p className="text-sm text-gray-500">Keine Aktivität</p>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded mb-4">
                  <h3 className="font-bold mb-4">Leads Info</h3>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500">E-Mail:</p>
                      <p>
                        <a href={`mailto:${currentLead.email}`} className="text-blue-500">
                          {currentLead.email}
                        </a>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500">Telefonnummer:</p>
                      <p>{currentLead.mobilePhone}</p>
                    </div>
                    {isB2B && (
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-gray-500">Company:</p>
                        <p>{currentLead.company}</p>
                      </div>
                    )}
                    {isB2B && (
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-gray-500">Office Phone:</p>
                        <p>{currentLead.officePhone || '-'}</p>
                      </div>
                    )}
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-gray-500">Pipeline:</p>
                        <p>{localCampaignName || 'Demo Campaign'}</p>
                      </div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500">Stage:</p>
                      <p>
                        <span className="bg-[#FFC107] px-2 py-0.5 rounded text-xs">
                          Demo Lead
                        </span>
                      </p>
                    </div>
                    {/* Platform Display */}
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500">Platform:</p>
                      {currentLead.platform && (currentLead.platform === 'fb' || currentLead.platform === 'ig') ? (
                        <div className="flex items-center gap-2">
                          <img
                            src={getPlatformIcon(lead.platform)}
                            alt={getPlatformLabel(lead.platform)}
                            className="w-4 h-4 rounded"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-500 text-white">
                            {getPlatformLabel(lead.platform)}
                          </span>
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-400 text-white">
                          Manual
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-500">Status:</p>
                      <p>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            getStatusColor(lead.status)
                          }`}
                        >
                          {mapStatusToGerman(lead.status)}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Additional Data Section */}
                {lead.answerOptions && Object.keys(lead.answerOptions).length > 0 && (
                  <div className="bg-gray-50 p-4 rounded mb-4">
                    <h3 className="font-bold mb-4">Additional Information</h3>
                    <div className="grid grid-cols-1 gap-2">
                      {Object.entries(lead.answerOptions).map(([key, value]) => (
                        <div key={key} className="flex items-start gap-2">
                          <p className="text-sm text-gray-500 min-w-0 flex-shrink-0">
                            {formatFieldName(key)}:
                          </p>
                          <p className="text-sm break-words">
                            {formatFieldValue(value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="font-bold mb-4">Vergangene Aktivitäten</h3>
                  {loadingActivities ? (
                    <p className="text-gray-500">Lade Aktivitäten...</p>
                  ) : (
                    <div className="relative pb-12">
                      <div className="absolute h-full left-6 top-0 border-l-2 border-blue-300"></div>
                      
                      {/* Real Activities from Backend */}
                      {activities.length > 0 ? (
                        activities.map((activity, index) => (
                          <div key={activity.id || index} className="relative mb-6">
                            <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-blue-500 border-4 border-white"></div>
                            <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                              <div className="flex items-center mb-2">
                                <p className="font-bold mr-2">Erreicht:</p>
                                <span className={`px-2 py-0.5 rounded text-xs ${
                                  activity.reached === 'Yes' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                                }`}>
                                  {activity.reached}
                                </span>
                                <p className="ml-auto">Typ: {activity.activity_type}</p>
                              </div>
                              <p>Datum: {new Date(activity.date).toLocaleDateString('de-DE')} - {activity.time} Uhr</p>
                              {activity.phone && <p>Telefonisch: {activity.phone}</p>}
                              <p className="mt-2 text-gray-700">{activity.description}</p>
                              <p className="text-xs text-gray-500 mt-2">
                                Erstellt bei: {new Date(activity.created_at).toLocaleString('de-DE')}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : null}
                      
                      {/* Demo Activity 1 - Phone Call */}
                      <div className="relative mb-6">
                        <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-blue-500 border-4 border-white"></div>
                        <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                          <div className="flex items-center mb-2">
                            <p className="font-bold mr-2">Erreicht:</p>
                            <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs">Yes</span>
                            <p className="ml-auto">Typ: By Telefonisch</p>
                          </div>
                          <p>Datum: {new Date(lead.createdAt).toLocaleDateString('de-DE')} - 14:30 Uhr</p>
                          <p>Telefonisch: {lead.mobilePhone}</p>
                          <p>Aktualisierung des Deal-Status auf: Interested in product demo</p>
                          <p>Erstellt bei: 14:30 Uhr</p>
                        </div>
                      </div>

                      {/* Demo Activity 2 - Registration */}
                      <div className="relative mb-6">
                        <div className="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-green-500 border-4 border-white"></div>
                        <div className="ml-12 bg-gray-50 p-4 rounded shadow-sm">
                          <div className="flex items-center mb-2">
                            <p className="font-bold mr-2">Lead Registration</p>
                            <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs">System</span>
                          </div>
                          <p className="text-sm text-gray-600">
                            Anfrage wurde erstellt: {new Date(lead.createdAt).toLocaleString('de-DE', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            }).replace(',', ' -') + ' Uhr'}
                          </p>
                          <p className="text-xs text-gray-500 mt-2">
                            Lead wurde erfolgreich im System registriert
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Demo Note Banner */}
        <div className="bg-blue-50 border-t border-blue-200 p-3">
          <p className="text-sm text-blue-800 text-center">
            <strong>Demo Mode:</strong> This is a preview with dummy data for demonstration
            purposes. Actions are disabled.
          </p>
        </div>
      </div>

      {/* Appointment Modal */}
      {showAppointment && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center overflow-y-auto justify-center z-[60]"
          onClick={() => setShowAppointment(false)}
        >
          <div
            className="bg-white rounded-lg shadow max-w-4xl w-full m-4 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 bg-white">
              <div className="flex justify-between items-center border-b border-gray-600 pb-4 mb-6">
                <h2 className="text-xl font-semibold">Create a consultation</h2>
                <button
                  className="text-gray-500 bg-transparent border-none p-0 hover:text-gray-700"
                  onClick={() => setShowAppointment(false)}
                >
                  <X size={24} />
                </button>
              </div>

              <div className="mb-6">
                <h3 className="text-md mb-4 font-bold">Make a new appointment</h3>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <button
                    className={`flex items-center duration-0 text-base font-bold justify-center p-4 rounded-lg ${
                      appointmentType === 'Telefonisch'
                        ? 'bg-[#ADD8E6] text-[#32325D] border-2 border-black'
                        : 'bg-[#ADD8E6] text-[#32325D] border-none'
                    }`}
                    onClick={() => setAppointmentType('Telefonisch')}
                  >
                    <Phone className="mr-2" size={20} />
                    <span>Telefon-Termin</span>
                  </button>

                  <button
                    className={`flex items-center duration-0 text-base font-bold justify-center p-4 rounded-lg ${
                      appointmentType === 'Video-Call'
                        ? 'bg-[#ADD8E6] text-[#32325D] border-2 border-black'
                        : 'bg-[#ADD8E6] text-[#32325D] border-none'
                    }`}
                    onClick={() => setAppointmentType('Video-Call')}
                  >
                    <Video className="mr-2" size={20} />
                    <span>Videocall</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-sm mb-1">Kontakt - E-Mail</label>
                    <input
                      type="email"
                      className="w-full p-2 border rounded"
                      value={lead.email}
                      readOnly
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Datum auswählen</label>
                    <input
                      type="date"
                      className="w-full p-2 border rounded"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm mb-1">Begin:</label>
                    <div className="relative">
                      <input
                        type="text"
                        className="w-full p-2 border rounded"
                        value={startTime}
                        readOnly
                      />
                      <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm mb-1">End:</label>
                    <div className="relative">
                      <input
                        type="text"
                        className="w-full p-2 border rounded"
                        value={endTime}
                        readOnly
                      />
                      <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </span>
                    </div>
                  </div>
                </div>

                {appointmentType === 'Video-Call' && (
                  <div className="flex gap-2 mb-4 overflow-x-auto items-center justify-center w-full">
                    {[30, 45, 60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        className={`px-2 py-1 duration-0 text-xs rounded whitespace-nowrap ${
                          duration === mins
                            ? 'bg-[#494B4C] text-white'
                            : 'bg-[#494B4C] text-white'
                        }`}
                        onClick={() => setDuration(mins)}
                      >
                        {mins} Min
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-6 gap-2 mb-6">
                  {timeSlots.map((row, rowIndex) => (
                    <React.Fragment key={rowIndex}>
                      {row.map((time, colIndex) => (
                        <button
                          key={`${rowIndex}-${colIndex}`}
                          className={`p-2 text-sm duration-0 rounded ${
                            selectedTimeSlot === time
                              ? 'bg-[#309DE9] text-white'
                              : 'bg-[#309DE9] hover:text-black'
                          }`}
                          onClick={() => handleTimeSlotSelect(time)}
                        >
                          {time}
                        </button>
                      ))}
                    </React.Fragment>
                  ))}
                </div>

                <div className="space-y-4 w-full">
                  <div className="flex items-center gap-4 w-full">
                    <div className="w-full">
                      <label className="block text-sm mb-1">Ereignisname</label>
                      <input
                        type="text"
                        className="w-full p-2 border rounded"
                        value={fullName}
                        readOnly
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Betreff</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded"
                      value={`${fullName} - Deal`}
                      readOnly
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1">Ereignisbeschreibung</label>
                    <textarea
                      className="w-full p-2 border rounded h-32 resize-none"
                      placeholder="Enter description..."
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-4">
                <button
                  className="px-4 py-2 text-gray-600 rounded hover:bg-gray-100"
                  onClick={() => setShowAppointment(false)}
                >
                  Schließen
                </button>
                <button
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  onClick={() => {
                    alert('Demo Mode: Appointment booking is disabled');
                    setShowAppointment(false);
                  }}
                >
                  Termin buchen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Invite Lead Popup */}
      <DemoInviteLead
        isOpen={isInvitePopupOpen}
        onClose={() => setIsInvitePopupOpen(false)}
        leadEmail={lead.email}
        leadId={lead.id}
      />
    </div>
  );
};

export default DemoLeadModal;
