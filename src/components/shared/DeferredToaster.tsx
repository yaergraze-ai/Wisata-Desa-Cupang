"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const LazySonnerToaster = dynamic(
  () => import("sonner").then((mod) => mod.Toaster),
  { ssr: false }
);

export function DeferredToaster() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const activate = () => setReady(true);
    window.addEventListener("pointerdown", activate, { once: true, passive: true });
    window.addEventListener("keydown", activate, { once: true, passive: true });
    const timer = window.setTimeout(activate, 3500);
    return () => {
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("keydown", activate);
      window.clearTimeout(timer);
    };
  }, []);

  if (!ready) return null;

  return (
    <LazySonnerToaster
      position="top-right"
      toastOptions={{
        style: {
          background: "#FFFFFF",
          color: "#111D18",
          border: "1px solid #DCE4DF",
          boxShadow: "0 10px 28px -8px rgba(17, 29, 24, 0.14)",
        },
      }}
    />
  );
}
