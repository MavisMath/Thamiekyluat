"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Grip, Sparkles } from "lucide-react";
import { ECOSYSTEM_APPS } from "@/lib/ecosystem";

/**
 * Nút 9 chấm (3x3) tối giản đặt cạnh Logo bên trái Header,
 * mở menu chuyển nhanh giữa các ứng dụng trong Hệ sinh thái Thamie Mavis.
 */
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
        aria-label="Hệ sinh thái Thamie Mavis"
        title="Hệ sinh thái Thamie Mavis"
        className="w-9 h-9 rounded-xl btn-3d-soft flex items-center justify-center text-[#5C4435] dark:text-[#F6F4EF] cursor-pointer"
      >
        <Grip className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute left-0 mt-2.5 w-76 sm:w-84 rounded-2xl bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl border border-white/80 dark:border-[#F5EFE6]/15 shadow-2xl p-2.5 z-50 text-[#3E2723] dark:text-[#F5EFE6]">
          <div className="px-2.5 py-1.5 mb-1.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#D99B26]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#D5DCE8]">
              Thamie Mavis Ecosystem
            </span>
          </div>

          <div className="space-y-1 max-h-[65vh] overflow-y-auto">
            {ECOSYSTEM_APPS.map((app) =>
              app.isCurrent ? (
                <div
                  key={app.id}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-amber-100/75 dark:bg-amber-400/15 border border-amber-300/80 dark:border-amber-400/35"
                >
                  <span className="w-8 h-8 rounded-lg bg-white/90 dark:bg-white/10 flex items-center justify-center text-base shrink-0">
                    {app.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-xs sm:text-sm text-[#2D241E] dark:text-[#F6F4EF] truncate">
                        {app.name}
                      </span>
                      <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#985A35] text-white">
                        Đang ở đây
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <a
                  key={app.id}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/75 dark:hover:bg-white/10 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-white/70 dark:bg-white/10 flex items-center justify-center text-base shrink-0">
                    {app.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs sm:text-sm text-[#2D241E] dark:text-[#F6F4EF] truncate">
                        {app.name}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-50 group-hover:opacity-100 shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#665448] dark:text-[#C8CEDB] truncate">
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
    <footer className="mt-10 pb-24 md:pb-6 pt-4">
      <div className="max-w-4xl mx-auto px-4 text-center space-y-2.5">
        <div className="flex flex-wrap justify-center gap-1.5">
          {ECOSYSTEM_APPS.map((app) =>
            app.isCurrent ? (
              <span
                key={app.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold glass-strong text-[#2D241E] dark:text-[#F6F4EF]"
              >
                <span>{app.emoji}</span>
                <span>{app.name}</span>
              </span>
            ) : (
              <a
                key={app.id}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/55 dark:bg-white/10 text-[#3D3128] dark:text-[#E5E9F2] hover:bg-white/80 dark:hover:bg-white/20 transition-colors backdrop-blur-sm"
              >
                <span>{app.emoji}</span>
                <span>{app.name}</span>
              </a>
            )
          )}
        </div>
        <p className="text-[11px] font-semibold text-[#4B3F36] dark:text-[#D5DCE8]/85">
          Thamie Kỷ Luật • by Thamie Mavis Ecosystem
        </p>
      </div>
    </footer>
  );
}
