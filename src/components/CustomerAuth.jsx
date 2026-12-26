import { useState } from "react";

export default function CustomerAuth({
  shopName,
  loginName,
  setLoginName,
  loginPhone,
  setLoginPhone,
  loginError,
  setLoginError,
  onLogin,
  onRegister,
  onDemoLogin,
}) {
  const [mode, setMode] = useState("login");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setLoginError?.("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === "register") {
      onRegister?.({
        name: loginName,
        phone: loginPhone,
        password,
        confirmPassword,
      });
      return;
    }
    onLogin?.({
      phone: loginPhone,
      password,
    });
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-badge">FAST PRINT &amp; TOOLS</div>
        <h2>{shopName}</h2>
        <p className="muted">
          {mode === "register"
            ? "Naya account register karein — 2 free tool trials turant milenge."
            : "Apne registered mobile number se login karein."}
        </p>

        <div className="inline-row mt-6">
          <button
            type="button"
            className={mode === "login" ? "cat-chip active" : "cat-chip"}
            style={{ flex: 1 }}
            onClick={() => switchMode("login")}
          >
            Login
          </button>
          <button
            type="button"
            className={mode === "register" ? "cat-chip active" : "cat-chip"}
            style={{ flex: 1 }}
            onClick={() => switchMode("register")}
          >
            Register
          </button>
        </div>

        {mode === "register" && (
          <label className="mt-8">
            Full Name
            <input
              type="text"
              placeholder="e.g. Amit Deshmukh"
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
            />
          </label>
        )}

        <label className="mt-6">
          Mobile Number
          <input
            type="tel"
            maxLength={10}
            placeholder="10-digit mobile number"
            value={loginPhone}
            onChange={(e) =>
              setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
          />
        </label>

        <label className="mt-6">
          Password
          <div className="password-field">
            <input
              type={showPass ? "text" : "password"}
              placeholder={
                mode === "register"
                  ? "Kam se kam 4 characters ka password"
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

        {mode === "register" && (
          <label className="mt-6">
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

        <button type="submit" className="auth-submit-btn mt-8">
          {mode === "register" ? "Create Account & Continue" : "Login to Portal"}
        </button>

        <button type="button" className="auth-guest-btn" onClick={onDemoLogin}>
          Quick Demo Login (8007682488)
        </button>
      </form>
    </div>
  );
}
