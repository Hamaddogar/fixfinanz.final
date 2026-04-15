"use client";
import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Link from "next/link";
import { LiaTimesSolid } from "react-icons/lia";
import { HiOutlineMail } from "react-icons/hi";
import { FaStar, FaLock, FaCheck } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { sendMessageFromProfile } from "@/redux/slices/messagesSlice";

interface ContactDialogProps {
  isOpen: boolean;
  onClose: () => void;
  recipientName: string;
  advisorId: string;
  avatarUrl?: string;
  rating?: number;
  reviewCount?: number;
  /**
   * Optional initial message to prefill the textarea (e.g. for "Transfer to" flows).
   * If omitted, the message field starts empty and behaves like a normal contact form.
   */
  initialMessage?: string;
  /**
   * Optional message type forwarded to the backend. Normal contact messages use
   * "text" while advisor transfer requests use "transfer_request" so the admin
   * chat can render a special approval UI.
   */
  messageType?: string;
  /**
   * Optional callback invoked after the message has been sent successfully.
   * Useful for chaining additional actions like advisor transfer.
   */
  onSuccess?: () => void | Promise<void>;
}

const ContactDialog: React.FC<ContactDialogProps> = ({
  isOpen,
  onClose,
  recipientName,
  advisorId,
  avatarUrl,
  rating = 0,
  reviewCount = 0,
  initialMessage,
  messageType,
  onSuccess,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    message: "",
    acceptPrivacy: false,
    additional_address: "", // Honeypot field for spam prevention
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-fill form when dialog opens; optionally prefill message if initialMessage is provided
  useEffect(() => {
    if (!isOpen) return;

    if (user) {
      // Logged-in user: prefill personal data and only override empty message
      setFormData((prev) => ({
        ...prev,
        firstName: user.first_name || "",
        lastName: user.last_name || "",
        email: user.email || "",
        phone: user.phone || "",
        message:
          prev.message && prev.message.trim()
            ? prev.message
            : initialMessage || "",
      }));
    } else {
      // Guest user: reset and prefill message template (if any)
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        message: initialMessage || "",
        acceptPrivacy: false,
        additional_address: "",
      });
    }
  }, [user, isOpen, initialMessage]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked =
      type === "checkbox" ? (e.target as HTMLInputElement).checked : undefined;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Clear error when user types
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    // Only validate personal info fields if user is not logged in
    if (!user) {
      if (!formData.firstName.trim()) {
        newErrors.firstName = "Vorname ist erforderlich";
      }

      if (!formData.lastName.trim()) {
        newErrors.lastName = "Nachname ist erforderlich";
      }

      if (!formData.email.trim()) {
        newErrors.email = "E-Mail Adresse ist erforderlich";
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        newErrors.email = "Ungültige E-Mail Adresse";
      }

      if (!formData.phone.trim()) {
        newErrors.phone = "Telefonnummer ist erforderlich";
      }
    }

    // Always validate message
    if (!formData.message.trim()) {
      newErrors.message = "Nachricht ist erforderlich";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Honeypot spam detection
    if (formData.additional_address) {
      // Silent rejection - bot detected
      console.log("Spam submission detected and blocked");
      toast.error("Unable to send message. Please try again.");
      return;
    }

    if (validate()) {
      setIsSubmitting(true);

      try {
        // Prepare message data based on whether user is logged in
        const messageData: any = {
          advisor_id: advisorId,
          content: formData.message,
          // Default to "text" but allow callers (e.g. Transfer to flows) to
          // override with a more specific type like "transfer_request".
          message_type: messageType || "text",
        };

        // Add personal info for guest users
        if (!user) {
          messageData.first_name = formData.firstName;
          messageData.last_name = formData.lastName;
          messageData.email = formData.email;
          messageData.phone = formData.phone;
        }

        await dispatch(sendMessageFromProfile(messageData)).unwrap();

        toast.success(
          user
            ? "Deine Nachricht wurde erfolgreich gesendet!"
            : "Vielen Dank für deine Nachricht! Dein Konto wurde erstellt und der Berater wird dich bald kontaktieren."
        );

        if (onSuccess) {
          await onSuccess();
        }

        onClose();

        // Reset form
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          message: "",
          acceptPrivacy: false,
          additional_address: "",
        });
      } catch (error: any) {
        console.error("Send message error:", error);

        // The thunk's .unwrap() will throw either a plain string (the
        // rejectWithValue payload) or an Error/HTTP error object. Prefer the
        // backend message when available so CEOs see the real reason instead
        // of the generic fallback.
        const serverMessage =
          typeof error === "string"
            ? error
            : error?.response?.data?.message ||
              error?.response?.data?.error ||
              error?.message;

        toast.error(
          serverMessage || "Failed to send message. Please try again."
        );
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (!isOpen) return null;

  const isLoggedIn = !!user;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-auto my-8 relative">
          {/* Top Border - Blue */}
          <div className="bg-[#003D71] h-16 relative rounded-t-lg"></div>
          
          {/* Close Button */}
          <div className="absolute top-3 right-3 z-10">
            <button
              onClick={onClose}
              className="text-white hover:text-gray-200 transition-colors bg-transparent border-0 p-0 cursor-pointer"
              aria-label="Close"
            >
              <LiaTimesSolid size={24} />
            </button>
          </div>

          {/* Profile Picture - Overlapping */}
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20">
            <div className="w-24 h-24 border-4 border-white rounded-full shadow-lg bg-white">
              <img
                src={avatarUrl || "/images/agent-2.jpg"}
                alt={recipientName}
                className="w-full h-full rounded-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = "/images/agent-2.jpg";
                }}
              />
            </div>
          </div>

          {/* Profile Section */}
          <div className="flex flex-col items-center px-6 pt-16 pb-4">
            <h2 className="text-xl font-bold font-roboto text-gray-900 mb-2">
              {recipientName}
            </h2>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <FaStar
                  key={star}
                  className={`w-4 h-4 ${
                    star <= rating ? "text-yellow-400" : "text-gray-300"
                  }`}
                />
              ))}
              {rating > 0 && (
                <span className="ml-1 text-sm text-gray-600">{rating.toFixed(1)}</span>
              )}
            </div>
          </div>

          <div className="border-t border-gray-200 mb-4 mx-6"></div>

          <form onSubmit={handleSubmit} className="px-6 pb-6 font-roboto">
            {/* First Name and Last Name on same line */}
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="firstName"
                  className="block text-gray-700 text-sm font-medium mb-1"
                >
                  Vorname
                </label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  disabled={isLoggedIn}
                  className={`w-full px-3 py-2 border rounded-md text-sm ${
                    errors.firstName ? "border-red-500" : "border-gray-300"
                  } ${isLoggedIn ? "bg-gray-100 cursor-not-allowed" : ""}`}
                />
                {errors.firstName && (
                  <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lastName"
                  className="block text-gray-700 text-sm font-medium mb-1"
                >
                  Nachname
                </label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  disabled={isLoggedIn}
                  className={`w-full px-3 py-2 border rounded-md text-sm ${
                    errors.lastName ? "border-red-500" : "border-gray-300"
                  } ${isLoggedIn ? "bg-gray-100 cursor-not-allowed" : ""}`}
                />
                {errors.lastName && (
                  <p className="text-red-500 text-xs mt-1">{errors.lastName}</p>
                )}
              </div>
            </div>

            {/* Email and Phone on same line */}
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="email"
                  className="block text-gray-700 text-sm font-medium mb-1"
                >
                  E-Mail
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={isLoggedIn}
                  className={`w-full px-3 py-2 border rounded-md text-sm ${
                    errors.email ? "border-red-500" : "border-gray-300"
                  } ${isLoggedIn ? "bg-gray-100 cursor-not-allowed" : ""}`}
                />
                {errors.email && (
                  <p className="text-red-500 text-xs mt-1">{errors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="block text-gray-700 text-sm font-medium mb-1"
                >
                  Telefonnummer
                </label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  disabled={isLoggedIn}
                  className={`w-full px-3 py-2 border rounded-md text-sm ${
                    errors.phone ? "border-red-500" : "border-gray-300"
                  } ${isLoggedIn ? "bg-gray-100 cursor-not-allowed" : ""}`}
                />
                {errors.phone && (
                  <p className="text-red-500 text-xs mt-1">{errors.phone}</p>
                )}
              </div>
            </div>

            {/* Message field - full width */}
            <div className="mb-4">
              <label
                htmlFor="message"
                className="block text-gray-700 text-sm font-medium mb-1"
              >
                Nachricht
              </label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                rows={4}
                className={`w-full px-3 py-2 border rounded-md resize-none text-sm ${
                  errors.message ? "border-red-500" : "border-gray-300"
                }`}
                placeholder={`Bitte beschreibe deine Situation und deinen Beratungsbedarf so genau wie möglich.`}
              />
              {errors.message && (
                <p className="text-red-500 text-xs mt-1">{errors.message}</p>
              )}
            </div>

            {/* Privacy Notice - Always show */}
            <div className="mb-4">
              <p className="text-xs text-gray-600 leading-relaxed">
                Dies ist ein Service von Fixfinanz im Auftrag von {recipientName}. Mit Klick auf den Button bestätige ich, die{" "}
                <Link 
                  href="/datenschutz" 
                  className="text-blue-600 hover:underline"
                  target="_blank"
                >
                  Datenschutzerklärung
                </Link>
                {" "}von Fixfinanz zur Kenntnis genommen zu haben.
              </p>
            </div>

            {/* Only show privacy checkbox for guest users */}
            {!isLoggedIn && errors.acceptPrivacy && (
              <div className="mb-4">
                <p className="text-red-500 text-xs mt-1">
                  {errors.acceptPrivacy}
                </p>
              </div>
            )}

            {/* Honeypot field - hidden from users, visible to bots */}
            <div className="" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} aria-hidden="true">
              <label htmlFor="additional_address">Additional Address</label>
              <input
                type="text"
                id="additional_address"
                name="additional_address"
                value={formData.additional_address}
                onChange={handleChange}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            {/* Submit Button - Green */}
            <div className="mb-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full py-3 duration-200 text-white rounded-lg font-semibold text-sm ${
                  isSubmitting
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-green-600 hover:bg-green-700"
                }`}
              >
                {isSubmitting ? "Sending..." : "Anfrage senden"}
              </button>
            </div>

            {/* Footer Information */}
            <div className="flex flex-col gap-2 text-xs text-gray-600">
              <div className="flex items-start gap-2">
                <FaLock className="text-gray-500 mt-0.5 flex-shrink-0" size={12} />
                <p>
                  Deine Daten werden vertraulich behandelt - mehr Infos zum{" "}
                  <Link 
                    href="/datenschutz" 
                    className="text-blue-600 hover:underline"
                    target="_blank"
                  >
                    Datenschutz
                  </Link>
                </p>
              </div>
              <div className="flex items-start gap-2">
                <FaCheck className="text-green-600 mt-0.5 flex-shrink-0" size={12} />
                <p>Deine Nachricht wird verschlüsselt übertragen</p>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ContactDialog;