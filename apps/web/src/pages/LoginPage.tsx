import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ThemeSelect } from "../components/ThemeSelect";
import {
  clearSignedOutFlag,
  postAuthEmailCodeRequest,
  postAuthEmailCodeVerify,
  setSessionToken,
} from "../api";
import { getSessionToken } from "../authStorage";

export function LoginPage() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendSec, setResendSec] = useState(0);
  const [searchParams] = useSearchParams();
  const expired = searchParams.get("expired") === "1";
  const nav = useNavigate();

  useEffect(() => {
    if (resendSec <= 0) return;
    const t = window.setInterval(() => setResendSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendSec]);

  if (getSessionToken()) {
    return <Navigate to="/scripts" replace />;
  }

  async function sendCode() {
    setErr(null);
    setBusy(true);
    const isResend = step === "code";
    try {
      await postAuthEmailCodeRequest(email.trim());
      if (isResend) {
        setResendSec(60);
      } else {
        setStep("code");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not send code");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setErr(null);
    setBusy(true);
    try {
      const r = await postAuthEmailCodeVerify(email.trim(), code.replace(/\s/g, ""));
      setSessionToken(r.token);
      clearSignedOutFlag();
      nav("/scripts", { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  const resendLabel =
    resendSec > 0
      ? `Resend in ${Math.floor(resendSec / 60)}:${(resendSec % 60).toString().padStart(2, "0")}`
      : "Resend code";

  return (
    <div className="login-page">
      <div className="login-toolbar">
        <ThemeSelect />
      </div>
      <h1>Sign in</h1>
      {expired && (
        <p className="alert warn" role="status">
          Your session ended after 48 hours. Sign in again with your email.
        </p>
      )}
      <div className="card">
        {step === "email" ? (
          <>
            <p className="login-step-label">Step 1 of 2</p>
            <p className="muted">We’ll email you a 6-digit code. No password to remember.</p>
            <label>
              Email
              <input
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <div className="stack" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn"
                disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
                onClick={() => void sendCode()}
              >
                Send code
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="login-step-label">Step 2 of 2</p>
            <p className="muted">
              We sent a code to <strong>{email}</strong>. It expires in 10 minutes.
            </p>
            <label>
              6-digit code
              <input
                className="input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                style={{ letterSpacing: "0.2em", fontSize: "1.25rem" }}
              />
            </label>
            <div className="stack" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn"
                disabled={busy || code.length !== 6}
                onClick={() => void verify()}
              >
                Sign in
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setErr(null);
                  setResendSec(0);
                }}
              >
                Use a different email
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || resendSec > 0}
                onClick={() => void sendCode()}
              >
                {resendLabel}
              </button>
            </div>
          </>
        )}
        {err && (
          <p className="alert warn" role="alert" style={{ marginTop: "1rem" }}>
            {err}
          </p>
        )}
      </div>
      <p className="muted" style={{ marginTop: "1rem" }}>
        Stay signed in for 48 hours on this device, then we’ll ask for your email and code again.
      </p>
      <p className="muted">
        <Link to="/scripts">Back to My scripts</Link> (requires sign-in)
      </p>
    </div>
  );
}
