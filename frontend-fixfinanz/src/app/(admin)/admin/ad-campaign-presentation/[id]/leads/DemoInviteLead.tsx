'use client';

import { useEffect, useRef, useState } from 'react';
import { IoClose } from 'react-icons/io5';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';

interface DemoInviteLeadProps {
  isOpen: boolean;
  onClose: () => void;
  leadEmail: string;
  leadId: string;
}

const DemoInviteLead: React.FC<DemoInviteLeadProps> = ({
  isOpen,
  onClose,
  leadEmail,
  leadId,
}) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [isContractServiceEnabled, setIsContractServiceEnabled] = useState(true);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Handle contract service toggle
  const handleToggleContractService = async () => {
    if (isTogglingStatus) return;

    setIsTogglingStatus(true);

    // Simulate API call
    setTimeout(() => {
      const newStatus = !isContractServiceEnabled;
      setIsContractServiceEnabled(newStatus);
      toast.success(
        `Contract service ${newStatus ? 'enabled' : 'disabled'} successfully! (Demo Mode)`
      );
      setIsTogglingStatus(false);
    }, 500);
  };

  // Handle invite user
  const handleInvite = async () => {
    setIsInviting(true);

    // Simulate API call
    setTimeout(() => {
      toast.success('Invitation sent successfully! (Demo Mode)');
      setIsInviting(false);
      onClose();
    }, 1000);
  };

  // Close popup when clicking outside
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscKey);
    }

    return () => {
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black bg-opacity-50"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={popupRef}
        className="bg-white rounded-lg shadow-xl w-full max-w-lg"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col">
          <div className="flex justify-between items-center p-4 border-b">
            <h2 className="text-xl font-bold text-center w-full text-[#383874]">
              Invite your lead and make it a real fixed finance user!
            </h2>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="text-gray-500 bg-transparent border-none p-0"
            >
              <IoClose size={24} />
            </button>
          </div>

          <div className="p-4 grid grid-cols-4">
            <div className="col-span-3">
              {leadEmail && (
                <div className="mb-3 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                  <p className="text-sm text-blue-700">
                    <strong>Inviting:</strong> {leadEmail}
                  </p>
                </div>
              )}
              <p className="text-gray-800">
                Allow your lead to register with Fixfinanz and become a real
                user. So he can safely manage his contracts and share them
                directly with you. Activate the contract service and send the
                invitation in a few seconds.
              </p>

              <div className="mt-4">
                <div className="flex items-center mb-2">
                  <span className="bg-[#002d51] text-white p-1 rounded mr-2">
                    ✓
                  </span>
                  <span>Increase customer loyalty</span>
                </div>
                <div className="flex items-center">
                  <span className="bg-[#002d51] text-white p-1 rounded mr-2">
                    ✓
                  </span>
                  <span>Improved contract management</span>
                </div>
              </div>
            </div>

            <div className="col-span-1 border-l pl-4 flex flex-col items-center">
              <div className="text-center mb-4">
                <p className="font-bold">Fixed finance contract service</p>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleContractService();
                }}
                disabled={isTogglingStatus}
                className={`w-12 h-6 rounded-full p-1 flex items-center transition-colors duration-200 ${
                  isContractServiceEnabled
                    ? 'bg-[#002d51]'
                    : 'bg-gray-400'
                } ${
                  isTogglingStatus
                    ? 'opacity-50 cursor-not-allowed'
                    : 'cursor-pointer hover:opacity-80'
                }`}
              >
                <div
                  className={`w-4 h-4 bg-white rounded-full transition-transform duration-200 ${
                    isContractServiceEnabled ? 'ml-auto' : 'ml-0'
                  }`}
                />
              </button>

              <span
                className={`mt-2 font-medium ${
                  isContractServiceEnabled ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {isTogglingStatus ? (
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"></div>
                    <span>Updating...</span>
                  </div>
                ) : isContractServiceEnabled ? (
                  'Enabled'
                ) : (
                  'Disabled'
                )}
              </span>
            </div>

            <div className="flex justify-between p-4 border-t mt-auto col-span-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                disabled={isInviting}
                className={`font-bold px-4 py-2 rounded ${
                  isInviting
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-gray-300 text-[#383874] hover:bg-gray-400'
                }`}
              >
                Invite later
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleInvite();
                }}
                disabled={isInviting}
                className={`font-bold px-4 py-2 rounded flex items-center gap-2 ${
                  isInviting
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-[#002d51] text-white hover:bg-[#003d61]'
                }`}
              >
                {isInviting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Sending...</span>
                  </>
                ) : (
                  'Invite now'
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

export default DemoInviteLead;
