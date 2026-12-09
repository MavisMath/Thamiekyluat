import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Nunito } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
});

const nunito = Nunito({
  subsets: ["vietnamese", "latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "Thamie Kỷ Luật — by Thamie Mavis Ecosystem",
  description:
    "Két Sắt Kỷ Luật & Người Kiểm Duyệt Vạn Năng • Làm thật, Mở thưởng thật • Thuộc Hệ sinh thái Thamie Mavis.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FFF9F2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${nunito.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-pink-200 selection:text-amber-950">
        {children}
      </body>
    </html>
  );
}
