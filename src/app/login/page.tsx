
"use client";

import { useState } from "react";
import Link from "next/link";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);

  return (
    <main className="mercatus-login">

      {/*lft*/}
      <section className="login-left">

        <div className="mercatus-brand">
          Mercatus<span>.</span>
        </div>

        <div className="left-art">

          <div className="big-gradient-circle"></div>

          <div className="floating-card">
            <div className="card-star">✦</div>
            <h2>Grow your business.</h2>
            <p>Make every day a little more<br />productive.</p>
            <div className="card-lines">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </div>

          {/*shop*/}
          <div className="city-scene">

            <div className="building building-left">
              <i></i><i></i><i></i><i></i>
            </div>

            <div className="building building-right">
              <i></i><i></i><i></i><i></i>
            </div>

            <div className="tree tree-left">
              <div className="tree-top"></div>
              <div className="tree-trunk"></div>
            </div>

            <div className="tree tree-right">
              <div className="tree-top"></div>
              <div className="tree-trunk"></div>
            </div>

            <div className="store">
              <div className="store-sign">SHOP</div>
              <div className="store-awning">
                <span></span><span></span><span></span>
                <span></span><span></span><span></span>
              </div>
              <div className="store-front">
                <div className="store-window"></div>
                <div className="store-door"></div>
                <div className="store-window"></div>
              </div>
            </div>

            <div className="map-pin">
              <span></span>
            </div>

            <div className="street"></div>
          </div>
        </div>

        <div className="left-footer">
          <div className="footer-accent"></div>
          <h3>Crazy ideas, <span>Brighter</span> business.</h3>
          <p>Everything your local business needs, in<br className="desktop-break" /> one place.</p>
        </div>

      </section>

      {/*login panel*/}
      <section className="login-right">

        <div className="top-pink-circle"></div>
        <div className="bottom-yellow-circle"></div>

        <div className="login-content">

          <div className="welcome-pill">
            <span>✦</span>
            WELCOME BACK!
          </div>

          <h1>Sign in to Mercatus</h1>

          <p className="login-subtitle">
            Your business journey continues here.
          </p>

          <form className="login-form" onSubmit={(e) => e.preventDefault()}>

            <div className="input-group">
              <label htmlFor="email">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2"/>
                  <path d="m4 7 8 6 8-6"/>
                </svg>
                Email address
              </label>

              <div className="input-box">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2"/>
                  <path d="m4 7 8 6 8-6"/>
                </svg>
                <input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <div className="password-label">
                <label htmlFor="password">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="8" cy="15" r="5"/>
                    <path d="m11.5 11.5 9-9 2 2-2 2 2 2-3 3-2-2-2 2"/>
                  </svg>
                  Password
                </label>

                <Link href="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              <div className="input-box">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4" y="10" width="16" height="11" rx="2"/>
                  <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  <path d="M12 14v3"/>
                </svg>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  required
                />

                <button
                  type="button"
                  className="show-button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <label className="remember-row">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Remember me</span>
            </label>

            <button type="submit" className="submit-login">
              Sign in <span>→</span>
            </button>

          </form>

          <p className="register-link">
            New to Mercatus?
            <Link href="/register">Create an account</Link>
          </p>

        </div>
      </section>

    </main>
  );
}
