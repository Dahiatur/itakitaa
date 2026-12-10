"use client";

import { Toaster as SonnerToaster } from "sonner";

export { toast } from "sonner";

/** Mount once per layout that needs toasts. Bottom-centre, above the mobile nav. */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      offset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
      mobileOffset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-card !border !border-rule !bg-paper !font-sans !text-ink !shadow-lift",
          description: "!text-muted",
          error: "!border-margin/40",
        },
      }}
    />
  );
}
