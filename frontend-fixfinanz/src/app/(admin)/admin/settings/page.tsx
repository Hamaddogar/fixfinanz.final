"use client";
import ConfirmationDialog from "@/components/shared/ConfirmationDialouge";
import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { MdDelete } from "react-icons/md";
import { selfDeactivateAccount, logout } from "@/redux/slices/authSlice";
import { AppDispatch } from "@/redux/store";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

interface UserProfile {
  isActive: boolean;
  joinedDate: string;
  company: string;
}


const SettingsPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const [userProfile] = useState<UserProfile>({
    isActive: false,
    joinedDate: "1 Woche",
    company: "FixFinanz",
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = () => {
    setIsDialogOpen(true);
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      // Soft delete - deactivate own account
      await dispatch(selfDeactivateAccount()).unwrap();
      
      toast.success("Account deactivated successfully. You will be logged out.");
      
      // Wait 2 seconds then logout and redirect
      setTimeout(async () => {
        await dispatch(logout());
        router.push("/login");
      }, 2000);
      
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error deactivating account:", error);
      toast.error("Failed to deactivate account. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const cancelDelete = () => {
    setIsDialogOpen(false);
  };

  return (
    <div className="max-w-4xl  p-4">
      <h1 className="text-[40px] font-semibold text-primary mb-4">
        Einstellungen
      </h1>

      <div className="border-t border-gray-200 pt-6">
        <h2 className="text-[23px] font-semibold text-primary mb-2">
          Kontoeinstellungen
        </h2>

        <div className="flex items-center gap-8">
          <div className="mb-6">
            <div className="text-[16px] font-bold text-gray-800">
              {userProfile.isActive ? "Account active" : "Account inactive"}
            </div>

            <div className="mt-2 text-gray-700">
              Du bist seit{" "}
              <span className="font-bold">{userProfile.joinedDate}</span> bei {" "}
              <span className="font-bold">{userProfile.company}</span>
            </div>
          </div>

          <div className="mt-4">
            <button
              /*onClick={handleDeleteAccount}*/
              disabled={isDeleting}
              className="bg-[#DC3545] hover:bg-[#BB2D3B] duration-0 border-none text-[16px] text-white py-2 px-4 rounded flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="mr-1">
                <MdDelete size={20} />
              </span>
              {isDeleting ? "Deaktivieren..." : "Konto löschen"}
            </button>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        isOpen={isDialogOpen}
        title="Delete Account"
        message="Are you sure you want to permanently delete your account? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
};

export default SettingsPage;
