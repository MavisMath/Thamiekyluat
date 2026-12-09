/**
 * Tầng lưu trữ Client an toàn cho Safari iPhone (kể cả chế độ Ẩn danh / Private Browsing
 * hoặc khi bộ nhớ bị giới hạn — không bao giờ làm crash trang).
 */
export const CLIENT_STORAGE_KEYS = {
  theme: "thamie_theme",
  effects: "thamie_effects",
  geminiKey: "thamie_gemini_api_key",
  vaultToken: "thamie_vault_api_key",
  commitments: "thamie_commitments_v2",
  vaultApps: "thamie_vault_apps_v2",
  strategy: "thamie_unlock_strategy_v2",
  persona: "thamie_ai_persona_v2",
  timeBank: "thamie_time_bank_v2",
  debtMinutes: "thamie_debt_minutes_v3",
  emergencyLogs: "thamie_emergency_logs_v3",
  operationMode: "thamie_operation_mode_v5",
  parentPin: "thamie_parent_pin_v5",
} as const;

export const clientStorage = {
  getString(key: string): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  setString(key: string, value: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota / Safari Private Mode restrictions
    }
  },

  remove(key: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  },

  getJson<T>(key: string): T | null {
    const raw = this.getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  setJson<T>(key: string, value: T): void {
    try {
      this.setString(key, JSON.stringify(value));
    } catch {
      // Ignore serialization errors
    }
  },
};
