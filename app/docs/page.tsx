import type { Metadata } from "next";
import { DocsPageClient } from "@/components/landing/DocsPageClient";


export const metadata: Metadata = {
  title: "Docs",
  description: "Documentation for the Extrapify extraction API.",
};

export default function DocsPage() {
  
  return <DocsPageClient />;
}
