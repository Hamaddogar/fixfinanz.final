"use client";
import React from "react";

interface SubmitButtonProps {
  isSubmitting: boolean;
  label?: string;
}

const SubmitButton: React.FC<SubmitButtonProps> = ({ isSubmitting, label = "Speichern" }) => (
  <button
    disabled={isSubmitting}
    type="submit"
    className="bg-[#198754] hover:bg-[#157347] duration-0 text-white py-2 px-6 rounded font-medium"
  >
    {isSubmitting ? (
      <div className="flex items-center justify-center">
        <svg
          className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        Speichern...
      </div>
    ) : (
      label
    )}
  </button>
);

export default SubmitButton;
