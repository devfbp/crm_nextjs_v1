import Client from "./client";
import type { Metadata } from "next";
import { DASHBOARD_CARDS } from "@/component/utils/lead-filters";

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_APP_NAME + " - Leads",
  description: "",
};
export default function Page({ searchParams }: { searchParams: { card?: string; board?: string } }) {
  // Set when the page is opened from a dashboard card
  const { card, board } = searchParams;
  if (!card || !Object.hasOwn(DASHBOARD_CARDS, card)) return <Client />;
  return <Client card={card} board={board === "1" ? "1" : "0"} />;
}