import React, { Suspense } from "react";
import { BroadsheetHeader } from "@/components/BroadsheetHeader";
import { LoginView } from "@/components/LoginView";

export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E1B18]">
      <BroadsheetHeader />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-6 py-12 mono-num text-xs">
            LOADING ADMIN LOGIN…
          </div>
        }
      >
        <LoginView initialRole="super-admin" />
      </Suspense>
    </div>
  );
}
