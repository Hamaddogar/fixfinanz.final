"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchCategories,
  updateCategoryIcon,
  Category,
} from "@/redux/slices/categoriesSlice";

export default function EditCategory() {
  const params = useParams();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();

  const id = params.id as string;

  const { categories, isLoading } = useSelector((s: RootState) => s.categories);

  const category = useMemo(() => {
    return (categories || []).find((c: Category) => String(c.id) === String(id));
  }, [categories, id]);

  const [fileName, setFileName] = useState("No file chosen");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!categories?.length) dispatch(fetchCategories());
  }, [dispatch, categories?.length]);

  useEffect(() => {
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      toast.error("Bitte eine Bilddatei auswählen");
      setSelectedFile(null);
      setFileName("No file chosen");
      return;
    }

    setFileName(selectedFile.name);
  }, [selectedFile]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedFile) {
      toast.error("Bitte zuerst eine Datei auswählen");
      return;
    }

    const result = await dispatch(updateCategoryIcon({ id, file: selectedFile }));
    if (updateCategoryIcon.fulfilled.match(result)) {
      toast.success("Icon gespeichert");
      router.push("/admin/categories");
    } else {
      toast.error("Icon konnte nicht gespeichert werden");
    }
  };

  if (isLoading && !category) {
    return <div className="container mx-auto px-4 py-8">Loading...</div>;
  }

  if (!category) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-4">Category not found</h1>
        <Link href="/admin/categories" className="text-blue-500 hover:underline">
          Back to Categories
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 py-8">
      <ToastContainer position="top-right" autoClose={3000} />

      <h1 className="text-[30px] font-semibold text-[#37375C] mb-8">Edit Category</h1>

      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <label htmlFor="name" className="block text-[16px] text-primary mb-2">
            Name:
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={category.name}
            readOnly
            className="w-full px-4 py-[6px] rounded-lg border border-gray-300 bg-gray-50"
          />
          <p className="text-xs text-gray-500 mt-1">
            Name ist standardisiert und kann nicht geändert werden.
          </p>
        </div>

        <div className="mb-6">
          <label htmlFor="image" className="block text-[16px] text-primary mb-2">
            Image:
          </label>
          <div className="flex">
            <label className="inline-block bg-gray-200 px-4 py-[6px] rounded-l-lg cursor-pointer hover:bg-gray-300 transition">
              Choose File
              <input
                type="file"
                id="image"
                name="image"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
                accept="image/*"
              />
            </label>
            <span className="flex-1 border border-l-0 rounded-r-lg px-4 py-[6px] bg-white">
              {fileName}
            </span>
          </div>

          <div className="mt-2">
            <p className="text-sm text-gray-500 mb-1">Current image:</p>
            <div className="border rounded-lg p-2 inline-block bg-white">
              {category.image && !imgFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={category.image}
                  alt={category.name}
                  className="h-40 w-auto object-contain"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <div className="h-40 w-40 flex items-center justify-center bg-gray-50 text-gray-400">
                  No image
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex space-x-4">
          <button
            type="submit"
            className="bg-blue-600 text-white p-2 rounded-lg font-medium hover:bg-blue-700 transition"
          >
            Update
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
