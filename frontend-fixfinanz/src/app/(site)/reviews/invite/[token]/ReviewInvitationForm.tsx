/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import StarRating from "@/components/shared/StarRating";

const ReviewInvitationForm = () => {
  const [token, setToken] = useState("");
  const [stars, setStars] = useState(0);
  const [message, setMessage] = useState("");
  const [isValidating, setIsValidating] = useState(true);
  const [isValid, setIsValid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAlreadySubmitted, setIsAlreadySubmitted] = useState(false);
  const [advisorName, setAdvisorName] = useState("");
  const router = useRouter();

  console.debug(advisorName, setAdvisorName);

  useEffect(() => {
    // Extract token from URL
    const pathSegments = window.location.pathname.split('/');
    const tokenIndex = pathSegments.indexOf('invite');
    const extractedToken = tokenIndex !== -1 && pathSegments[tokenIndex + 1] ? pathSegments[tokenIndex + 1] : '';
    
    console.log("Extracted token:", extractedToken);
    
    if (!extractedToken) {
      toast.error("Invalid invitation link");
      setIsValidating(false);
      return;
    }

    setToken(extractedToken);
    validateToken(extractedToken);
  }, []);

  const validateToken = async (token: string) => {
    try {
      const response = await fetch(`http://localhost:3001/ratings/invite/${token}`);
      
      // Try to parse JSON response safely
      let data: any = { valid: false };
      try {
        const text = await response.text();
        if (text) {
          data = JSON.parse(text);
        }
      } catch (parseError) {
        console.error("Error parsing validation response:", parseError);
        setIsValid(false);
        setIsValidating(false);
        toast.error("Failed to validate invitation");
        return;
      }
      
      if (data && data.valid === true) {
        setIsValid(true);
        toast.success("Please leave your review below");
      } else {
        setIsValid(false);
        const errorMsg = (data && typeof data === 'object' && data.message) ? String(data.message) : "Invalid or expired invitation token";
        toast.error(errorMsg);
      }
    } catch (error: any) {
      console.error("Error validating token:", error);
      let errorMsg = "Failed to validate invitation";
      
      if (error && typeof error === 'object') {
        if (error.message) {
          errorMsg = String(error.message);
        } else if (error.response && typeof error.response === 'object' && 
                   error.response.data && typeof error.response.data === 'object' && 
                   error.response.data.message) {
          errorMsg = String(error.response.data.message);
        }
      }
      
      toast.error(errorMsg);
      setIsValid(false);
    } finally {
      setIsValidating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // CRITICAL: Block if already submitted
    if (isAlreadySubmitted) {
      toast.error("This invitation has already been submitted");
      return;
    }

    if (!stars || stars < 1 || stars > 5) {
      toast.error("Please select a rating");
      return;
    }

    if (message.length < 10) {
      toast.error("Please write at least 10 characters");
      return;
    }

    // Set immediately to prevent double clicks
    setIsSubmitting(true);
    setIsAlreadySubmitted(true);

    try {
      const response = await fetch(`http://localhost:3001/ratings/invite/${token}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stars,
          message,
        }),
      });

      // Try to parse JSON response safely
      let data: any = {};
      try {
        const text = await response.text();
        if (text) {
          data = JSON.parse(text);
        }
      } catch (parseError) {
        console.error("Error parsing response:", parseError);
      }

      if (response.ok) {
        toast.success("Thank you for your review!");
        setTimeout(() => {
          router.push('/login');
        }, 2000);
      } else {
        // Safely extract error message and ensure it's a string
        let errorMessage = "Failed to submit review";
        if (data && typeof data === 'object') {
          const msg = (data.message && String(data.message)) || 
                     (data.error && String(data.error)) || 
                     "Failed to submit review";
          errorMessage = String(msg);
        }
        
        toast.error(errorMessage);
        
        // Reset if submission failed
        setIsSubmitting(false);
        
        // If already submitted on server, keep it blocked
        if (response.status === 400 && errorMessage.includes('already been used')) {
          // Keep isAlreadySubmitted true
        } else {
          // Reset if other error occurred
          setIsAlreadySubmitted(false);
        }
      }
    } catch (error: any) {
      console.error("Error submitting review:", error);
      let errorMessage = "Failed to submit review. Please try again.";
      
      if (error && typeof error === 'object') {
        if (error.message) {
          errorMessage = String(error.message);
        } else if (error.response && typeof error.response === 'object' && 
                   error.response.data && typeof error.response.data === 'object' && 
                   error.response.data.message) {
          errorMessage = String(error.response.data.message);
        }
      }
      
      toast.error(errorMessage);
      setIsSubmitting(false);
      setIsAlreadySubmitted(false); // Allow retry on network errors
    }
  };

  if (isValidating) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Validating invitation...</p>
        </div>
      </div>
    );
  }

  if (!isValid) {
    return (
      <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-md">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Invalid Invitation
          </h2>
          <p className="text-gray-600 mb-6">
            This invitation link is invalid or has expired.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-lg shadow-md p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Star Rating */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-4">
              Rating *
            </label>
            <div className="flex justify-center">
              <StarRating
                initialRating={stars}
                size="lg"
                interactive={true}
                onChange={(rating) => setStars(rating)}
              />
            </div>
          </div>

          {/* Message */}
          <div>
            <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
              Your Review *
            </label>
            <textarea
              id="message"
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Share your experience with the advisor..."
              required
            />
            <p className="mt-1 text-sm text-gray-500">
              Minimum 10 characters ({message.length}/10)
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || stars === 0 || message.length < 10 || isAlreadySubmitted}
            className={`w-full py-3 px-4 rounded-md text-white font-medium transition-colors ${
              isSubmitting || stars === 0 || message.length < 10 || isAlreadySubmitted
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Submitting...
              </span>
            ) : isAlreadySubmitted ? (
              'Already Submitted ✓'
            ) : (
              'Submit Review'
            )}
          </button>
        </form>

        <ToastContainer position="top-center" />
      </div>
    </div>
  );
};

export default ReviewInvitationForm;

