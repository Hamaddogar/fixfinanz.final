"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";

import { AppDispatch, RootState } from "@/redux/store";
import { updatePassword } from "@/redux/slices/profileSlice";
import { logout, selfDeactivateAccount } from "@/redux/slices/authSlice";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function SecurityTab() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const authUser = useSelector((s: RootState) => s.auth.user);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const email = useMemo(() => authUser?.email || "", [authUser?.email]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (!currentPassword) {
      toast.error("Current password is required");
      return;
    }

    setIsSaving(true);
    try {
      await dispatch(
        updatePassword({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }) as any,
      ).unwrap();

      toast.success("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      toast.error(e?.message || "Failed to update password");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async () => {
    setIsDeactivating(true);
    try {
      await dispatch(selfDeactivateAccount() as any).unwrap();
      toast.success("Account deactivated");
      dispatch(logout());
      router.push("/login");
    } catch (e: any) {
      toast.error(e?.message || "Failed to deactivate account");
    } finally {
      setIsDeactivating(false);
      setDeactivateOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-secondary font-roboto">Passwort ändern</CardTitle>
          <CardDescription className="text-gray-500 font-roboto">
            Passwort aktualisieren, um dein Konto sicher zu halten.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword}>
            <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">E-Mail (nicht editierbar)</label>
                <Input value={email} disabled readOnly />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Aktuelles Passwort</label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Neues Passwort</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Neues Passwort bestätigen</label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <Button
                type="submit"
                disabled={isSaving}
                className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
              >
                {isSaving ? "Wird gespeichert…" : "Passwort aktualisieren"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-secondary font-roboto">Konto deaktivieren</CardTitle>
          <CardDescription className="text-gray-500 font-roboto">
            Diese Aktion kann nicht rückgängig gemacht werden.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-end">
          <Button variant="destructive" onClick={() => setDeactivateOpen(true)}>
            Konto deaktivieren
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konto deaktivieren</DialogTitle>
            <DialogDescription>
              Sind Sie sicher, dass Sie Ihr Konto deaktivieren möchten?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeactivateOpen(false)}
              disabled={isDeactivating}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeactivate} disabled={isDeactivating}>
              {isDeactivating ? "Deaktivieren…" : "Konto deaktivieren"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
