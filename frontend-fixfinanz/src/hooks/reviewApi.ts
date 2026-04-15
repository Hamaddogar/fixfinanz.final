/* eslint-disable  @typescript-eslint/no-explicit-any */
import { toast } from "react-toastify";
import api from "./../redux/api/axiosConfig";

export interface CreateRatingData {
  user_id: string;
  advisor_id: string;
  stars: number;
  message: string;
  source?: string;
}

export interface UpdateRatingData {
  stars?: number;
  message?: string;
  source?: string;
}

export interface RatingResponse {
  id: string;
  user_id: string;
  advisor_id: string;
  stars: number;
  message: string;
  source: string;
  rating_by: string;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
  rating_user: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
}

export interface RatingEligibilityResponse {
  canRate: boolean;
  message?: string;
  existingRating?: RatingResponse;
}

export interface RatingsListResponse {
  ratings: RatingResponse[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ReviewInvitationData {
  advisor_id: string;
  customer_id: string;
}

export interface ReviewInvitationResponse {
  success: boolean;
  message: string;
  invitation_id?: string;
}

export const ratingsApi = {
  // Check if user can submit a rating
  checkRatingEligibility: async (
    advisorId: string
  ): Promise<RatingEligibilityResponse> => {
    try {
      const response = await api.get(`/ratings/check-eligibility/${advisorId}`);
      return response.data;
    } catch (error: any) {
      console.error("Error checking rating eligibility:", error);
      return {
        canRate: false,
        message: "Unable to check eligibility at this time",
      };
    }
  },

  submitRating: async (
    ratingData: CreateRatingData
  ): Promise<RatingResponse> => {
    try {
      console.log("API - Submitting rating:", ratingData);
      const res = await api.post("/ratings", {
        ...ratingData,
        source: ratingData.source || "advisor_profile",
        rating_by: ratingData.user_id,
      });
      console.log("API - Rating submission success:", res.data);
      toast.success("Rating submitted successfully!");
      return res.data;
    } catch (error: any) {
      console.error("API - Rating submission error:", error);
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to submit rating";
      console.log("API - Error message:", message);
      toast.error(message);
      throw error;
    }
  },

  // Get all ratings for an advisor with pagination
  getDashbordAdvisorRatings: async (
    advisorId: string,
    page: number = 1,
    limit: number = 1000,
    sort: string = "newest"
  ): Promise<any> => {
    try {
      const response = await api.get(
        `/ratings/advisor/${advisorId}/dashboard`,
        {
          params: { page, limit, sort },
        }
      );
      return response.data;
    } catch (error: any) {
      console.error("Error fetching advisor ratings:", error);
      throw new Error(
        error.response?.data?.message || "Failed to fetch advisor ratings"
      );
    }
  },

  // Get all ratings for an advisor with pagination
  getAdvisorRatings: async (
    advisorId: string,
    page: number = 1,
    limit: number = 1000,
    sort: string = "newest"
  ): Promise<any> => {
    try {
      const response = await api.get(`/ratings/advisor/${advisorId}`, {
        params: { page, limit, sort },
      });
      return response.data;
    } catch (error: any) {
      console.error("Error fetching advisor ratings:", error);
      throw new Error(
        error.response?.data?.message || "Failed to fetch advisor ratings"
      );
    }
  },

  // Get user's ratings
  getUserRatings: async (userId: string): Promise<RatingResponse[]> => {
    try {
      const response = await api.get(`/ratings/user/${userId}`);
      return response.data;
    } catch (error: any) {
      console.error("Error fetching user ratings:", error);
      throw new Error(
        error.response?.data?.message || "Failed to fetch user ratings"
      );
    }
  },

  // Get current user's ratings
  getMyRatings: async (): Promise<RatingResponse[]> => {
    try {
      const response = await api.get("/ratings");
      return response.data;
    } catch (error: any) {
      console.error("Error fetching my ratings:", error);
      throw new Error(
        error.response?.data?.message || "Failed to fetch your ratings"
      );
    }
  },

  // Get a single rating by ID
  getRating: async (ratingId: string): Promise<RatingResponse> => {
    try {
      const response = await api.get(`/ratings/${ratingId}`);
      return response.data;
    } catch (error: any) {
      console.error("Error fetching rating:", error);
      throw new Error(
        error.response?.data?.message || "Failed to fetch rating"
      );
    }
  },

  // Update a rating
  updateRating: async (
    ratingId: string,
    updateData: UpdateRatingData
  ): Promise<RatingResponse> => {
    try {
      const response = await api.patch(`/ratings/${ratingId}`, updateData);
      return response.data;
    } catch (error: any) {
      console.error("Error updating rating:", error);
      throw new Error(
        error.response?.data?.message || "Failed to update rating"
      );
    }
  },

  // Delete a rating
  deleteRating: async (ratingId: string): Promise<void> => {
    try {
      await api.delete(`/ratings/${ratingId}`);
    } catch (error: any) {
      console.error("Error deleting rating:", error);
      throw new Error(
        error.response?.data?.message || "Failed to delete rating"
      );
    }
  },

  // Send review invitation to a customer
  sendReviewInvitation: async (
    advisorId: string,
    customerUserId: string
  ): Promise<ReviewInvitationResponse> => {
    try {
      // First, get customer's database ID using the customer user ID
      const customerResponse = await api.get(
        `/customers/profile/${customerUserId}`
      );
      const customerData = customerResponse.data;

      // Send invitation using the customer's database ID
      const invitationResponse = await api.post("/ratings/invite", {
        advisor_id: advisorId,
        customer_id: customerData.id, // customer DB ID
      });

      return invitationResponse.data;
    } catch (error: any) {
      console.error("Error sending review invitation:", error);
      throw new Error(
        error.response?.data?.message || "Failed to send review invitation"
      );
    }
  },

  // sendReviewInvitatio
  sendReviewInvitationDirect: async (
    advisorId: string,
    customerId: string
  ): Promise<ReviewInvitationResponse> => {
    try {
      const response = await api.post("/ratings/invite", {
        advisor_id: advisorId,
        customer_id: customerId,
      });

      return response.data;
    } catch (error: any) {
      console.error("Error sending review invitation:", error);
      throw new Error(
        error.response?.data?.message || "Failed to send review invitation"
      );
    }
  },
};

export default ratingsApi;
