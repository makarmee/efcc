import type { Metadata } from "next";
import { PrototypeLoader } from "./prototype-loader";

export const metadata: Metadata = {
  title: "Rendering Prototype | EFCC",
};

export default function PrototypePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">Rendering Prototype</h1>
      <PrototypeLoader />
    </main>
  );
}
