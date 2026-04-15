/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React from "react";
import { FcGoogle } from "react-icons/fc";
import SubmitButton from "@/components/manage-profile/SubmitButton";

interface ProfileState {
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string;
}

interface ProfileTabProps {
  profile: ProfileState;
  setProfile: React.Dispatch<React.SetStateAction<ProfileState>>;
  previewImage: string;
  selectedFile: File | null;
  isSubmitting: boolean;
  usernameError: string;
  usernameChecking: boolean;
  usernameAvailable: boolean | null;
  originalUsername: string;
  setUsernameError: (val: string) => void;
  setUsernameAvailable: (val: boolean | null) => void;
  onSubmit: (e: React.FormEvent) => void;
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  canUseGoogleIntegrations: boolean;
  googleStatus: any;
  isConnectingGoogle: boolean;
  onOpenGoogleOnboarding: (reset?: boolean) => void;
  onDisconnectGoogle: () => void;
}

const ProfileTab: React.FC<ProfileTabProps> = ({
  profile,
  setProfile,
  previewImage,
  selectedFile,
  isSubmitting,
  usernameError,
  usernameChecking,
  usernameAvailable,
  originalUsername,
  setUsernameError,
  setUsernameAvailable,
  onSubmit,
  onImageChange,
  canUseGoogleIntegrations,
  googleStatus,
  isConnectingGoogle,
  onOpenGoogleOnboarding,
  onDisconnectGoogle,
}) => (
  <div className="flex items-start gap-8">
    <div className="min-w-0 flex-1">
      <form onSubmit={onSubmit} className="space-y-6">
        {/* Username */}
        <div>
          <label htmlFor="username" className="block text-[16px] font-bold text-primary mb-1">
            Benutzername:
          </label>
          <p className="text-primary text-[16px] mb-2">
            Beachte, dass dein Username gleichzeitig deine Profil-URL ist.
            <br />
            Dadurch kannst du in Suchmaschinen wie z.B. Google besser gefunden werden.
          </p>
          <div className="relative">
            <input
              type="text"
              id="username"
              name="username"
              value={profile.username}
              onChange={(e) => {
                setProfile((prev) => ({ ...prev, username: e.target.value }));
                setUsernameError("");
                setUsernameAvailable(null);
              }}
              className={`w-full max-w-xl focus:ring-1 focus:outline-[#C2DBFE] p-2 border rounded ${
                usernameError
                  ? "border-red-500"
                  : usernameAvailable === true
                    ? "border-green-500"
                    : "border-gray-300"
              }`}
            />
            {usernameChecking && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
              </div>
            )}
            {!usernameChecking &&
              usernameAvailable === true &&
              profile.username !== originalUsername && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-600">
                  ✓
                </div>
              )}
          </div>
          {usernameError && <p className="text-red-600 text-sm mt-1">{usernameError}</p>}
          {usernameAvailable === true && profile.username !== originalUsername && (
            <p className="text-green-600 text-sm mt-1">✓ Benutzername ist verfügbar</p>
          )}
        </div>

        {/* First / Last Name */}
        <div className="grid w-full max-w-xl grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="first_name"
              className="block text-[16px] text-primary font-bold mb-1"
            >
              Vorname:
            </label>
            <input
              type="text"
              id="first_name"
              placeholder="Vorname"
              value={profile.first_name}
              onChange={(e) => setProfile((prev) => ({ ...prev, first_name: e.target.value }))}
              className="w-full p-2 focus:ring-1 focus:outline-[#C2DBFE] border border-gray-300 rounded"
            />
          </div>
          <div>
            <label
              htmlFor="last_name"
              className="block text-[16px] text-primary font-bold mb-1"
            >
              Nachname:
            </label>
            <input
              type="text"
              id="last_name"
              placeholder="Nachname"
              value={profile.last_name}
              onChange={(e) => setProfile((prev) => ({ ...prev, last_name: e.target.value }))}
              className="w-full p-2 focus:ring-1 focus:outline-[#C2DBFE] border border-gray-300 rounded"
            />
          </div>
        </div>

        {/* Profile picture */}
        <div>
          <label className="block text-[16px] text-primary font-bold mb-3">Profilbild:</label>
          <div className="flex flex-col">
            <div className="relative w-32 h-32 bg-gray-100 rounded-full overflow-hidden mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage}
                alt="Profile picture"
                width={128}
                height={128}
                className="rounded-full"
              />
            </div>
            <div className="w-full max-w-xl mt-2">
              <div className="border border-blue-300 rounded-md overflow-hidden flex">
                <label
                  htmlFor="profile-image-upload"
                  className="bg-[#E9ECEF] hover:bg-[#DDE0E3] text-primary px-4 py-1 cursor-pointer border-r border-blue-300"
                >
                  Datei auswählen
                </label>
                <span className="block py-1 px-4 text-gray-500 flex-grow">
                  {selectedFile ? selectedFile.name : "Keine Datei ausgewählt"}
                </span>
                <input
                  id="profile-image-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onImageChange}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Save */}
        <div className="pt-4">
          <SubmitButton isSubmitting={isSubmitting} />
        </div>
      </form>
    </div>

    {/* Google Integration Panel */}
    {canUseGoogleIntegrations && (
      <div className="shrink-0 w-96 bg-white rounded-lg shadow-sm border p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FcGoogle className="h-5 w-5" />
            <h2 className="text-sm font-semibold text-gray-900">Google-Profil</h2>
          </div>
          {googleStatus?.connected ? (
            <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
              Verknüpft
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-400 font-semibold">
              Nicht verbunden
            </span>
          )}
        </div>

        {/* Body */}
        {googleStatus?.connected ? (
          <div className="space-y-3">
            {/* Combined account + location card */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 text-sm">
              {/* Account row */}
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-500">Verbunden als</p>
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {googleStatus.google_email || "Google Account"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    type="button"
                    className="text-xs text-blue-600 hover:underline whitespace-nowrap"
                    onClick={() => onOpenGoogleOnboarding(true)}
                  >
                    Wechseln
                  </button>
                  <button
                    type="button"
                    className="text-xs text-red-600 hover:underline whitespace-nowrap"
                    onClick={onDisconnectGoogle}
                  >
                    Trennen
                  </button>
                </div>
              </div>

              {/* Location rows */}
              {googleStatus?.linked_office ? (
                <>
                  {[
                    { label: "Standort", value: (googleStatus.linked_office as any).title },
                    { label: "Telefon", value: (googleStatus.linked_office as any).phone },
                  ]
                    .filter((r) => r.value)
                    .map(({ label, value }) => (
                      <div key={label} className="flex gap-3 px-4 py-2.5 border-t border-gray-200">
                        <span className="w-20 shrink-0 text-gray-500">{label}</span>
                        <span className="font-medium text-gray-800 truncate">{value}</span>
                      </div>
                    ))}
                </>
              ) : (
                <div className="flex items-center gap-1.5 px-4 py-3 border-t border-gray-200 text-amber-600">
                  <span>Kein Standort verknüpft –</span>
                  <button
                    type="button"
                    className="underline font-medium"
                    onClick={() => onOpenGoogleOnboarding(false)}
                  >
                    Jetzt verknüpfen
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-gray-500">
              Verbinden Sie Ihr Google-Konto, um Unternehmensprofil-Bewertungen zu synchronisieren.
            </p>
            <button
              type="button"
              onClick={() => onOpenGoogleOnboarding(false)}
              disabled={isConnectingGoogle}
              className="inline-flex items-center gap-2 self-start rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-[#1a73e8] shadow-sm hover:bg-gray-50 disabled:opacity-60"
            >
              <FcGoogle className="h-4 w-4" />
              {isConnectingGoogle ? "Lädt..." : "Anmelden mit Google"}
            </button>
          </div>
        )}
      </div>
    )}
  </div>
);

export default ProfileTab;
