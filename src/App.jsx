import { useEffect, useState } from "react";

import Navbar from "./components/Navbar";
import legacyWeatherMarkup from "./legacy-weather.html?raw";
import {
  decryptJson,
  encryptJson,
  hashPassword,
  recordAuditEvent,
  verifyPassword,
} from "./security";

const SESSION_KEY = "skycast.session";
const USERS_KEY = "skycast.users";

const DEMO_ACCOUNT = {
  email: "user@skycast.app",
  name: "SkyCast User",
  passwordHash: "Z3fbWOHLVGehjp9OCTIKsrmYydRPpefkVgSdIOCT7ms=",
  passwordSalt: "skycast-demo-salt-v1",
};

const LEGACY_SCRIPTS = [
  "./js/weather-api.js",
  "./js/location-service.js",
  "./js/image-service.js",
  "./js/tips.js",
  "./js/favorites.js",
  "./js/map.js",
  "./js/app.js",
];

let legacyScriptsPromise;

async function readSession() {
  const serialized = localStorage.getItem(SESSION_KEY);
  const session = serialized ? await decryptJson(serialized) : null;

  return session?.role === "user" ? session : null;
}

async function readUsers() {
  const serialized = localStorage.getItem(USERS_KEY);
  const users = serialized ? await decryptJson(serialized) : [];

  if (!Array.isArray(users)) {
    throw new Error("Saved account data is invalid.");
  }

  return users;
}

async function findUser(email) {
  const normalizedEmail = email.trim().toLowerCase();

  const registeredUser = (await readUsers()).find(
    (user) => user && user.email === normalizedEmail
  );

  if (registeredUser) return registeredUser;

  return normalizedEmail === DEMO_ACCOUNT.email
    ? DEMO_ACCOUNT
    : null;
}

function loadLegacyWeatherApp() {
  if (!legacyScriptsPromise) {
    legacyScriptsPromise = LEGACY_SCRIPTS.reduce(
      (loadPrevious, src) =>
        loadPrevious.then(
          () =>
            new Promise((resolve, reject) => {
              const script = document.createElement("script");

              script.src = src;
              script.onload = resolve;

              script.onerror = () => {
                reject(
                  new Error(`Unable to load weather module: ${src}`)
                );
              };

              document.body.appendChild(script);
            })
        ),
      Promise.resolve()
    );
  }

  return legacyScriptsPromise;
}

function TrustCenter() {
  const [report, setReport] = useState("");
  const [message, setMessage] = useState("");

  function submitReport(event) {
    event.preventDefault();
    const trimmedReport = report.trim();
    if (!trimmedReport) return;

    recordAuditEvent("issue_reported", {
      summary: trimmedReport.slice(0, 240),
    });
    setReport("");
    setMessage(
      "Your report was recorded locally. Please use the support contact below for human review.",
    );
  }

  function deleteLocalData() {
    if (!window.confirm("Delete your SkyCast account and local app data?")) return;

    [
      SESSION_KEY,
      USERS_KEY,
      "skycast.deviceKey.v1",
      "skycast.savedLocations.v1",
      "skycast.theme",
      "skycast.audit.v1",
    ].forEach((key) => localStorage.removeItem(key));
    window.location.reload();
  }

  return (
    <section className="trust-center card" aria-labelledby="trustCenterTitle">
      <div className="trust-center-heading">
        <div>
          <span className="gate-kicker">Trust center</span>
          <h2 id="trustCenterTitle">Clear data, careful automation.</h2>
        </div>
        <span className="trust-status">Controls active</span>
      </div>

      <div className="trust-grid">
        <div>
          <h3>Privacy and security</h3>
          <p>
            SkyCast uses only the account details, saved locations, and
            approximate location data needed to provide weather features.
            Account records are encrypted locally, passwords use PBKDF2
            hashing, and weather requests use HTTPS provider endpoints.
          </p>
        </div>
        <div>
          <h3>Verified information</h3>
          <p>
            Forecasts come from Open-Meteo or MET Norway. Tips are deterministic
            rules, not generative AI, so the app does not invent advice or
            pretend to make high-impact decisions. Always verify severe
            weather with local authorities.
        </p>
        </div>
        <div>
          <h3>Fairness and accountability</h3>
          <p>
            Weather outputs are location-based and do not profile people.
            Audit events record security actions without passwords or precise
            personal data. Service owners should regularly review providers,
            accessibility, bias, vulnerabilities, and legal requirements.
          </p>
        </div>
        <div>
          <h3>Human oversight</h3>
          <p>
            Important or sensitive decisions must be reviewed by a qualified
            human. Report incorrect forecasts, accessibility issues, or unfair
            results for review.
          </p>
          <a
            className="trust-contact"
            href="mailto:support@skycast.app?subject=SkyCast%20issue%20report"
          >
            Contact human support
          </a>
        </div>
      </div>

      <form className="trust-report" onSubmit={submitReport}>
        <label htmlFor="trustReport">Report an error or concern</label>
        <div className="trust-report-row">
          <input
            id="trustReport"
            value={report}
            onChange={(event) => setReport(event.target.value)}
            maxLength={240}
            placeholder="Describe what should be reviewed"
          />
          <button type="submit">Record report</button>
        </div>
        {message && <p className="trust-message" role="status">{message}</p>}
      </form>

      <button className="trust-delete" type="button" onClick={deleteLocalData}>
        Delete local account and app data
      </button>
    </section>
  );
}

