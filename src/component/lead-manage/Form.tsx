"use client";

import React, { useState, useRef, useEffect } from "react";
import { toast } from "react-toastify";
import SubSourceList from "./SubSourceList2";
import LeadStatusList from "./LeadStatusList";
import UserList from "./UserList2";
import ProjectList from "./ProjectList2";
import SourceList from "./SourceList2";
import { leadSchema } from "../../../lib/validation";
import DatePicker from "react-datepicker";
import { form_submit_call, displayDate, parseDate } from "../utils/common-client";
// import "react-datepicker/dist/react-datepicker.css";
import LastLeadEntry from "./LastLeadEntry";
import { accessMenuRole, getUserSessionData } from "../utils/common";
import { useCachedJson } from "../utils/api-cache";
import { canMoveBackWithReason, movesBack, SITE_PHOTO_MAX_MB, SITE_VISIT_DONE } from "../utils/lead-status-flow";
import LeadHistory from "./LeadHistory";
import Link from "next/link";
import "./Leads.scss";
import { useRouter } from "next/navigation";
import History from "./History";
interface InputFormProps {

  records?: {
    slug: any,
    lead_id: string,
    lead_number?: string | null,
    customer_name: string,
    mobile_no: string,
    email_id: string,
    alternate_no: string,
    // whatsapp_no: string,
    alternate_email: string,
    project_id: any,
    source_id: any,
    sub_source_id: any,
    rm_user_id: any,
    lead_status_id: any,
    next_statuses?: { lead_status_id: number, permission_need: boolean, no_of_time: number, used: number, allowed: boolean }[], // only sent to an RM
    status_request?: { to_status_id: number, remarks: string, requested_by: string, manager_name: string } | null, // waiting for the manager
    lead_file_id: string,
    remarks: string,
    schedule_date: any,
    status_remarks: string,
    send_email: boolean,
    view_data: any,
    closed_date: any,
    revenue: any,
    remind_at: any,
    remind_notes: string,
    schedule_date_time: any
  },
  setRecords?: (records: any) => void;
  editid: any;

}

const initialFormState = {
  slug: "",
  lead_id: "",
  customer_name: "",
  mobile_no: "",
  email_id: "",
  alternate_no: "",
  // whatsapp_no: "",
  alternate_email: "",
  project_id: "",
  source_id: "",
  sub_source_id: "",
  rm_user_id: "",
  lead_status_id: "",
  lead_file_id: "",
  remarks: "",
  schedule_date: "",
  status_remarks: "",
  send_email: false,
  view_data: null,
  closed_date: "",
  revenue: "",
  remind_at: "",
  remind_notes: "",
};

