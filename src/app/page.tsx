"use client";
import DashboardBreadcrumb from "@/component/breadcrumb/DashboardBreadcrumb";
import Board1 from "@/component/cards/Board_1";
import Footer from "@/component/footer/Footer";
import React, { useState } from "react";

const BOARDS = ["My Board", "Team Board"];

export default function Home() {
  const [activeTab, setActiveTab] = useState(0);
  return (
    <main className="main-content">
      <DashboardBreadcrumb title="Dashboard">
        <div className="segmented">
          {BOARDS.map((board, index) => (
            <React.Fragment key={board}>
              <input
                type="radio"
                name="active"
                value={index}
                id={`active-${index}`}
                checked={activeTab === index}
                onChange={() => setActiveTab(index)}
              />
              <label htmlFor={`active-${index}`}>{board}</label>
            </React.Fragment>
          ))}
        </div>
      </DashboardBreadcrumb>
      <Board1 activeTab={activeTab} setActiveTab={setActiveTab} />
      <Footer />
    </main>
  );
}
