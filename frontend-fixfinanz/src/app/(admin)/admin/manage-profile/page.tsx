/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { FaUser } from "react-icons/fa";
import PasswordChangeForm from "../../components/form";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchProfileData,
  updateBasicProfile,
  updateBusinessInfo,
  updatePassword,
  updateProfilePicture,
  updateSocialLinks,
} from "@/redux/slices/profileSlice";
import { ToastContainer, toast } from "react-toastify";
import AdvisorLegalConsentsView from "../../components/AdvisorLegalConsentsView";
import { fetchCategories } from "@/redux/slices/categoriesSlice";
import { fetchCompanies } from "@/redux/slices/companiesSlice";
import {
  fetchUserAddresses,
  createUserAddress,
  updateUserAddress,
} from "@/redux/slices/userAddressSlice";
import {
  fetchAdvisorProfile,
  updateAdvisorProfile,
} from "@/redux/slices/advisorsSlice";
import { useGoogleIntegration } from "@/hooks/useGoogleIntegration";
import GoogleOnboardingModal from "@/components/manage-profile/GoogleOnboardingModal";
import ProfileTab from "@/components/manage-profile/ProfileTab";
import CompanyTab from "@/components/manage-profile/CompanyTab";
import OfferTab from "@/components/manage-profile/OfferTab";
import SocialTab from "@/components/manage-profile/SocialTab";

interface ProfileState {
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string;
}

interface SocialLinks {
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  tiktok_url: string;
  twitter_url: string;
}