const InputForm: React.FC<InputFormProps> = ({ records }) => {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [showLeadHistory, setShowLeadHistory] = useState(false);
  const [form, setForm] = useState(initialFormState);
  const [submitConfig, setSubmitConfig] = useState({
    action: 1, // 1 = add, 2 = edit
    endpoint: "lead",
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [selectedSourceId, setSelectedSourceId] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false); // known at once; the state only after the next render
  const closeStatus = Number(form.lead_status_id) === 7; // Closed: asks for date and revenue
  const [sitePhoto, setSitePhoto] = useState<File | null>(null);

  // Everyone sees the phone numbers, but on a saved lead only admins can edit them
  const canEditPhones = submitConfig.action === 1 || accessMenuRole(1);

  // Asked when the lead moves to Site Visit Done, not on later updates in that
  // status. Required for RMs, optional for admins (the API has the same rule).
  const showSitePhoto =
    submitConfig.action === 2 &&
    Number(form.lead_status_id) === SITE_VISIT_DONE &&
    Number(records?.lead_status_id) !== SITE_VISIT_DONE;

  const isManager = canMoveBackWithReason(getUserSessionData()?.role_id);
  // Not saved now: the RM's manager is asked to do it
  const needsPermission = Boolean(
    records?.next_statuses?.find((item) => item.lead_status_id === Number(form.lead_status_id))?.permission_need
  );
  const request = records?.status_request;

  // Moving the lead back to an earlier status: the remarks must say why
  const statuses: any[] = useCachedJson("lead-status");
  const findStatus = (id: any) => statuses.find((item) => item.lead_status_id === Number(id));
  const isMovingBack =
    submitConfig.action === 2 &&
    movesBack(findStatus(records?.lead_status_id), findStatus(form.lead_status_id));
  
  // Populate form when editing
  useEffect(() => {
    if (!records) return;

    setForm({
      slug: records.lead_id,
      lead_id: records.lead_id,
      customer_name: records.customer_name ?? "",
      mobile_no: records.mobile_no,
      email_id: records.email_id,
      alternate_no: records.alternate_no,
      // whatsapp_no: records.whatsapp_no,
      alternate_email: records.alternate_email,
      project_id: records.project_id,
      source_id: records.source_id,
      sub_source_id: records.sub_source_id,
      rm_user_id: records.rm_user_id,
      // An RM's dropdown does not list the current status (except Follow Up), so
      // one must be picked ("0" is the "Select Status" option, which validation rejects).
      // Admins see every status and keep the current one selected.
      lead_status_id: accessMenuRole(1) ? records.lead_status_id : "0",
      lead_file_id: records.lead_file_id,
      remarks: records.remarks,
      schedule_date: records.schedule_date_time,
      status_remarks: records.status_remarks,
      send_email: false,
      view_data: records.view_data || null,
      closed_date: records.closed_date,
      revenue: records.revenue,
      remind_at: records.remind_at,
      remind_notes: records.remind_notes || "",
    });
    console.log("Form populated with records:", records);

    setSubmitConfig((prev) => ({ ...prev, action: 2 }));
  }, [records]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return; // a double click must not save twice

    const schema = canEditPhones ? leadSchema : leadSchema.omit({ mobile_no: true });
    const validation = schema.safeParse({
      // customer_name: form.customer_name,
      mobile_no: form.mobile_no,
      project_id: form.project_id,
      source_id: form.source_id,
      sub_source_id: form.sub_source_id,
      rm_user_id: form.rm_user_id,
      lead_status_id: form.lead_status_id
    });

    if (form.customer_name.trim() === "") {
      setErrors({ customer_name: ["Customer name cannot be empty"] });
      return;
    }

    if (!validation.success) {
      setErrors(validation.error.flatten().fieldErrors);
      return;
    }

    if (submitConfig.action === 2) {
      if (!form.schedule_date && ![6, 7].includes(Number(form.lead_status_id))) {
        setErrors({ schedule_date: ["Schedule date is required for updating lead"] });
        return;
      }

      if (closeStatus) {
        if (!form.closed_date) {
          setErrors({ closed_date: ["Closed date is required when lead status is Closed"] });
          return;
        }
        if (!form.revenue) {
          setErrors({ revenue: ["Revenue is required when lead status is Closed"] });
          return;
        }
      }
      if (!form.status_remarks?.trim()) {
        setErrors({
          status_remarks: [
            isMovingBack
              ? "Please enter the reason for moving this lead back"
              : "Status remarks is required for updating lead",
          ],
        });
        return;
      }
      if (showSitePhoto && !sitePhoto && !accessMenuRole(1)) {
        setErrors({ site_photo: ["Site photo is required when lead status is Site Visit Done"] });
        return;
      }
      if (showSitePhoto && sitePhoto && sitePhoto.size > SITE_PHOTO_MAX_MB * 1024 * 1024) {
        setErrors({ site_photo: [`Site photo must be smaller than ${SITE_PHOTO_MAX_MB} MB`] });
        return;
      }
    }


    setErrors({});

    let data: typeof form | FormData = form;
    if (showSitePhoto && sitePhoto) {
      data = new FormData();
      data.append("data", JSON.stringify(form));
      data.append("site_photo", sitePhoto);
    }

    const payload = {
      action: submitConfig.action,
      method: submitConfig.action === 1 ? "POST" : "PUT",
      endpoint: submitConfig.endpoint,
      data,
    };

    savingRef.current = true;
    setSaving(true);
    let leaving = false; // stays locked while the leads page opens
    try {
      const response: any = await form_submit_call(payload);
      console.log("API response:", response.success);
      if (response.duplicateLead) {
        toast.success(response.message);
      } else if (response.success && process.env.NEXT_PUBLIC_REFRESH_PAGE === "yes") {
        leaving = true;
        router.push("/leads");
      }
      else if (response.success && typeof window !== "undefined" && process.env.NEXT_PUBLIC_REFRESH_PAGE === "yes") {
        window.location.href = "/leads";
      }
    } catch (err: any) {
      console.error("Submit error:", err);
      toast.error(err?.message || "Failed to submit");
    } finally {
      if (!leaving) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  };

  const handleReset = () => {
    setForm(initialFormState);
    setSitePhoto(null);
    setSubmitConfig({ action: 1, endpoint: "lead" });
    setErrors({});
    formRef.current?.reset();
  };
  const handleLeadHistory = () => {
    setShowLeadHistory(true);
  };

  return (
    <>
      <form ref={formRef} onSubmit={handleSubmit}>
        {/* Hidden ID for edit */}
        <input type="hidden" name="slug" value={form.slug} />
        <div className="lead-form">
          <div className="lead-form-wide">
            <div className="card">
              <div className="card-header">
                Basic Information
                {submitConfig.action === 2 && records?.lead_number &&
                  <span className="ms-auto float-end">Lead Number: <strong>{records.lead_number}</strong></span>
                }
              </div>
              <div className="card-body">
                <div className="row">
                  <div className="col-md-3 pb-3">
                    <label htmlFor="name" className="form-label">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      id="customer_name"
                      name="name"
                      className="form-control"
                      value={form.customer_name}
                      onChange={(e) =>
                        setForm({ ...form, customer_name: e.target.value })
                      }
                      autoComplete="off"
                      placeholder=""
                      readOnly={accessMenuRole(1) ? false : true}
                    />
                    {errors.customer_name && (
                      <p className="text-danger">{errors.customer_name[0]}</p>
                    )}
                  </div>

                  <div className="col-md-3 pb-3">
                    <label htmlFor="phone_no" className="form-label">
                      Mobile No
                    </label>
                    <div className="input-group-with-icon">
                      <span className="input-icon">
                        <i className="fa-light fa-phone"></i>
                      </span>
                      <input
                        type="number"
                        id="mobile_no"
                        name="mobile_no"
                        className="form-control"
                        value={form.mobile_no}
                        onChange={(e) =>
                          setForm({ ...form, mobile_no: e.target.value })
                        }
                        autoComplete="off"
                        placeholder="9876543210"
                        readOnly={accessMenuRole(1) ? false : true}
                      />
                      <span className="input-icon">
                        <a href={`https://wa.me/91${form.mobile_no}`} target="_blank" rel="noopener noreferrer" title="Open WhatsApp chat">
                          <i className="fa-brands fa-whatsapp whatsapp-icon"></i>
                        </a>
                      </span>
                    </div>
                    {errors.mobile_no && (
                      <p className="text-danger">{errors.mobile_no[0]}</p>
                    )}
                  </div>
                  <div className="col-md-3 pb-3">
                    <label htmlFor="alternate_no" className="form-label">
                      Alternate No
                    </label>
                    <div className="input-group-with-icon">
                      <span className="input-icon">
                        <i className="fa-light fa-phone"></i>
                      </span>
                      <input
                        type="number"
                        id="alternate_no"
                        name="alternate_no"
                        className="form-control"
                        value={form.alternate_no}
                        onChange={(e) =>
                          setForm({ ...form, alternate_no: e.target.value })
                        }
                        autoComplete="off"
                        placeholder="9876543210"
                        readOnly={accessMenuRole(1) ? false : true}
                      />
                    </div>
                    {errors.alternate_no && (
                      <p className="text-danger">{errors.alternate_no[0]}</p>
                    )}
                  </div>

                  <div className="col-md-3 pb-3">
                    <label htmlFor="email" className="form-label">
                      Email
                    </label>
                    <div className="input-group-with-icon">
                      <span className="input-icon">
                        <i className="fa-light fa-envelope"></i>
                      </span>
                      <input
                        type="email"
                        id="email_id"
                        name="email_id"
                        className="form-control"
                        value={form.email_id}
                        onChange={(e) =>
                          setForm({ ...form, email_id: e.target.value })
                        }
                        autoComplete="off"
                        placeholder="test@gmail"
                        readOnly={accessMenuRole(1) ? false : true}
                      />

                    </div>
                    {errors.email_id && (
                      <p className="text-danger">{errors.email_id[0]}</p>
                    )}
                  </div>
                  {accessMenuRole(2) && records?.view_data?.project_name &&
                  <div className="col-12">
                      Project : <strong>{records?.view_data?.project_name}</strong>
                  </div>
                  }
                  
                </div>
              </div>
            </div>
          </div>
          {accessMenuRole(1) ?
            <div className="lead-form-tall">
              <div className="card">
                <div className="card-header">
                  Project and Source Information
                </div>
                <div className="card-body">
                  <div className="row">
                    <div className="col-md-12 pb-3">
                      <label htmlFor="project_id" className="form-label">
                        Project
                      </label>
                      <ProjectList form={form} setForm={setForm} />
                      <input type="hidden"
                        id="project_id"
                        name="project_id"
                        value={form.project_id}
                      />

                      {errors.project_id && (
                        <p className="text-danger">{errors.project_id[0]}</p>
                      )}
                    </div>
                    <div className="col-md-12 pb-3">
                      <label htmlFor="source_id" className="form-label">
                        Source
                      </label>
                      <SourceList form={form} setForm={setForm} setSelectedSourceId={setSelectedSourceId} />
                      <input type="hidden"
                        id="source_id"
                        name="source_id"
                        value={form.source_id}
                      />
                      {errors.source_id && (
                        <p className="text-danger">{errors.source_id[0]}</p>
                      )}
                    </div>

                    <div className="col-md-12 pb-3">
                      <label htmlFor="sub_source_id" className="form-label">
                        Sub Source
                      </label>
                      <SubSourceList
                        key={form.source_id}
                        form={form}
                        setForm={setForm}
                        source_id={form.source_id}
                      />
                      <input type="hidden"
                        id="sub_source_id"
                        name="sub_source_id"
                        value={form.sub_source_id}
                      />
                      {errors.sub_source_id && (
                        <p className="text-danger">{errors.sub_source_id[0]}</p>
                      )}
                    </div>
                    <div className="col-sm-12 ol-6">
                      <label htmlFor="remarks" className="form-label">Remarks</label>
                      <textarea
                        className="form-control"
                        id="remarks"
                        name="remarks"
                        value={form.remarks}
                        onChange={(e) => setForm({ ...form, remarks: e.target.value })}>
                      </textarea>
                    </div>
                  </div>
                </div>
              </div>
            </div> :
            <>
            

            </>
          }
          {submitConfig.action === 2 &&
            <div>
              <div className="card">
                <div className="card-header">
                  <div>Lead History</div>
                </div>
                <div className="card-body">
                  <div className="row">

                    <>
                      <div className="col-12 scrollContainer lead-form-history">

                        <History lead_id={form.lead_id} overflow="no" remarks={form.remarks} />
                      </div>
                    </>
                    
                  </div>
                </div>
              </div>
            </div>
          }

          <div>
            <div className="card">
              <div className="card-header">
                <div>Lead Status</div>
              </div>
              <div className="card-body">
                <div className="row">
                  {request &&
                    <div className="col-12">
                      <div className="alert alert-warning p-2" id="status_request">
                        <strong>{request.requested_by}</strong> asked for <strong>{findStatus(request.to_status_id)?.lead_status_name}</strong>: {request.remarks}
                        <br />
                        {isManager || accessMenuRole(1)
                          ? `To approve, select ${findStatus(request.to_status_id)?.lead_status_name ?? ""}. To refuse, save any other status with your remarks.`
                          : `Waiting for ${request.manager_name}.`}
                      </div>
                    </div>
                  }
                  <div className="col-md-6 pb-3">
                    <label htmlFor="rm_user_id" className="form-label">
                      RM
                    </label>
                    <UserList form={form} setForm={setForm} doptionion="Select RM User" />
                    <input type="hidden"
                      id="rm_user_id"
                      name="rm_user_id"
                      value={form.rm_user_id}
                    />
                    {errors.rm_user_id && (
                      <p className="text-danger">{errors.rm_user_id[0]}</p>
                    )}
                  </div>

                  <div className="col-md-6 pb-3">
                    <label htmlFor="lead_status_id" className="form-label">
                      Lead Status
                    </label>
                    <select
                      id="lead_status_id"
                      name="lead_status_id"
                      className="form-select border-white"
                      value={form.lead_status_id}
                      onChange={(e) => {
                        setForm({ ...form, lead_status_id: e.target.value });
                        // The photo field is emptied when it is hidden
                        setSitePhoto(null);
                      }}

                    >
                      <LeadStatusList
                        name="lead_status_id"
                        from_status_id={submitConfig.action === 2 && !accessMenuRole(1) ? records?.lead_status_id : null}
                        allow_back={isManager}
                        allow_same={Boolean(request)}
                        next_statuses={records?.next_statuses}
                        doptionion="Select Status"
                      />
                    </select>
                    {records?.next_statuses?.filter((item) => item.no_of_time > 0).map((item) => (
                      <small className="text-muted d-block" key={item.lead_status_id}>
                        {findStatus(item.lead_status_id)?.lead_status_name} used {Math.min(item.used, item.no_of_time)} of {item.no_of_time} times
                      </small>
                    ))}
                    {needsPermission &&
                      <small className="text-warning d-block">
                        Your manager will get an email to review this lead. The status does not change until then.
                      </small>
                    }
                    {errors.lead_status_id && (
                      <p className="text-danger">{errors.lead_status_id[0]}</p>
                    )}
                  </div>
                  {submitConfig.action === 2 &&
                    <>
                      <div className="col-md-6 pb-3">
                        <label htmlFor="schedule_date" className="form-label">
                          Schedule Date
                        </label>
                        <div className="input-group-with-icon">
                          <DatePicker
                            selected={form.schedule_date? new Date(form.schedule_date):null}
                            onChange={(date) =>
                              setForm({
                                ...form,
                                schedule_date: date ? date.toISOString() : "",
                              })
                            }
                            dateFormat="dd-MM-yyyy h:mm aa"
                            name="schedule_date"
                            id="schedule_date"
                            autoComplete="off"
                            placeholderText="Click to select a date"
                            showTimeSelect
                            timeFormat="HH:mm"
                            timeIntervals={15}
                            timeCaption="time"
                            minTime={new Date(0, 0, 0, 10, 30)}
                            maxTime={new Date(0, 0, 0, 19, 30)}
                          />
                        </div>
                        {errors.schedule_date && (
                          <p className="text-danger">{errors.schedule_date[0]}</p>
                        )}
                      </div>
                      {showSitePhoto &&
                        <div className="col-md-6 pb-3">
                          <label htmlFor="site_photo" className="form-label">
                            Site Photo {!accessMenuRole(1) && <span className="text-danger">*</span>}
                          </label>
                          <input
                            type="file"
                            id="site_photo"
                            name="site_photo"
                            className="form-control"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => setSitePhoto(e.target.files?.[0] ?? null)}
                          />
                          {errors.site_photo && (
                            <p className="text-danger">{errors.site_photo[0]}</p>
                          )}
                        </div>
                      }
                      {closeStatus &&
                        <>
                          <div className="col-sm-6 ol-6">
                            <label htmlFor="closed_date" className="form-label">Closed Date</label>
                            <div className="input-group-with-icon">
                              <DatePicker
                                selected={form.closed_date ? new Date(form.closed_date) : null}
                                onChange={(date) =>
                                  setForm({
                                    ...form,
                                    closed_date: date ? date.toISOString() : "",
                                  })
                                }
                                dateFormat="dd-MM-yyyy"
                                name="closed_date"
                                id="closed_date"
                                autoComplete="off"
                                placeholderText="Click to select a date"
                              />
                            </div>
                            {errors.closed_date && (
                              <p className="text-danger">{errors.closed_date[0]}</p>
                            )}
                          </div>
                          <div className="col-sm-6 ol-6">
                            <label htmlFor="email" className="form-label">
                              Revenue
                            </label>
                            <div className="input-group-with-icon">
                              <span className="input-icon">
                                <i className="fa-light fa-rupee-sign"></i>
                              </span>
                              <input
                                type="number"
                                id="revenue"
                                name="revenue"
                                className="form-control"
                                value={form.revenue}
                                onChange={(e) =>
                                  setForm({ ...form, revenue: e.target.value })
                                }
                                autoComplete="off"
                                placeholder="Enter revenue"
                              />


                            </div>
                            {errors.revenue && (
                              <p className="text-danger">{errors.revenue[0]}</p>
                            )}
                          </div>
                        </>
                      }
                      <div className="col-sm-6 ol-6">
                        <label htmlFor="status_remarks" className="form-label">
                          {isMovingBack ? "Reason for Moving Back" : needsPermission ? "Reason" : "Status Remarks"}
                        </label>
                        <textarea
                          className="form-control"
                          id="status_remarks"
                          name="status_remarks"
                          value={form.status_remarks}
                          onChange={(e) => setForm({ ...form, status_remarks: e.target.value })}>
                        </textarea>
                        {errors.status_remarks && (
                          <p className="text-danger">{errors.status_remarks[0]}</p>
                        )}
                      </div>

                    </>
                  }
                </div>
                <div className="custom-btn-box form-actions">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? "Saving..." : submitConfig.action === 1 ? "Submit" : "Update"}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="btn btn-danger btn-sm"
                  >
                    Reset
                  </button>
                  <Link href={"/leads"} className="btn btn-sm btn-secondary">
                    Back
                  </Link>
                </div>
              </div>
            </div>
          </div>


        </div>
      </form >
      <LeadHistory
        show={showLeadHistory}
        handleClose={() => setShowLeadHistory(false)}
        slug={form}
      />
    </>
  );
};

export default InputForm;
