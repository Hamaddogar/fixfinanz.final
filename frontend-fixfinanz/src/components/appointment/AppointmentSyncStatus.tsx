/**
 * Appointment Sync Status Display Component
 * Shows user the status of Google Calendar sync after booking
 */

import React, { useEffect, useState } from 'react';
import { SyncStatusTracker, getSyncTracker, watchSyncStatus, formatSyncStatus, getSyncStatusColor } from '@/utils/appointmentSyncUtils';

interface AppointmentSyncStatusProps {
  appointmentId: string;
  onSyncComplete?: (tracker: SyncStatusTracker) => void;
  onSyncFailed?: (error: Error) => void;
  autoMonitor?: boolean; // Enable automatic status monitoring
}

export const AppointmentSyncStatus: React.FC<AppointmentSyncStatusProps> = ({
  appointmentId,
  onSyncComplete,
  onSyncFailed,
  autoMonitor = true,
}) => {
  const [tracker, setTracker] = useState<SyncStatusTracker | null>(null);
  const [isMonitoring, setIsMonitoring] = useState(false);

  useEffect(() => {
    if (!autoMonitor) return;

    const startMonitoring = async () => {
      try {
        setIsMonitoring(true);
        const finalTracker = await watchSyncStatus(appointmentId, {
          onStatusChange: setTracker,
        });
        onSyncComplete?.(finalTracker);
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown sync error');
        onSyncFailed?.(err);
      } finally {
        setIsMonitoring(false);
      }
    };

    // Get initial status
    const initial = getSyncTracker(appointmentId);
    if (initial) {
      setTracker(initial);
      // Only start monitoring if not already synced or failed with max retries
      if (initial.status !== 'synced' && !(initial.status === 'failed' && initial.attempts >= initial.maxAttempts)) {
        startMonitoring();
      }
    }
  }, [appointmentId, autoMonitor, onSyncComplete, onSyncFailed]);

  if (!tracker) {
    return null;
  }

  const statusColor = getSyncStatusColor(tracker.status);
  const statusMessage = formatSyncStatus(tracker);
  const isSynced = tracker.status === 'synced';
  const isFailed = tracker.status === 'failed' && tracker.attempts >= tracker.maxAttempts;

  return (
    <div
      className={`mt-6 p-4 rounded-lg border-l-4 ${
        isSynced
          ? 'bg-green-50 border-green-500'
          : isFailed
          ? 'bg-red-50 border-red-500'
          : 'bg-blue-50 border-blue-500'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white text-sm font-semibold`}
          style={{ backgroundColor: statusColor }}
        >
          {tracker.status === 'synced' ? '✓' : tracker.status === 'failed' ? '✕' : '…'}
        </div>
        <div className="flex-1">
          <p className={`font-medium ${
            isSynced ? 'text-green-900' : isFailed ? 'text-red-900' : 'text-blue-900'
          }`}>
            {statusMessage}
          </p>
          {tracker.errorMessage && (
            <p className={`text-sm mt-1 ${
              isFailed ? 'text-red-700' : 'text-red-600'
            }`}>
              {tracker.errorMessage}
            </p>
          )}
          {tracker.status === 'retrying' && (
            <p className="text-sm mt-1 text-blue-700">
              Attempt {tracker.attempts} of {tracker.maxAttempts}
            </p>
          )}
        </div>
      </div>

      {isSynced && (
        <div className="mt-3 text-sm text-green-800">
          <p>✓ A calendar invite has been sent to your email</p>
          <p className="mt-1">✓ The appointment is now visible in the advisor's Google Calendar</p>
        </div>
      )}

      {isFailed && (
        <div className="mt-3">
          <p className="text-sm text-red-800 mb-2">
            The appointment was created, but we couldn't sync it to Google Calendar automatically.
          </p>
          <button
            className="text-sm px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            onClick={() => {
              // This would trigger a manual retry via API
              console.log('Manual retry requested for appointment:', appointmentId);
              // Call your retry endpoint here
            }}
          >
            Retry Sync
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Sync Status Badge (compact version for lists)
 */
interface AppointmentSyncBadgeProps {
  appointmentId: string;
  className?: string;
}

export const AppointmentSyncBadge: React.FC<AppointmentSyncBadgeProps> = ({
  appointmentId,
  className = '',
}) => {
  const [tracker, setTracker] = useState<SyncStatusTracker | null>(null);

  useEffect(() => {
    const tracker = getSyncTracker(appointmentId);
    setTracker(tracker);

    // Poll periodically if not synced
    if (tracker && tracker.status !== 'synced') {
      const interval = setInterval(() => {
        const updated = getSyncTracker(appointmentId);
        setTracker(updated);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [appointmentId]);

  if (!tracker) {
    return null;
  }

  const statusColor = getSyncStatusColor(tracker.status);
  const statusEmoji = {
    synced: '✓',
    failed: '✕',
    retrying: '↻',
    pending: '⌛',
    idle: '',
  }[tracker.status];

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${className}`}
      style={{
        backgroundColor: `${statusColor}20`,
        color: statusColor,
        border: `1px solid ${statusColor}40`,
      }}
    >
      <span>{statusEmoji}</span>
      <span>{formatSyncStatus(tracker)}</span>
    </span>
  );
};
