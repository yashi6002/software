import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PSD レイヤー別カラーコード抽出ツール",
  description: "CLIP STUDIO PAINT等のPSDから各レイヤーの主要カラー（HEX）をブラウザ上で自動抽出",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="min-h-screen antialiased bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
