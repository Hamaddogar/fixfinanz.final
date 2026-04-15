/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";

import api from "@/redux/api/axiosConfig";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchCustomersProfileData, updateCustomersProfileData } from "@/redux/slices/customersSlice";
import { updateBasicProfile, updateBusinessInfo, updateProfilePicture } from "@/redux/slices/profileSlice";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import SimpleAddressAutocomplete from "@/components/google-map/AddressAutocomplete";

import DropdownSelect, { type DropdownSelectOption } from "./DropdownSelect";

type TitleValue = "" | "mr" | "mrs" | "dr";

const TITLE_OPTIONS: Array<DropdownSelectOption<Exclude<TitleValue, "">>> = [
  { value: "mr", label: "Herr" },
  { value: "mrs", label: "Frau" },
  { value: "dr", label: "Dr." },
];

export default function ProfileDataTab() {
  const dispatch = useDispatch<AppDispatch>();

  const authUser = useSelector((s: RootState) => s.auth.user);
  const customerProfile = useSelector((s: RootState) => s.customers.customerProfileData);

  const userId = useMemo(() => {
    if (authUser?.id) return String(authUser.id);
    if (typeof window === "undefined") return "";
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "{}");
      return parsed?.id ? String(parsed.id) : "";
    } catch {
      return "";
    }
  }, [authUser?.id]);

  const [fullProfile, setFullProfile] = useState<any>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState<string>("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [title, setTitle] = useState<TitleValue>("");

  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>("/images/icons/user-profile.jpg");

  useEffect(() => {
    if (!userId) return;
    dispatch(fetchCustomersProfileData({ id: userId }));
  }, [dispatch, userId]);

  useEffect(() => {
    if (!userId) return;
    api
      .get("/auth/profile")
      .then((res) => setFullProfile(res.data))
      .catch(() => setFullProfile(null));
  }, [userId]);

  useEffect(() => {
    const a = authUser as any;
    const p = fullProfile as any;
    const c = customerProfile as any;

    setFirstName((a?.first_name as string) || p?.first_name || c?.first_name || "");
    setLastName((a?.last_name as string) || p?.last_name || c?.last_name || "");
    setEmail((a?.email as string) || p?.email || c?.email || "");

    const phoneRaw =
      (p?.phone as string) ||
      (a?.phone as string) ||
      (p?.profiles?.phone as string) ||
      (c?.phone as string) ||
      "";
    setPhone(phoneRaw || "");

    setAddress(c?.address || p?.address || p?.profiles?.address || "");
    setPostalCode(c?.postal_code || p?.postal_code || p?.profiles?.postal_code || "");
    setCity(c?.city || p?.city || p?.profiles?.city || "");
    setState(c?.state || p?.state || p?.profiles?.state || "");

    const dobRaw =
      c?.date_of_birth ||
      c?.dob ||
      p?.profiles?.dob ||
      p?.profiles?.date_of_birth ||
      p?.dob ||
      p?.date_of_birth ||
      null;

    const toDateInputValue = (v: any): string => {
      if (!v) return "";
      if (typeof v === "string") {
        // If backend already returns yyyy-mm-dd, keep it (prevents timezone shifting)
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
      }

      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return "";

      // If it's an ISO timestamp, prefer UTC date to avoid timezone offset issues.
      const s = typeof v === "string" ? v : "";
      if (s.includes("T") || s.endsWith("Z")) {
        return d.toISOString().slice(0, 10);
      }

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    };

    setDob(toDateInputValue(dobRaw));

    // If the user picked a new image but hasn't saved yet, keep the blob preview.
    if (pendingImageFile) return;

    const cacheBust = (url: string) => {
      const u = String(url || "").trim();
      if (!u) return "";
      if (!u.startsWith("http")) return u;
      const sep = u.includes("?") ? "&" : "?";
      return `${u}${sep}v=${Date.now()}`;
    };

    // Prefer auth profile avatar_url (users table) over customer profile avatar_url,
    // because customerProfile may hold a stale/default avatar.
    const candidates = [a?.avatar_url, p?.avatar_url, p?.profiles?.avatar_url, c?.avatar_url]
      .map((v) => (typeof v === "string" ? v.trim() : ""))
      .filter(Boolean);

    const pick = (candidates[0] || "") as string;
    setAvatarPreview(cacheBust(pick) || "/images/icons/user-profile.jpg");
  }, [authUser, fullProfile, customerProfile, pendingImageFile]);

  useEffect(() => {
    setTitle((customerProfile?.title as TitleValue) || "");
  }, [customerProfile?.title]);

  useEffect(() => {
    return () => {
      if (avatarPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const handlePickImage = () => fileInputRef.current?.click();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    if (!f) return;

    if (!f.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (f.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5MB");
      return;
    }

    setPendingImageFile(f);
    if (avatarPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarPreview(URL.createObjectURL(f));
  };

  const handleSave = async () => {
    if (!userId) return;

    const withCacheBust = (url: string) => {
      if (!url) return url;
      const sep = url.includes("?") ? "&" : "?";
      return `${url}${sep}v=${Date.now()}`;
    };

    const toDateInputValue = (v: any): string => {
      if (!v) return "";
      if (typeof v === "string") {
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
      }
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return "";
      const s = typeof v === "string" ? v : "";
      if (s.includes("T") || s.endsWith("Z")) {
        return d.toISOString().slice(0, 10);
      }
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    };

    setIsSaving(true);
    try {
      const p = fullProfile as any;

      // Track if we actually changed anything; helps debugging and avoids unnecessary API calls.
      let didUpdate = false;

      // 1) Upload avatar (if pending)
      if (pendingImageFile) {
        const res = await dispatch(updateProfilePicture(pendingImageFile) as any).unwrap();
        setPendingImageFile(null);
        didUpdate = true;

        const nextUrl = String(res?.avatar_url || res?.url || "");
        if (nextUrl) setAvatarPreview(withCacheBust(nextUrl));
      }

      // 2) Update basic profile names (auth)
      const basicUpdate: { first_name?: string; last_name?: string } = {};
      if (firstName.trim() && firstName.trim() !== (authUser?.first_name || "")) {
        basicUpdate.first_name = firstName.trim();
      }
      if (lastName.trim() !== (authUser?.last_name || "")) {
        basicUpdate.last_name = lastName.trim();
      }
      if (Object.keys(basicUpdate).length > 0) {
        await dispatch(updateBasicProfile(basicUpdate) as any).unwrap();
        didUpdate = true;
      }

      // 3) Update contact/address (auth business endpoint) only when changed
      const originalPhone =
        (p?.phone as string) ||
        (authUser as any)?.phone ||
        (p?.profiles?.phone as string) ||
        "";
      const originalAddress = p?.address || p?.profiles?.address || "";
      const originalPostal = p?.postal_code || p?.profiles?.postal_code || "";
      const originalCity = p?.city || p?.profiles?.city || "";
      const originalState = p?.state || p?.profiles?.state || "";

      const normalize = (v: any) => String(v || "").trim();
      const businessChanged =
        normalize(phone) !== normalize(originalPhone) ||
        normalize(address) !== normalize(originalAddress) ||
        normalize(postalCode) !== normalize(originalPostal) ||
        normalize(city) !== normalize(originalCity) ||
        normalize(state) !== normalize(originalState);

      if (businessChanged) {
        await dispatch(
          updateBusinessInfo({
            company_name: p?.company_name || "",
            address: address || "",
            address2: p?.address2 || "",
            state: state || "",
            city: city || "",
            postal_code: postalCode || "",
            phone: phone || "",
            website: p?.website || "",
            broker: p?.broker ?? false,
            country: p?.country || "",
            company_id: p?.company_id ?? null,
            imprint_url: p?.imprint_url || "",
            privacy_policy_url: p?.privacy_policy_url || "",
          }) as any,
        ).unwrap();
        didUpdate = true;
      }

      // 4) Update customer profile fields (Title + DOB) only when changed
      const storedTitle = String((customerProfile as any)?.title || "");
      const storedDobRaw =
        (customerProfile as any)?.date_of_birth ||
        (customerProfile as any)?.dob ||
        null;
      const storedDob = toDateInputValue(storedDobRaw);

      const nextTitle = String(title || "");
      const nextDob = String(dob || "");
      const customerChanged = nextTitle !== storedTitle || nextDob !== storedDob;

      if (customerChanged) {
        await dispatch(
          updateCustomersProfileData({
            id: userId,
            data: {
              user_id: userId,
              title: nextTitle,
              dob: nextDob,
            } as any,
          }) as any,
        ).unwrap();
        didUpdate = true;
      }

      if (didUpdate) {
        toast.success("Changes saved successfully.");
      } else {
        toast.info("No changes to save.");
      }

      // Refresh profile snapshots so UI stays in sync
      try {
        const res = await api.get("/auth/profile");
        setFullProfile(res.data);
      } catch {
        // ignore
      }

      await dispatch(fetchCustomersProfileData({ id: userId }));
    } catch (e: any) {
      // unwrap() rejects with the rejectWithValue payload directly (often a string)
      const msg = typeof e === "string" ? e : e?.message;
      toast.error(msg || "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-secondary font-roboto">Profildaten</CardTitle>
        <CardDescription className="text-gray-500 font-roboto">
          Persönliche Daten wie Name, Adresse und Kontaktinformationen verwalten.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 overflow-hidden rounded-full bg-muted">
            <Image
              src={avatarPreview}
              alt="Avatar"
              fill
              sizes="80px"
              className="object-cover"
            />
          </div>
          <div className="space-y-2">
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              onClick={handlePickImage}
              className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
            >
              {pendingImageFile ? "Bild wird geändert (ausstehend)" : "Bild hochladen"}
            </Button>
            {pendingImageFile && (
              <p className="text-xs text-muted-foreground">
                Bild ausgewählt. Klicken Sie auf „Änderungen speichern“, um hochzuladen.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Titel</label>
            <DropdownSelect
              value={title}
              onValueChange={(v) => setTitle(v as TitleValue)}
              options={TITLE_OPTIONS as any}
              placeholder="Titel auswählen"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Vorname</label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Nachname</label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">E-Mail</label>
            <Input value={email} readOnly disabled />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Telefon</label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^0-9+()\-\s]/g, ""))}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Geburtsdatum</label>
            <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium">Straße, Hausnummer</label>
            <SimpleAddressAutocomplete
              value={address}
              onChange={(v) => setAddress(v)}
              onAddressSelected={(d: any) => {
                if (d.address) setAddress(d.address);
                if (d.postal_code) setPostalCode(d.postal_code);
                if (d.city) setCity(d.city);
                if (d.state) setState(d.state);
              }}
              placeholder="Adresse eingeben..."
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Postleitzahl</label>
            <Input value={postalCode} readOnly className="bg-gray-50" placeholder="Automatisch ausgefüllt" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Stadt</label>
            <Input value={city} readOnly className="bg-gray-50" placeholder="Automatisch ausgefüllt" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Bundesland</label>
            <Input value={state} readOnly className="bg-gray-50" placeholder="Automatisch ausgefüllt" />
          </div>
        </div>
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
        >
          {isSaving ? "Wird gespeichert…" : "Speichern"}
        </Button>
      </CardFooter>
    </Card>
  );
}
