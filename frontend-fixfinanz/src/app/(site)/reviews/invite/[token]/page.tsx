import { Suspense } from "react";
import ReviewInvitationForm from "./ReviewInvitationForm";

export default function ReviewInvitationPage() {
  return (
    <div className="min-h-screen bg-gray-50 pt-40 pb-12 px-4 sm:px-6 lg:px-8">
      {/* Page Heading */}
      <div className="max-w-2xl mx-auto mb-8">
        <h1 className="text-4xl font-bold text-center text-gray-900 mb-4">
          Leave a Review
        </h1>
        <p className="text-center text-gray-600 text-lg">
          Thank you for taking the time to share your experience!
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-screen">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        }
      >
        <ReviewInvitationForm />
      </Suspense>
    </div>
  );
}