// LOGIN AND REGISTRATION COMPONENT

function AuthGate({ onSignIn }) {
  const [activePanel, setActivePanel] = useState("login");
  const [loginError, setLoginError] = useState("");
  const [signupError, setSignupError] = useState("");
  const [loginMessage, setLoginMessage] = useState("");

  async function signIn(event) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(formData.get("password") || "");

    try {
      const account = await findUser(email);

      const validPassword = account && (await verifyPassword(password, account));

      if (!account || !validPassword) {
        setLoginMessage("");
        setLoginError(
          "That email or password does not match an account."
        );
        return;
      }

      const session = {
        role: "user",
        email: account.email,
        name: account.name,
      };

      localStorage.setItem(SESSION_KEY, await encryptJson(session));
      recordAuditEvent("user_signed_in", { role: "user" });

      setLoginError("");
      onSignIn(session);

    } catch (error) {
      setLoginMessage("");

      setLoginError(
        "Could not access saved accounts. Check browser storage and try again."
      );

      console.error("Could not sign in to SkyCast.", error);
    }
  }

  async function signUp(event) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const name = String(formData.get("name") || "").trim();

    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(formData.get("password") || "");

    if (name.length < 2) {
      setSignupError("Please enter your name.");
      return;
    }

    // Email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSignupError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setSignupError(
        "Your password must be at least 8 characters."
      );
      return;
    }

    try {
      if (await findUser(email)) {
        setSignupError(
          "An account with this email already exists."
        );
        return;
      }

      const users = await readUsers();
      const passwordRecord = await hashPassword(password);

      users.push({
        name,
        email,
        passwordHash: passwordRecord.hash,
        passwordSalt: passwordRecord.salt,
      });

      localStorage.setItem(USERS_KEY, await encryptJson(users));
      recordAuditEvent("user_account_created", { role: "user" });

      setSignupError("");
      setLoginError("");

      setLoginMessage(
        "Account created. Please sign in to continue."
      );

      setActivePanel("login");

    } catch (error) {
      setSignupError(
        "Could not save your account. Check browser storage and try again."
      );

      console.error("Could not save the SkyCast account.", error);
    }
  }

  return (
    <section
      className="auth-gate"
      aria-labelledby="authGateTitle"
      hidden={false}
    >
      <div className="auth-gate-inner">

        <a
          className="gate-brand"
          href="index.html"
          aria-label="SkyCast home"
        >
          <span className="gate-brand-mark" aria-hidden="true">
            ◒
          </span>

          <span>SkyCast</span>
        </a>

        <div className="auth-gate-layout">

          <div className="auth-gate-copy">
            <span className="gate-kicker">
              Your weather. Your world.
            </span>

            <h1 id="authGateTitle">
              See what the sky has in store.
            </h1>

            <p>
              Sign in or create a free account to explore live
              conditions, forecasts, maps and saved locations.
            </p>
          </div>

          <div className="gate-card">

            <div
              className="gate-tabs"
              role="tablist"
              aria-label="Account access"
            >
              <button
                className={`gate-tab${
                  activePanel === "login" ? " is-active" : ""
                }`}
                type="button"
                role="tab"
                aria-selected={activePanel === "login"}
                aria-controls="userLoginForm"
                onClick={() => setActivePanel("login")}
              >
                Sign in
              </button>

              <button
                className={`gate-tab${
                  activePanel === "signup" ? " is-active" : ""
                }`}
                type="button"
                role="tab"
                aria-selected={activePanel === "signup"}
                aria-controls="userSignupForm"
                onClick={() => setActivePanel("signup")}
              >
                Create account
              </button>
            </div>

            {activePanel === "login" ? (

              <form
                className="gate-form"
                id="userLoginForm"
                onSubmit={signIn}
                noValidate
              >
                <h2>Welcome back</h2>

                <p className="gate-form-copy">
                  Continue to your SkyCast dashboard.
                </p>

                <label className="gate-field">
                  Email address

                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    required
                  />
                </label>

                <label className="gate-field">
                  Password

                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                </label>

                {(loginError || loginMessage) && (
                  <p
                    className={
                      loginError ? "gate-error" : "gate-success"
                    }
                    role={loginError ? "alert" : "status"}
                  >
                    {loginError || loginMessage}
                  </p>
                )}

                <button className="gate-submit" type="submit">
                  Sign in
                </button>
              </form>

            ) : (

              <form
                className="gate-form"
                id="userSignupForm"
                onSubmit={signUp}
                noValidate
              >
                <h2>Create your account</h2>

                <p className="gate-form-copy">
                  Save your places and make the forecast yours.
                </p>

                <label className="gate-field">
                  Your name

                  <input
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    required
                  />
                </label>

                <label className="gate-field">
                  Email address

                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </label>

                <label className="gate-field">
                  Password

                  <input
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                  />
                </label>

                {signupError && (
                  <p className="gate-error" role="alert">
                    {signupError}
                  </p>
                )}

                <button className="gate-submit" type="submit">
                  Create account
                </button>
              </form>

            )}

            <a
              className="gate-admin-link"
              href="admin-login.html"
            >
              Admin sign in <span aria-hidden="true">→</span>
            </a>

            <p className="gate-demo">
              Demo account: <strong>user@skycast.app</strong> /{" "}
              <strong>skycast2026</strong>
            </p>

          </div>
        </div>

        <p className="gate-footer">
          Local demo only. Use a unique password; encrypted account data stays
          on this device.
        </p>

      </div>
    </section>
  );
}

