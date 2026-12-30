"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import ReminderTime from "../lead-manage/ReminderTime";
import { showDateTime } from "../utils/../utils/common-client";
interface ReminderNotification {
  lead_reminder_id: number;
  lead_id: number;
  customer_name: string;
  message: string;
  remind_at: string;
  notification_count: number;
  limit: number;
}

const HeaderNotification = () => {
  const notificationRef = useRef<HTMLDivElement>(null);
  const [notificationShow, setNotificationShow] = useState(false);
  const [notifications, setNotifications] = useState<ReminderNotification[]>(
    [],
  );
  const [reminderRecords, setReminderRecords] = useState([]);
  const eventSourceRef = useRef<EventSource | null>(null);

  const toggleNotification = () => setNotificationShow((prev) => !prev);

  // Format time for display
  const formatTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Acknowledge a notification
  const acknowledge = useCallback(async (lead_reminder_id: number) => {
    setNotifications((prev) =>
      prev.filter((n) => n.lead_reminder_id !== lead_reminder_id),
    );
    try {
      await fetch("/api/notifications/acknowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_reminder_id }),
      });
    } catch (err) {
      console.error("[Notification] Acknowledge failed:", err);
    }
  }, []);

  

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setNotificationShow(false);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  const unreadCount = notifications.length;

  const goEdit = (e: React.MouseEvent<HTMLTableCellElement, MouseEvent>) => {
    const leadId = e.currentTarget.getAttribute("data-lead-id");
    if (leadId) {
      window.location.href = `/leads/${leadId}/edit`;
    }
  };
  return (
    <div
      className="header-btn"
      ref={notificationRef}
      style={{ position: "relative" }}
    >
      <ReminderTime setReminderRecords={setReminderRecords} />
      <button
        className={`header-btn ${notificationShow ? "show" : ""}`}
        id="notificationDropdown"
        onClick={toggleNotification}
        style={{ position: "relative" }}
        title="Reminders"
      >
        <i className="fa-light fa-bell"></i>
        {reminderRecords.length > 0 && (
          <span
            className="badge bg-danger"
            style={{
              position: "absolute",
              top: "-4px",
              right: "-4px",
              fontSize: "10px",
              minWidth: "16px",
              height: "16px",
              borderRadius: "9px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 4px",
              animation: "pulse 1.5s infinite",
            }}
          >
            {reminderRecords.length > 9 ? "9+" : reminderRecords.length}
          </span>
        )}
      </button>

      {/* Dropdown */}
      <div
        className="reminder-panel"
        style={{
          display: notificationShow ? "block" : "none",
          position: "absolute",
          right: 0,
          top: "calc(100% + 10px)",
          width: "min(330px, calc(100vw - 24px))",
          maxHeight: "480px",
          overflowY: "auto",
          borderRadius: "12px",
          boxShadow: "var(--app-shadow-lg)",
          background: "var(--app-surface)",
          color: "var(--app-text)",
          border: "1px solid var(--bs-border-color)",
          zIndex: 1050,
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "10px 14px",
            borderBottom: "1px solid var(--bs-border-color)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontWeight: 600, fontSize: "13px", color: "var(--app-text)" }}>
            <i
              className="fa-light fa-bell me-2"
              style={{ color: "var(--app-link)" }}
            ></i>
            Lead Reminders
          </span>
          {reminderRecords.length > 0 && (
            <span
              style={{
                background: "var(--app-primary)",
                borderRadius: "10px",
                padding: "2px 8px",
                fontSize: "11px",
                fontWeight: 600,
                color: "#fff",
              }}
            >
              {reminderRecords.length} new
            </span>
          )}
        </div>

        {/* Notification List */}
        {reminderRecords.length === 0 ? (
          <div
            style={{
              padding: "32px 18px",
              textAlign: "center",
              color: "var(--app-text-muted)",
              fontSize: "12px",
            }}
          >
            <i
              className="fa-light fa-bell-slash"
              style={{
                fontSize: "20px",
                marginBottom: "8px",
                display: "block",
              }}
            ></i>
            No pending reminders
          </div>
        ) : (
          reminderRecords && reminderRecords.length > 0 && reminderRecords?.map((notif: any) => (
            <div
              key={notif.lead_id}
              style={{
                padding: "10px 14px",
                borderBottom: "1px solid var(--bs-border-color)",
                display: "flex",
                gap: "12px",
                alignItems: "flex-start",
                transition: "background 0.2s",
                cursor: "pointer",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "var(--app-hover)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "transparent")
              }
            >
              {/* Icon */}
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  background: "var(--app-primary-soft)",
                  border: "1px solid var(--app-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <i
                  className="fa-light fa-clock"
                  style={{ color: "var(--app-link)", fontSize: "13px" }}
                ></i>
              </div>

              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "13px",
                    color: "var(--app-text)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {notif.customer_name}
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "var(--app-text-muted)",
                    marginTop: "2px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {""}
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--app-link)",
                    marginTop: "4px",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <i
                    className="fa-light fa-calendar-check"
                    style={{ fontSize: "10px" }}
                  ></i>
                  {showDateTime(notif.remind_at)}
                  <span
                    style={{ color: "var(--app-text-muted)", margin: "0 4px" }}
                  >
                    ·
                  </span>
                  <span style={{ color: "var(--app-text-muted)" }}>
                    {showDateTime(notif.schedule_date_time)}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  flexShrink: 0,
                }}
              >
                <Link
                  href={`/leads/${notif.lead_id}/edit`}
                  style={{
                    fontSize: "11px",
                    background: "var(--app-primary)",
                    color: "#fff",
                    borderRadius: "6px",
                    padding: "3px 8px",
                    textDecoration: "none",
                    display: "block",
                    textAlign: "center",
                  }}
                >
                  View
                </Link>
                <button
                  style={{
                    fontSize: "11px",
                    background: "var(--app-surface-2)",
                    color: "var(--app-text-muted)",
                    border: "none",
                    borderRadius: "6px",
                    padding: "3px 8px",
                    cursor: "pointer",
                  }}
                  onClick={() => acknowledge(notif.lead_reminder_id)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))
        )}

        {/* Footer */}
        {notifications.length > 0 && (
          <div
            style={{
              padding: "10px 18px",
              textAlign: "center",
              borderTop: "1px solid var(--bs-border-color)",
            }}
          >
            <button
              style={{
                background: "none",
                border: "none",
                color: "var(--app-text-muted)",
                fontSize: "12px",
                cursor: "pointer",
              }}
              onClick={() => {
                notifications.forEach((n) => acknowledge(n.lead_reminder_id));
              }}
            >
              Dismiss all
            </button>
          </div>
        )}
      </div>

      {/* Pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.15); }
        }
      `}</style>
    </div>
  );
};

export default HeaderNotification;
