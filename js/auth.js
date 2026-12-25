(() => {
  "use strict";

  const SESSION_KEY = "skycast.session";
  const USERS_KEY = "skycast.users";
  const ACTIVITY_KEY = "skycast.activityLogs";
  const ALERTS_KEY = "skycast.weatherAlerts";

  // Keep your existing credentials here.
  const DEMO_ACCOUNTS = {
    user: {
      email: "user@skycast.app",
      password: "YOUR_EXISTING_USER_PASSWORD",
      name: "SkyCast User",
    },
    admin: {
      email: "mahesh@gmail.com",
      password: "2500031762",
      name: "SkyCast Admin",
    },
  };

  // =================================
  // SESSION MANAGEMENT
  // =================================

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch (error) {
      return null;
    }
  }

  // =================================
  // USER MANAGEMENT FUNCTIONS
  // =================================

  function getUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      return Array.isArray(users) ? users : [];
    } catch (error) {
      return [];
    }
  }

  function saveUser(name, email, password) {
    const users = getUsers();

    users.push({ name, email, password });

    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function findUser(email) {
    const normalizedEmail = email.trim().toLowerCase();

    const registeredUser = getUsers().find(
      (user) => user.email === normalizedEmail
    );

    if (registeredUser) return registeredUser;

    if (normalizedEmail === DEMO_ACCOUNTS.user.email) {
      return DEMO_ACCOUNTS.user;
    }

    return null;
  }

  function deleteUser(email) {
    const users = getUsers();

    const updatedUsers = users.filter(
      (user) => user.email !== email
    );

    localStorage.setItem(
      USERS_KEY,
      JSON.stringify(updatedUsers)
    );
  }

  // =================================
  // ACTIVITY LOGS
  // =================================

  function getActivityLogs() {
    try {
      const logs = JSON.parse(
        localStorage.getItem(ACTIVITY_KEY) || "[]"
      );

      return Array.isArray(logs) ? logs : [];
    } catch (error) {
      return [];
    }
  }

  function recordActivity(action, role, email) {
    const logs = getActivityLogs();

    logs.unshift({
      action: action,
      role: role,
      email: email,
      date: new Date().toISOString(),
    });

    localStorage.setItem(
      ACTIVITY_KEY,
      JSON.stringify(logs.slice(0, 100))
    );
  }

  // =================================
  // LOGIN AND LOGOUT
  // =================================

  function setSession(role, account) {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        role,
        email: account.email,
        name: account.name,
      })
    );

    recordActivity("Login", role, account.email);
  }

  function clearSession() {
    const session = getSession();

    if (session && session.email) {
      recordActivity("Logout", session.role, session.email);
    }

    localStorage.removeItem(SESSION_KEY);
  }

  function redirectToLogin(role) {
    window.location.href =
      role === "admin" ? "admin-login.html" : "login.html";
  }

  // =================================
  // WEATHER APPLICATION DISPLAY
  // =================================

  function showWeatherApp() {
    const authGate = document.getElementById("authGate");
    const weatherApp = document.getElementById("weatherApp");

    if (authGate) authGate.hidden = true;

    if (weatherApp) {
      weatherApp.classList.add("is-authenticated");
    }

    window.dispatchEvent(new CustomEvent("skycast:authenticated"));
  }

  // =================================
  // LOGIN / SIGNUP PANEL SWITCHING
  // =================================

  function showGatePanel(panelName) {
    document.querySelectorAll("[data-auth-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== panelName;
    });

    document.querySelectorAll("[data-auth-view]").forEach((button) => {
      const isActive = button.dataset.authView === panelName;

      button.classList.toggle("is-active", isActive);

      button.setAttribute("aria-selected", String(isActive));
    });
  }

  // =================================
  // USER AUTHENTICATION GATE
  // =================================

  const authGate = document.getElementById("authGate");

  if (authGate) {
    const session = getSession();

    if (session?.role === "user") {
      showWeatherApp();
    }

    document.querySelectorAll("[data-auth-view]").forEach((button) => {
      button.addEventListener("click", () => {
        showGatePanel(button.dataset.authView);
      });
    });

    // USER LOGIN

    const loginForm = document.getElementById("userLoginForm");
    const loginError = document.getElementById("gateLoginError");

    if (loginForm) {
      loginForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const email = document
          .getElementById("gateLoginEmail")
          .value.trim()
          .toLowerCase();

        const password = document.getElementById(
          "gateLoginPassword"
        ).value;

        const user = findUser(email);

        const isValid = user && user.password === password;

        loginError.hidden = Boolean(isValid);

        if (!isValid) {
          loginError.textContent =
            "That email or password does not match an account.";
          return;
        }

        setSession("user", user);

        showWeatherApp();
      });
    }

    // USER SIGNUP

    const signupForm = document.getElementById("userSignupForm");
    const signupError = document.getElementById("gateSignupError");

    if (signupForm) {
      signupForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const name = document
          .getElementById("gateSignupName")
          .value.trim();

        const email = document
          .getElementById("gateSignupEmail")
          .value.trim()
          .toLowerCase();

        const password = document.getElementById(
          "gateSignupPassword"
        ).value;

        const emailExists = findUser(email);

        let error = "";

        if (name.length < 2) {
          error = "Please enter your name.";
        } else if (!email.includes("@")) {
          error = "Please enter a valid email address.";
        } else if (emailExists) {
          error = "An account with this email already exists.";
        } else if (password.length < 6) {
          error = "Your password must be at least 6 characters.";
        }

        signupError.hidden = !error;
        signupError.textContent = error;

        if (error) return;

        saveUser(name, email, password);

        document.getElementById("gateLoginEmail").value = email;
        document.getElementById("gateLoginPassword").value = "";

        loginError.textContent =
          "Account created. Please sign in to continue.";

        loginError.hidden = false;

        showGatePanel("login");
      });
    }
  }

  // =================================
  // USER LOGOUT
  // =================================

  const userLogout = document.getElementById("userLogout");

  if (userLogout) {
    userLogout.addEventListener("click", () => {
      clearSession();

      const authGate = document.getElementById("authGate");
      const weatherApp = document.getElementById("weatherApp");

      if (authGate) authGate.hidden = false;

      if (weatherApp) {
        weatherApp.classList.remove("is-authenticated");
      }

      window.dispatchEvent(new CustomEvent("skycast:loggedout"));

      showGatePanel("login");

      const passwordInput = document.getElementById(
        "gateLoginPassword"
      );

      if (passwordInput) {
        passwordInput.value = "";
      }
    });
  }

  // =================================
  // LOGIN PAGE AUTHENTICATION
  // =================================

  const loginForm = document.getElementById("loginForm");

  if (loginForm) {
    const role = document.body.dataset.authRole || "user";

    const errorMessage = document.getElementById("loginError");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");

    if (getSession()?.role === role) {
      window.location.href =
        role === "admin" ? "admin.html" : "index.html";

      return;
    }

    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;

      const account =
        role === "user" ? findUser(email) : DEMO_ACCOUNTS[role];

      const isValid = account && account.password === password;

      errorMessage.hidden = Boolean(isValid);

      if (!isValid) {
        errorMessage.textContent =
          "That email or password does not match the demo account.";

        passwordInput.focus();

        return;
      }

      setSession(role, account);

      window.location.href =
        role === "admin" ? "admin.html" : "index.html";
    });
  }

  // =================================
  // ADMIN DASHBOARD
  // =================================

  const adminPage = document.getElementById("adminPage");

  if (adminPage) {
    const session = getSession();

    if (!session || session.role !== "admin") {
      redirectToLogin("admin");
      return;
    }

    document.querySelectorAll("[data-admin-name]").forEach((element) => {
      element.textContent = session.name;
    });

    // =================================
    // DASHBOARD STATISTICS
    // =================================

    const statsTotalUsers = document.getElementById("statsTotalUsers");
    const statsTotalLogins = document.getElementById("statsTotalLogins");
    const statsTotalLogouts = document.getElementById("statsTotalLogouts");
    const statsDeletedUsers = document.getElementById("statsDeletedUsers");

    function updateDashboardStats() {
      const users = getUsers();
      const logs = getActivityLogs();

      const totalLogins = logs.filter(
        (log) => log.action === "Login"
      ).length;

      const totalLogouts = logs.filter(
        (log) => log.action === "Logout"
      ).length;

      const totalDeletedUsers = logs.filter(
        (log) => log.action === "User Deleted"
      ).length;

      if (statsTotalUsers) {
        statsTotalUsers.textContent = users.length;
      }

      if (statsTotalLogins) {
        statsTotalLogins.textContent = totalLogins;
      }

      if (statsTotalLogouts) {
        statsTotalLogouts.textContent = totalLogouts;
      }

      if (statsDeletedUsers) {
        statsDeletedUsers.textContent = totalDeletedUsers;
      }
    }

    // =================================
    // ADMIN LOGOUT
    // =================================

    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
      logoutButton.addEventListener("click", () => {
        clearSession();

        redirectToLogin("admin");
      });
    }

    // =================================
    // USER MANAGEMENT
    // =================================

    const totalUsers = document.getElementById("totalUsers");
    const userTableBody = document.getElementById("userTableBody");
    const userSearch = document.getElementById("userSearch");
    const refreshUsers = document.getElementById("refreshUsers");

    function displayUsers() {
      if (!userTableBody || !userSearch || !totalUsers) return;

      const users = getUsers();

      const searchText = userSearch.value.trim().toLowerCase();

      const filteredUsers = users.filter(
        (user) =>
          String(user.name || "").toLowerCase().includes(searchText) ||
          String(user.email || "").toLowerCase().includes(searchText)
      );

      totalUsers.textContent = users.length;

      updateDashboardStats();

      userTableBody.innerHTML = "";

      if (filteredUsers.length === 0) {
        userTableBody.innerHTML =
          '<tr><td colspan="3">No registered users found.</td></tr>';
        return;
      }

      filteredUsers.forEach((user) => {
        const row = document.createElement("tr");

        const nameCell = document.createElement("td");
        nameCell.textContent = user.name || "Unknown";

        const emailCell = document.createElement("td");
        emailCell.textContent = user.email || "Unknown";

        // DELETE USER BUTTON

        const actionCell = document.createElement("td");

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "logout-button";
        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
          const confirmDelete = confirm(
            `Are you sure you want to delete ${user.name}?`
          );

          if (confirmDelete) {
            deleteUser(user.email);

            recordActivity("User Deleted", "admin", user.email);

            displayUsers();
            displayActivityLogs();
            updateDashboardStats();
          }
        });

        actionCell.appendChild(deleteButton);

        row.appendChild(nameCell);
        row.appendChild(emailCell);
        row.appendChild(actionCell);

        userTableBody.appendChild(row);
      });
    }

    if (userSearch) {
      userSearch.addEventListener("input", displayUsers);
    }

    if (refreshUsers) {
      refreshUsers.addEventListener("click", displayUsers);
    }

    // =================================
    // ACTIVITY LOGS DISPLAY
    // =================================

    const activityLogBody = document.getElementById("activityLogBody");
    const refreshLogs = document.getElementById("refreshLogs");

    function displayActivityLogs() {
      if (!activityLogBody) return;

      const logs = getActivityLogs();

      activityLogBody.innerHTML = "";

      if (logs.length === 0) {
        activityLogBody.innerHTML =
          '<tr><td colspan="3">No activity recorded yet.</td></tr>';

        updateDashboardStats();
        return;
      }

      logs.forEach((log) => {
        const row = document.createElement("tr");

        const activityCell = document.createElement("td");
        activityCell.textContent =
          `${log.action} (${log.role})`;

        const emailCell = document.createElement("td");
        emailCell.textContent = log.email || "Unknown";

        const dateCell = document.createElement("td");

        const parsedDate = new Date(log.date);

        dateCell.textContent = Number.isNaN(parsedDate.getTime())
          ? "Unknown"
          : parsedDate.toLocaleString();

        row.appendChild(activityCell);
        row.appendChild(emailCell);
        row.appendChild(dateCell);

        activityLogBody.appendChild(row);
      });

      updateDashboardStats();
    }

    if (refreshLogs) {
      refreshLogs.addEventListener("click", displayActivityLogs);
    }

    // =================================
    // EXPORT ACTIVITY LOGS
    // =================================

    const exportLogs = document.getElementById("exportLogs");

    function exportActivityLogs() {
      const logs = getActivityLogs();

      if (logs.length === 0) {
        alert("No activity logs available to export.");
        return;
      }

      function escapeCSV(value) {
        let text = String(value ?? "");

        if (/^[=+\-@\t\r]/.test(text)) {
          text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
      }

      const csvRows = [
        ["Activity", "Role", "Email Address", "Date & Time"]
      ];

      logs.forEach((log) => {
        const date = new Date(log.date);

        csvRows.push([
          log.action || "Unknown",
          log.role || "Unknown",
          log.email || "Unknown",
          Number.isNaN(date.getTime())
            ? "Unknown"
            : date.toLocaleString()
        ]);
      });

      const csvContent = csvRows
        .map((row) => row.map(escapeCSV).join(","))
        .join("\r\n");

      const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "SkyCast_Activity_Logs.csv";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      alert("Activity logs exported successfully!");
    }

    if (exportLogs) {
      exportLogs.addEventListener("click", exportActivityLogs);
    }

    // =================================
    // WEATHER ALERTS MANAGEMENT
    // =================================

    function getWeatherAlerts() {
      try {
        const alerts = JSON.parse(
          localStorage.getItem(ALERTS_KEY) || "[]"
        );

        return Array.isArray(alerts) ? alerts : [];
      } catch (error) {
        return [];
      }
    }

    const alertForm = document.getElementById("alertForm");
    const alertTitle = document.getElementById("alertTitle");
    const alertDescription = document.getElementById("alertDescription");
    const alertSeverity = document.getElementById("alertSeverity");
    const weatherAlertsList = document.getElementById("weatherAlertsList");

    // DISPLAY WEATHER ALERTS

    function displayWeatherAlerts() {
      if (!weatherAlertsList) return;

      const alerts = getWeatherAlerts();

      weatherAlertsList.innerHTML = "";

      if (alerts.length === 0) {
        weatherAlertsList.textContent =
          "No weather alerts available.";

        return;
      }

      alerts.forEach((alert) => {
        const card = document.createElement("div");
        card.className = "activity-item";

        const title = document.createElement("h3");
        title.textContent = alert.title || "Untitled Alert";

        const description = document.createElement("p");
        description.textContent = alert.description || "";

        const severity = document.createElement("p");
        severity.textContent =
          "Severity: " + (alert.severity || "Unknown");

        const date = document.createElement("small");

        const parsedDate = new Date(alert.date);

        date.textContent = Number.isNaN(parsedDate.getTime())
          ? "Date unavailable"
          : parsedDate.toLocaleString();

        // DELETE ALERT BUTTON

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "logout-button";
        deleteButton.textContent = "Delete Alert";

        deleteButton.addEventListener("click", () => {
          if (!confirm("Are you sure you want to delete this alert?")) {
            return;
          }

          const updatedAlerts = getWeatherAlerts().filter(
            (item) => item.id !== alert.id
          );

          localStorage.setItem(
            ALERTS_KEY,
            JSON.stringify(updatedAlerts)
          );

          displayWeatherAlerts();

          recordActivity(
            "Weather Alert Deleted",
            "admin",
            session.email
          );

          displayActivityLogs();
        });

        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(severity);
        card.appendChild(date);
        card.appendChild(deleteButton);

        weatherAlertsList.appendChild(card);
      });
    }

    // CREATE NEW WEATHER ALERT

    if (alertForm) {
      alertForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const title = alertTitle.value.trim();
        const description = alertDescription.value.trim();
        const severity = alertSeverity.value;

        if (!title || !description || !severity) {
          alert("Please fill in all alert details.");
          return;
        }

        const alerts = getWeatherAlerts();

        const newAlert = {
          id: Date.now().toString(),
          title,
          description,
          severity,
          date: new Date().toISOString()
        };

        alerts.unshift(newAlert);

        localStorage.setItem(
          ALERTS_KEY,
          JSON.stringify(alerts)
        );

        alertForm.reset();

        displayWeatherAlerts();

        recordActivity(
          "Weather Alert Created",
          "admin",
          session.email
        );

        displayActivityLogs();

        alert("Weather alert created successfully!");
      });
    }

    // LOAD EXISTING ALERTS

    displayWeatherAlerts();

    // =================================
    // INITIAL DASHBOARD DATA
    // =================================

    displayUsers();
    displayActivityLogs();
    updateDashboardStats();
    displayWeatherAlerts();

    // =================================
    // LOCAL STORAGE SYNCHRONIZATION
    // =================================

    window.addEventListener("storage", (event) => {
      if (
        event.key === USERS_KEY ||
        event.key === ACTIVITY_KEY ||
        event.key === ALERTS_KEY
      ) {
        displayUsers();
        displayActivityLogs();
        updateDashboardStats();
        displayWeatherAlerts();
      }
    });
  }

})();