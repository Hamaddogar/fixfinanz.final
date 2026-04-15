"use client";
import { useEffect, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import { createPortal } from "react-dom";
import { useDispatch } from "react-redux";
import { AppDispatch} from "@/redux/store";
import { updateInvitationStatus, sendInvitationToLead, updateCustomerProfile } from "@/redux/slices/customersSlice";
import { createLeadTracking } from "@/redux/slices/leadTrackingSlice";
import { toast } from "react-toastify";

// Global singleton to track ongoing API calls
class ApiCallTracker {
  private static instance: ApiCallTracker;
  private ongoingCalls = new Set<string>();

  static getInstance(): ApiCallTracker {
    if (!ApiCallTracker.instance) {
      ApiCallTracker.instance = new ApiCallTracker();
    }
    return ApiCallTracker.instance;
  }

  isCallInProgress(key: string): boolean {
    return this.ongoingCalls.has(key);
  }

  startCall(key: string): void {
    this.ongoingCalls.add(key);
  }

  endCall(key: string): void {
    this.ongoingCalls.delete(key);
  }
}

interface InvitePopupProps {
  isOpen: boolean;
  onClose: () => void;
  email?: string;
  /**
   * Legacy customer identifier (historically used for /customers/:id APIs).
   *
   * For invitations we no longer rely on this value – the backend
   * sendInvitationToLead endpoint can resolve both customers.id and users.id,
   * and we always prefer the real lead user id (leadUserId) when sending the
   * invite.
   */
  userId?: string;
  /**
   * Underlying lead user identifier (public.users.id). This is now the primary
   * identifier used for invitations. The backend transparently resolves this to
   * the correct customers row (creating it on the fly if needed) before sending
   * the email.
   */
  leadUserId?: string;
  instanceId?: string; // Add unique instance identifier
}

const InvitePopup: React.FC<InvitePopupProps> = ({ 
  isOpen, 
  onClose, 
  email, 
  userId,
  leadUserId,
  instanceId = 'default'
}) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const dispatch = useDispatch<AppDispatch>();
  const [isInviting, setIsInviting] = useState(false);
  const [isContractServiceEnabled, setIsContractServiceEnabled] = useState(true);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [lastToggleTime, setLastToggleTime] = useState(0);

  // Handle contract service toggle
  const handleToggleContractService = async () => {
    if (!userId) {
      toast.error("User ID is required to update invitation status");
      return;
    }

    const tracker = ApiCallTracker.getInstance();
    const callKey = `updateInvitationStatus-${userId}`;

    // Prevent multiple simultaneous calls globally
    if (isTogglingStatus || tracker.isCallInProgress(callKey)) {
      console.log("API call already in progress, skipping...");
      return;
    }

    // Prevent rapid successive calls (debounce)
    const now = Date.now();
    if (now - lastToggleTime < 1000) { // 1 second debounce
      return;
    }
    setLastToggleTime(now);

    // Dismiss any existing toasts before making new request
    toast.dismiss(`contract-service-${instanceId}-${userId}-error`);
    toast.dismiss(`contract-service-${instanceId}-${userId}-success`);

    setIsTogglingStatus(true);
    tracker.startCall(callKey);

    try {
      const newStatus = isContractServiceEnabled ? "inactive" : "active";
      
      const result = await dispatch(updateInvitationStatus({
        id: userId,
        status: newStatus
      }));

      if (updateInvitationStatus.fulfilled.match(result)) {
        setIsContractServiceEnabled(!isContractServiceEnabled);
        toast.success(`Contract service ${newStatus === "active" ? "enabled" : "disabled"} successfully!`, {
          toastId: `contract-service-${instanceId}-${userId}-success`
        });
      } else if (updateInvitationStatus.rejected.match(result)) {
        toast.error(result.payload as string || "Failed to update invitation status", {
          toastId: `contract-service-${instanceId}-${userId}-error`
        });
      }
    } catch (error) {
      toast.error("An error occurred while updating invitation status", {
        toastId: `contract-service-${instanceId}-${userId}-error`
      });
      console.error("Toggle error:", error);
    } finally {
      setIsTogglingStatus(false);
      tracker.endCall(callKey);
    }
  };

  // Handle invite user with a single backend call and strict toast de-duplication
  const handleInvite = async () => {
    // Prevent double-clicks / parallel calls from this instance
    if (isInviting) return;

    const tracker = ApiCallTracker.getInstance();
    const inviteKey = `sendInvitation-${instanceId}-${userId || leadUserId || 'unknown'}`;
    if (tracker.isCallInProgress(inviteKey)) {
      console.log('Invitation already in progress, skipping...');
      return;
    }

    // Single toast channel per invite instance + contact to avoid duplicates
    const inviteToastId = `invite-${instanceId}-${userId || leadUserId || 'unknown'}`;
    toast.dismiss(inviteToastId);

    setIsInviting(true);
    tracker.startCall(inviteKey);

    try {
      // Prefer leadUserId (users.id) as the identifier for invitations.
      const rawIdentifier =
        (leadUserId && leadUserId !== 'undefined' && leadUserId !== 'null' && leadUserId !== '')
          ? leadUserId
          : (userId && userId !== 'undefined' && userId !== 'null' && userId !== '')
          ? userId
          : null;

      if (!rawIdentifier) {
        toast.error('User ID is required to send invitation', {
          toastId: inviteToastId,
        });
        return;
      }

      // Helper that actually calls the thunk and returns only status + message.
      const sendInviteOnce = async (identifier: string) => {
        const result = await dispatch(sendInvitationToLead(identifier));

        if (sendInvitationToLead.fulfilled.match(result)) {
          return { ok: true, message: null as string | null };
        }

        const message =
          (result.payload as string) || 'Failed to send invitation';
        return { ok: false, message };
      };

      const attempt = await sendInviteOnce(rawIdentifier);

      if (attempt.ok) {
        toast.success('Invitation sent successfully!', { toastId: inviteToastId });

        // Log this invitation as a lead activity so it appears under "Vergangene Aktivitäten".
        if (leadUserId) {
          const activityHtml = `
<div class="relative mb-6">
  <div class="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-blue-500 border-4 border-white"></div>
  <div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
    <div class="flex items-center mb-2">
      <p class="font-bold mr-2">Invitation sent</p>
      <span class="bg-green-500 text-white px-2 py-0.5 rounded text-xs">System</span>
    </div>
    <p>Einladungs-E-Mail wurde gesendet an ${email ?? 'den Kunden'}.</p>
  </div>
</div>`;

          try {
            await dispatch(
              createLeadTracking({
                userId: leadUserId,
                activity: activityHtml,
              })
            );
          } catch (e) {
            console.error('Failed to log invitation activity', e);
          }
        }

        onClose();
        return;
      }

      const lowerMsg = (attempt.message || '').toLowerCase();
      const isCustomerNotFound = lowerMsg.includes('customer not found');

      if (isCustomerNotFound) {
        // At this point the backend could not resolve either a customers row or a user
        // for the given identifier. This usually indicates a legacy or corrupted lead.
        toast.error(
          'Customer not found for this lead. Please recreate the lead or contact support.',
          { toastId: inviteToastId },
        );
        return;
      }

      // Generic error fallback
      toast.error(attempt.message || 'Failed to send invitation', {
        toastId: inviteToastId,
      });
    } catch (error) {
      console.error('Invite error:', error);
      toast.error('An error occurred while sending the invitation', {
        toastId: inviteToastId,
      });
    } finally {
      setIsInviting(false);
      tracker.endCall(inviteKey);
    }
  };

  // Run toast cleanup only once per open to avoid effect loops
  const didCleanupRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      didCleanupRef.current = false;
      return;
    }
    if (didCleanupRef.current) return;
    didCleanupRef.current = true;
    toast.dismiss(`contract-service-${instanceId}-${userId}-error`);
    toast.dismiss(`contract-service-${instanceId}-${userId}-success`);
  }, [isOpen, instanceId, userId]);

  // Close popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    // Close popup when pressing Escape key
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      // Add event listeners only when popup is open
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscKey);

      // Prevent body scrolling when popup is open
      document.body.style.overflow = "hidden";
    }

    return () => {
      // Clean up event listeners
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscKey);

      // Restore body scrolling when popup closes
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose, instanceId, userId]);

  // Don't render anything if popup is not open
  if (!isOpen) return null;

  // Handler to prevent click propagation
  const handlePopupClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  // Use React Portal to render outside of parent component's DOM hierarchy
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black bg-opacity-50"
      onClick={handlePopupClick}
    >
      <div
        ref={popupRef}
        className="bg-white rounded-lg shadow-xl w-full max-w-lg"
        onClick={handlePopupClick}
      >
        <div className="flex flex-col">
          <div className="flex justify-between items-center p-4 border-b">
            <h2 className="text-xl font-bold text-center w-full text-[#383874]">
              Lade deinen Kunden ein um Fixfinanz zu nutzen
            </h2>
            <button onClick={onClose} className="text-gray-500 bg-transparent border-none p-0">
              <IoClose size={24} />
            </button>
          </div>

          <div className="p-4 grid grid-cols-4">
            <div className="col-span-3">
              {email && (
                <div className="mb-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                  <p className="text-sm text-blue-700">
                    <strong>Inviting:</strong> {email}
                  </p>
                </div>
              )}
              <p className="text-gray-800">
                Lade deinen Lead ein, um sich bei Fixfinanz zu registrieren und ein echter Nutzer werden. So kann er seine Verträge sicher verwalten und direkt mit dir teilen. Aktiviere den Vertragsservice und versende die Einladung in wenigen Sekunden.
              </p>

              <div className="mt-4">
                <div className="flex items-center mb-2">
                  <span className="bg-[#002d51] text-white p-1 rounded mr-2">
                    ✓
                  </span>
                  <span>Erhöhte Kundenbindung</span>
                </div>
                <div className="flex items-center">
                  <span className="bg-[#002d51] text-white p-1 rounded mr-2">
                    ✓
                  </span>
                  <span>Verbessertes Vertragsmanagement</span>
                </div>
              </div>
            </div>

            <div className="col-span-1 border-l pl-4 flex flex-col items-center">
              <div className="text-center mb-4">
                <p className="font-bold">FixFinanz Vertragsservice</p>
              </div>

              <button
                onClick={handleToggleContractService}
                disabled={isTogglingStatus}
                className={`w-12 h-6 rounded-full p-1 flex items-center transition-colors duration-200 ${
                  isContractServiceEnabled 
                    ? 'bg-[#002d51]' 
                    : 'bg-gray-400'
                } ${isTogglingStatus ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:opacity-80'}`}
              >
                <div 
                  className={`w-4 h-4 bg-white rounded-full transition-transform duration-200 ${
                    isContractServiceEnabled ? 'ml-auto' : 'ml-0'
                  }`}
                />
              </button>

              <span className={`mt-2 font-medium ${
                isContractServiceEnabled ? 'text-green-600' : 'text-red-600'
              }`}>
                {isTogglingStatus ? (
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"></div>
                    <span>Aktualisiere...</span>
                  </div>
                ) : (
                  isContractServiceEnabled ? 'Aktiviert' : 'Deaktiviert'
                )}
              </span>
            </div>

            <div className="flex justify-between p-4 border-t mt-auto col-span-4">
              <button
                onClick={onClose}
                disabled={isInviting}
                className={`font-bold px-4 py-2 rounded ${
                  isInviting 
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                    : 'bg-gray-300 text-[#383874] hover:bg-gray-400'
                }`}
              >
                Später einladen
              </button>
              <button 
                onClick={handleInvite}
                // Allow inviting when we either have a real customers.id (userId)
                // or at least a leadUserId (users.id) so the popup can auto-create
                // the missing customer row before sending the invite.
                disabled={isInviting || (!userId && !leadUserId)}
                className={`font-bold px-4 py-2 rounded flex items-center gap-2 ${
                  isInviting || (!userId && !leadUserId)
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-[#002d51] text-white hover:bg-[#003d61]'
                }`}
              >
                {isInviting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Sende...</span>
                  </>
                ) : (
                  "Jetzt einladen"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default InvitePopup;
