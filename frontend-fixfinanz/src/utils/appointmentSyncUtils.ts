/**
 * Appointment Google Calendar Sync Utilities
 * Handles sync status tracking, retry logic, and notifications
 */

export type SyncStatus = 'pending' | 'synced' | 'failed' | 'retrying' | 'idle';

export interface SyncStatusTracker {
  appointmentId: string;
  status: SyncStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryTime?: Date;
  errorMessage?: string;
  lastUpdated: Date;
}

export interface GoogleCalendarSyncResponse {
  success: boolean;
  appointment: {
    id: string;
    advisor_id: string;
    date: string;
    start_time: string;
    end_time: string;
    status: string;
    created_at: string;
    is_new_user?: boolean;
  };
  google_calendar_event?: {
    event_id: string;
    title: string;
    start: string;
    end: string;
    calendar_id: string;
    status: string;
  };
  sync_status?: string;
  sync_error?: string;
  retry_scheduled?: {
    attempt: number;
    next_retry: string;
    max_retries: number;
  };
}

/**
 * Calculate backoff time for retry attempts
 * Exponential backoff: 1 min, 5 min, 30 min
 */
export function calculateBackoffTime(attempt: number): number {
  const backoffMs = [60000, 300000, 1800000]; // 1min, 5min, 30min
  return backoffMs[Math.min(attempt - 1, backoffMs.length - 1)];
}

/**
 * Calculate next retry time based on attempt number
 */
export function getNextRetryTime(attempt: number): Date {
  const now = new Date();
  const backoffMs = calculateBackoffTime(attempt);
  return new Date(now.getTime() + backoffMs);
}

/**
 * Parse sync response and create tracker
 */
export function createSyncTracker(
  appointmentId: string,
  response: GoogleCalendarSyncResponse
): SyncStatusTracker {
  const status: SyncStatus = response.success ? 'synced' : 'failed';
  const attempt = response.retry_scheduled?.attempt || 1;
  const maxAttempts = response.retry_scheduled?.max_retries || 3;
  
  return {
    appointmentId,
    status,
    attempts: attempt,
    maxAttempts,
    nextRetryTime: response.retry_scheduled ? new Date(response.retry_scheduled.next_retry) : undefined,
    errorMessage: response.sync_error,
    lastUpdated: new Date(),
  };
}

/**
 * Check if sync should be retried
 */
export function shouldRetry(tracker: SyncStatusTracker): boolean {
  return (
    tracker.status === 'failed' && 
    tracker.attempts < tracker.maxAttempts &&
    (!tracker.nextRetryTime || new Date() >= tracker.nextRetryTime)
  );
}

/**
 * Format sync status for user display
 */
export function formatSyncStatus(tracker: SyncStatusTracker): string {
  switch (tracker.status) {
    case 'synced':
      return '✅ Synced to Google Calendar';
    case 'failed':
      if (tracker.nextRetryTime) {
        const minutes = Math.ceil(
          (tracker.nextRetryTime.getTime() - new Date().getTime()) / 60000
        );
        return `⏳ Sync failed. Retrying in ${minutes} minute${minutes !== 1 ? 's' : ''}...`;
      }
      return '❌ Failed to sync to Google Calendar';
    case 'retrying':
      return `🔄 Retrying sync (${tracker.attempts}/${tracker.maxAttempts})...`;
    case 'pending':
      return '⌛ Syncing to Google Calendar...';
    default:
      return '';
  }
}

/**
 * Get status color for UI indicators
 */
export function getSyncStatusColor(status: SyncStatus): string {
  switch (status) {
    case 'synced':
      return '#10b981'; // green
    case 'failed':
    case 'retrying':
      return '#ef4444'; // red
    case 'pending':
      return '#f59e0b'; // amber
    default:
      return '#6b7280'; // gray
  }
}

/**
 * Store sync tracker in localStorage
 */
