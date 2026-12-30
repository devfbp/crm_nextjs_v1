import React from "react";

type Props = {
  title: string;
  children?: React.ReactNode; // shown on the right of the title
};

const DashboardBreadcrumb = ({ title, children }: Props) => {
  return (
    <div className="dashboard-breadcrumb dashboard-panel-header mb-30">
      <h2>{title}</h2>
      {children}
    </div>
  );
};

export default DashboardBreadcrumb;
