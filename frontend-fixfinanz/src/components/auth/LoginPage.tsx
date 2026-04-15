"use client";
import React, {
  useState,
  useEffect,
  FormEvent,
  ChangeEvent,
  ReactNode,
  Suspense,
} from "react";
import { FcGoogle } from "react-icons/fc";
import { FaUser, FaUserTie, FaCheckCircle, FaTimes } from "react-icons/fa";
import { useRouter } from "next/navigation";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { loginUser } from "@/redux/slices/authSlice";
import { useSearchParams } from "next/navigation";
import { AppDispatch, RootState } from "@/redux/store";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import PublicRoute from "@/components/auth/PublicRoute";

type TabType = "login" | "registration";

interface FormState {
  email: string;
  password: string;
  confirmPassword: string;
  saveLogin: boolean;
}

interface RegistrationOption {
  title: string;
  icon: ReactNode;
  benefits: string[];
  type: "User" | "Advisor";
}

// Interface for component props
interface LoginPageProps {
  isPopup?: boolean;
  onClose?: () => void;
  onLoginSuccess?: () => void;
}

// Internal component that uses useSearchParams
const LoginPageContent: React.FC<LoginPageProps> = ({
  isPopup = false,
  onClose,
  onLoginSuccess,
}) => {
  const [formState, setFormState] = useState<FormState>({
    email: "",
    password: "",
    confirmPassword: "",
    saveLogin: false,
  });

  const [activeTab, setActiveTab] = useState<TabType>("login");
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch<AppDispatch>();

  // Get auth state from Redux with more detail
  const { isLoading, error, isAuthenticated, user } = useSelector(
    (state: RootState) => state.auth
  );

  // Show info message if we were redirected here due to session timeout / expiry
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const reason = window.sessionStorage.getItem("logout_reason");
      if (!reason) return;

      if (reason === "inactivity") {
        toast.info(
          "Deine Sitzung ist aufgrund von Inaktivität abgelaufen. Bitte melde dich erneut an.",
        );
      } else if (reason === "expired") {
        toast.info(
          "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.",
        );
      }

      window.sessionStorage.removeItem("logout_reason");
    } catch {
      // ignore storage errors
    }
  }, []);

  // Effect for handling authentication status changes
  useEffect(() => {
    if (isAuthenticated && user) {
      // Show success toast with user's name if available
      const userName = user.first_name || user.email;
      toast.success(`Willkommen zurück${userName ? ", " + userName : ""}!`);

      // Resolve optional redirect target from query params
      const redirectTarget = searchParams.get("redirect");

      // Call the onLoginSuccess callback if provided
      if (onLoginSuccess) {
        setTimeout(() => {
          onLoginSuccess();
        }, 1000);
      } else {
        // Default redirect behavior if no callback provided
        setTimeout(() => {
          const isAdvisorOrAdmin =
            user.role === "financial-advisor" ||
            user.role === "premium-financial-advisor" ||
            user.role === "free-financial-advisor" ||
            user.role === "agency-financial-advisor" ||
            user.role === "admin" ||
            user.role === "manager" ||
            user.role === "co-admin";

          if (redirectTarget && redirectTarget.startsWith("/")) {
            router.push(redirectTarget);
          } else if (isAdvisorOrAdmin) {
            router.push("/admin");
          } else {
            router.push("/customer-dashboard");
          }
        }, 1500);
      }
    }
  }, [isAuthenticated, user, router, onLoginSuccess, searchParams]);

  useEffect(() => {
    if (error) {
      if (error.includes("Invalid email or password")) {
        toast.error("Invalid email or password. Please try again.", {
          position: "top-right",
          autoClose: 5000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        });
      } else if (error.includes("not active")) {
        toast.error(
          "Your account is not active. Please check your email for activation instructions.",
          {
            position: "top-right",
            autoClose: 7000,
          }
        );
      } else {
        toast.error(error);
      }

      // Clear the password field on error
      setFormState((prev) => ({
        ...prev,
        password: "",
      }));
    }
  }, [error]);

  const switchTab = (tab: TabType): void => {
    if (tab === activeTab) return;
    setActiveTab(tab);

    setFormState({
      email: "",
      password: "",
      confirmPassword: "",
      saveLogin: false,
    });
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (activeTab === "login") {
      if (!formState.email.includes("@")) {
        toast.error("Please enter a valid email address");
        return;
      }

      if (formState.password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }

      dispatch(
        loginUser({
          email: formState.email,
          password: formState.password,
        })
      );
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const { name, value, type, checked } = e.target;
    setFormState((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const options: RegistrationOption[] = [
    {
      title: "Als Nutzer registrieren",
      type: "User",
      icon: <FaUser className="text-2xl" />,
      benefits: [
        "Finde die passenden Finanzprodukte in wenigen Schritten",
        "Lass dich kostenlos beraten",
      ],
    },
    {
      title: "Als Finanzberater registrieren",
      type: "Advisor",
      icon: <FaUserTie className="text-2xl" />,
      benefits: [
        "Gewinne mehr qualifizierte Kundenanfragen",
        "Regional listen lassen und besser gefunden werden",
      ],
    },
  ];

  const handleRegistration = (type: "User" | "Advisor") => {
    if (isPopup && onClose) {
      onClose();
      router.push(`/registration?type=${type}`);
    } else {
      router.push(`/registration?type=${type}`);
    }
  };

  const handleForgotPassword = () => {
    if (isPopup && onClose) {
      onClose();
      router.push("/password-reset");
    } else {
      router.push("/password-reset");
    }
  };

  const handleGoogleLogin = () => {
    toast.info("Google Login ist bald verfügbar!");
  };

  // Handle close button click
  const handleClose = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <PublicRoute>
      <div
        className={`max-w-7xl overflow-y-auto mx-auto ${
          isPopup ? "bg-white rounded-lg" : ""
        }`}
      >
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

        {/* Close Button - Only shown in popup mode */}
        {isPopup && (
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 bg-gray-100 hover:bg-gray-200 rounded-full w-8 h-8 flex items-center justify-center transition-colors duration-200 z-50"
            aria-label="Close login dialog"
          >
            <FaTimes className="w-4 h-4 text-gray-600" />
          </button>
        )}

        <div
          className={`flex ${
            isPopup ? "bg-white" : "bg-[#FBFBFB]"
          } shadow-xl mx-4 rounded-lg items-center justify-between px-4 py-6 gap-6 ${
            isPopup ? "my-0" : "my-48"
          }`}
        >
          <div className="w-full max-w-2xl sm:max-w-full xsm:max-w-full rounded-lg overflow-hidden flex flex-col md:flex-row">
            {/* Form Section */}
            <div className="w-full px-8 xsm:px-4">
              <h1 className="text-3xl translate-y-5 md:text-3xl font-bold font-roboto text-center text-[#002d51] mb-10">
                Willkommen bei FixFinanz
              </h1>

              <div className="w-full flex justify-center mb-3">
                <div className="inline-flex bg-gray-100 rounded-lg p-1 gap-2">
                  <button
                    onClick={() => switchTab("login")}
                    className={`px-12 py-3 font-bold duration-300 border-0 font-roboto text-base rounded-md transition-all ${activeTab === "login"
                      ? "bg-[#002D51] text-white shadow-md"
                      : "bg-transparent text-[#002D51]"
                      }`}
                    type="button"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => switchTab("registration")}
                    className={`px-12 py-3 font-bold duration-300 border-0 font-roboto text-base rounded-md transition-all ${activeTab === "registration"
                      ? "bg-[#002D51] text-white shadow-md"
                      : "bg-transparent text-[#002D51]"
                      }`}
                    type="button"
                  >
                    Registrieren
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="px-4">
                {activeTab === "login" && (
                  <div>
                    <div className="mb-6">
                      <label className="block text-sm font-roboto text-[#647286] mb-2">
                        Deine E-Mail
                      </label>
                      <input
                        type="email"
                        name="email"
                        placeholder="Deine E-Mail"
                        className="w-full py-3 px-4 border border-gray-300 rounded-md bg-white font-roboto text-secondary focus:border-[#002D51] focus:ring-1 focus:ring-[#002D51] outline-none"
                        value={formState.email}
                        onChange={handleInputChange}
                        onBlur={(e) => {
                          if (e.target.value && !e.target.value.includes("@")) {
                            toast.warn("Please enter a valid email address");
                          }
                        }}
                        required
                      />
                    </div>
                    <div className="mb-6">
                      <label className="block text-sm font-roboto text-[#647286] mb-2">
                        Dein Passwort
                      </label>
                      <input
                        type="password"
                        name="password"
                        placeholder="Dein Passwort"
                        className="w-full py-3 px-4 border border-gray-300 rounded-md bg-white font-roboto text-secondary focus:border-[#002D51] focus:ring-1 focus:ring-[#002D51] outline-none"
                        value={formState.password}
                        onChange={handleInputChange}
                        onBlur={(e) => {
                          if (e.target.value && e.target.value.length < 6) {
                            toast.warn(
                              "Password should be at least 6 characters"
                            );
                          }
                        }}
                        required
                      />
                    </div>
                  </div>
                )}
                {activeTab === "registration" && (
                  <div className="mb-36 ">
                    <div className=" py-6 px-0 grid grid-cols-2 xsm:grid-cols-1 sm:grid-cols-1 gap-8">
                      {options.map((option, index) => (
                        <div key={index} className="flex flex-col gap-6">
                          <button
                            onClick={() => handleRegistration(option.type)}
                            className="btn-shine flex items-center gap-2 px-3 py-6 font-roboto bg-gradient-to-r from-[#434370] to-[#13214e] text-white rounded-lg  transition-colors w-full min-w-[250px] sm:min-w-full sm:max-w-full xsm:min-w-full xsm:max-w-full max-w-[300px]"
                          >
                            {option.icon}
                            <span className="text-sm font-semibold">
                              {option.title}
                            </span>
                          </button>

                          <div className="space-y-4">
                            {option.benefits.map((benefit, idx) => (
                              <div key={idx} className="flex items-start gap-2">
                                <FaCheckCircle className="text-[#198754] mt-1 flex-shrink-0" />
                                <span className="text-md font-roboto text-secondary">
                                  {benefit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === "login" && (
                  <div className="flex justify-between items-center mb-8">
                    <label className="flex items-center text-[#647286] font-roboto text-sm">
                      {/* <input
                        type="checkbox"
                        name="saveLogin"
                        className="mr-2 h-4 w-4 accent-[#002D51]"
                        checked={formState.saveLogin}
                        onChange={handleInputChange}
                      />
                      Zugangsdaten speichern */}
                    </label>
                    <Link
                      href="/password-reset"
                      type="button"
                      className="text-[#1477BC] text-sm duration-200 hover:underline bg-transparent border-none"
                      onClick={handleForgotPassword}
                    >
                      Passwort vergessen?
                    </Link>
                  </div>
                )}

                {activeTab === "login" && (
                  <div>
                    <button
                      type="submit"
                      className="w-full bg-[#002D51] text-white py-3 font-roboto font-bold btn-shine rounded-lg transition mb-6 hover:bg-[#003D71]"
                      disabled={isLoading}
                    >
                      {isLoading ? "Logging in..." : "Login"}
                    </button>

                    <div className="flex items-center mb-6">
                      <div className="flex-grow border-t border-gray-300"></div>
                      <span className="mx-4 text-secondary text-sm">Oder</span>
                      <div className="flex-grow border-t border-gray-300"></div>
                    </div>

                    <button
                      type="button"
                      className="w-full flex items-center justify-center py-3 px-4 border border-gray-300 text-secondary font-roboto font-semibold rounded-lg bg-white transition duration-200 hover:bg-gray-50"
                      onClick={handleGoogleLogin}
                    >
                      <FcGoogle className="text-xl mr-3" />
                      Anmelden mit Google
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/login-img.png"
            alt="Login illustration"
            className="w-full max-w-xl md:max-w-md duration-300 sm:hidden xsm:hidden rounded-2xl"
          />
        </div>
      </div>
    </PublicRoute>
  );
};

// Wrapper component with Suspense boundary
const LoginPage: React.FC<LoginPageProps> = (props) => {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginPageContent {...props} />
    </Suspense>
  );
};

export default LoginPage;
