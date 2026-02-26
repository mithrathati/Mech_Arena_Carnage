const STORAGE_KEY = "mechArenaBetsDataV1";
const ADMIN_CREDENTIALS = { email: "admin@mecharena.com", password: "mech-admin-2026" };

const defaultState = {
  users: [],
  challenges: [],
  walletActivity: [],
  adminLogs: [],
  activeUserId: null,
};

function loadState() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) {
    return { ...defaultState };
  }

  try {
    return { ...defaultState, ...JSON.parse(data) };
  } catch {
    return { ...defaultState };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createId(prefix) {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function attachPlayerPortal() {
  const registerForm = document.getElementById("registerForm");
  if (!registerForm) return;

  const challengeForm = document.getElementById("challengeForm");
  const walletForm = document.getElementById("walletForm");
  const depositBtn = document.getElementById("depositBtn");
  const withdrawBtn = document.getElementById("withdrawBtn");
  const sessionInfo = document.getElementById("sessionInfo");
  const balance = document.getElementById("balance");
  const challengeList = document.getElementById("challengeList");
  const walletHistory = document.getElementById("walletHistory");

  let state = loadState();

  function getActiveUser() {
    return state.users.find((user) => user.id === state.activeUserId) ?? null;
  }

  function render() {
    const activeUser = getActiveUser();

    if (activeUser) {
      sessionInfo.textContent = `Signed in: ${activeUser.displayName} (${activeUser.role.toUpperCase()})`;
      balance.textContent = formatMoney(activeUser.balance, activeUser.currency);
    } else {
      sessionInfo.textContent = "Not signed in";
      balance.textContent = "0.00 USD";
    }

    const challenges = state.challenges.slice(-6).reverse();
    challengeList.innerHTML = challenges.length
      ? challenges
          .map(
            (challenge) =>
              `<li><strong>${challenge.creator}</strong> vs <strong>${challenge.opponent}</strong> • ${challenge.mode} • ${formatMoney(challenge.stake, challenge.currency)}</li>`
          )
          .join("")
      : "<li>No challenges yet.</li>";

    const activity = state.walletActivity
      .filter((entry) => entry.userId === state.activeUserId)
      .slice(-6)
      .reverse();

    walletHistory.innerHTML = activity.length
      ? activity
          .map(
            (entry) =>
              `<li>${entry.type.toUpperCase()} • ${formatMoney(entry.amount, entry.currency)} via ${entry.method} <small>(${entry.status})</small></li>`
          )
          .join("")
      : "<li>No wallet activity yet.</li>";
  }

  registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(registerForm);
    const newUser = {
      id: createId("user"),
      displayName: String(formData.get("displayName") || ""),
      mechId: String(formData.get("mechId") || ""),
      email: String(formData.get("email") || "").toLowerCase(),
      currency: String(formData.get("currency") || "USD"),
      balance: 0,
      role: "player",
    };

    state.users.push(newUser);
    state.activeUserId = newUser.id;
    saveState(state);
    registerForm.reset();
    render();
  });

  challengeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const activeUser = getActiveUser();
    if (!activeUser) {
      alert("Register first to create a challenge.");
      return;
    }

    const formData = new FormData(challengeForm);
    const stake = Number(formData.get("stake"));
    if (Number.isNaN(stake) || stake <= 0) {
      alert("Enter a valid stake amount.");
      return;
    }

    state.challenges.push({
      id: createId("challenge"),
      creator: activeUser.mechId,
      opponent: String(formData.get("opponent") || ""),
      mode: String(formData.get("mode") || "1v1 Deathmatch"),
      stake,
      currency: String(formData.get("currency") || activeUser.currency),
      createdAt: new Date().toISOString(),
    });

    saveState(state);
    challengeForm.reset();
    render();
  });

  function handleWallet(type) {
    const activeUser = getActiveUser();
    if (!activeUser) {
      alert("Register first to use wallet tools.");
      return;
    }

    const formData = new FormData(walletForm);
    const amount = Number(formData.get("amount"));
    const method = String(formData.get("method") || "Card");

    if (Number.isNaN(amount) || amount <= 0) {
      alert("Enter a valid amount.");
      return;
    }

    if (type === "withdraw" && amount > activeUser.balance) {
      alert("Insufficient balance.");
      return;
    }

    const user = state.users.find((item) => item.id === activeUser.id);
    if (!user) return;

    user.balance += type === "deposit" ? amount : -amount;

    state.walletActivity.push({
      id: createId("wallet"),
      userId: activeUser.id,
      type,
      amount,
      method,
      currency: user.currency,
      status: type === "deposit" ? "completed" : "pending admin review",
      createdAt: new Date().toISOString(),
    });

    saveState(state);
    walletForm.reset();
    render();
  }

  depositBtn.addEventListener("click", () => handleWallet("deposit"));
  withdrawBtn.addEventListener("click", () => handleWallet("withdraw"));

  render();
}

