import { notFound } from "next/navigation";
import { TemplateLabLoader } from "./template-lab-loader";

export const metadata = {
  title: "Template Lab | EFCC",
  robots: { index: false, follow: false },
};

export default function TemplateLabPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <TemplateLabLoader />;
}
