"use client";
import React from "react";
import {
  FaFacebook,
  FaInstagram,
  FaLinkedin,
  FaTiktok,
  FaTwitter,
} from "react-icons/fa";
import SubmitButton from "@/components/manage-profile/SubmitButton";

interface SocialLinks {
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  tiktok_url: string;
  twitter_url: string;
}

interface SocialTabProps {
  links: SocialLinks;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const SocialTab: React.FC<SocialTabProps> = ({ links, isSubmitting, onSubmit, onChange }) => (
  <div className="w-full max-w-xl">
    <form onSubmit={onSubmit}>
      <div className="space-y-6">
        {/* Facebook */}
        <div className="flex items-center">
          <div className="flex-1">
            <label
              htmlFor="facebook_url"
              className="flex items-center gap-2 text-[16px] font-bold text-primary"
            >
              <FaFacebook className="text-lg text-primary" />
              Facebook:
            </label>
            <input
              type="text"
              id="facebook_url"
              name="facebook_url"
              value={links.facebook_url}
              onChange={onChange}
              className="mt-2 block w-full border border-gray-300 rounded-md shadow-sm py-[6px] placeholder:text-primary px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="#"
            />
          </div>
        </div>

        {/* Instagram */}
        <div className="flex items-center">
          <div className="flex-1">
            <label
              htmlFor="instagram_url"
              className="flex items-center gap-2 text-[16px] font-bold text-primary"
            >
              <FaInstagram className="text-primary text-lg" />
              Instagram:
            </label>
            <input
              type="text"
              id="instagram_url"
              name="instagram_url"
              value={links.instagram_url}
              onChange={onChange}
              className="mt-2 block w-full border border-gray-300 rounded-md shadow-sm py-[6px] placeholder:text-primary px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="#"
            />
          </div>
        </div>

        {/* LinkedIn */}
        <div className="flex items-center">
          <div className="flex-1">
            <label
              htmlFor="linkedin_url"
              className="flex items-center gap-2 text-[16px] font-bold text-primary"
            >
              <FaLinkedin className="text-primary text-lg" />
              LinkedIn:
            </label>
            <input
              type="text"
              id="linkedin_url"
              name="linkedin_url"
              value={links.linkedin_url}
              onChange={onChange}
              className="mt-2 block w-full border border-gray-300 rounded-md shadow-sm py-[6px] placeholder:text-primary px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="#"
            />
          </div>
        </div>

        {/* TikTok */}
        <div className="flex items-center">
          <div className="flex-1">
            <label
              htmlFor="tiktok_url"
              className="flex items-center gap-2 text-[16px] font-bold text-primary"
            >
              <FaTiktok className="text-primary text-lg" />
              Tiktok:
            </label>
            <input
              type="text"
              id="tiktok_url"
              name="tiktok_url"
              value={links.tiktok_url}
              onChange={onChange}
              className="mt-2 block w-full border border-gray-300 rounded-md shadow-sm py-[6px] placeholder:text-primary px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="#"
            />
          </div>
        </div>

        {/* Twitter */}
        <div className="flex items-center">
          <div className="flex-1">
            <label
              htmlFor="twitter"
              className="flex items-center gap-2 text-[16px] font-bold text-primary"
            >
              <FaTwitter className="text-primary text-lg" />
              Twitter:
            </label>
            <input
              type="text"
              id="twitter_url"
              name="twitter_url"
              value={links.twitter_url}
              onChange={onChange}
              className="mt-2 block w-full border border-gray-300 rounded-md shadow-sm py-[6px] placeholder:text-primary px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="#"
            />
          </div>
        </div>
      </div>

      <div className="mt-6">
        <SubmitButton isSubmitting={isSubmitting} />
      </div>
    </form>
  </div>
);

export default SocialTab;
