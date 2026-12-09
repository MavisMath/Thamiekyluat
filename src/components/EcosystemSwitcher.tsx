"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ExternalLink, Grid2x2, Sparkles } from "lucide-react";
import { ECOSYSTEM_APPS } from "@/lib/ecosystem";

export function EcosystemSwitcher() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Mở menu Hệ sinh thái Thamie Mavis"
        className="btn-3d btn-3d-soft px-3 py-2 text-xs sm:text-sm"
      >
        <Grid2x2 className="w-4 h-4 text-[#9C5A32] dark:text-[#F5C358]" />
        <span className="hidden md:inline font-bold">Hệ sinh thái</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-2xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFFFF] dark:bg-[#281D18] shadow-2xl p-2.5 z-50">
          <div className="px-2.5 py-2 mb-1.5 rounded-xl bg-[#FFF4E8] dark:bg-[#33251F] flex items-center justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#9C5A32] dark:text-[#F5C358] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Thamie Mavis Ecosystem
              </p>
              <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                Chuyển nhanh giữa các ứng dụng cùng hệ sinh thái
              </p>
            </div>
          </div>

          <div className="space-y-1 max-h-[65vh] overflow-y-auto pr-0.5">
            {ECOSYSTEM_APPS.map((app) =>
              app.isCurrent ? (
                <div
                  key={app.id}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-[#FFF1DA] to-[#FDE8EE] dark:from-[#3D2C20] dark:to-[#3E242E] border-2 border-[#EAB038]"
                >
                  <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#281D18] flex items-center justify-center text-lg shadow-sm shrink-0">
                    {app.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[#3A2418] dark:text-[#FDF5EC] truncate">
                        {app.name}
                      </span>
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#9C5A32] text-white dark:bg-[#F5C358] dark:text-[#2B180E]">
                        Đang ở đây
                      </span>
                    </div>
                    <p className="text-xs text-[#765442] dark:text-[#D4B8A6] truncate">
                      {app.subtitle}
                    </p>
                  </div>
                </div>
              ) : (
                <a
                  key={app.id}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#FFF5EA] dark:hover:bg-[#35261F] transition-colors border border-transparent hover:border-[#EBD5C3] dark:hover:border-[#4A352B]"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FFF6EC] dark:bg-[#33251F] border border-[#EBD5C3] dark:border-[#4A352B] flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
                    {app.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-sm text-[#3A2418] dark:text-[#FDF5EC] truncate">
                        {app.name}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#9C5A32] dark:text-[#F5C358] opacity-60 group-hover:opacity-100 shrink-0" />
                    </div>
                    <p className="text-xs text-[#765442] dark:text-[#D4B8A6] truncate">
                      {app.subtitle}
                    </p>
                  </div>
                </a>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function EcosystemFooter() {
  return (
    <footer className="mt-10 border-t-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFF4E8]/80 dark:bg-[#221814]/90 backdrop-blur-sm pb-24 md:pb-8 pt-6">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
              🦋 Hệ sinh thái Thamie Mavis (Thamie Mavis Ecosystem)
            </p>
            <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6]">
              Thamie Kỷ Luật — Mảnh ghép thực thi & cam kết hành động • Làm thật, Mở thưởng thật
            </p>
          </div>
          <a
            href="https://mavisportfolio252.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#9C5A32] dark:text-[#F5C358] hover:underline"
          >
            Xem Portfolio đầy đủ
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-wrap gap-2">
          {ECOSYSTEM_APPS.map((app) =>
            app.isCurrent ? (
              <span
                key={app.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#FDE293] text-[#3A2418] border border-[#D49B26]"
              >
                <span>{app.emoji}</span>
                <span>{app.name}</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#9C5A32] text-white">
                  Đang ở đây
                </span>
              </span>
            ) : (
              <a
                key={app.id}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#2D211B] text-[#3A2418] dark:text-[#FDF5EC] border border-[#EBD5C3] dark:border-[#4A352B] hover:border-[#C97D4D] transition-colors"
              >
                <span>{app.emoji}</span>
                <span>{app.name}</span>
                <ExternalLink className="w-3 h-3 opacity-60" />
              </a>
            )
          )}
        </div>
      </div>
    </footer>
  );
}
