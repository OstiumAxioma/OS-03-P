import type { Metadata, Viewport } from "next";
import SceneTransition from "@/features/transition/SceneTransition";

import "./globals.css";

export const metadata: Metadata = {
  title: "Zhong Yun — Medical imaging & 3D graphics",
  description: "Explore Zhong Yun’s work in medical visualization, robot navigation and computational geometry."
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body><SceneTransition>{children}</SceneTransition></body>
    </html>
  );
}
