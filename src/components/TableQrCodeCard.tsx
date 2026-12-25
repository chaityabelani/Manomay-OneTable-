"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Trash2 } from "lucide-react";

interface TableQrCodeCardProps {
  table: string;
  sig: string;
  href: string;
  parkName?: string;
  busy?: boolean;
  onRemove?: (table: string) => void;
}

export function TableQrCodeCard({
  table,
  sig,
  href,
  parkName = "Manomay Chowk",
  busy = false,
  onRemove,
}: TableQrCodeCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const fullUrl =
    typeof window !== "undefined" ? `${window.location.origin}${href}` : href;

  useEffect(() => {
    let active = true;
    const target = `${window.location.origin}${href}`;
    QRCode.toDataURL(target, {
      width: 240,
      margin: 1,
      color: {
        dark: "#1E1B18",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [href]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="rounded-[4px] border border-[#1E1B18] bg-[#FAF8F4] p-3.5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="mono-num text-sm font-bold text-[#1E1B18]">{table}</div>
          <div className="mono-num text-[10px] text-[#6B645C] truncate max-w-[140px]">
            {parkName} · SIG {sig}
          </div>
        </div>
        {onRemove && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onRemove(table)}
            title={`Remove ${table}`}
            aria-label={`Remove ${table}`}
            className="rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-1 text-[#6B645C] hover:border-[#C84B31] hover:text-[#C84B31] disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-center rounded-[4px] border border-[#EAE4DA] bg-[#FFFFFF] p-3">
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={`Direct table QR code for ${table}`}
            className="h-36 w-36 object-contain"
          />
        ) : (
          <div className="h-36 w-36 flex items-center justify-center mono-num text-[10px] text-[#6B645C]">
            GENERATING QR…
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a
          href={qrDataUrl || "#"}
          download={`manomay-${table}-qr.png`}
          onClick={(e) => {
            if (!qrDataUrl) e.preventDefault();
          }}
          className="stamp-btn inline-flex items-center justify-center gap-1 bg-[#1E1B18] text-[#FAF8F4] px-2.5 py-1.5 text-[11px] font-semibold"
        >
          <Download className="h-3 w-3" />
          <span>Save PNG</span>
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="stamp-btn inline-flex items-center justify-center gap-1 bg-[#FFFFFF] text-[#1E1B18] px-2.5 py-1.5 text-[11px] font-semibold"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#2D5A43]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3 text-[#2D5A43]" />
              <span>Copy Link</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
