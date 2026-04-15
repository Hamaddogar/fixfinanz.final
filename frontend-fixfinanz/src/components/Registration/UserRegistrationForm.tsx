/* eslint-disable  @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { registerUser } from "@/redux/slices/authSlice";
import { checkEmailExists, clearEmailCheck, resetEmailCheck } from "@/redux/slices/usersSlice";
import { FcGoogle } from "react-icons/fc";
import { FaCheckCircle, FaHandshake, FaUser, FaExclamationTriangle, FaTimes } from "react-icons/fa";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FiClock } from "react-icons/fi";
import { MdComputer } from "react-icons/md";
import TermsAndConditions from "@/app/(admin)/components/Advisor/Terms";
import SimpleAddressAutocomplete from "@/components/google-map/AddressAutocomplete";
import PasswordInput, { validatePassword } from "@/components/common/PasswordInput";
import Link from "next/link";

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  additional_address: string; // Honeypot field for spam prevention
}

interface ContactData {
  salutation: string;
  dateOfBirth: string;
  street: string;
  postalCode: string;
  city: string;
  state: string;
  phone: string;
}

interface TermsData {
  termsAccepted: boolean;
  dataProtectionAccepted: boolean;
  consentAccepted: boolean;
}

const MultiStepRegistration = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);

  // Add debounce timer for email checking
  const [emailCheckTimer, setEmailCheckTimer] = useState<NodeJS.Timeout | null>(null);

  // Step 1: Basic Registration Data
  const [formData, setFormData] = useState<FormData>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    additional_address: "", // Honeypot field - must remain empty
  });

  // Step 2: Contact Information
  const [contactData, setContactData] = useState<ContactData>({
    salutation: "Mr.",
    dateOfBirth: "",
    street: "",
    postalCode: "",
    city: "",
    state: "",
    phone: "",
  });

  // Step 4: Terms Data
  const [termsData, setTermsData] = useState<TermsData>({
    termsAccepted: false,
    dataProtectionAccepted: false,
    consentAccepted: false,
  });

  // Get email check state from Redux
  const {
    emailCheckLoading,
    emailExists
  } = useSelector((state: RootState) => state.users);

  const { error } = useSelector((state: RootState) => state.auth);

  // Email validation helper
  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Debounced email validation function
  const debouncedEmailCheck = useCallback((email: string) => {
    if (emailCheckTimer) {
      clearTimeout(emailCheckTimer);
    }

    const timer = setTimeout(() => {
      if (email && isValidEmail(email)) {
        dispatch(checkEmailExists({ email }));
      } else {
        dispatch(resetEmailCheck());
      }
    }, 800); // Wait 800ms after user stops typing

    setEmailCheckTimer(timer);
  }, [dispatch, emailCheckTimer]);

  // Handle email change with validation
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const email = e.target.value;
    setFormData({ ...formData, email });

    // Reset email check state when user starts typing
    if (email !== formData.email) {
      dispatch(resetEmailCheck());
    }

    // Start debounced email check
    debouncedEmailCheck(email);
  };

  // Restore Account Modal Component
  const RestoreAccountModal = () => {
    if (!showRestoreModal) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-md w-full p-6 relative">
          <button
            onClick={() => setShowRestoreModal(false)}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
          >
            <FaTimes className="w-5 h-5" />
          </button>

          <div className="text-center">
            <div className="mb-4">
              <FaExclamationTriangle className="w-12 h-12 text-yellow-500 mx-auto" />
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Email Already Registered
            </h3>

            <p className="text-sm text-gray-600 mb-6">
              The email <strong>{formData.email}</strong> is already associated with an account.
              Would you like to restore your account or sign in instead?
            </p>

            <div className="space-y-3">
              <button
                onClick={() => {
                  setShowRestoreModal(false);
                  router.push("/password-reset");
                }}
                className="w-full px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors duration-200 font-medium"
              >
                Restore Your Account
              </button>

              <button
                onClick={() => {
                  setShowRestoreModal(false);
                  router.push("/login");
                }}
                className="w-full px-4 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 transition-colors duration-200 font-medium"
              >
                Sign In Instead
              </button>

              <button
                onClick={() => setShowRestoreModal(false)}
                className="w-full px-4 py-2 border border-gray-300 text-gray-700 text-sm rounded-md hover:bg-gray-50 transition-colors duration-200"
              >
                Use Different Email
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Email validation status component
  const EmailValidationStatus = () => {
    if (!formData.email) return null;

    if (!isValidEmail(formData.email)) {
      return (
        <div className="flex items-center gap-2 mt-1 text-red-500 text-sm">
          <FaExclamationTriangle className="w-4 h-4" />
          <span>Please enter a valid email address</span>
        </div>
      );
    }

    if (emailCheckLoading) {
      return (
        <div className="flex items-center gap-2 mt-1 text-blue-500 text-sm">
          <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
          <span>Checking email availability...</span>
        </div>
      );
    }

    if (emailExists) {
      return (
        <div className="mt-1 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2 text-red-500 text-sm mb-2">
            <FaExclamationTriangle className="w-4 h-4" />
            <span>This email is already registered.</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => router.push("/password-reset")}
              className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors duration-200 font-medium"
            >
              Restore Your Account
            </button>
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="px-4 py-2 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 transition-colors duration-200 font-medium"
            >
              Sign In Instead
            </button>
          </div>
        </div>
      );
    }

    if (formData.email && isValidEmail(formData.email) && !emailCheckLoading && !emailExists) {
      return (
        <div className="flex items-center gap-2 mt-1 text-green-500 text-sm">
          <FaCheckCircle className="w-4 h-4" />
          <span>Email is available</span>
        </div>
      );
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Email validation checks
    if (!isValidEmail(formData.email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (emailCheckLoading) {
      toast.error("Please wait while we check your email");
      return;
    }

    if (emailExists) {
      setShowRestoreModal(true);
      return;
    }

    // Validate password with new requirements
    const passwordValidation = validatePassword(formData.password);
    if (!passwordValidation.isValid) {
      toast.error("Please meet all password requirements");
      return;
    }

    setIsLoading(true);

    try {
      // Simulating API call
      setTimeout(() => {
        setIsLoading(false);
        setCurrentStep(2);
      }, 1500);
    } catch (error: unknown) {
      setIsLoading(false);
      if (error instanceof Error) {
        console.log(error);
      } else {
        console.log("Failed to register user");
      }
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactData.dateOfBirth || !contactData.street || !contactData.city) {
      toast.error("Please fill in all required fields");
      return;
    }
    setCurrentStep(3);
  };

  const handleBrokerageNext = () => {
    setCurrentStep(4);
  };

  const handleTermsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termsData.termsAccepted) {
      toast.error("Please accept the terms and conditions");
      return;
    }
    if (!termsData.dataProtectionAccepted) {
      toast.error("Please accept the privacy policy");
      return;
    }
    setCurrentStep(5);
  };

  const handleGoogleSignup = () => {
    toast.info("Google signup feature coming soon!");
  };

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  // Cleanup email check timer on unmount
  useEffect(() => {
    return () => {
      if (emailCheckTimer) {
        clearTimeout(emailCheckTimer);
      }
      dispatch(clearEmailCheck());
    };
  }, [emailCheckTimer, dispatch]);

  // Address autocomplete handler
  const handleAddressSelected = (addressData: any) => {
    setContactData(prev => ({
      ...prev,
      street: addressData.address,
      city: addressData.city,
      state: addressData.state,
      postalCode: addressData.postal_code,
    }));
  };


  const handleFinalSubmit = async () => {
    // Honeypot spam detection
    if (formData.additional_address) {
      // Silent rejection - bot detected
      console.log("Spam submission detected and blocked");
      toast.error("Unable to process registration. Please try again.");
      return;
    }
    
    setIsLoading(true);

    try {
      const resultAction = await dispatch(
        registerUser({
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email || "",
          lead_email: formData.email || "",
          password: formData.password,
          role: "user",
          category_id: "c2e47f28-4ccc-47e8-ab6b-930e71e9941f",
          avatar_url: null,
          username: null,
          phone: contactData.phone || null,
          company: "",
          isBroker: false,
          address: contactData.street,
          postal_code: contactData.postalCode,
          city: contactData.city,
          state: contactData.state,
          country: "",
          website: null,
          accept_terms: termsData.termsAccepted,
          accept_privacy_policy: termsData.dataProtectionAccepted,
          dob: contactData.dateOfBirth,
          salutation: contactData.salutation,
        })
      );

      setIsLoading(false);

      if (registerUser.fulfilled.match(resultAction)) {
        toast.success(
          "Registration successful! Please check your email for verification."
        );

        // Set flag for unverified-user page to start timer automatically
        localStorage.setItem("justRegistered", "true");

        // Redirect to unverified-user page
        router.push("/unverified-user?from=registration");
      } else {
        const errorMessage =
          typeof resultAction.payload === "string"
            ? resultAction.payload
            : "Registration failed";
        toast.error(errorMessage);
      }
    } catch (error) {
      setIsLoading(false);
      if (error instanceof Error) {
        toast.error(error.message || "An error occurred during registration");
      } else {
        toast.error("An error occurred during registration");
      }
    }
  };

  const goBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Get step title
  const getStepTitle = () => {
    switch (currentStep) {
      case 1:
        return "Jetzt kostenlos registrieren";
      case 2:
        return "Kontaktinformationen";
      case 3:
        return "Maklermandat";
      case 4:
        return "AGB akzeptieren";
      case 5:
        return "Vorschau";
      default:
        return "Registrierung";
    }
  };

  // Check if we can proceed from step 1
  const canProceedFromStep1 = () => {
    if (!formData.firstName || !formData.email || !formData.password) return false;
    if (!isValidEmail(formData.email)) return false;
    if (emailCheckLoading) return false;
    if (emailExists) return false;
    // Validate password with new requirements
    const passwordValidation = validatePassword(formData.password);
    if (!passwordValidation.isValid) return false;
    return true;
  };

  // Step 1: Original Registration Form with Email Validation
  const renderStep1 = () => (
    <>
      <div className="my-6">
        <p className="text-center text-secondary pb-3 border-b border-[#D8D8D8]">
          Wie möchtest du <span className="font-bold">FixFinanz</span> nutzen?
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 mx-auto max-w-[500px] px-6"
      >
        <div>
          <label className="block text-md text-secondary font-roboto mb-1">
            Vorname <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="Dein Vorname"
            value={formData.firstName}
            onChange={(e) =>
              setFormData({ ...formData, firstName: e.target.value })
            }
            onBlur={(e) => {
              if (e.target.value && e.target.value.length < 2) {
                toast.warn("Der Vorname sollte mindestens 2 Zeichen lang sein");
              }
            }}
            className="placeholder:text-[#6C757D] w-full p-4 outline-none duration-300 hover:border-blue-600 border-b border-[#D8D8D8] rounded-b"
            required
          />
        </div>

        <div>
          <label className="block text-md text-secondary font-roboto mb-1">
            Nachname
          </label>
          <input
            type="text"
            placeholder="Dein Nachname"
            value={formData.lastName}
            onChange={(e) =>
              setFormData({ ...formData, lastName: e.target.value })
            }
            className="placeholder:text-[#6C757D] w-full p-4 outline-none duration-300 hover:border-blue-600 border-b border-[#D8D8D8] rounded-b"
          />
        </div>

        <div>
          <label className="block text-md text-secondary font-roboto mb-1">
            E-Mail-Adresse <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            placeholder="Deine E-Mail-Adresse"
            value={formData.email}
            onChange={handleEmailChange}
            className={`placeholder:text-[#6C757D] w-full p-4 outline-none duration-300 border-b rounded-b ${emailExists
              ? 'border-red-500 hover:border-red-600'
              : 'border-[#D8D8D8] hover:border-blue-600'
              }`}
            required
          />
          <EmailValidationStatus />
        </div>

        <PasswordInput
          value={formData.password}
          onChange={(e) =>
            setFormData({ ...formData, password: e.target.value })
          }
          placeholder="Passwort festlegen"
          className="placeholder:text-[#6C757D] w-full p-4 outline-none duration-300 hover:border-blue-600 border-b border-[#D8D8D8] rounded-b"
        />

        <div className="flex justify-between items-center gap-4 mt-6">
          <button
            type="button"
            className="px-6 py-2 bg-[#212529] font-roboto text-white rounded-xl"
            onClick={() => router.push("/login")}
          >
            Zurück
          </button>
          <button
            type="submit"
            disabled={!canProceedFromStep1()}
            className={`btn-shine min-h-[50px] hover:bg-[#1778F2] py-0 font-medium font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] px-6 text-white rounded-xl ${
              !canProceedFromStep1() ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? (
              <div className="flex items-center justify-center">
                <svg
                  className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Konto wird erstellt...
              </div>
            ) : (
                "Registrierung abschließen"
            )}
          </button>
        </div>
      </form>
    </>
  );

  // Step 2: Contact Information with Address Autocomplete
  const renderStep2 = () => (
    <>
      <div className="my-6">
        <p className="text-center text-secondary pb-3 border-b border-[#D8D8D8]">
          Bitte gib deine Daten ein.
        </p>
      </div>

      <form
        onSubmit={handleContactSubmit}
        className="space-y-6 mx-auto max-w-[500px] px-6"
      >
        <div>
          <label className="block text-lg font-bold mb-4">Anrede</label>
          <div className="flex gap-6">
            <label className="flex items-center">
              <input
                type="radio"
                name="salutation"
                value="Mr."
                checked={contactData.salutation === "Mr."}
                onChange={(e) =>
                  setContactData({
                    ...contactData,
                    salutation: e.target.value,
                  })
                }
                className="mr-2 font-bold"
              />
              Herr
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                name="salutation"
                value="woman"
                checked={contactData.salutation === "woman"}
                onChange={(e) =>
                  setContactData({
                    ...contactData,
                    salutation: e.target.value,
                  })
                }
                className="mr-2 font-bold"
              />
              Frau
            </label>
          </div>
        </div>

        <div>
          <label className="block text-base font-medium mb-2">
            Geburtsdatum (TT.MM.JJJJ) <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={contactData.dateOfBirth}
            onChange={(e) =>
              setContactData({ ...contactData, dateOfBirth: e.target.value })
            }
            className="w-full p-3 border-b-2 border-gray-300 focus:border-blue-500 outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-md font-bold mb-2">
            Straße, Hausnummer <span className="text-red-500">*</span>
          </label>
          <SimpleAddressAutocomplete
            value={contactData.street}
            onChange={(value) => setContactData(prev => ({ ...prev, street: value }))}
            onAddressSelected={handleAddressSelected}
            placeholder="Geben Sie Ihre Adresse ein..."
            className="w-full p-3 border-b-2 border-gray-300 focus:border-blue-500 outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-md font-bold mb-2">Postleitzahl</label>
            <input
              type="text"
              placeholder="Postleitzahl"
              value={contactData.postalCode}
              onChange={(e) =>
                setContactData({ ...contactData, postalCode: e.target.value })
              }
              className="w-full p-3 border-b-2 border-gray-300 focus:border-blue-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-md font-bold mb-2">Stadt</label>
            <input
              type="text"
              placeholder="Stadt"
              value={contactData.city}
              onChange={(e) =>
                setContactData({ ...contactData, city: e.target.value })
              }
              className="w-full p-3 border-b-2 border-gray-300 focus:border-blue-500 outline-none"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-md font-bold mb-2">Telefonnummer</label>
            <input
              type="tel"
              placeholder="Deine Telefonnummer"
              value={contactData.phone}
              onChange={(e) =>
                setContactData({ ...contactData, phone: e.target.value })
              }
              className="w-full p-3 border-b-2 border-gray-300 focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="flex justify-between pt-6">
          <button
            type="button"
            onClick={goBack}
            className="px-8 py-3 bg-gray-800 text-white rounded-lg font-medium"
          >
            Zurück
          </button>
          <button
            type="submit"
            className="btn-shine min-h-[50px] hover:bg-[#1778F2] py-0 font-medium font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] px-6 text-white rounded-xl"
          >
            Weiter
          </button>
        </div>
      </form>
    </>
  );

  // Step 3: Brokerage Mandate
  const renderStep3 = () => (
    <>
      <div className="my-6">
        <p className="text-center text-secondary pb-3 border-b border-[#D8D8D8]">
          In den nächsten Minuten wird Fixfinanz.de dein digitaler Versicherungsmakler.
        </p>
      </div>

      <div className="mx-auto max-w-[500px] px-6">
        <h3 className="text-2xl font-bold mb-6 text-center">Deine Vorteile</h3>

        <div className="space-y-6">
          <div className="flex items-start gap-4">
            <FiClock size={23} className="mt-1" />
            <div>
              <h4 className="text-xl font-bold mb-2">
                Rundum versichert - zum besten Preis
              </h4>
              <p className="text-gray-600">
                Erhalte stets den besten Schutz für deine individuelle
                Versicherungssituation.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <MdComputer size={23} className="mt-1" />
            <div>
              <h4 className="text-xl font-bold mb-2">
                Alles an einem Ort
              </h4>
              <p className="text-gray-600">
                Mit Fixfinanz verwaltest und optimierst du all deine Verträge
                digital.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <FaUser size={40} className="mb-1" />
            <div>
              <h4 className="text-xl font-bold mb-2">100% kostenloser Service</h4>
              <p className="text-gray-600">
                Fixfinanz ist für dich dauerhaft kostenlos. Als Versicherungsmakler erhalten wir von den Versicherungsgesellschaften eine Provision für die Verwaltung deiner Versicherungen.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <FaHandshake size={24} className=" mt-1" />
            <div>
              <h4 className="text-xl font-bold mb-2">Volle Kontrolle</h4>
              <p className="text-gray-600">
                Du entscheidest über Änderungen. Das Mandat kann jederzeit widerrufen werden.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-between pt-8">
          <button
            onClick={goBack}
            className="px-8 py-3 bg-gray-800 text-white rounded-lg font-medium"
          >
            Zurück
          </button>
          <button
            onClick={handleBrokerageNext}
            className="btn-shine min-h-[50px] hover:bg-[#1778F2] py-0 font-medium font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] px-6 text-white rounded-xl"
          >
            Weiter
          </button>
        </div>
      </div>
    </>
  );

  // Step 4: Terms and Conditions
  const renderStep4 = () => (
    <>
      <div className="my-6">
        <p className="text-center text-secondary pb-3 border-b border-[#D8D8D8]">
          Du bist nur noch einen Schritt davon entfernt, deine Versicherungssituation digital und mühelos zu verwalten!
        </p>
        <div className="text-center mt-4">
          <a href="#" className="text-blue-500 underline">
            Mehr Informationen zum Maklermandat
          </a>
        </div>
      </div>

      <form onSubmit={handleTermsSubmit} className="space-y-6  px-12 sm:px-8 xsm:px-8">
        <div className="space-y-3">
          {/* Scrollable Terms and Conditions */}
          <div className="border border-gray-300 rounded-lg p-4 max-h-64 overflow-y-auto bg-gray-50">
            <TermsAndConditions />
          </div>

          <div className="space-y-2">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={termsData.termsAccepted}
                onChange={(e) =>
                  setTermsData({
                    ...termsData,
                    termsAccepted: e.target.checked,
                  })
                }
                className="mt-1"
                required
              />
              <span className="text-sm">
                Ich akzeptiere die
                <Link href="/agb" className="text-blue-600 underline ml-1" target="_blank">
                  Allgemeinen Geschäftsbedingungen
                </Link>
                <span className="text-red-500">*</span>
              </span>
            </label>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={termsData.dataProtectionAccepted}
                onChange={(e) =>
                  setTermsData({
                    ...termsData,
                    dataProtectionAccepted: e.target.checked,
                  })
                }
                className="mt-1"
                required
              />
              <span className="text-sm">
                Ich habe die
                <Link href="/datenschutz" className="text-blue-600 underline ml-1" target="_blank">
                  Datenschutzerklärung
                </Link>{" "}
                gelesen und akzeptiere sie <span className="text-red-500">*</span>
              </span>
            </label>
          </div>
        </div>

        <div className="flex justify-between pt-6">
          <button
            type="button"
            onClick={goBack}
            className="px-8 py-3 bg-gray-800 text-white rounded-lg font-medium"
          >
            Zurück
          </button>
          <button
            type="submit"
            className="btn-shine min-h-[50px] hover:bg-[#1778F2] py-0 font-medium font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] px-6 text-white rounded-xl"
          >
            Weiter
          </button>
        </div>
      </form>
    </>
  );

  // Step 5: Preview
  const renderStep5 = () => (
    <>
      <div className="my-6">
        <p className="text-center text-secondary pb-3 border-b border-[#D8D8D8]">
          Bitte überprüfen Sie Ihre Angaben erneut
        </p>
      </div>

      <div className="mx-auto max-w-[500px] px-6">
        <div className="space-y-4 text-lg">
          <div className="flex">
            <span className="font-medium w-32">Vollständiger Name:</span>
            <span>
              {contactData.salutation} {formData.firstName} {formData.lastName}
            </span>
          </div>

          <div className="flex">
            <span className="font-medium w-32">Geburtsdatum:</span>
            <span>{contactData.dateOfBirth}</span>
          </div>

          <div className="flex">
            <span className="font-medium w-32">E-Mail:</span>
            <span>{formData.email}</span>
          </div>

          <div className="flex">
            <span className="font-medium w-32">Adresse:</span>
            <span>
              {contactData.street}, {contactData.postalCode}
            </span>
          </div>

          <div className="flex">
            <span className="font-medium w-32">Stadt, Bundesland:</span>
            <span>
              {contactData.city}, {contactData.state}
            </span>
          </div>

          {contactData.phone && (
            <div className="flex">
              <span className="font-medium w-32">Telefon:</span>
              <span>{contactData.phone}</span>
            </div>
          )}
        </div>

        {/* Honeypot field - hidden from users, visible to bots */}
        <div className="" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} aria-hidden="true">
          <label htmlFor="additional_address">Zusätzliche Adresse</label>
          <input
            type="text"
            id="additional_address"
            name="additional_address"
            value={formData.additional_address}
            onChange={(e) => setFormData({ ...formData, additional_address: e.target.value })}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div className="flex justify-between pt-8">
          <button
            onClick={goBack}
            className="px-8 py-3 bg-gray-800 text-white rounded-lg font-medium"
          >
            Zurück
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={isLoading}
            className={`btn-shine min-h-[50px] hover:bg-[#1778F2] py-0 font-medium font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] px-6 text-white rounded-xl ${
              isLoading ? "opacity-70 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? (
              <div className="flex items-center justify-center">
                <svg
                  className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Konto wird erstellt...
              </div>
            ) : (
                "Konto erstellen"
            )}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-no-repeat bg-cover bg-center bg-fixed" style={{ backgroundImage: "url('/path-to-your-background-image.jpg')" }}>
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

      {/* Restore Account Modal */}
      <RestoreAccountModal />

      <div className="flex gap-8 w-full sm:flex-col xsm:flex-col">
        <div className="bg-white max-w-[800px] sm:max-w-full h-full w-full rounded-2xl pb-4">
          <h2 className="text-xl font-bold rounded-t-2xl text-white bg-base py-3 px-4 text-center">
            {getStepTitle()}
          </h2>

          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
          {currentStep === 4 && renderStep4()}
          {currentStep === 5 && renderStep5()}

          <div className="text-center my-4 px-6">
            <p className="font-roboto py-6">oder</p>
            <button
              type="button"
              className="flex items-center justify-center border-none shadow-xl py-3 w-full bg-white mt-2 p-2 text-secondary rounded"
              onClick={handleGoogleSignup}
            >
              <FcGoogle className="text-xl mr-2" />
              Registrierung mit Google
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 mt-4 px-6">
            <p className="font-roboto text-[#817081]">
              Hast du bereits ein Konto?
            </p>
            <button
              type="button"
              className="bg-[#1477BB] text-white font-roboto px-3 py-[6px] rounded-md"
              onClick={() => router.push("/login")}
            >
              Login
            </button>
          </div>
        </div>

        <div className="bg-[#D3D3D3] border border-[#B9B9B9] h-full rounded-3xl p-4 max-w-[400px] sm:max-w-full xsm:max-w-full w-full">
          <h1 className="text-xl font-bold font-roboto mb-2">
            Die Nummer 1 Plattform für Finanzberater
          </h1>

          <p className="text-[#647082] font-roboto mb-4">
            Entdecke unabhängige Berater, Coaches und Experten für jeden
            Bereich.
          </p>

          <div className="space-y-8">
            <div className="px-4">
              <h2 className="text-xl font-bold font-roboto mb-4">
                Für jeden Nutzer
              </h2>
              <div className="bg-white rounded-md shadow-sm space-y-2 py-2">
                <div className="flex items-center gap-2 border-b border-[#DFDFDF] px-4 pb-2">
                  <FaCheckCircle className="w-4 h-4" />
                  <span className="text-[16px] font-roboto">
                    Finde den richtigen Finanzberater
                  </span>
                </div>
                <div className="flex items-center gap-2 px-4">
                  <FaCheckCircle className="w-4 h-4" />
                  <span className="text-[16px] font-roboto">
                    Lass dich unabhängig beraten
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4">
              <h2 className="text-xl font-bold font-roboto mb-4">
                Für Finanzberater
              </h2>
              <div className="bg-white rounded-xl shadow-sm space-y-2 p-4">
                <div className="flex items-start gap-2">
                  <div className="pt-2">
                    <FaCheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[16px] font-roboto">
                    Werde als Finanzberater besser gefunden
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <div className="pt-2">
                    <FaCheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[16px] font-roboto">
                    Erhalte echte Kundenbewertungen für mehr Vertrauen
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <div className="pt-2">
                    <FaCheckCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[16px] font-roboto">
                    Automatisierung von Terminvereinbarungen und Kundenmanagement
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MultiStepRegistration;