// MAIN APPLICATION

export default function App() {

  const [session, setSession] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [startupError, setStartupError] = useState("");

  useEffect(() => {
    readSession()
      .then(setSession)
      .catch((error) => {
        console.error("Could not read the SkyCast session.", error);
        setStartupError(
          "Could not read your saved session securely. Sign in again to continue.",
        );
      })
      .finally(() => setIsLoadingSession(false));
  }, []);

  // LOGOUT FUNCTION

  function logout() {
    try {
      localStorage.removeItem(SESSION_KEY);
      recordAuditEvent("user_signed_out", { role: "user" });
      setSession(null);
    } catch (error) {
      setStartupError(
        "Could not clear your session. Check browser storage and try again."
      );

      console.error("Could not clear the SkyCast session.", error);
    }
  }

  // LOAD OLD WEATHER JAVASCRIPT

  useEffect(() => {
    let active = true;
    let logoutButton;

    loadLegacyWeatherApp()
      .then(() => {
        if (!active) return;

        logoutButton = document.getElementById("userLogout");

        logoutButton?.addEventListener("click", logout);
      })
      .catch((error) => {
        if (active) {
          setStartupError(
            "The weather dashboard could not start. Refresh the page to try again."
          );
        }

        console.error(
          "Could not start the SkyCast weather dashboard.",
          error
        );
      });

    return () => {
      active = false;

      logoutButton?.removeEventListener("click", logout);
    };
  }, []);

  // APPLICATION DISPLAY

  return (
    <>
      {isLoadingSession && (
        <p className="gate-form-copy app-loading" role="status">
          Checking your secure session…
        </p>
      )}

      {!isLoadingSession && !session && (
        <AuthGate
          onSignIn={(nextSession) => {
            setSession(nextSession);
          }}
        />
      )}

      {session && (
        <Navbar onLogout={logout} />
      )}

      {session && <TrustCenter />}

      {startupError && (
        <p
          className="gate-error app-startup-error"
          role="alert"
        >
          {startupError}
        </p>
      )}

      <div
        hidden={!session || isLoadingSession}
        dangerouslySetInnerHTML={{
          __html: legacyWeatherMarkup,
        }}
      />
    </>
  );
}