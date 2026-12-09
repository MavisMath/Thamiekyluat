"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Unlock,
} from "lucide-react";
import { UnlockStrategy, VaultAppItem } from "@/types/discipline";

interface LockSetupPanelProps {
  geminiApiKey: string;
  syncToken: string;
  unlockStrategy: UnlockStrategy;
  effectsEnabled: boolean;
  vaultApps: VaultAppItem[];
  onSaveGeminiKey: (key: string) => void;
  onRegenerateToken: () => void;
  onChangeUnlockStrategy: (strategy: UnlockStrategy) => void;
  onToggleEffects: () => void;
  onPullServerState: () => Promise<void>;
}

interface StatusTestResult {
  status: "LOCKED" | "UNLOCKED";
  remaining_minutes: number;
  pending_tasks_count: number;
  reminder: string;
  rawJson: string;
}

export function LockSetupPanel({
  geminiApiKey,
  syncToken,
  unlockStrategy,
  effectsEnabled,
  vaultApps,
  onSaveGeminiKey,
  onRegenerateToken,
  onChangeUnlockStrategy,
  onToggleEffects,
  onPullServerState,
}: LockSetupPanelProps) {
  const [platformTab, setPlatformTab] = useState<"iphone" | "windows">("iphone");
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live API Test states
  const [testingStatus, setTestingStatus] = useState(false);
  const [statusTestResult, setStatusTestResult] =
    useState<StatusTestResult | null>(null);
  const [actionTestBanner, setActionTestBanner] = useState<string | null>(null);
  const [testingAction, setTestingAction] = useState<
    null | "health" | "emergency"
  >(null);

  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    setKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  const statusApiUrl = `${origin}/api/v1/status?token=${syncToken}`;
  const healthSyncUrl = `${origin}/api/v1/health-sync`;
  const emergencyUnlockUrl = `${origin}/api/v1/emergency-unlock`;
  const verifyRedirectUrl = `${origin}/?tab=verify`;

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyDraft.trim());
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleTestStatusApi = async () => {
    setTestingStatus(true);
    setActionTestBanner(null);
    try {
      const res = await fetch(
        `/api/v1/status?token=${encodeURIComponent(syncToken)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setStatusTestResult({
        status: data.status === "UNLOCKED" ? "UNLOCKED" : "LOCKED",
        remaining_minutes: Number(data.remaining_minutes ?? 0),
        pending_tasks_count: Number(data.pending_tasks_count ?? 0),
        reminder: String(data.reminder ?? ""),
        rawJson: JSON.stringify(data, null, 2),
      });
    } catch {
      setActionTestBanner("⚠️ Không thể gọi /api/v1/status lúc này.");
    } finally {
      setTestingStatus(false);
    }
  };

  const handleTestHealthSync = async () => {
    setTestingAction("health");
    setActionTestBanner(null);
    try {
      const res = await fetch("/api/v1/health-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: syncToken,
          steps: 4500,
          workout_minutes: 35,
          date: new Date().toISOString().slice(0, 10),
          wasUserEntered: false,
        }),
      });
      const data = await res.json();
      setActionTestBanner(`🏃 Health-Sync: ${data.message || "Đã đồng bộ!"}`);
      await onPullServerState();
      await handleTestStatusApi();
    } finally {
      setTestingAction(null);
    }
  };

  const handleTestEmergencyApi = async () => {
    setTestingAction("emergency");
    setActionTestBanner(null);
    try {
      const res = await fetch("/api/v1/emergency-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: syncToken,
          reason: "Test mở khóa khẩn cấp 3 phút từ trang Cài đặt Khóa App",
        }),
      });
      const data = await res.json();
      setActionTestBanner(`⚠️ Emergency API: ${data.message || "Đã mở 3 phút!"}`);
      await onPullServerState();
      await handleTestStatusApi();
    } finally {
      setTestingAction(null);
    }
  };

  // Generate & Download ready-to-run Windows PowerShell (.ps1) script
  const handleDownloadWindowsScript = () => {
    const lockedNames = vaultApps
      .filter((a) => a.isLocked)
      .map((a) => a.name)
      .join(", ");

    const psScript = `<#
  THAMIE KY LUAT - WINDOWS WATCHDOG SCRIPT
  by Thamie Mavis Ecosystem - Lam that, Mo thuong that

  Huong dan su dung:
  1. Chuot phai vao file nay -> chon "Run with PowerShell"
  2. (Tuy chon) Chay PowerShell bang quyen Administrator de tu dong chan Facebook/TikTok/YouTube qua file hosts.
  3. Nhan Ctrl + C de dung script bat cu luc nao.
#>

$ApiUrl = "${statusApiUrl}"
$VerifyUrl = "${verifyRedirectUrl}"
$CheckIntervalSeconds = 15
$BlockedDomains = @(
    "facebook.com", "www.facebook.com",
    "messenger.com", "www.messenger.com",
    "tiktok.com", "www.tiktok.com",
    "youtube.com", "www.youtube.com"
)
$HostsPath = "$env:SystemRoot\\System32\\drivers\\etc\\hosts"
$MarkerStart = "# >>> THAMIE_KY_LUAT_BLOCK_START"
$MarkerEnd   = "# <<< THAMIE_KY_LUAT_BLOCK_END"

function Test-IsAdmin {
    $currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    return $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Set-HostsBlock([bool]$EnableBlock) {
    if (-not (Test-IsAdmin)) { return }
    try {
        $content = Get-Content -Path $HostsPath -Raw -ErrorAction Stop
        $pattern = "(?s)\\r?\\n?$([regex]::Escape($MarkerStart)).*?$([regex]::Escape($MarkerEnd))"
        $cleaned = [regex]::Replace($content, $pattern, "")
        if ($EnableBlock) {
            $blockLines = @("", $MarkerStart)
            foreach ($d in $BlockedDomains) {
                $blockLines += "127.0.0.1 $d"
            }
            $blockLines += $MarkerEnd
            $newContent = $cleaned.TrimEnd() + ($blockLines -join [Environment]::NewLine) + [Environment]::NewLine
            Set-Content -Path $HostsPath -Value $newContent -Encoding ASCII
        } else {
            Set-Content -Path $HostsPath -Value ($cleaned.TrimEnd() + [Environment]::NewLine) -Encoding ASCII
        }
        ipconfig /flushdns | Out-Null
    } catch {
        Write-Host "[!] Khong the cap nhat file hosts: $_" -ForegroundColor Yellow
    }
}

Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "  THAMIE KY LUAT - WINDOWS WATCHDOG (Thamie Mavis)       " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "API Endpoint : $ApiUrl" -ForegroundColor Cyan
Write-Host "App dang khoa: ${lockedNames || "Facebook, Messenger, TikTok, YouTube"}" -ForegroundColor Gray
if (Test-IsAdmin) {
    Write-Host "Quyen Admin  : CO (Tu dong chan/mo ten mien qua file hosts)" -ForegroundColor Green
} else {
    Write-Host "Quyen Admin  : KHONG (Che do canh bao & mo trang Kiem Duyet)" -ForegroundColor Yellow
}
Write-Host ""

$lastStatus = ""

try {
    while ($true) {
        try {
            $res = Invoke-RestMethod -Uri $ApiUrl -Method Get -TimeoutSec 8
            $now = Get-Date -Format "HH:mm:ss"

            if ($res.status -eq "LOCKED") {
                Write-Host "[$now] [LOCKED] Con $($res.pending_tasks_count) nhiem vu. $($res.reminder)" -ForegroundColor Red
                if ($lastStatus -ne "LOCKED") {
                    Set-HostsBlock -EnableBlock $true
                    Start-Process $VerifyUrl
                }
                $lastStatus = "LOCKED"
            } else {
                Write-Host "[$now] [UNLOCKED] Con $($res.remaining_minutes) phut giai tri. $($res.reminder)" -ForegroundColor Green
                if ($lastStatus -eq "LOCKED") {
                    Set-HostsBlock -EnableBlock $false
                }
                $lastStatus = "UNLOCKED"
            }
        } catch {
            Write-Host "[!] Khong ket noi duoc Thamie Ky Luat server ($ApiUrl). Thu lai sau $CheckIntervalSeconds giay..." -ForegroundColor DarkYellow
        }
        Start-Sleep -Seconds $CheckIntervalSeconds
    }
} finally {
    # Dam bao mo lai file hosts khi nguoi dung tat script
    Set-HostsBlock -EnableBlock $false
}
`;

    const blob = new Blob([psScript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ThamieKyLuat-Watchdog.ps1";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Row 1: Personal Sync Token + Live API Tester */}
      <div className="thamie-card p-5 sm:p-6 bg-gradient-to-br from-[#FFF7EC] via-[#FFFFFF] to-[#FFF0F5] dark:from-[#2C2019] dark:via-[#281D18] dark:to-[#321F27] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#9C5A32] text-[#FDE293] flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
                Personal Sync Token & Kiểm tra API Bridge trực tiếp
              </h2>
              <p className="text-xs sm:text-sm font-medium text-[#765442] dark:text-[#D4B8A6]">
                Mã đồng bộ duy nhất kết nối Web App với iPhone Shortcuts và Windows PowerShell.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRegenerateToken}
            className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tạo Token mới</span>
          </button>
        </div>

        {/* Token & Full Status URL Copy Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1F1612] border-2 border-[#EBD5C3] dark:border-[#4A352B]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#765442] dark:text-[#D4B8A6]">
                Personal Sync Token
              </span>
              <button
                type="button"
                onClick={() => copyText("token", syncToken)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9C5A32] dark:text-[#F5C358] cursor-pointer"
              >
                {copiedId === "token" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === "token" ? "Đã chép!" : "Copy Token"}
              </button>
            </div>
            <code className="block text-xs sm:text-sm font-mono font-black text-[#3A2418] dark:text-[#FDF5EC] break-all">
              {syncToken}
            </code>
          </div>

          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1F1612] border-2 border-[#EBD5C3] dark:border-[#4A352B]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#765442] dark:text-[#D4B8A6]">
                URL API Trạng thái (GET /api/v1/status)
              </span>
              <button
                type="button"
                onClick={() => copyText("statusUrl", statusApiUrl)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9C5A32] dark:text-[#F5C358] cursor-pointer"
              >
                {copiedId === "statusUrl" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === "statusUrl" ? "Đã chép!" : "Copy URL"}
              </button>
            </div>
            <code className="block text-xs font-mono font-bold text-[#3A2418] dark:text-[#FDF5EC] break-all">
              {statusApiUrl}
            </code>
          </div>
        </div>

        {/* Live API Test Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={testingStatus}
            onClick={handleTestStatusApi}
            className="btn-3d btn-3d-gold px-4 py-2.5 text-xs sm:text-sm"
          >
            {testingStatus ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FlaskConical className="w-4 h-4" />
            )}
            <span>Test API Trạng thái ngay</span>
          </button>

          <button
            type="button"
            disabled={testingAction !== null}
            onClick={handleTestHealthSync}
            className="btn-3d btn-3d-emerald px-3.5 py-2.5 text-xs sm:text-sm"
          >
            {testingAction === "health" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
            <span>Test Health-Sync (35p)</span>
          </button>

          <button
            type="button"
            disabled={testingAction !== null}
            onClick={handleTestEmergencyApi}
            className="btn-3d btn-3d-soft px-3.5 py-2.5 text-xs sm:text-sm"
          >
            {testingAction === "emergency" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            )}
            <span>Test Mở khẩn cấp 3p</span>
          </button>
        </div>

        {actionTestBanner && (
          <div className="p-3 rounded-xl bg-[#FFF3DF] dark:bg-[#38271C] border border-[#EAB038] text-xs sm:text-sm font-bold text-[#4A2B18] dark:text-[#FDE293]">
            {actionTestBanner}
          </div>
        )}

        {/* Live Test Result Output */}
        {statusTestResult && (
          <div
            className={`p-4 rounded-2xl border-2 space-y-2.5 ${
              statusTestResult.status === "UNLOCKED"
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400"
                : "bg-rose-50 dark:bg-rose-950/40 border-rose-400"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-sm sm:text-base font-black ${
                  statusTestResult.status === "UNLOCKED"
                    ? "text-emerald-800 dark:text-emerald-200"
                    : "text-rose-800 dark:text-rose-200"
                }`}
              >
                {statusTestResult.status === "UNLOCKED" ? (
                  <Unlock className="w-5 h-5" />
                ) : (
                  <Lock className="w-5 h-5" />
                )}
                API đang trả về: {statusTestResult.status}
              </span>
              <span className="text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1]">
                Còn {statusTestResult.pending_tasks_count} nhiệm vụ •{" "}
                {statusTestResult.remaining_minutes} phút giải trí
              </span>
            </div>
            <pre className="p-3 rounded-xl bg-[#1F1612] text-[#FDE8D3] text-[11px] sm:text-xs font-mono overflow-x-auto">
              {statusTestResult.rawJson}
            </pre>
          </div>
        )}
      </div>

      {/* Row 2: Platform Setup Tabs — iPhone (Apple Shortcuts) vs Máy tính (Windows) */}
      <div className="thamie-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Hướng dẫn cài đặt Khóa App ngoài đời thực (Không cần biết code)
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[#765442] dark:text-[#D4B8A6]">
              Chọn thiết bị của bạn để làm theo từng bước cực dễ hiểu.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlatformTab("iphone")}
              className={`btn-3d px-4 py-2 text-xs sm:text-sm ${
                platformTab === "iphone" ? "btn-3d-pink" : "btn-3d-soft"
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>iPhone (Apple Shortcuts)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab("windows")}
              className={`btn-3d px-4 py-2 text-xs sm:text-sm ${
                platformTab === "windows" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <Laptop className="w-4 h-4" />
              <span>Máy tính (Windows)</span>
            </button>
          </div>
        </div>

        {/* TAB 1: IPHONE (APPLE SHORTCUTS) */}
        {platformTab === "iphone" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Automation 1: Block Apps */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF9F2] dark:bg-[#221814] border-2 border-[#EBD5C3] dark:border-[#4A352B] space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-[#F28BA8] text-[#3A1824]">
                  Automation 1
                </span>
                <h4 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                  Chặn Facebook / Messenger / TikTok / Game
                </h4>
              </div>

              <ol className="text-xs sm:text-sm font-semibold text-[#5C3D2E] dark:text-[#E5CFC1] space-y-2 list-decimal list-inside">
                <li>
                  Mở ứng dụng <strong>Phím tắt (Shortcuts)</strong> có sẵn trên iPhone → chọn tab <strong>Tự động hóa (Automation)</strong> → bấm dấu <strong>+</strong>.
                </li>
                <li>
                  Chọn <strong>Ứng dụng (App)</strong> → tích chọn <em>Facebook, Messenger, TikTok, YouTube...</em> → chọn <strong>Được mở (Is Opened)</strong> và <strong>Chạy ngay lập tức (Run Immediately)</strong>.
                </li>
                <li>
                  Thêm hành động <strong>Lấy nội dung của URL (Get Contents of URL)</strong> và dán URL này vào:
                </li>
              </ol>

              <div className="p-2.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B] flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono font-bold text-[#3A2418] dark:text-[#FDF5EC] truncate">
                  {statusApiUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText("iosStatus", statusApiUrl)}
                  className="btn-3d btn-3d-soft px-2.5 py-1 text-[11px] shrink-0"
                >
                  {copiedId === "iosStatus" ? "Đã chép" : "Copy"}
                </button>
              </div>

              <ol
                start={4}
                className="text-xs sm:text-sm font-semibold text-[#5C3D2E] dark:text-[#E5CFC1] space-y-2 list-decimal list-inside"
              >
                <li>
                  Thêm hành động <strong>Nếu (If)</strong> → <em>Nội dung của URL</em> → <strong>Chứa (contains)</strong> từ khóa <code className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-black">LOCKED</code>.
                </li>
                <li>
                  Bên trong nhánh <strong>Nếu</strong>, thêm hành động <strong>Mở URL (Open URLs)</strong> dán link Khu Kiểm Duyệt bên dưới để lập tức đá ra khỏi app giải trí:
                </li>
              </ol>

              <div className="p-2.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B] flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono font-bold text-[#3A2418] dark:text-[#FDF5EC] truncate">
                  {verifyRedirectUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText("iosRedirect", verifyRedirectUrl)}
                  className="btn-3d btn-3d-soft px-2.5 py-1 text-[11px] shrink-0"
                >
                  {copiedId === "iosRedirect" ? "Đã chép" : "Copy"}
                </button>
              </div>
            </div>

            {/* Automation 2: Apple Health Auto Sync */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF9F2] dark:bg-[#221814] border-2 border-[#EBD5C3] dark:border-[#4A352B] space-y-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-400 text-emerald-950">
                  Automation 2
                </span>
                <h4 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                  Tự đồng bộ số phút chạy bộ từ Apple Health
                </h4>
              </div>

              <ol className="text-xs sm:text-sm font-semibold text-[#5C3D2E] dark:text-[#E5CFC1] space-y-2 list-decimal list-inside">
                <li>
                  Tạo Automation mới theo <strong>Thời gian trong ngày</strong> (VD: 19:00 mỗi ngày) hoặc sau khi tập xong.
                </li>
                <li>
                  Thêm hành động <strong>Tìm mẫu Sức khỏe (Find Health Samples)</strong>: lọc <em>Số phút tập thể dục (Exercise Minutes)</em> và <em>Số bước (Steps)</em> của <strong>Hôm nay</strong>.
                </li>
                <li>
                  Thêm <strong>Lấy nội dung của URL (Get Contents of URL)</strong> → đổi Method thành <strong>POST</strong>, Request Body chọn <strong>JSON</strong>, dán URL:
                </li>
              </ol>

              <div className="p-2.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B] flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono font-bold text-[#3A2418] dark:text-[#FDF5EC] truncate">
                  {healthSyncUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText("iosHealth", healthSyncUrl)}
                  className="btn-3d btn-3d-soft px-2.5 py-1 text-[11px] shrink-0"
                >
                  {copiedId === "iosHealth" ? "Đã chép" : "Copy"}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B] space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase text-[#765442] dark:text-[#D4B8A6]">
                  4 trường JSON cần điền trong Apple Shortcuts:
                </p>
                <ul className="text-xs font-mono font-bold text-[#3A2418] dark:text-[#FDF5EC] space-y-1">
                  <li>
                    <span className="text-[#9C5A32] dark:text-[#F5C358]">token</span> : &quot;{syncToken}&quot;
                  </li>
                  <li>
                    <span className="text-[#9C5A32] dark:text-[#F5C358]">steps</span> : [Tổng số bước hôm nay]
                  </li>
                  <li>
                    <span className="text-[#9C5A32] dark:text-[#F5C358]">workout_minutes</span> : [Tổng phút vận động]
                  </li>
                  <li>
                    <span className="text-[#9C5A32] dark:text-[#F5C358]">date</span> : [Ngày hiện tại YYYY-MM-DD]
                  </li>
                </ul>
              </div>

              <p className="text-[11px] font-bold text-[#765442] dark:text-[#D4B8A6]">
                💡 Ngoài ra bạn có thể tạo 1 Shortcut bấm nhanh gọi <code className="font-mono">POST {emergencyUnlockUrl}</code> để mở khóa khẩn cấp 3 phút từ xa!
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: WINDOWS POWERSHELL */}
        {platformTab === "windows" && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF9F2] dark:bg-[#221814] border-2 border-[#EBD5C3] dark:border-[#4A352B] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                  Script PowerShell Tự Động Khóa Web/App Giải Trí trên Windows
                </h4>
                <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6] mt-0.5">
                  File <code className="font-mono font-bold">ThamieKyLuat-Watchdog.ps1</code> đã điền sẵn URL API & Personal Sync Token của riêng bạn.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadWindowsScript}
                className="btn-3d btn-3d-gold px-5 py-2.5 text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Tải file Script PowerShell (.ps1)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B]">
                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FDE293] text-[#4A2B18] mb-1.5">
                  Bước 1
                </span>
                <p className="text-xs font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                  Bấm nút &quot;Tải file Script PowerShell (.ps1)&quot; ở trên về máy tính Windows.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B]">
                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FDE293] text-[#4A2B18] mb-1.5">
                  Bước 2
                </span>
                <p className="text-xs font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                  Chuột phải vào file → chọn <strong>Run with PowerShell</strong> (hoặc chạy với quyền Admin để chặn cứng Facebook/TikTok/YouTube).
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A120E] border border-[#EBD5C3] dark:border-[#4A352B]">
                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FDE293] text-[#4A2B18] mb-1.5">
                  Bước 3
                </span>
                <p className="text-xs font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                  Script kiểm tra API mỗi 15 giây: <code>LOCKED</code> là tự khóa, hoàn thành bài trên web/iPhone thành <code>UNLOCKED</code> là tự nhả ngay!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Gemini API Key + Vault Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 thamie-card p-5 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FDE293] text-[#4A2B18] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                Gemini API Key cá nhân (Người Kiểm Duyệt AI)
              </h3>
              <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6]">
                Lưu tạm trong <code className="px-1 rounded bg-[#F5E6D8] dark:bg-[#33251F]">localStorage</code> nếu chưa cài <code className="px-1 rounded bg-[#F5E6D8] dark:bg-[#33251F]">GEMINI_API_KEY</code> trong <code className="px-1 rounded bg-[#F5E6D8] dark:bg-[#33251F]">.env.local</code>.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveKey} className="space-y-3">
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIzaSy... (dán Gemini API Key của bạn vào đây)"
                className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] pl-3.5 pr-11 py-2.5 text-sm font-mono font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label="Hiện hoặc ẩn API key"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#765442] dark:text-[#D4B8A6]"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-extrabold text-[#9C5A32] dark:text-[#F5C358] hover:underline"
              >
                Lấy Gemini API Key miễn phí tại Google AI Studio →
              </a>
              <button type="submit" className="btn-3d btn-3d-gold px-4 py-2 text-xs sm:text-sm">
                <Save className="w-4 h-4" />
                <span>Lưu Key cục bộ</span>
              </button>
            </div>

            {savedMsg && (
              <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                ✓ Đã lưu Gemini API Key vào localStorage an toàn trên máy của bạn!
              </p>
            )}
          </form>
        </div>

        <div className="lg:col-span-5 thamie-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F28BA8]" />
            <h3 className="text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Luật Két Sắt & Hiệu năng iPhone
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onChangeUnlockStrategy("ALL_OR_NOTHING")}
              className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                unlockStrategy === "ALL_OR_NOTHING"
                  ? "bg-[#FFF1DA] dark:bg-[#3A281E] border-[#C97D4D]"
                  : "bg-[#FFFBF7] dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B]"
              }`}
            >
              <p className="text-xs sm:text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                🔒 ALL_OR_NOTHING (Đủ 100% mới mở)
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeUnlockStrategy("TIME_BANK")}
              className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                unlockStrategy === "TIME_BANK"
                  ? "bg-[#FFF1DA] dark:bg-[#3A281E] border-[#C97D4D]"
                  : "bg-[#FFFBF7] dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B]"
              }`}
            >
              <p className="text-xs sm:text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                ⏱️ TIME_BANK (Ngân hàng Thời gian)
              </p>
            </button>
          </div>

          <div className="pt-2 border-t border-[#EBD5C3] dark:border-[#4A352B] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                Hiệu ứng cánh hoa & bướm nền
              </p>
              <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                Tắt để chạy siêu mượt trên iPhone.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleEffects}
              className={`btn-3d px-3.5 py-1.5 text-xs ${
                effectsEnabled ? "btn-3d-pink" : "btn-3d-soft"
              }`}
            >
              {effectsEnabled ? "Đang Bật" : "Đang Tắt"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
