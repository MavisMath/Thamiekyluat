export interface EcosystemApp {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  emoji: string;
  isCurrent?: boolean;
  accent: string;
}

export const ECOSYSTEM_APPS: EcosystemApp[] = [
  {
    id: "thamie-ky-luat",
    name: "Thamie Kỷ Luật",
    subtitle: "Két sắt Kỷ luật & Người Kiểm Duyệt AI",
    url: "#",
    emoji: "🛡️",
    isCurrent: true,
    accent: "from-amber-400 to-rose-400",
  },
  {
    id: "mavis-life-coach",
    name: "Mavis Life Coach",
    subtitle: "Mục tiêu & Quản lý cuộc sống",
    url: "https://mavisagentquanlycuocsong-252.streamlit.app",
    emoji: "🧭",
    accent: "from-amber-500 to-orange-400",
  },
  {
    id: "thamie-study",
    name: "Thamie Study",
    subtitle: "Học ngoại ngữ & Nghiên cứu",
    url: "https://mavisstudy.vercel.app",
    emoji: "📚",
    accent: "from-pink-400 to-rose-400",
  },
  {
    id: "mathboard",
    name: "MathBoard",
    subtitle: "Bảng trắng Toán AI",
    url: "https://mavischamhoc.onrender.com",
    emoji: "📐",
    accent: "from-sky-400 to-indigo-400",
  },
  {
    id: "toan-9",
    name: "Toán 9",
    subtitle: "Ôn luyện & Chinh phục Toán 9",
    url: "https://toan9-1.onrender.com",
    emoji: "✏️",
    accent: "from-emerald-400 to-teal-400",
  },
  {
    id: "chuc-ban-ngu-ngon",
    name: "Chúc Bạn Ngủ Ngon",
    subtitle: "Thư giãn & Chăm sóc giấc ngủ",
    url: "https://chucbanngungon-2.onrender.com",
    emoji: "🌙",
    accent: "from-violet-400 to-purple-400",
  },
  {
    id: "portfolio",
    name: "Thamie Mavis Portfolio",
    subtitle: "Trang chủ Hệ sinh thái Thamie Mavis",
    url: "https://mavisportfolio252.vercel.app",
    emoji: "🦋",
    accent: "from-yellow-400 to-amber-500",
  },
];