const ManageProfilePage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { data } = useSelector((state: RootState) => state.profile);

  const normalizedRole = (user?.role || "").toLowerCase();
  const canUseGoogleIntegrations = [
    "admin",
    "co-admin",
    "manager",
    "financial-advisor",
    "premium-financial-advisor",
    "free-financial-advisor",
    "agency-financial-advisor",
    "advisor",
  ].includes(normalizedRole);

  const google = useGoogleIntegration(canUseGoogleIntegrations);

  const { categories } = useSelector((state: RootState) => state.categories);
  const { companies } = useSelector((state: RootState) => state.companies);
  const { addresses } = useSelector((state: RootState) => state.userAddress);
  const { currentAdvisor } = useSelector((state: RootState) => state.advisors);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [previewImage, setPreviewImage] = useState<string>("/images/agent-2.jpg");
  const [profile, setProfile] = useState<ProfileState>({
    username: "",
    first_name: "",
    last_name: "",
    avatar_url: "/profile-avatar.png",
  });
  const [links, setLinks] = useState<SocialLinks>({
    facebook_url: "",
    instagram_url: "",
    linkedin_url: "",
    tiktok_url: "",
    twitter_url: "",
  });
  const [activeTab, setActiveTab] = useState("profile");
  const [hasWebsite, setHasWebsite] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [usernameError, setUsernameError] = useState<string>("");
  const [usernameChecking, setUsernameChecking] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [originalUsername, setOriginalUsername] = useState<string>("");
  const [formData, setFormData] = useState({
    company_name: "",
    address: "",
    address2: "",
    state: "",
    city: "",
    postal_code: "",
    phone: "",
    website: "",
    broker: false,
    country: "",
    imprint_url: "",
    privacy_policy_url: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [offerFormData, setOfferFormData] = useState({
    about: "",
    service_title: "",
    service_details: "",
    service_category_id: "",
  });
  const [coordinates, setCoordinates] = useState({ lat: 0, lng: 0 });

  // ── Effects ────────────────────────────────────────────────────────────────

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchCompanies({ limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    if (user && user.id) {
      dispatch(fetchProfileData());
      dispatch(fetchUserAddresses(user.id));
      dispatch(fetchAdvisorProfile());
    }
  }, [dispatch, user]);

  useEffect(() => {
    if (user) {
      setProfile({
        username: user.username || "",
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        avatar_url: user.avatar_url || "/profile-avatar.png",
      });
    }
  }, [user]);

  useEffect(() => {
    if (data.basic) {
      setProfile((prev) => ({
        ...prev,
        username: data.basic.username || prev.username,
        first_name: data.basic.first_name || prev.first_name,
        last_name: data.basic.last_name || prev.last_name,
      }));
      setOriginalUsername(data.basic.username || "");
      if (data.avatar_url) setPreviewImage(data.avatar_url);
    }

    if (data.social) {
      setLinks({
        facebook_url: data.social.facebook_url || "",
        instagram_url: data.social.instagram_url || "",
        linkedin_url: data.social.linkedin_url || "",
        tiktok_url: data.social.tiktok_url || "",
        twitter_url: data.social.twitter_url || "",
      });
    }

    if (data.business || data.social) {
      const website = data.social?.website || data.business?.website || "";
      const imprintUrl = data.business?.imprint_url || "";
      const privacyUrl = data.business?.privacy_policy_url || "";
      setFormData({
        company_name: data.business?.company_name || "",
        address: data.business?.address || "",
        address2: data.business?.address2 || "",
        state: data.business?.state || "",
        city: data.business?.city || "",
        postal_code: data.business?.postal_code || "",
        phone: data.business?.phone || "",
        website,
        broker: data.business?.broker || false,
        country: data.business?.country || "",
        imprint_url: imprintUrl,
        privacy_policy_url: privacyUrl,
      });
      setHasWebsite(!!(website || imprintUrl || privacyUrl));
    }
  }, [data]);

  // Debounced username availability check
  useEffect(() => {
    const checkUsernameAvailability = async (username: string) => {
      if (!username || username === originalUsername) {
        setUsernameError("");
        setUsernameAvailable(null);
        return;
      }
      if (username.length < 3) {
        setUsernameError("Benutzername muss mindestens 3 Zeichen lang sein");
        setUsernameAvailable(false);
        return;
      }
      if (!/^[a-z0-9._-]+$/i.test(username)) {
        setUsernameError(
          "Benutzername darf nur Buchstaben, Zahlen, Punkt, Unterstrich und Bindestrich enthalten",
        );
        setUsernameAvailable(false);
        return;
      }
      setUsernameChecking(true);
      setUsernameError("");
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/auth/check-username?username=${encodeURIComponent(username)}`,
        );
        const result = await response.json();
        if (response.ok) {
          if (result.available) {
            setUsernameAvailable(true);
            setUsernameError("");
          } else {
            setUsernameAvailable(false);
            setUsernameError("Dieser Benutzername ist bereits vergeben");
          }
        } else {
          setUsernameError(result.message || "Fehler beim Überprüfen des Benutzernamens");
          setUsernameAvailable(false);
        }
      } catch {
        setUsernameError("Fehler beim Überprüfen des Benutzernamens");
        setUsernameAvailable(false);
      } finally {
        setUsernameChecking(false);
      }
    };

    const timeoutId = setTimeout(() => {
      if (profile.username && profile.username !== originalUsername) {
        checkUsernameAvailability(profile.username);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [profile.username, originalUsername]);

  useEffect(() => {
    if (addresses && addresses.length > 0) {
      const userAddress = addresses[0];
      setFormData((prev) => {
        if (prev.address !== userAddress.address || prev.city !== userAddress.city) {
          return {
            ...prev,
            address: userAddress.address || "",
            address2: userAddress.address2 || "",
            city: userAddress.city || "",
            postal_code: userAddress.postal_code || "",
            state: userAddress.state || "",
            country: userAddress.country || "",
          };
        }
        return prev;
      });
    }

    if (currentAdvisor) {
      const website = currentAdvisor.website || "";
      const brokerStatus = currentAdvisor.broker || false;
      const companyId = currentAdvisor.company_id || "";

      setFormData((prev) => {
        const brokerChanged = prev.broker !== brokerStatus;
        const companyChanged = selectedCompanyId !== companyId;
        if (brokerChanged || companyChanged || prev.website !== website) {
          return {
            ...prev,
            broker: brokerStatus,
            website,
            company_name: data?.business?.company_name || "",
            phone: data?.business?.phone || "",
          };
        }
        return prev;
      });

      if (selectedCompanyId !== companyId) {
        setSelectedCompanyId(companyId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses, currentAdvisor, data, isSubmitting]);

  // Prefill address fields from linked Google office when address is empty
  useEffect(() => {
    const office = google.googleStatus?.linked_office;
    if (!office || isSubmitting) return;
    setFormData((prev) => {
      const hasAnyAddress = Boolean(
        prev.address || prev.city || prev.state || prev.postal_code || prev.country,
      );
      if (hasAnyAddress) return prev;
      const addr = (office as any)?.address_json || {};
      const addressLines = Array.isArray(addr?.addressLines)
        ? addr.addressLines.filter(Boolean)
        : [];
      return {
        ...prev,
        company_name: (office as any)?.title || prev.company_name,
        phone: (office as any)?.phone || prev.phone,
        address: addressLines.join(", ") || prev.address,
        postal_code: addr?.postalCode || prev.postal_code,
        city: addr?.locality || prev.city,
        state: addr?.administrativeArea || prev.state,
        country: addr?.regionCode || prev.country,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google.googleStatus?.linked_office?.location_name, isSubmitting]);

  useEffect(() => {
    if (currentAdvisor) {
      setOfferFormData({
        about: currentAdvisor.about || "",
        service_title: currentAdvisor.service_title || "",
        service_details: currentAdvisor.service_details || "",
        service_category_id: currentAdvisor.service_category_id || "",
      });
      if (currentAdvisor.service_category_id) {
        setSelectedCategoryId(currentAdvisor.service_category_id);
      }
    }
  }, [currentAdvisor]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleAddressSelected = (addressData: any) => {
    setFormData((prev) => ({
      ...prev,
      address: addressData.address,
      city: addressData.city,
      state: addressData.state,
      country: addressData.country,
      postal_code: addressData.postal_code,
    }));
    setCoordinates({ lat: addressData.lat, lng: addressData.lng });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewImage(URL.createObjectURL(file));
    }
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile.username !== originalUsername && !usernameAvailable) {
      toast.error(usernameError || "Bitte wähle einen verfügbaren Benutzernamen");
      return;
    }
    setIsSubmitting(true);
    const updatePromises: Promise<any>[] = [];
    if (profile.first_name || profile.last_name || profile.username) {
      updatePromises.push(
        dispatch(
          updateBasicProfile({
            username: profile.username,
            first_name: profile.first_name,
            last_name: profile.last_name,
          }),
        ).unwrap(),
      );
    }
    if (selectedFile) {
      updatePromises.push(dispatch(updateProfilePicture(selectedFile)).unwrap());
    }
    Promise.all(updatePromises)
      .then(() => {
        toast.success("Your profile has been successfully updated!");
        setIsSubmitting(false);
        setSelectedFile(null);
      })
      .catch((error) => {
        toast.error(
          typeof error === "string" ? error : "Unable to update your profile. Please try again.",
        );
        setIsSubmitting(false);
      });
  };

  const handleBusinessInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (addresses && addresses.length > 0) {
        const existingAddress = addresses[0];
        await dispatch(
          updateUserAddress({
            id: existingAddress.id,
            data: {
              address: formData.address,
              address2: formData.address2,
              city: formData.city,
              postal_code: formData.postal_code,
              state: formData.state,
              country: formData.country,
              lat: coordinates.lat || existingAddress.latitude || 0,
              lng: coordinates.lng || existingAddress.longitude || 0,
              is_deleted: false,
            },
          }),
        ).unwrap();
      } else if (user?.id) {
        await dispatch(
          createUserAddress({
            userId: user.id,
            address: formData.address,
            address2: formData.address2,
            city: formData.city,
            postal_code: formData.postal_code,
            state: formData.state,
            country: formData.country,
            lat: coordinates.lat || 0,
            lng: coordinates.lng || 0,
            is_deleted: false,
          }),
        ).unwrap();
      }

      const finalCompanyId = formData.broker ? null : selectedCompanyId || null;
      const finalBrokerStatus = selectedCompanyId ? false : formData.broker;
      const businessData = {
        company_name: formData.company_name,
        address: formData.address,
        address2: formData.address2,
        phone: formData.phone,
        website: formData.website,
        city: formData.city,
        postal_code: formData.postal_code,
        state: formData.state,
        country: formData.country,
        company_id: finalCompanyId,
        broker: finalBrokerStatus,
        imprint_url: formData.imprint_url,
        privacy_policy_url: formData.privacy_policy_url,
      };
      await dispatch(updateBusinessInfo(businessData)).unwrap();
      setFormData((prev) => ({ ...prev, broker: finalBrokerStatus }));
      setSelectedCompanyId(finalCompanyId || "");
      await dispatch(fetchAdvisorProfile());
      toast.success("Business profile updated successfully");
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message || "Failed to update business profile" : "Failed to update business profile",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await dispatch(
        updateAdvisorProfile({
          about: offerFormData.about,
          service_title: offerFormData.service_title,
          service_details: offerFormData.service_details,
          service_category_id: selectedCategoryId,
          broker: currentAdvisor?.broker || false,
          is_visible: currentAdvisor?.is_visible || true,
          freelancer: currentAdvisor?.freelancer || false,
          advisor_contract_accepted: currentAdvisor?.advisor_contract_accepted || false,
          terms_and_conditions: currentAdvisor?.terms_and_conditions || false,
          commission_level_settler: currentAdvisor?.commission_level_settler || 0,
          commission_level_closer: currentAdvisor?.commission_level_closer || 0,
        }),
      ).unwrap();
      toast.success("Dein Angebot wurde erfolgreich aktualisiert!");
    } catch (error) {
      toast.error(
        typeof error === "string"
          ? error
          : "Dein Angebot konnte nicht aktualisiert werden. Bitte versuche es erneut.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  );
  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: c.id, label: c.name })),
    [companies],
  );

  const handleCompanyChange = (companyId: string) => {
    setSelectedCompanyId(companyId);
    const selectedCompany = companies.find((c) => c.id === companyId);
    if (selectedCompany) {
      setFormData((prev) => ({ ...prev, company_name: selectedCompany.name, broker: false }));
    } else {
      setFormData((prev) => ({ ...prev, company_name: "" }));
    }
  };

  const handleLinksSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    dispatch(
      updateSocialLinks({
        facebook_url: links.facebook_url,
        instagram_url: links.instagram_url,
        linkedin_url: links.linkedin_url,
        tiktok_url: links.tiktok_url,
        twitter_url: links.twitter_url,
        website: hasWebsite ? formData.website : undefined,
      }),
    )
      .unwrap()
      .then(() => toast.success("Your social media profiles have been successfully updated!"))
      .catch((error) =>
        toast.error(
          typeof error === "string"
            ? error
            : "Failed to update social media profiles. Please try again.",
        ),
      )
      .finally(() => setIsSubmitting(false));
  };

  const handleBrokerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isChecked = e.target.checked;
    setFormData((prev) => ({
      ...prev,
      broker: isChecked,
      company_name: isChecked ? "" : prev.company_name,
    }));
    if (isChecked) setSelectedCompanyId("");
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      if (
        (name === "website" || name === "imprint_url" || name === "privacy_policy_url") &&
        value.trim()
      ) {
        setHasWebsite(true);
      }
      return { ...prev, [name]: value };
    });
  };

  const handleLinksChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLinks((prev) => ({ ...prev, [name]: value }));
  };

  const handleOfferFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setOfferFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (data: {
    email: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    dispatch(
      updatePassword({
        current_password: data.currentPassword,
        new_password: data.newPassword,
        confirm_password: data.confirmPassword,
      }),
    )
      .unwrap()
      .then(() => toast.success("Password updated successfully!"))
      .catch((error) =>
        toast.error(
          typeof error === "string" ? error : "Failed to update password. Please try again.",
        ),
      );
  };

  // ── Tabs ───────────────────────────────────────────────────────────────────

  const tabs = [
    { id: "profile", label: "Mein Profil", href: "#profile" },
    { id: "company", label: "Mein Unternehmen", href: "#company" },
    { id: "offer", label: "Mein Angebot", href: "#offer" },
    { id: "social", label: "Social-Media Profile", href: "#social" },
    { id: "security", label: "Sicherheit", href: "#security" },
    { id: "contract", label: "Rechtliches", href: "#contract" },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case "profile":
        return (
          <ProfileTab
            profile={profile}
            setProfile={setProfile}
            previewImage={previewImage}
            selectedFile={selectedFile}
            isSubmitting={isSubmitting}
            usernameError={usernameError}
            usernameChecking={usernameChecking}
            usernameAvailable={usernameAvailable}
            originalUsername={originalUsername}
            setUsernameError={setUsernameError}
            setUsernameAvailable={setUsernameAvailable}
            onSubmit={handleProfileSubmit}
            onImageChange={handleImageChange}
            canUseGoogleIntegrations={canUseGoogleIntegrations}
            googleStatus={google.googleStatus}
            isConnectingGoogle={google.isConnectingGoogle}
            onOpenGoogleOnboarding={google.openOnboarding}
            onDisconnectGoogle={google.handleDisconnectGoogle}
          />
        );
      case "company":
        return (
          <CompanyTab
            formData={formData}
            setFormData={setFormData}
            hasWebsite={hasWebsite}
            setHasWebsite={setHasWebsite}
            isSubmitting={isSubmitting}
            selectedCompanyId={selectedCompanyId}
            companyOptions={companyOptions}
            onSubmit={handleBusinessInfoSubmit}
            onChange={handleChange}
            onBrokerChange={handleBrokerChange}
            onCompanyChange={handleCompanyChange}
            onAddressSelected={handleAddressSelected}
          />
        );
      case "offer":
        return (
          <OfferTab
            offerFormData={offerFormData}
            selectedCategoryId={selectedCategoryId}
            categoryOptions={categoryOptions}
            isSubmitting={isSubmitting}
            onSubmit={handleOfferSubmit}
            onCategoryChange={setSelectedCategoryId}
            onChange={handleOfferFormChange}
          />
        );
      case "social":
        return (
          <SocialTab
            links={links}
            isSubmitting={isSubmitting}
            onSubmit={handleLinksSubmit}
            onChange={handleLinksChange}
          />
        );
      case "security":
        return (
          <PasswordChangeForm onSubmit={handlePasswordChange} isSubmitting={isSubmitting} />
        );
      case "contract":
        return <AdvisorLegalConsentsView />;
      default:
        return <div>Wähle einen Tab, um den Inhalt anzuzeigen</div>;
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="w-full my-4 p-4 xsm:px-[20px]">
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <Head>
        <title>Berater-Profil</title>
        <meta name="description" content="Berater-Profil Verwaltungsseite" />
      </Head>

      <div className="mb-6">
        <h1 className="text-3xl text-[#212529] font-semibold flex items-center">
          <span className="mr-2">
            <FaUser />
          </span>
          Berater-Profil
        </h1>
      </div>

      <div className="mb-4">
        <nav className="flex flex-wrap space-x-2" aria-label="Profile navigation">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              onClick={(e) => {
                e.preventDefault();
                setActiveTab(tab.id);
              }}
              className={`py-2 px-3 text-[16px] font-medium ${
                activeTab === tab.id
                  ? "text-[#495057] border rounded-md border-[#DEE2E6] border-b-0"
                  : "text-[#0D6EFD] hover:text-[#0A58CA] border-b border-[#DEE2E6]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>

      <div>{renderTabContent()}</div>

      <GoogleOnboardingModal
        open={google.showGoogleOnboarding}
        onOpenChange={google.setShowGoogleOnboarding}
        googleStep={google.googleStep}
        setGoogleStep={google.setGoogleStep}
        googleStepStatus={google.googleStepStatus}
        setGoogleStepStatus={google.setGoogleStepStatus}
        googleStepResult={google.googleStepResult}
        setGoogleStepResult={google.setGoogleStepResult}
        googleOnboardingLoading={google.googleOnboardingLoading}
        googleStatus={google.googleStatus}
        gmbLocations={google.gmbLocations}
        setGmbLocations={google.setGmbLocations}
        gmbLocationsLoading={google.gmbLocationsLoading}
        gmbLocationsFetched={google.gmbLocationsFetched}
        setGmbLocationsFetched={google.setGmbLocationsFetched}
        gmbLinkingName={google.gmbLinkingName}
        gmbAccountName={google.gmbAccountName}
        gmbLinkedLocation={google.gmbLinkedLocation}
        setGmbLinkedLocation={google.setGmbLinkedLocation}
        gmbReviewStats={google.gmbReviewStats}
        gmbReviewPreview={google.gmbReviewPreview}
        gmbImportedTotal={google.gmbImportedTotal}
        gmbImporting={google.gmbImporting}
        gmbImportProgress={google.gmbImportProgress}
        gmbImportError={google.gmbImportError}
        setGmbImportError={google.setGmbImportError}
        googleCalendars={google.googleCalendars}
        googleCalendarsLoading={google.googleCalendarsLoading}
        googleCalendarSelecting={google.googleCalendarSelecting}
        googleCalendarMessage={google.googleCalendarMessage}
        onGoogleStep1={google.handleGoogleStep1}
        onFetchGmbLocations={google.handleFetchGmbLocations}
        onLinkGmbOffice={google.handleLinkGmbOffice}
        onImportReviews={google.handleImportReviews}
        onFetchGoogleCalendars={google.handleFetchGoogleCalendars}
        onSelectGoogleCalendar={google.handleSelectGoogleCalendar}
      />
    </div>
  );
};

export default ManageProfilePage;
