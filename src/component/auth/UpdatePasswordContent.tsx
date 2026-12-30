"use client";
import React, { useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import Footer from "../footer/Footer";

const UpdatePasswordContent = () => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Confirm password does not match new password");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(process.env.NEXT_PUBLIC_API_URL + "forgot-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: window.location.hash.slice(1), new_password: password }),
      });
      const result = await res.json();
      if (res.ok) {
        toast.success(result.message);
        setTimeout(() => {
          window.location.href = "/login";
        }, 2000);
        return;
      }
      toast.error(result.message || "Could not change the password.");
    } catch {
      toast.error("Could not reach the server. Please try again.");
    }
    setLoading(false);
  };

  return (
    <div className="main-content login-panel login-panel-3 min-vh-100">
      <div className="container">
        <div className="d-flex justify-content-end">
          <div className="login-body">
            <div className="top d-flex justify-content-between align-items-center">
              <div className="logo">
                <img className="logo-on-light" src="/assets/images/logo-black.png" alt="Logo" />
                <img className="logo-on-dark" src={process.env.NEXT_PUBLIC_BIG_LOGO} alt="Logo" />
              </div>
              <h1 className="panel-title text-uppercase">New Password</h1>
            </div>
            <div className="bottom pt-0">
              <form onSubmit={handleSubmit}>
                <div className="input-group mb-25">
                  <span className="input-group-text">
                    <i className="fa-regular fa-lock"></i>
                  </span>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="New Password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="input-group mb-25">
                  <span className="input-group-text">
                    <i className="fa-regular fa-lock"></i>
                  </span>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Confirm New Password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
                <div className="d-flex justify-content-between mb-25">
                  <Link href="/forgot-password" className=" fs-14">
                    Ask for a new link
                  </Link>
                </div>
                <button className="btn btn-primary w-100 login-btn" disabled={loading}>
                  {loading ? "Loading..." : "Update Password"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default UpdatePasswordContent;
