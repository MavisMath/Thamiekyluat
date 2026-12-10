const serverChip = document.getElementById("serverChip");
const loggedOutView = document.getElementById("loggedOutView");
const loggedInView = document.getElementById("loggedInView");
const statusPill = document.getElementById("statusPill");
const emailText = document.getElementById("emailText");
const infoText = document.getElementById("infoText");
const domainsList = document.getElementById("domainsList");
const loginLink = document.getElementById("loginLink");
const openAppLink = document.getElementById("openAppLink");

let countdownTimer = null;

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderServer(apiBaseUrl) {
  const base = apiBaseUrl || "https://thamiekyluat.vercel.app";
  const isLocal = base.includes("localhost") || base.includes("127.0.0.1");
  serverChip.textContent = isLocal ? "localhost:3000" : "vercel";
  serverChip.className = isLocal ? "server-chip server-local" : "server-chip";
  loginLink.href = base;
  openAppLink.href = base;
}

function renderDomains(targets) {
  domainsList.innerHTML = "";
  const list =
    Array.isArray(targets) && targets.length > 0
      ? targets
      : ["facebook.com", "tiktok.com", "youtube.com", "instagram.com"];
  list.forEach((d) => {
    const tag = document.createElement("span");
    tag.className = "domain-tag";
    tag.textContent = d;
    domainsList.appendChild(tag);
  });
}

function renderState(email, state) {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }

  emailText.textContent = email || "";
  renderDomains(state?.blockedTargets);

  const isLocked = !state || state.status === "LOCKED";
  const reward = state?.activeReward;
  const hasActiveReward =
    reward && typeof reward.expiresAt === "number" && reward.expiresAt > Date.now();

  if (hasActiveReward) {
    statusPill.textContent = "UNLOCKED • THƯỞNG";
    statusPill.className = "status-pill status-unlocked";

    const updateTick = () => {
      const remain = reward.expiresAt - Date.now();
      if (remain <= 0) {
        clearInterval(countdownTimer);
        statusPill.textContent = "LOCKED";
        statusPill.className = "status-pill status-locked";
        infoText.textContent = "Hết giờ thưởng";
        return;
      }
      infoText.textContent = `Còn ${formatCountdown(remain)} thưởng`;
    };
    updateTick();
    countdownTimer = setInterval(updateTick, 1000);
    return;
  }

  if (isLocked) {
    statusPill.textContent = "LOCKED • ĐANG KHÓA";
    statusPill.className = "status-pill status-locked";
    const pending = Number(state?.pendingCount ?? 0);
    infoText.textContent =
      pending > 0 ? `Còn ${pending} việc cần xong` : "Két sắt đang khóa";
  } else {
    statusPill.textContent = "UNLOCKED • ĐÃ MỞ";
    statusPill.className = "status-pill status-unlocked";
    infoText.textContent = "Đã hoàn thành mục tiêu";
  }
}

chrome.runtime.sendMessage({ type: "GET_POPUP_STATE" }, (res) => {
  renderServer(res?.apiBaseUrl);

  if (chrome.runtime.lastError || !res || !res.loggedIn) {
    loggedOutView.classList.remove("hidden");
    loggedInView.classList.add("hidden");
    return;
  }

  loggedOutView.classList.add("hidden");
  loggedInView.classList.remove("hidden");
  renderState(res.email, res.state);
});
