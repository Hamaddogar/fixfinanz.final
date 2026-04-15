"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import UserRegistrationForm from "@/components/Registration/UserRegistrationForm";
import AdvisorRegistrationForm from "@/components/Registration/AdvisorRegistrationForm";
import CompleteRegistrationForm from "@/app/(site)/complete-registration/CompleteRegistrationForm";

const RegistrationContent = () => {
  const searchParams = useSearchParams();
  const type = searchParams.get("type");
  const token = searchParams.get("token");

  // If there's a token, it's an invitation registration - show simplified form
  if (token && type === "User") {
    return (
      <div className="px-6 py-16 max-w-[1330px] mx-auto flex justify-center items-center min-h-screen bg-transparent">
        <div className="w-full max-w-md">
          <CompleteRegistrationForm />
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-16 max-w-[1330px] mx-auto">
      {type === "User" ? (
        <UserRegistrationForm />
      ) : type === "Advisor" ? (
        <AdvisorRegistrationForm />
      ) : (
        <div>Invalid registration type</div>
      )}
    </div>
  );
};

export default function RegistrationPage() {
  return (
    <div
      className="relative h-full mt-32 object-cover w-full"
      style={{ backgroundImage: "url('/images/reg-bg.jpg')" }}
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          </div>
        }
      >
        <RegistrationContent />
      </Suspense>
    </div>
  );
}
