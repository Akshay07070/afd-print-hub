import { useState } from "react";

export default function CustomerAuth({
  shopName = "AFD Cyber Cafe & Print Hub",
  loginName,
  setLoginName,
  loginPhone,
  setLoginPhone,
  loginError,
  setLoginError,
  onLogin,
  onRegister,
  onResetPassword,
}) {
  const [mode, setMode] = useState("login");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [resetMsg, setResetMsg] = useState("");

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setResetMsg("");
    setLoginError?.("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResetMsg("");

    if (mode === "login") {
      await onLogin?.({ phone: loginPhone, password });
      return;
    }

    if (mode === "register") {
      await onRegister?.({
        name: loginName,
        phone: loginPhone,
        password,
        confirmPassword,
      });
      return;
    }

    const cleanPhone = String(loginPhone || "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setLoginError?.("Kripya valid 10-digit registered mobile number daalein.");
      return;
    }
    if (String(password || "").length < 4) {
      setLoginError?.("Naya password kam se kam 4 characters ka rakhein.");
      return;
    }
    if (password !== confirmPassword) {
      setLoginError?.("Naya Password aur Confirm Password match nahi kar rahe.");
      return;
    }

    if (typeof onResetPassword === "function") {
      const ok = await onResetPassword({ phone: cleanPhone, newPassword: password });
      if (ok !== false) {
        setLoginError?.("");
        setResetMsg("Password update ho gaya. Ab naye password se login karein.");
        setMode("login");
        setPassword("");
        setConfirmPassword("");
      }
      return;
    }

    try {
      const users = JSON.parse(localStorage.getItem("afd_v5_users") || "[]");
      const exists = users.some(
        (u) => String(u.phone || "").replace(/\D/g, "") === cleanPhone
      );
      if (!exists) {
        setLoginError?.("Ye mobile number registered nahi hai.");
        return;
      }
      const updated = users.map((u) =>
        String(u.phone || "").replace(/\D/g, "") === cleanPhone
          ? { ...u, password }
          : u
      );
      localStorage.setItem("afd_v5_users", JSON.stringify(updated));
      setLoginError?.("");
      setResetMsg("Password update ho gaya. Ab naye password se login karein.");
      setMode("login");
      setPassword("");
      setConfirmPassword("");
    } catch {
      setLoginError?.("Password reset karne me error aaya. Dobara try karein.");
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-badge">FAST PRINT &amp; TOOLS</div>
        <h2>{shopName}</h2>
        <p className="muted">
          {mode === "login"
            ? "Apne registered mobile number se login karein."
            : mode === "register"
            ? "Naya customer / shop account banayein."
            : "Registered mobile number daalkar naya password set karein."}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 8,
            marginTop: 12,
            marginBottom: 10,
          }}
        >
          <button
            type="button"
            onClick={() => switchMode("login")}
            style={{
              padding: "9px 12px",
              borderRadius: 999,
              border: "none",
              fontWeight: 700,
              cursor: "pointer",
              background: mode === "login" ? "#0f766e" : "#f1f5f9",
              color: mode === "login" ? "#ffffff" : "#334155",
            }}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            style={{
              padding: "9px 12px",
              borderRadius: 999,
              border: "none",
              fontWeight: 700,
              cursor: "pointer",
              background: mode === "register" ? "#0f766e" : "#f1f5f9",
              color: mode === "register" ? "#ffffff" : "#334155",
            }}
          >
            Register
          </button>
        </div>

        {mode === "register" && (
          <label className="mt-8">
            Full Name
            <input
              type="text"
              placeholder="Apna poora naam daalein"
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
            />
          </label>
        )}

        <label className="mt-8">
          Mobile Number
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit mobile number"
            value={loginPhone}
            onChange={(e) =>
              setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
          />
        </label>

        <label className="mt-8">
          {mode === "forgot" ? "New Password" : "Password"}
          <div className="password-field">
            <input
              type={showPass ? "text" : "password"}
              placeholder={
                mode === "forgot"
                  ? "Naya password daalein (min 4 chars)"
                  : "Apna password daalein"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowPass((v) => !v)}
            >
              {showPass ? "Hide" : "Show"}
            </button>
          </div>
        </label>

        {(mode === "register" || mode === "forgot") && (
          <label className="mt-8">
            Confirm Password
            <input
              type={showPass ? "text" : "password"}
              placeholder="Password dobara daalein"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
        )}

        {loginError && <p className="error-text">{loginError}</p>}
        {resetMsg && (
          <p
            style={{
              color: "#166534",
              fontSize: "0.8rem",
              fontWeight: 600,
              marginTop: 8,
            }}
          >
            {resetMsg}
          </p>
        )}

        <button type="submit" className="auth-submit-btn mt-8">
          {mode === "login"
            ? "Login to Portal"
            : mode === "register"
            ? "Create Account"
            : "Reset Password"}
        </button>

        {mode === "login" ? (
          <button
            type="button"
            onClick={() => switchMode("forgot")}
            style={{
              width: "100%",
              marginTop: 8,
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              fontWeight: 700,
              fontSize: "0.84rem",
              cursor: "pointer",
            }}
          >
            Forgot Password?
          </button>
        ) : (
          <button
            type="button"
            onClick={() => switchMode("login")}
            style={{
              width: "100%",
              marginTop: 8,
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#0f172a",
              fontWeight: 700,
              fontSize: "0.84rem",
              cursor: "pointer",
            }}
          >
            Back to Login
          </button>
        )}

        <p
  style={{
    marginTop: 12,
    paddingTop: 10,
    borderTop: "1px solid #e2e8f0",
    fontSize: "0.7rem",
    lineHeight: 1.45,
    color: "#64748b",
    textAlign: "center",
  }}
>
  <strong>Disclaimer:</strong> Ye ek private print aur utility tool portal hai; kisi sarkari vibhag, official ID authorities, tax card authorities, ya bank/UPI brand se juda nahi hai.
</p>

      </form>
    </div>
  );
}
