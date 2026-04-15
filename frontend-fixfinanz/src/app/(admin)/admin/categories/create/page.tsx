"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppDispatch } from "@/redux/store";
import { createCategory } from "@/redux/slices/categoriesSlice";

export default function CreateCategoryPage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fileName, setFileName] = useState("No file chosen");
  const [file, setFile] = useState<File | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Bitte Name eingeben");
      return;
    }
    if (!file) {
      toast.error("Bitte ein Bild auswählen");
      return;
    }

    const result = await dispatch(
      createCategory({ name: name.trim(), description: description.trim(), file })
    );

    if (createCategory.fulfilled.match(result)) {
      toast.success("Kategorie erstellt");
      router.push("/admin/categories");
    } else {
      toast.error("Kategorie konnte nicht erstellt werden");
    }
  };

  return (
    <div className="px-4 py-8">
      <ToastContainer position="top-right" autoClose={3000} />

      <h1 className="text-[30px] font-semibold text-[#37375C] mb-8">
        Neue Kategorie
      </h1>

      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <label htmlFor="name" className="block text-[16px] text-primary mb-2">
            Name:
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-[6px] rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div className="mb-6">
          <label
            htmlFor="image"
            className="block text-[16px] text-primary mb-2"
          >
            Image:
          </label>
          <div className="flex">
            <label className="inline-block bg-gray-200 px-4 py-[6px] rounded-l-lg cursor-pointer hover:bg-gray-300 transition">
              Choose File
              <input
                type="file"
                id="image"
                name="image"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  setFileName(f?.name || "No file chosen");
                }}
                className="hidden"
                accept="image/*"
              />
            </label>
            <span className="flex-1 border border-l-0 rounded-r-lg px-4 py-[6px] bg-white">
              {fileName}
            </span>
          </div>
        </div>

        <div className="mb-6">
          <label
            htmlFor="description"
            className="block text-[16px] text-primary mb-2"
          >
            Description:
          </label>
          <textarea
            id="description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500 min-h-[40px]"
          />
        </div>

        <div className="flex space-x-4">
          <button
            type="submit"
            className="bg-blue-600 text-white p-2 rounded-lg font-medium hover:bg-blue-700 transition"
          >
            Create
          </button>

          <Link
            href="/admin/categories"
            className="bg-gray-500 text-white p-2 rounded-lg font-medium hover:bg-gray-600 transition"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