export function saveSyncTracker(tracker: SyncStatusTracker): void {
  try {
    const key = `sync_tracker_${tracker.appointmentId}`;
    localStorage.setItem(key, JSON.stringify(tracker));
  } catch (error) {
    console.error('Failed to save sync tracker:', error);
  }
}

/**
 * Retrieve sync tracker from localStorage
 */
export function getSyncTracker(appointmentId: string): SyncStatusTracker | null {
  try {
    const key = `sync_tracker_${appointmentId}`;
    const data = localStorage.getItem(key);
    if (!data) return null;
    
    const tracker = JSON.parse(data);
    if (tracker.nextRetryTime) {
      tracker.nextRetryTime = new Date(tracker.nextRetryTime);
    }
    tracker.lastUpdated = new Date(tracker.lastUpdated);
    return tracker;
  } catch (error) {
    console.error('Failed to retrieve sync tracker:', error);
    return null;
  }
}

/**
 * Clear sync tracker from localStorage
 */
export function clearSyncTracker(appointmentId: string): void {
  try {
    const key = `sync_tracker_${appointmentId}`;
    localStorage.removeItem(key);
  } catch (error) {
    console.error('Failed to clear sync tracker:', error);
  }
}

/**
 * Update sync tracker status
 */
export function updateSyncTracker(
  tracker: SyncStatusTracker,
  status: SyncStatus,
  errorMessage?: string
): SyncStatusTracker {
  const updated: SyncStatusTracker = {
    ...tracker,
    status,
    errorMessage,
    lastUpdated: new Date(),
  };

  if (status === 'failed' && tracker.attempts < tracker.maxAttempts) {
    updated.attempts = tracker.attempts + 1;
    updated.nextRetryTime = getNextRetryTime(updated.attempts);
  }

  saveSyncTracker(updated);
  return updated;
}

/**
 * Retry appointment sync via API
 * Call this from a background job or user action
 */
export async function retryAppointmentSync(
  appointmentId: string,
  apiEndpoint: string,
  accessToken?: string
): Promise<GoogleCalendarSyncResponse> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${apiEndpoint}/appointments/${appointmentId}/sync-google-calendar`, {
    method: 'POST',
    headers,
  });

  if (!response.ok) {
    throw new Error(`Sync retry failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Monitor sync status with polling
 * Watch for status changes and resolve when done
 */
export function watchSyncStatus(
  appointmentId: string,
  options: {
    initialDelay?: number;
    pollInterval?: number;
    maxWaitTime?: number;
    onStatusChange?: (tracker: SyncStatusTracker) => void;
  } = {}
): Promise<SyncStatusTracker> {
  const {
    initialDelay = 1000,
    pollInterval = 5000,
    maxWaitTime = 300000, // 5 minutes
    onStatusChange,
  } = options;

  return new Promise((resolve, reject) => {
    let startTime = Date.now();
    let intervalId: NodeJS.Timeout;

    const checkStatus = () => {
      const tracker = getSyncTracker(appointmentId);

      if (!tracker) {
        return; // Still waiting for initial response
      }

      if (onStatusChange) {
        onStatusChange(tracker);
      }

      // Resolve when synced or final failure
      if (tracker.status === 'synced') {
        clearInterval(intervalId);
        clearSyncTracker(appointmentId);
        resolve(tracker);
      } else if (tracker.status === 'failed' && tracker.attempts >= tracker.maxAttempts) {
        clearInterval(intervalId);
        reject(new Error(`Max sync attempts (${tracker.maxAttempts}) exceeded: ${tracker.errorMessage}`));
      } else if (Date.now() - startTime > maxWaitTime) {
        clearInterval(intervalId);
        reject(new Error('Sync monitoring timeout exceeded'));
      }
    };

    // Start polling after initial delay
    setTimeout(() => {
      checkStatus(); // Check immediately
      intervalId = setInterval(checkStatus, pollInterval);
    }, initialDelay);
  });
}
