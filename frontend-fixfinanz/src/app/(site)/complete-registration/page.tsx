import { Suspense } from "react";
import Head from "next/head";
import CompleteRegistrationForm from "./CompleteRegistrationForm";

const CompleteRegistrationPage = () => {
  return (
    <>
      <Head>
        <title>Complete Registration - FixFinanz</title>
        <meta name="description" content="Complete your FixFinanz registration" />
      </Head>
      <div className="flex justify-center items-center min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <Suspense fallback={
          <div className="flex justify-center items-center min-h-screen bg-gray-50">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading...</p>
            </div>
          </div>
        }>
          <CompleteRegistrationForm />
        </Suspense>
      </div>
    </>
  );
};

export default CompleteRegistrationPage;

