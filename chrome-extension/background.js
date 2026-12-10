// Thamie Kỷ Luật — Lá Chắn Tập Trung (background.js - Manifest V3)
const DEFAULT_API_ORIGIN = "https://thamiekyluat.vercel.app";
const DEFAULT_BLOCKED_TARGETS = [
  "facebook.com",
  "tiktok.com",
  "youtube.com",
  "instagram.com",
];

const ALARM_SHIELD_SYNC = "thamie-shield-sync-30s";
const ALARM_HEARTBEAT = "thamie-shield-heartbeat-15m";

function normalizeBaseDomain(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0]
    .replace(/^(www|m|mobile|web)\./, "");
}

/**
 * Flexible domain match:
 * "facebook.com" matches facebook.com, www.facebook.com, m.facebook.com, web.facebook.com, etc.
 */
function isDomainMatch(hostname, targetDomain) {
  const cleanHost = String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
  const base = normalizeBaseDomain(targetDomain);
  if (!cleanHost || !base) return false;
  return cleanHost === base || cleanHost.endsWith("." + base);
}

function isTabBlockedByShield(urlStr, shieldState) {
  if (!urlStr || !urlStr.startsWith("http")) return false;
  if (!shieldState || shieldState.status !== "LOCKED") return false;

  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.toLowerCase();

    // Never block Thamie Kỷ Luật itself (production or local dev)
    if (
      hostname === "thamiekyluat.vercel.app" ||
      hostname === "localhost" ||
      hostname === "127.0.0.1"
    ) {
      return false;
    }

    const targets =
      Array.isArray(shieldState.blockedTargets) && shieldState.blockedTargets.length > 0
        ? shieldState.blockedTargets
        : DEFAULT_BLOCKED_TARGETS;

    const inBlockedList = targets.some((d) => isDomainMatch(hostname, d));
    if (!inBlockedList) return false;

    // Reward-aware exception: allow if activeReward unlocks this domain (or ALL) and is not expired
    const reward = shieldState.activeReward;
    if (reward && typeof reward.expiresAt === "number" && reward.expiresAt > Date.now()) {
      const rewardTarget = String(reward.target || "").trim();
      if (
        rewardTarget.toUpperCase() === "ALL" ||
        isDomainMatch(hostname, rewardTarget)
      ) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

function buildBlockedUrl(shieldState, apiBaseUrl) {
  const base = apiBaseUrl || DEFAULT_API_ORIGIN;
  const nextTask = shieldState?.nextTask || null;
  const taskId = nextTask?.id || "";
  const taskUrl = taskId
    ? `${base}/task/${encodeURIComponent(taskId)}`
    : nextTask?.returnUrl || base;

  const params = new URLSearchParams({
    title: nextTask?.title || "Hoàn thành cam kết hôm nay để mở khóa Két Sắt",
    taskUrl,
    pendingCount: String(shieldState?.pendingCount ?? 1),
  });
  return chrome.runtime.getURL(`blocked.html?${params.toString()}`);
}

async function getStoredConfig() {
  const data = await chrome.storage.local.get(["shieldEmail", "apiBaseUrl"]);
  return {
    email: String(data.shieldEmail || "").trim().toLowerCase(),
    apiBaseUrl: String(data.apiBaseUrl || DEFAULT_API_ORIGIN).replace(/\/$/, ""),
  };
}

async function fetchShieldState(email, apiBaseUrl) {
  if (!email) return null;
  const base = (apiBaseUrl || DEFAULT_API_ORIGIN).replace(/\/$/, "");
  try {
    const res = await fetch(
      `${base}/api/v1/shield-state?email=${encodeURIComponent(email)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const state = await res.json();
    await chrome.storage.local.set({
      shieldState: state,
      lastSyncedAt: Date.now(),
    });
    return state;
  } catch {
    return null;
  }
}

async function sendHeartbeat(email, apiBaseUrl) {
  if (!email) return;
  const base = (apiBaseUrl || DEFAULT_API_ORIGIN).replace(/\/$/, "");
  try {
    await fetch(`${base}/api/v1/heartbeat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        source: "chrome-extension",
        event: "ping",
      }),
    });
  } catch {
    // ignore offline errors
  }
}

async function enforceAllOpenTabsWithState(state, apiBaseUrl) {
  if (!state || state.status !== "LOCKED") return;
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id && tab.url && isTabBlockedByShield(tab.url, state)) {
      chrome.tabs
        .update(tab.id, { url: buildBlockedUrl(state, apiBaseUrl) })
        .catch?.(() => {});
    }
  }
}

