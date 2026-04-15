"use client";
import ToolEditor from "@/components/editor/ToolEditor";
import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  createEmailSignature,
  fetchEmailSignatures,
  deleteEmailSignature,
  updateEmailSignature,
  EmailSignature,
} from "@/redux/slices/emailSignatureSlice";
import { fetchProfileData } from "@/redux/slices/profileSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { toast, ToastContainer } from "react-toastify";
import { Pencil, Trash2 } from "lucide-react";
import { IoMdCall, IoMdMail } from "react-icons/io";
import { FaMapMarkerAlt } from "react-icons/fa";
import { renderToStaticMarkup } from "react-dom/server";

const EmailSignatureEditor: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { signatures } = useSelector(
    (state: RootState) => state.emailSignature
  );
  const avatarUrl = useSelector((state: RootState) => state.auth.user?.avatar_url);
  const user = useSelector((state: RootState) => state.auth.user);
  const profile = useSelector((state: RootState) => state.profile.data);
  const userAddresses = useSelector((state: RootState) => state.userAddress.addresses);
  const { currentAdvisor } = useSelector((state: RootState) => state.advisors);
  const [signatureTitle, setSignatureTitle] = useState<string>("");
  const [editorContent, setEditorContent] = useState<string>("");
  // const editorRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchEmailSignatures());
    dispatch(fetchProfileData());
  }, [dispatch]);

  const buildSignatureFromProfile = () => {
    const fullName = (
      `${profile?.basic?.first_name || user?.first_name || ""} ${
        profile?.basic?.last_name || user?.last_name || ""
      }`.trim() || "Your Name"
    );

    const phone = profile?.business?.phone || user?.phone || "";
    const email = user?.email || "";

    // Prefer "My company" website from profile business/social data,
    // but fall back to the advisor profile website if needed.
    const website =
      profile?.business?.website ||
      profile?.social?.website ||
      currentAdvisor?.website ||
      "";

    // Build full address similar to AV contract: advisor address → user address → profile/business → user profile
    const primaryAddress =
      userAddresses && userAddresses.length > 0 ? userAddresses[0] : null;

    const addressParts: Array<string | null | undefined> = [
      // Main business/user address stored via userAddressSlice
      primaryAddress?.address || null,
      primaryAddress?.postal_code || null,
      primaryAddress?.city || null,
      primaryAddress?.country || null,
      // Business data from profile slice
      profile?.business?.address,
      profile?.business?.postal_code,
      profile?.business?.city,
      profile?.business?.country,
      // Fallback to auth user / nested profiles (same as AV contract)
      (user as any)?.address || (user as any)?.profiles?.address || null,
      (user as any)?.city || (user as any)?.profiles?.city || null,
      (user as any)?.state || (user as any)?.profiles?.state || null,
      (user as any)?.postal_code || (user as any)?.profiles?.postal_code || null,
      (user as any)?.country || (user as any)?.profiles?.country || null,
    ];

    const filteredAddressParts = addressParts.filter(Boolean) as string[];

    // Remove duplicate address fragments (case-insensitive) to avoid showing the same
    // street / city / postal code twice when data comes from multiple sources
    const uniqueAddressParts: string[] = [];
    const seen = new Set<string>();

    filteredAddressParts.forEach((part) => {
      const normalized = part.trim().toLowerCase();
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      uniqueAddressParts.push(part.trim());
    });

    const address = uniqueAddressParts.join(", ");

    // Render React Icons to static SVG markup so they can be embedded in the HTML signature
    const phoneIconSvg = renderToStaticMarkup(
      <IoMdCall
        color="#1477BC"
        size={16}
        style={{ marginRight: "6px", verticalAlign: "middle" }}
      />
    );

    const emailIconSvg = renderToStaticMarkup(
      <IoMdMail
        color="#1477BC"
        size={16}
        style={{ marginRight: "6px", verticalAlign: "middle" }}
      />
    );

    const addressIconSvg = renderToStaticMarkup(
      <FaMapMarkerAlt
        color="#1477BC"
        size={16}
        style={{ marginRight: "6px", verticalAlign: "middle" }}
      />
    );

    const phoneRow = phone
      ? `<div style="margin:4px 0 0 0;display:flex;align-items:center;gap:6px;">${phoneIconSvg}<span style="color:#555;">${phone}</span></div>`
      : "";

    const emailRow = email
      ? `<div style="margin:2px 0;display:flex;align-items:center;gap:6px;">${emailIconSvg}<span style="color:#555;">${email}</span></div>`
      : "";

    const websiteRow = website
      ? `<div style=\"margin:2px 0;display:flex;align-items:center;gap:6px;\">`
          .concat(`<span style=\"font-size:14px;margin-right:6px;\">🌐</span>`)
          .concat(
            `<a href=\"${
              website.startsWith('http') ? website : `https://${website}`
            }\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"color:#1477BC;text-decoration:none;\">${website}</a>`
          )
          .concat("</div>")
      : "";

    const addressRow = address
      ? `<div style=\"margin:2px 0;display:flex;align-items:flex-start;gap:6px;\">${addressIconSvg}<span style=\"color:#555;\">${address}</span></div>`
      : "";

    const imprintUrl = profile?.business?.imprint_url || "";
    const privacyUrl = profile?.business?.privacy_policy_url || "";

    const legalLinksRow = imprintUrl || privacyUrl
      ? `<div style=\"margin:4px 0 0 0;font-size:12px;color:#555;\">`
          .concat(
            imprintUrl
              ? `<a href=\"${imprintUrl}\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"color:#1477BC;text-decoration:none;\">Impressum</a>`
              : ""
          )
          .concat(imprintUrl && privacyUrl ? " | " : "")
          .concat(
            privacyUrl
              ? `<a href=\"${privacyUrl}\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"color:#1477BC;text-decoration:none;\">Datenschutz</a>`
              : ""
          )
          .concat("</div>")
      : "";

    return `
      <table style=\"width:100%;font-family:Arial,sans-serif;font-size:15px;\">
        <tr>
          <td style="vertical-align:top;padding-right:12px;">
            <img
              src="${
                avatarUrl ||
                "https://via.placeholder.com/80x80.png?text=Profile+Image"
              }"
              alt="Profile Image"
              style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:1px solid #ccc;"
            />
          </td>
          <td style="vertical-align:top;">
            <div style="font-weight:bold;font-size:18px;color:#222;">${fullName}</div>
            ${phoneRow}
            ${emailRow}
            ${websiteRow}
            ${addressRow}
            ${legalLinksRow}
          </td>
        </tr>
      </table>
      <p style="margin-top:8px;font-size:12px;color:#6b7280;">
        Diese E-Mail wird im Auftrag von ${fullName} über die FixFinanz-Plattform versendet.
      </p>
    `;
  };

  const handleSave = async ({
    title,
    signature,
  }: {
    title: string;
    signature: string;
  }) => {
    try {
      if (editingId) {
        await dispatch(
          updateEmailSignature({ id: editingId, data: { title, signature } })
        ).unwrap();
        toast.success("Signature updated successfully!");
        setEditingId(null);
      } else {
        await dispatch(createEmailSignature({ title, signature })).unwrap();
        dispatch(fetchEmailSignatures());
        toast.success("Signature stored successfully!");
      }
      setSignatureTitle("");
      setEditorContent("");
    } catch (err) {
      console.log(err);
      toast.error("Failed to save signature");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dispatch(deleteEmailSignature(id)).unwrap();
      toast.success("Signature deleted successfully!");
    } catch {
      toast.error("Failed to delete signature");
    }
  };

  const handleEdit = (sig: EmailSignature) => {
    setSignatureTitle(sig.title);

    const isOldDefaultTemplate =
      sig.signature?.includes("Your Name") &&
      sig.signature?.includes("Mobile:") &&
      sig.signature?.includes("Website:");

    if (isOldDefaultTemplate) {
      // Replace the old hardcoded template with fresh data from the advisor profile
      const newContent = buildSignatureFromProfile();
      setEditorContent(newContent);
    } else {
      setEditorContent(sig.signature);
    }

    setEditingId(sig.id || null);
  };

  return (
    <div className="p-6">
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <h1 className="text-[27px] font-semibold text-primary mb-8">
        Meine E-Mail Signaturen
      </h1>

      <div className="flex w-full gap-8">
        <div className="space-y-6 w-full max-w-[500px]">
          <div>
            <label htmlFor="title" className="block text-md text-pretty  mb-2">
              Titel der Signatur
            </label>
            <input
              type="text"
              id="title"
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Signatur Titel"
              value={signatureTitle}
              onChange={(e) => setSignatureTitle(e.target.value)}
            />
          </div>

          <div className="flex justify-between items-center flex-wrap gap-2">
            <label className="block text-md text-primary  mb-2">
              Name
            </label>
            <button
              onClick={() => {
                const content = buildSignatureFromProfile();
                setEditorContent(content);
              }}
              className="w-full max-w-[320px] bg-[#212529] text-white py-2 px-2 rounded-md hover:bg-[#424649] transition"
            >
              E-Mail Signatur automatisch erstellen
            </button>
          </div>

          <div className="border border-gray-300 rounded-md">
            <ToolEditor onContentChange={setEditorContent} content={editorContent} />
          </div>
          <div className="flex justify-end ">
            <button
              className="py-2 px-3 hover:bg-green-700 duration-150 border-none bg-[#198754]"
              onClick={() =>
                handleSave({ title: signatureTitle, signature: editorContent })
              }
            >
              Speichern
            </button>
          </div>
        </div>

        <div className="border border-gray-300 rounded-md w-full overflow-hidden">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="border-b border-gray-300 p-4 text-left">
                  Titel
                </th>
                <th className="border-b border-gray-300 p-4 text-left">
                  Signatur
                </th>
                <th className="border-b border-gray-300 p-4 text-left">
                  Option
                </th>
              </tr>
            </thead>
            <tbody>
              {signatures.map((sig) => (
                <tr key={sig.id} className="hover:bg-gray-50">
                  <td className="border-b border-gray-300 p-4">{sig.title}</td>
                  <td className="border-b border-gray-300 p-4">
                    <div
                      style={{
                        maxHeight: '7em', // allow multiple lines (name, phone, email, website, address + disclaimer)
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: 'block',
                        whiteSpace: 'normal', // let lines wrap so address is visible
                      }}
                      dangerouslySetInnerHTML={{ __html: sig.signature }}
                    />
                  </td>
                  <td className="border-b border-gray-300 p-4">
                    <div className="flex gap-2">
                      <button
                        className="bg-sky-400 hover:bg-sky-500 text-black p-2 rounded"
                        onClick={() => handleEdit(sig)}
                        title="Edit"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        className="bg-red-500 hover:bg-red-600 text-black p-2 rounded"
                        onClick={() => handleDelete(sig.id || "")}
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {signatures.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="border-b border-gray-300 p-4 text-center text-gray-500"
                  >
                    Keine Signaturen gefunden.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default EmailSignatureEditor;
