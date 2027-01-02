"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import Footer from "../footer/Footer";
import { toast } from "react-toastify";
import { clearApiCache } from "../utils/api-cache";

// The page that asked for the login (?next=...), only when it is a page of this website.
const pageAfterLogin = () => {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin && url.pathname !== "/login" ? url.href : "/";
  } catch {
    return "/";
  }
};

const LoginContent3 = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showError, setShowError] = useState(false);
  const [remember, setRemember] = useState(false);

  const [passwordVisible, setPasswordVisible] = useState<boolean>(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch(process.env.NEXT_PUBLIC_API_URL + 'login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
      headers: { 'Content-Type': 'application/json' },
    }).catch(() => null);

    if (!res) {
      toast.error("Could not reach the server. Please check your connection and try again.");
      return;
    }

    if (res.ok) {
      // window.location.href = '/';
      //router.push('/');
      //console.log("response", await res.json());
      // The login lives only in the httpOnly cookie, which page scripts cannot read.
      // Older versions also kept a copy of the token here; nothing used it.
      localStorage.removeItem("remember_token");
      sessionStorage.removeItem("remember_token");
      clearApiCache();
      window.location.replace(pageAfterLogin());
    } else if (res.status === 401) {
      toast.error("Invalid Username and Password.");
    } else {
      // Not a wrong password, so do not say it is.
      const result = await res.json().catch(() => null);
      toast.error(result?.message || "Login is not available right now. Please try again or contact the administrator.");
    }
  };
  const togglePasswordVisibility = () => {
    setPasswordVisible((prev) => !prev);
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
              <h1 className="panel-title text-uppercase">Login</h1>
            </div>
            <div className="bottom pt-0">
              <form onSubmit={handleLogin}>
                <div className="input-group mb-25">
                  <span className="input-group-text">
                    <i className="fa-regular fa-user"></i>
                  </span>
                  {/* <input
                    type="text"
                    className="form-control"
                    placeholder="Username or email address"
                  /> */}
                  <input className="form-control" autoComplete="username" aria-label="Username or email address" placeholder="Username or email address" value={username} onChange={(e) => setUsername(e.target.value)} />
                </div>
                <div className="input-group mb-5">
                  <span className="input-group-text">
                    <i className="fa-regular fa-lock"></i>
                  </span>
                  {/* <input
                    type={passwordVisible ? "text" : "password"}
                    className="form-control rounded-end"
                    placeholder="Password"
                  /> */}
                  <input 
                    type={passwordVisible ? "text" : "password"}
                    placeholder="Password"
                    aria-label="Password"
                    autoComplete="current-password"
                    className="form-control rounded-end" 
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                  <a
                    role="button"
                    className="password-show"
                    onClick={togglePasswordVisibility}
                  >
                    <i className={`fa-regular ${passwordVisible ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                  </a>
                </div>
                <div className="d-flex justify-content-between mb-25">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="loginCheckbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <label
                      className="form-check-label"
                      htmlFor="loginCheckbox"
                    >
                      Remember Me
                    </label>
                  </div>
                  <Link href="/forgot-password" className=" fs-14">
                    Forgot Password?
                  </Link>
                </div>

                <button className="btn btn-primary w-100 login-btn">
                  Sign in
                </button>
                <div className="mb-3 mt-3">
                  {/* <div class="msg-success alert alert-success py-2 px-3 rounded fs-14">
                    <i class="fa-regular fa-check me-2"></i> Login Successfully
                  </div> */}
                  {showError &&
                    <div id="loginError" className=" text-center msg-error alert alert-danger py-2 px-3 rounded fs-14 elementToFadeInAndOut">
                      <i className="fa-regular fa-circle-exclamation me-2"></i> Invalid Username/Password
                    </div>
                  }
                </div>
              </form>
              {/* <div className="other-option">
                <p>Or continue with</p>
                <div className="social-box d-flex justify-content-center gap-20">
                  <Link href="#">
                    <i className="fa-brands fa-facebook-f"></i>
                  </Link>
                  <Link href="#">
                    <i className="fa-brands fa-twitter"></i>
                  </Link>
                  <Link href="#">
                    <i className="fa-brands fa-google"></i>
                  </Link>
                  <Link href="#">
                    <i className="fa-brands fa-instagram"></i>
                  </Link>
                </div>
              </div> */}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default LoginContent3;
