"use client";

import dynamic from "next/dynamic";

export const TemplateLabLoader = dynamic(() => import("../../components/template-lab/template-lab"), {
  ssr: false,
  loading: () => <p role="status" className="p-6 text-sm">Loading Template Lab…</p>,
});
