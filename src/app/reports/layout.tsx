import type { ReactNode } from "react";
import Footer from "@/component/footer/Footer";

// The same footer as on every other page
export default function ReportsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Footer />
    </>
  );
}
