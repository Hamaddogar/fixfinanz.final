import React, { useState } from "react";
import { FaCheckCircle, FaTimesCircle } from "react-icons/fa";

interface PasswordRequirement {
  id: string;
  label: string;
  validator: (password: string) => boolean;
}

interface PasswordInputProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  label?: string;
  required?: boolean;
  showRequirements?: boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  {
    id: "minLength",
    label: "Passwort muss mindestens 8 Zeichen lang sein",
    validator: (password: string) => password.length >= 8,
  },
  {
    id: "hasCapital",
    label: "Passwort muss mindestens einen Großbuchstaben enthalten",
    validator: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: "hasNumber",
    label: "Passwort muss mindestens eine Zahl enthalten",
    validator: (password: string) => /[0-9]/.test(password),
  },
  {
    id: "hasSpecial",
    label: "Passwort muss mindestens ein Sonderzeichen enthalten",
    validator: (password: string) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  },
];

export const validatePassword = (password: string): { isValid: boolean; failedRequirements: string[] } => {
  const failedRequirements: string[] = [];
  
  passwordRequirements.forEach((requirement) => {
    if (!requirement.validator(password)) {
      failedRequirements.push(requirement.label);
    }
  });

  return {
    isValid: failedRequirements.length === 0,
    failedRequirements,
  };
};

const PasswordInput: React.FC<PasswordInputProps> = ({
  value,
  onChange,
  placeholder = "Passwort festlegen",
  className = "placeholder:text-[#6C757D] w-full p-4 outline-none duration-300 hover:border-blue-600 border-b border-[#D8D8D8] rounded-b",
  label = "Passwort",
  required = true,
  showRequirements = true,
}) => {
  const [isTouched, setIsTouched] = useState(false);

  const handleBlur = () => {
    setIsTouched(true);
  };

  const renderRequirement = (requirement: PasswordRequirement) => {
    const isValid = requirement.validator(value);
    const showValidation = value.length > 0 || isTouched;

    return (
      <div
        key={requirement.id}
        className={`flex items-center gap-2 text-sm transition-colors duration-200 ${
          showValidation
            ? isValid
              ? "text-green-600"
              : "text-red-600"
            : "text-gray-500"
        }`}
      >
        {showValidation ? (
          isValid ? (
            <FaCheckCircle className="w-4 h-4 flex-shrink-0" />
          ) : (
            <FaTimesCircle className="w-4 h-4 flex-shrink-0" />
          )
        ) : (
          <div className="w-4 h-4 rounded-full border-2 border-gray-400 flex-shrink-0"></div>
        )}
        <span className={showValidation && isValid ? "font-medium" : ""}>
          {requirement.label}
        </span>
      </div>
    );
  };

  return (
    <div>
      <label className="block text-md text-secondary font-roboto mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type="password"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onBlur={handleBlur}
        className={className}
        required={required}
      />
      
      {showRequirements && (
        <div className="mt-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="space-y-2">
            {passwordRequirements.map((requirement) =>
              renderRequirement(requirement)
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PasswordInput;
