"use client";
import React from "react";
import CountUp from "react-countup";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { clearSavedLeadFilters } from "@/component/utils/lead-filters";

const Board1 = (props: { activeTab: number; setActiveTab: (tab: number) => void }) => {
  // Client-side navigation to the leads page (no full page reload)
  const router = useRouter();
  // Open the leads behind a card. Filters left over from an earlier visit are
  // dropped, otherwise the grid would show fewer leads than the card.
  const openLeads = (card: string) => {
    clearSavedLeadFilters();
    router.push(`/leads?card=${card}&board=${props.activeTab}`);
  };
  const [totalLeads, setTotalLeads] = useState(0);
  const [callsDoneToday, setCallsDoneToday] = useState(0);
  const [totalLeadsToday, setTotalLeadsToday] = useState(0);
  const [svd, setSvd] = useState(0);
  const [NumberofClosuresDone, setNumberofClosuresDone] = useState(0);
  const [LastBookingDate, setLastBookingDate] = useState(null);
  const [TotalRevenue, setTotalRevenue] = useState(0);
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_API_URL + 'dashboard?activeTab=' + props.activeTab);
        const data = await response.json();
        setTotalLeads(data.totalLeads);
        setCallsDoneToday(data.callsDoneToday);
        setTotalLeadsToday(data.totalLeadsToday);
        setSvd(data.svd);
        setNumberofClosuresDone(data.NumberofClosuresDone);
        setLastBookingDate(data.LastBookingDate);
        setTotalRevenue(data.TotalRevenue);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      }
    };

    fetchDashboardData();
  }, [props.activeTab]);

  // card: opens the leads behind the number. Cards without one only show a value.
  const stats = [
    { label: "Total Active Leads in CRM", icon: "fa-user-group", tone: "success", count: totalLeads, card: "active" },
    { label: "Total Calls Done Today", icon: "fa-phone-volume", tone: "primary", count: callsDoneToday, card: "calls_today" },
    { label: "Today Total Leads", icon: "fa-user-plus", tone: "info", count: totalLeadsToday, card: "leads_today" },
    { label: "SVD", icon: "fa-house-circle-check", tone: "danger", count: svd, card: "svd" },
    { label: "Number of Closures done", icon: "fa-handshake", tone: "success", count: NumberofClosuresDone, card: "closure" },
    {
      label: "Number of Days Last Booking done",
      icon: "fa-calendar-check",
      tone: "secondary",
      text: LastBookingDate ? new Date(LastBookingDate).toLocaleDateString(process.env.NEXT_PUBLIC_DATE_FORMAT) : 'N/A',
    },
    {
      label: "Total Revenue Generated",
      icon: "fa-indian-rupee-sign",
      tone: "warning",
      text: TotalRevenue?.toLocaleString('en-US', { style: 'currency', currency: 'INR' }),
    },
  ];

  return (
    <div className="stat-grid">
      {stats.map(({ label, icon, tone, count, text, card }) => {
        const content = (
          <>
            <span className="stat-text">
              <span className="stat-label">{label}</span>
              <span className="stat-value">{text ?? <CountUp end={count ?? 0} />}</span>
            </span>
            <span className={`stat-icon tone-${tone}`}>
              <i className={`fa-regular ${icon}`}></i>
            </span>
          </>
        );
        return card ? (
          <button type="button" key={label} className="stat-card" title="View these leads" onClick={() => openLeads(card)}>
            {content}
          </button>
        ) : (
          <div key={label} className="stat-card">{content}</div>
        );
      })}
    </div>
  );
};

export default Board1;
