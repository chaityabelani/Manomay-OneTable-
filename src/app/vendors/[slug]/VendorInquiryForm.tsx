"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";

interface VendorInquiryFormProps {
  shopId: string;
  shopName: string;
}

export function VendorInquiryForm({ shopId, shopName }: VendorInquiryFormProps) {
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/vendors/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to send inquiry.");
        return;
      }
      setSubmitted(true);
      setSenderName("");
      setSenderEmail("");
      setMessage("");
    } catch {
      setError("Network error while sending inquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="border border-[#1E1B18] bg-[#FFFFFF] rounded-[4px] p-6">
      <div className="flex items-center gap-2 mb-1">
        <Mail className="h-4 w-4 text-[#C84B31]" />
        <span className="mono-num text-[11px] font-semibold uppercase tracking-widest text-[#C84B31]">
          CATERING & BULK INQUIRIES
        </span>
      </div>
      <h2 className="font-serif text-2xl font-bold text-[#1E1B18]">
        Contact {shopName}
      </h2>
      <p className="mt-1 text-xs text-[#6B645C]">
        Planning a team lunch, birthday table, or stall feedback? Send a direct inquiry to this kitchen.
      </p>

      {submitted ? (
        <div className="mt-4 rounded-[4px] border border-[#2D5A43] bg-[#FAF8F4] p-4 flex items-start gap-3">
          <CheckCircle2 className="h-4 w-4 text-[#2D5A43] shrink-0 mt-0.5" />
          <div className="text-xs text-[#1E1B18]">
            <p className="font-semibold">Inquiry delivered to {shopName}.</p>
            <p className="mt-0.5 text-[#6B645C]">
              The vendor team will reply to your email address shortly.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-2 mono-num text-[11px] font-semibold text-[#C84B31] hover:underline"
            >
              SEND ANOTHER MESSAGE
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Ananya Rao"
                className="min-h-[42px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="you@company.com"
                className="min-h-[42px] w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] px-3 text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block mono-num text-[10px] uppercase text-[#6B645C] mb-1">
              Message / Event Details
            </label>
            <textarea
              required
              minLength={6}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Looking for 25 plates for Friday team lunch..."
              className="w-full rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-3 text-sm focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[#C84B31]">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="stamp-btn inline-flex items-center gap-2 bg-[#C84B31] text-[#FFFFFF] px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{submitting ? "Sending..." : "Send Inquiry"}</span>
          </button>
        </form>
      )}
    </section>
  );
}