async function enforceSingleTab(tabId, urlStr, forceRefresh = false) {
  const { email, apiBaseUrl } = await getStoredConfig();
  if (!email || !urlStr || !urlStr.startsWith("http")) return;

  const cached = await chrome.storage.local.get(["shieldState", "lastSyncedAt"]);
  const isFresh =
    !forceRefresh &&
    cached.shieldState &&
    cached.lastSyncedAt &&
    Date.now() - cached.lastSyncedAt < 20 * 1000;

  const state = isFresh
    ? cached.shieldState
    : await fetchShieldState(email, apiBaseUrl);
  if (!state) return;

  if (isTabBlockedByShield(urlStr, state)) {
    chrome.tabs
      .update(tabId, { url: buildBlockedUrl(state, apiBaseUrl) })
      .catch?.(() => {});
  }
}

async function syncAndEnforceAllTabs() {
  const { email, apiBaseUrl } = await getStoredConfig();
  if (!email) return null;

  const state = await fetchShieldState(email, apiBaseUrl);
  if (state && state.status === "LOCKED") {
    await enforceAllOpenTabsWithState(state, apiBaseUrl);
  }
  return state;
}

function ensureAlarms() {
  chrome.alarms.create(ALARM_SHIELD_SYNC, { periodInMinutes: 0.5 });
  chrome.alarms.create(ALARM_HEARTBEAT, { periodInMinutes: 15 });
}

chrome.runtime.onInstalled.addListener(async () => {
  ensureAlarms();
  const { email, apiBaseUrl } = await getStoredConfig();
  if (email) {
    await sendHeartbeat(email, apiBaseUrl);
    await syncAndEnforceAllTabs();
  }
});

chrome.runtime.onStartup.addListener(async () => {
  ensureAlarms();
  const { email, apiBaseUrl } = await getStoredConfig();
  if (email) {
    await sendHeartbeat(email, apiBaseUrl);
    await syncAndEnforceAllTabs();
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const { email, apiBaseUrl } = await getStoredConfig();
  if (!email) return;

  if (alarm.name === ALARM_SHIELD_SYNC) {
    await syncAndEnforceAllTabs();
  } else if (alarm.name === ALARM_HEARTBEAT) {
    await sendHeartbeat(email, apiBaseUrl);
  }
});

// Enforce immediately when opening/navigating or switching tabs
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === "loading") {
    enforceSingleTab(tabId, changeInfo.url || tab.url, true);
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab?.id && tab.url) {
      enforceSingleTab(tab.id, tab.url, true);
    }
  } catch {
    // ignore closed tab
  }
});

// Listen for Zero-Config SYNC_CONFIG from content-sync.js and popup.js
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "SYNC_CONFIG" || msg?.type === "SYNC_EMAIL") {
    (async () => {
      const cleanEmail = String(msg.email || "").trim().toLowerCase();
      const nextOrigin =
        typeof msg.apiBaseUrl === "string" &&
        (msg.apiBaseUrl.startsWith("http://localhost:3000") ||
          msg.apiBaseUrl.startsWith("https://thamiekyluat.vercel.app"))
          ? msg.apiBaseUrl.replace(/\/$/, "")
          : null;

      if (nextOrigin) {
        await chrome.storage.local.set({ apiBaseUrl: nextOrigin });
      }

      if (!cleanEmail) {
        await chrome.storage.local.remove(["shieldEmail", "shieldState", "lastSyncedAt"]);
        sendResponse({ ok: true, cleared: true });
        return;
      }

      const prev = await getStoredConfig();
      const activeBase = nextOrigin || prev.apiBaseUrl;
      await chrome.storage.local.set({
        shieldEmail: cleanEmail,
        apiBaseUrl: activeBase,
      });

      ensureAlarms();
      const state = await syncAndEnforceAllTabs();
      if (prev.email !== cleanEmail) {
        await sendHeartbeat(cleanEmail, activeBase);
      }
      sendResponse({ ok: true, email: cleanEmail, apiBaseUrl: activeBase, state });
    })();
    return true;
  }

  if (msg?.type === "GET_POPUP_STATE") {
    (async () => {
      const { email, apiBaseUrl } = await getStoredConfig();
      if (!email) {
        sendResponse({ loggedIn: false, apiBaseUrl });
        return;
      }
      const state = await syncAndEnforceAllTabs();
      const cached = await chrome.storage.local.get(["shieldState"]);
      sendResponse({
        loggedIn: true,
        email,
        apiBaseUrl,
        state: state || cached.shieldState || null,
      });
    })();
    return true;
  }
});
