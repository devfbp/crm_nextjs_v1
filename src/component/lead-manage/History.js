"use client";
import React, { useEffect, useState } from "react";
import "./Leads.scss";
import { showDateTime } from "../utils/common-client";
import { SITE_VISIT_DONE } from "../utils/lead-status-flow";

// Puts each photo with the history entry it was uploaded for: the Site Visit Done
// entry saved at (almost) the same moment. Returns lead_entry_id -> photos.
const photosByEntry = (photos, records) => {
  const result = {};
  const visits = records.filter((item) => item.to_status_id === SITE_VISIT_DONE);
  const entries = visits.length > 0 ? visits : records;
  photos.forEach((photo) => {
    const distance = (item) => Math.abs(new Date(item.created_at) - new Date(photo.created_at));
    const entry = entries.reduce((best, item) => (!best || distance(item) < distance(best) ? item : best), null);
    if (entry) (result[entry.lead_entry_id] ??= []).push(photo);
  });
  return result;
};

const History = (props) => {
  const [records, setRecords] = useState(null);
  const [photos, setPhotos] = useState([]);

  useEffect(() => {
    setPhotos([]);
    if (!props.lead_id) return;
    let cancelled = false;
    fetch(process.env.NEXT_PUBLIC_API_URL + "lead/site-photo?lead_id=" + props.lead_id)
      .then((response) => (response.ok ? response.json() : []))
      .then((result) => {
        if (!cancelled) setPhotos(result);
      })
      .catch((error) => console.error("Error fetching site photos:", error));
    return () => {
      cancelled = true;
    };
  }, [props.lead_id]);

  useEffect(() => {
    if (!props.lead_id) {
      setRecords(null);
      return;
    }
    let cancelled = false;
    const fetchData = async () => {
      const response = await fetch(
        process.env.NEXT_PUBLIC_API_URL +
          "lead-status-entry?lead_view=1&lead_id=" +
          props.lead_id
      );
      const result = await response.json();
      if (!cancelled) setRecords(result);
    };

    fetchData();
    return () => {
      cancelled = true;
    };
  }, [props.lead_id]);

  const entryPhotos = photosByEntry(photos, records ?? []);

  return (
    <>
      {/* Scroll Container */}
      <div className="scrollContainer">
        <ul className="timeline-wrapper timeline">
          {records &&
            records.map((item, index) => (
              <li key={index} className="timeline-item">
                <div className="timeline-dot" style={{ backgroundColor: "var(--app-primary)" }}></div>
                <div className="timeline-content">
                  <div className="top-row">
                    <div>
                      <strong>User:</strong> {item.created_by_name}
                    </div>
                    <div>
                      <strong>Date:</strong>{" "}
                        {showDateTime(item.created_at)}
                    </div>
                  </div>

                  <div className="mid-row">
                    <div>
                      <strong>From:</strong> {item.from_user_name}
                    </div>
                    <div>
                      <strong>To:</strong> {item.user_name}
                    </div>
                  </div>

                  <div className="mid-row">
                    <div>
                      <strong>Status: </strong>
                      <span className={`text-`+item.from_status_color}>{item.from_status}</span> →{" "}
                      <span className={`text-`+item.to_status_color}>{item.to_status}</span>
                    </div>
                  </div>

                  <div className="remarks">
                    <strong>Remarks:</strong> {item.remarks || "N/A"}
                  </div>

                  {entryPhotos[item.lead_entry_id] && (
                    <div className="site-photo-list">
                      {entryPhotos[item.lead_entry_id].map((photo) => {
                        const url = process.env.NEXT_PUBLIC_API_URL + "lead/site-photo?id=" + photo.lead_doc_id;
                        return (
                          <a key={photo.lead_doc_id} href={url} target="_blank" rel="noopener noreferrer" title="Open site photo">
                            <img src={url} alt="Site visit" loading="lazy" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </li>
            ))}
        </ul>
        {props.remarks && (
          <div className="remarks" style={{ marginTop: "20px", borderTop: "1px solid var(--app-border)" }}>
            <strong>Lead Remarks:</strong> {props.remarks}
          </div>
        )}
      </div>

      {/* Styles */}
      <style jsx>{`
        /* Scroll container (THIS is the actual scroll element) */
        

        .site-photo-list {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 8px;
        }

        .site-photo-list img {
          display: block;
          width: 140px;
          height: 100px;
          object-fit: cover;
          border-radius: 8px;
        }

        /* Timeline base */
        .timeline {
          list-style: none;
          padding: 0;
          margin: 0;
          position: relative;
        }

        /* vertical line */
        .timeline::before {
          content: "";
          position: absolute;
          top: 0;
          left: 18px;
          width: 2px;
          height: 100%;
          background: var(--app-border);
        }

        .timeline-item {
          position: relative;
          padding-left: 50px;
          margin-bottom: 20px;
          color: var(--app-text);
        }

        /* dot */
        .timeline-dot {
          position: absolute;
          left: 10px;
          top: 5px;
          width: 16px;
          height: 16px;
          // background: #4caf50;
          border-radius: 50%;
          border: 3px solid var(--app-surface);
        }

        .timeline-content {
          background: var(--app-surface-2);
          padding: 12px;
          border-radius: 8px;
        }

        .top-row,
        .mid-row {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
          margin-bottom: 6px;
        }

        .remarks {
          margin-top: 8px;
          font-size: 13px;
          color: var(--app-text-muted);
          border-top: 1px solid var(--app-border);
          padding-top: 6px;
        }
      `}</style>
    </>
  );
};

export default React.memo(History);