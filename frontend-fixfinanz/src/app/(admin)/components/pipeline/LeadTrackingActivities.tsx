import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/redux/store';
import { fetchLeadTrackingsByUserId } from '@/redux/slices/leadTrackingSlice';
import { fetchAppointmentById } from '@/redux/slices/appointmentsSlice';
import { Button } from '@/components/ui/button';

interface LeadTrackingActivitiesProps {
  userId: string;
  contactCreatedAt?: string;
  onEditAppointment?: (appointmentId: string) => void;
  onDeleteAppointment?: (appointmentId: string) => void;
}

const LeadTrackingActivities: React.FC<LeadTrackingActivitiesProps> = ({
  userId,
  contactCreatedAt,
  onEditAppointment,
  onDeleteAppointment,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { leadTrackings, isLoading } = useSelector((state: RootState) => state.leadTracking);
  const allAppointments = useSelector((state: RootState) => state.appointments.allAppointments);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [appointmentLookup, setAppointmentLookup] = useState<Record<string, any>>({});

  const appointmentsById = useMemo(() => {
    const map = new Map<string, (typeof allAppointments)[number]>();
    (allAppointments || []).forEach((appointment) => {
      if (appointment?.id) {
        map.set(String(appointment.id), appointment);
      }
    });
    Object.keys(appointmentLookup).forEach((appointmentId) => {
      const appointment = appointmentLookup[appointmentId];
      if (appointment?.id) {
        map.set(String(appointment.id), appointment);
      }
    });
    return map;
  }, [allAppointments, appointmentLookup]);

  const extractTextContent = (html: string) => {
    if (!html) return '';
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };
  const normalizeTimelineDotMarkup = (activityHtml: string) => {
    if (!activityHtml) return '';

    try {
      if (typeof window !== 'undefined' && typeof window.DOMParser !== 'undefined') {
        const parser = new window.DOMParser();
        const parsed = parser.parseFromString(`<div id="timeline-root">${activityHtml}</div>`, 'text/html');
        const root = parsed.getElementById('timeline-root');
        if (!root) return activityHtml;

        root.querySelectorAll('div').forEach((element) => {
          const className = element.className || '';
          const isTimelineDot =
            className.includes('absolute') &&
            className.includes('left-4') &&
            className.includes('rounded-full');

          if (isTimelineDot) {
            element.className =
              'absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]';
          }
        });

        return root.innerHTML;
      }

      return activityHtml.replace(
        /class="([^"]*absolute[^"]*left-4[^"]*rounded-full[^"]*)"/g,
        'class="absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]"',
      );
    } catch (error) {
      console.error('Error while normalizing timeline dot markup:', error);
      return activityHtml;
    }
  };


  const getPlatformFromLink = (linkValue?: string | null) => {
    const normalizedLink = String(linkValue || '').trim().toLowerCase();
    if (!normalizedLink) return '';

    if (normalizedLink.includes('zoom.us') || normalizedLink.includes('zoom.')) return 'Zoom';
    if (
      normalizedLink.includes('meet.google.') ||
      normalizedLink.includes('google.com/meet') ||
      normalizedLink.includes('g.co/meet')
    ) {
      return 'Google Meet';
    }
    if (
      normalizedLink.includes('teams.microsoft.') ||
      normalizedLink.includes('teams.live.') ||
      normalizedLink.includes('teams.') ||
      normalizedLink.includes('microsoft.com/teams')
    ) {
      return 'Microsoft Teams';
    }

    return '';
  };

  const resolveLocationLabelFromAppointment = (appointmentId?: string) => {
    if (!appointmentId) return '';

    const appointment = appointmentsById.get(String(appointmentId));
    if (!appointment) return '';

    const sourceCandidates = [
      String(appointment.source || '').trim(),
      String(appointment.meetings?.source || '').trim(),
    ].filter(Boolean);
    const sourceLabel =
      sourceCandidates.find((source) => {
        const normalized = source.toLowerCase();
        return !normalized.includes('online') && !normalized.includes('video');
      }) || sourceCandidates[0] || '';
    const normalizedSource = sourceLabel.toLowerCase();
    const appointmentLink =
      appointment.link || appointment.meeting_link || appointment.meetings?.link || '';
    const normalizedTitle = String(
      appointment.meetings?.title || appointment.title || '',
    ).toLowerCase();
    const hasOfficeSource = sourceCandidates.some((source) =>
      source.toLowerCase().includes('office'),
    );
    const hasPhoneSource = sourceCandidates.some((source) => {
      const normalized = source.toLowerCase();
      return normalized.includes('phone') || normalized.includes('telefon');
    });

    if (hasOfficeSource || normalizedSource.includes('office')) {
      return 'Vor Ort';
    }
    if (hasPhoneSource || normalizedSource.includes('phone') || normalizedSource.includes('telefon')) {
      return 'Telefon';
    }
    if (normalizedSource.includes('google') && normalizedSource.includes('meet')) {
      return 'Google Meet';
    }
    if (normalizedSource.includes('zoom')) {
      return 'Zoom';
    }
    if (normalizedSource.includes('teams')) {
      return 'Microsoft Teams';
    }
    if (
      sourceLabel &&
      !normalizedSource.includes('online') &&
      !normalizedSource.includes('video')
    ) {
      return sourceLabel;
    }

    const platformFromLink = getPlatformFromLink(appointmentLink);
    if (platformFromLink) {
      return platformFromLink;
    }
    if (normalizedTitle.includes('google') && normalizedTitle.includes('meet')) {
      return 'Google Meet';
    }
    if (normalizedTitle.includes('zoom')) {
      return 'Zoom';
    }
    if (normalizedTitle.includes('teams')) {
      return 'Microsoft Teams';
    }
    if (appointment.city || appointment.meetings?.city) {
      return 'Vor Ort';
    }
    if (appointmentLink) {
      return 'Online';
    }
    if (sourceLabel) {
      return sourceLabel;
    }

    return '';
  };

  const getActivityLocationLabel = (locationLabel?: string, appointmentId?: string) => {
    const resolvedFromAppointment = resolveLocationLabelFromAppointment(appointmentId);
    const baseLabel = resolvedFromAppointment || locationLabel || 'Unbekannt';
    const normalizedLabel = String(baseLabel).toLowerCase();

    if (normalizedLabel.includes('office') || normalizedLabel.includes('vor ort')) {
      return 'Vor Ort';
    }
    if (normalizedLabel.includes('phone') || normalizedLabel.includes('telefon')) {
      return 'Telefon';
    }
    if (normalizedLabel.includes('google') && normalizedLabel.includes('meet')) {
      return 'Google Meet';
    }
    if (normalizedLabel.includes('zoom')) {
      return 'Zoom';
    }
    if (normalizedLabel.includes('teams')) {
      return 'Microsoft Teams';
    }
    if (
      appointmentId &&
      baseLabel &&
      baseLabel !== 'Unbekannt' &&
      !normalizedLabel.includes('online') &&
      !normalizedLabel.includes('video')
    ) {
      return 'Vor Ort';
    }

    return baseLabel;
  };

  const getActivityLocationBadgeClass = (locationLabel?: string) => {
    const normalizedLabel = String(locationLabel || '').toLowerCase();

    if (normalizedLabel.includes('google meet')) {
      return 'bg-[#002d51]/10 text-[#002d51] border border-[#002d51]/20';
    }
    if (normalizedLabel.includes('zoom')) {
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    }
    if (normalizedLabel.includes('microsoft teams') || normalizedLabel.includes('teams')) {
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
    }
    if (normalizedLabel.includes('office') || normalizedLabel.includes('vor ort')) {
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    }
    if (normalizedLabel.includes('phone') || normalizedLabel.includes('telefon')) {
      return 'bg-gray-50 text-gray-700 border border-gray-200';
    }

    return 'bg-gray-50 text-gray-700 border border-gray-200';
  };

  const normalizeTimeLabel = (timeValue?: string) => {
    if (!timeValue) return '';
    const [hours = '00', minutes = '00'] = String(timeValue).split(':');
    return `${hours}:${minutes}`;
  };

  const formatDateTimeLabel = (
    dateValue?: string,
    startTime?: string,
    endTime?: string,
    fallbackValue?: string,
  ) => {
    const startLabel = normalizeTimeLabel(startTime);
    const endLabel = normalizeTimeLabel(endTime);

    if (dateValue) {
      const parsedDate = new Date(dateValue);
      const hasValidDate = !Number.isNaN(parsedDate.getTime());

      if (hasValidDate) {
        const dateLabel = parsedDate.toLocaleDateString('de-DE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });

        if (startLabel && endLabel) {
          return `${dateLabel} - ${startLabel} Uhr - ${endLabel} Uhr`;
        }
        if (startLabel) {
          return `${dateLabel} - ${startLabel} Uhr`;
        }
        return dateLabel;
      }
    }

    if (fallbackValue) return fallbackValue;
    if (dateValue) return dateValue;
    return 'Datum nicht verfügbar';
  };

  const parseAppointmentActivity = (activityHtml: string) => {
    if (!activityHtml) return null;

    try {
      let appointmentId = '';
      let title = '';
      let customerName = '';
      let locationLabel = '';
      let appointmentDate = '';
      let startTime = '';
      let endTime = '';
      let fallbackDateTime = '';

      if (typeof window !== 'undefined' && typeof window.DOMParser !== 'undefined') {
        const parser = new window.DOMParser();
        const parsed = parser.parseFromString(activityHtml, 'text/html');
        const root = parsed.querySelector('[data-activity-type="appointment-booked"], [data-appointment-id]') as HTMLElement | null;

        if (root) {
          appointmentId = root.dataset.appointmentId || '';
          title = root.dataset.appointmentTitle || '';
          customerName = root.dataset.customerName || '';
          locationLabel = root.dataset.locationLabel || '';
          appointmentDate = root.dataset.appointmentDate || '';
          startTime = root.dataset.startTime || '';
          endTime = root.dataset.endTime || '';
          fallbackDateTime = root.dataset.dateTimeLabel || '';
        }
      }

      const plainText = extractTextContent(activityHtml);
      if (!appointmentId) {
        const idMatch = plainText.match(/Appointment ID:\s*([a-zA-Z0-9-]+)/i);
        appointmentId = idMatch?.[1]?.trim() || '';
      }
      if (!appointmentId) return null;

      if (!title) {
        const titleMatch =
          plainText.match(/Meeting title:\s*([^<\n]+)/i) ||
          plainText.match(/Termin \"([^\"]+)\"/i);
        title = titleMatch?.[1]?.trim() || 'Termin';
      }

      if (!customerName) {
        const customerMatch =
          plainText.match(/Guest:\s*([^<\n]+)/i) ||
          plainText.match(/Kunde:\s*([^·<\n]+)/i);
        customerName = customerMatch?.[1]?.trim() || 'Kunde';
      }

      if (!locationLabel) {
        const locationMatch = plainText.match(/Location:\s*([^<\n]+)/i);
        locationLabel = locationMatch?.[1]?.trim() || 'Unbekannt';
      }

      if (!appointmentDate) {
        const dateMatch = plainText.match(/Date:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
        appointmentDate = dateMatch?.[1]?.trim() || '';
      }

      if (!startTime || !endTime) {
        const timeRangeMatch = plainText.match(
          /Date:\s*[^\n]*?([0-9]{2}:[0-9]{2})(?::[0-9]{2})?\s*-\s*([0-9]{2}:[0-9]{2})(?::[0-9]{2})?/i
        );
        if (!startTime) {
          startTime = timeRangeMatch?.[1]?.trim() || '';
        }
        if (!endTime) {
          endTime = timeRangeMatch?.[2]?.trim() || '';
        }
      }

      if (!startTime) {
        const timeMatch =
          plainText.match(/Date:\s*[0-9]{4}-[0-9]{2}-[0-9]{2}\s*-\s*([0-9]{2}:[0-9]{2}(?::[0-9]{2})?)/i) ||
          plainText.match(/Zeit:\s*([0-9]{2}:[0-9]{2})/i);
        startTime = timeMatch?.[1]?.trim() || '';
      }

      const dateTimeLabel =
        formatDateTimeLabel(appointmentDate, startTime, endTime, fallbackDateTime);

      return {
        appointmentId,
        title: title || 'Termin',
        customerName: customerName || 'Kunde',
        locationLabel: locationLabel || 'Unbekannt',
        dateTimeLabel,
      };
    } catch (error) {
      console.error('Error while parsing appointment activity:', error);
      return null;
    }
  };

  // Fetch lead tracking activities
  const fetchActivities = React.useCallback(() => {
    if (userId) {
      dispatch(fetchLeadTrackingsByUserId(userId));
    }
  }, [dispatch, userId]);

  // Initial fetch and setup polling for real-time updates
  useEffect(() => {
    // Initial fetch
    fetchActivities();

    // Set up polling every 5 seconds to check for new SendGrid delivery status updates
    pollingIntervalRef.current = setInterval(() => {
      fetchActivities();
    }, 5000);

    // Cleanup: clear interval when component unmounts or userId changes
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [fetchActivities]);

  // Mark initial load as complete once data is loaded
  useEffect(() => {
    if (!isLoading && leadTrackings.length >= 0) {
      setIsInitialLoad(false);
    }
  }, [isLoading, leadTrackings]);

  const userActivities = useMemo(
    () =>
      leadTrackings.filter(
        (activity) => activity.user_id === userId || activity.userId === userId,
      ),
    [leadTrackings, userId],
  );

  useEffect(() => {
    const missingAppointmentIds = new Set<string>();

    userActivities.forEach((tracking) => {
      const appointmentActivity = parseAppointmentActivity(tracking.activity);
      if (!appointmentActivity?.appointmentId) return;
      if (appointmentLookup[appointmentActivity.appointmentId]) return;
      missingAppointmentIds.add(appointmentActivity.appointmentId);
    });

    if (missingAppointmentIds.size === 0) return;

    missingAppointmentIds.forEach((appointmentId) => {
      dispatch(fetchAppointmentById(appointmentId))
        .unwrap()
        .then((appointment: any) => {
          if (!appointment?.id) return;
          setAppointmentLookup((prev) => {
            const key = String(appointment.id);
            if (prev[key]) return prev;
            return { ...prev, [key]: appointment };
          });
        })
        .catch(() => null);
    });
  }, [dispatch, userActivities, appointmentLookup]);

  // Function to format date consistently to German format
  const formatDate = (dateString: string) => {
    try {
      if (!dateString) return '';

      const date = new Date(dateString);

      // Check if date is valid
      if (isNaN(date.getTime())) {
        return dateString; // Return original string if invalid
      }

      // Format: DD.MM.YYYY - HH:MM Uhr
      const day = date.getDate().toString().padStart(2, '0');
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const year = date.getFullYear();
      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');

      return `${day}.${month}.${year} - ${hours}:${minutes} Uhr`;
    } catch (error) {
      console.error('Date formatting error:', error);
      return dateString;
    }
  };

  // Only show loading on initial load, not during polling updates
  if (isLoading && isInitialLoad) {
    return (
      <div className="flex justify-center items-center py-4">
        <div className="text-gray-500">Loading activities...</div>
      </div>
    );
  }


  // Create registration activity
  const createRegistrationActivity = () => {
    if (!contactCreatedAt) return null;

    return (
      <div className="relative mb-6" key="registration-activity">
        <div className="absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]"></div>
        <div className="ml-12 rounded border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center mb-2">
            <p className="font-bold mr-2">Lead Registration</p>
            <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs">System</span>
          </div>
          <p className="text-sm font-medium text-slate-800">
            Anfrage wurde erstellt: {formatDate(contactCreatedAt)}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Lead wurde erfolgreich im System registriert
          </p>
        </div>
      </div>
    );
  };

  // Combine all activities
  const allActivities = [];

  // Add registration activity if we have creation date
  if (contactCreatedAt) {
    allActivities.push({
      id: 'registration',
      type: 'registration',
      created_at: contactCreatedAt,
      component: createRegistrationActivity()
    });
  }

  // Add actual lead tracking activities
  userActivities.forEach((tracking, index) => {
    const appointmentActivity = parseAppointmentActivity(tracking.activity);

    if (appointmentActivity) {
      allActivities.push({
        id: tracking.id || `activity-${index}`,
        type: 'appointment',
        created_at: tracking.created_at,
        component: (
          <div className="relative mb-6" key={tracking.id || `activity-${index}`}>
            <div className="absolute left-4 top-4 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#002d51]"></div>
            <div className="ml-12 rounded border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-base font-medium text-slate-900">
                    Termin - <span className="font-semibold">{appointmentActivity.customerName}</span>
                  </p>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-3 py-0.5 text-xs font-medium ${getActivityLocationBadgeClass(
                      getActivityLocationLabel(
                        appointmentActivity.locationLabel,
                        appointmentActivity.appointmentId,
                      ),
                    )}`}
                  >
                    {getActivityLocationLabel(
                      appointmentActivity.locationLabel,
                      appointmentActivity.appointmentId,
                    )}
                  </span>
                </div>
                <span className="shrink-0 rounded bg-green-600 px-2 py-0.5 text-xs text-white">
                  Appointment Booked ✓
                </span>
              </div>
              <p className="text-sm text-slate-600">{appointmentActivity.dateTimeLabel}</p>

              {(onEditAppointment || onDeleteAppointment) && (
                <div className="mt-3 flex items-center gap-2">
                  {onEditAppointment && (
                    <Button
                      type="button"
                      onClick={() => onEditAppointment(appointmentActivity.appointmentId)}
                      className="h-8 rounded-md bg-[#002d51] px-3 text-xs font-medium text-white hover:bg-[#003d61]"
                    >
                      Edit
                    </Button>
                  )}
                  {onDeleteAppointment && (
                    <Button
                      type="button"
                      onClick={() => onDeleteAppointment(appointmentActivity.appointmentId)}
                      className="h-8 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700"
                    >
                      Delete
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      });
      return;
    }
    allActivities.push({
      id: tracking.id || `activity-${index}`,
      type: 'tracking',
      created_at: tracking.created_at,
      component: (
        <div className="relative mb-6" key={tracking.id || `activity-${index}`}>
          <div
            dangerouslySetInnerHTML={{ __html: normalizeTimelineDotMarkup(tracking.activity) }}
          />
        </div>
      )
    });
  });

  // Sort activities by date (newest first)
  allActivities.sort((a, b) => {
    const dateA = new Date(a.created_at);
    const dateB = new Date(b.created_at);
    return dateB.getTime() - dateA.getTime();
  });

  return (
    <div className="relative">
      {allActivities.length > 0 ? (
        <>
          <div className="pointer-events-none absolute left-4 top-4 bottom-4 w-px -translate-x-1/2 bg-blue-300"></div>
          <div className="space-y-4">
            {allActivities.map(activity => activity.component)}
          </div>
        </>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <p>Keine Aktivitäten verfügbar</p>
        </div>
      )}
    </div>
  );
};

export default LeadTrackingActivities;