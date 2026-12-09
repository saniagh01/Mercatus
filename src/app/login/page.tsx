
"use client";

import { useState } from "react";
import Link from "next/link";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="login-page">
      <section className="login-art">
        <h1>Mercatus<span>.</span></h1>
        <div className="art-circle">
          <div className="art-card">
            <span>✦</span>
            <h2>Grow your business.</h2>
            <p>Make every day a little more productive.</p>
            <div className="art-bars">
              <i></i><i></i><i></i>
            </div>
          </div>
        </div>
        <h2>Crazy ideas, Brighter business.</h2>
        <p>Everything your local business needs, in one place.</p>
      </section>

      <section className="login-form-section">
        <div className="login-form">
          <p className="eyebrow">WELCOME BACK!</p>
          <h2>Sign in to Mercatus</h2>
          <p className="form-subtitle">
            Your business journey continues here.
          </p>

          <form>
            <label>Email address</label>
            <input
              type="email"
              placeholder="you@example.com"
              required
            />

            <div className="password-heading">
              <label>Password</label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>

            <div className="password-input">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <label className="remember">
              <input type="checkbox" />
              Remember me
            </label>

            <button className="login-button" type="submit">
              Sign in →
            </button>
          </form>

          <p className="signup-text">
            New to Mercatus?{" "}
            <Link href="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
