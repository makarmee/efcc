"use client";

import dynamic from "next/dynamic";

export const PrototypeLoader = dynamic(() => import("./prototype-editor"), {
  ssr: false,
  loading: () => <p role="status">Loading card preview…</p>,
});