function attachAdminPortal() {
  const adminLoginForm = document.getElementById("adminLoginForm");
  if (!adminLoginForm) return;

  const adminPanel = document.getElementById("adminPanel");
  const adminLogs = document.getElementById("adminLogs");
  const userTableBody = document.getElementById("userTableBody");
  const logList = document.getElementById("logList");

  let state = loadState();

  function logAction(message) {
    state.adminLogs.push({
      id: createId("log"),
      message,
      createdAt: new Date().toISOString(),
    });
  }

  function commitAndRender() {
    saveState(state);
    renderUsers();
    renderLogs();
  }

  function renderUsers() {
    userTableBody.innerHTML = state.users.length
      ? state.users
          .map(
            (user) => `
            <tr>
              <td>${user.displayName}</td>
              <td>${user.mechId}</td>
              <td>${user.currency}</td>
              <td>${formatMoney(user.balance, user.currency)}</td>
              <td>${user.role}</td>
              <td>
                <div class="inline-actions">
                  <button data-action="bonus" data-id="${user.id}">+25 Bonus</button>
                  <button data-action="withdraw-approve" data-id="${user.id}">Approve Withdrawals</button>
                  <button data-action="toggle-admin" data-id="${user.id}">Toggle Admin</button>
                </div>
              </td>
            </tr>
          `
          )
          .join("")
      : "<tr><td colspan='6'>No users registered yet.</td></tr>";
  }

  function renderLogs() {
    const logs = state.adminLogs.slice(-10).reverse();
    logList.innerHTML = logs.length
      ? logs.map((item) => `<li>${item.message}</li>`).join("")
      : "<li>No admin actions yet.</li>";
  }

  adminLoginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(adminLoginForm);
    const email = String(formData.get("email") || "").toLowerCase();
    const password = String(formData.get("password") || "");

    if (email === ADMIN_CREDENTIALS.email && password === ADMIN_CREDENTIALS.password) {
      adminPanel.hidden = false;
      adminLogs.hidden = false;
      renderUsers();
      renderLogs();
      return;
    }

    alert("Invalid admin credentials. Use demo credentials in app.js.");
  });

  userTableBody.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;

    const userId = target.dataset.id;
    const action = target.dataset.action;

    if (!userId || !action) return;
    const user = state.users.find((item) => item.id === userId);
    if (!user) return;

    if (action === "bonus") {
      user.balance += 25;
      logAction(`Added ${formatMoney(25, user.currency)} bonus to ${user.displayName}.`);
    }

    if (action === "withdraw-approve") {
      state.walletActivity = state.walletActivity.map((entry) => {
        if (entry.userId === user.id && entry.type === "withdraw" && entry.status.includes("pending")) {
          return { ...entry, status: "approved" };
        }
        return entry;
      });
      logAction(`Approved pending withdrawals for ${user.displayName}.`);
    }

    if (action === "toggle-admin") {
      user.role = user.role === "admin" ? "player" : "admin";
      logAction(`Changed role for ${user.displayName} to ${user.role}.`);
    }

    commitAndRender();
  });
}

attachPlayerPortal();
attachAdminPortal();
