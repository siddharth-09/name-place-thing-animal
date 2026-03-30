import type { Metadata } from "next";
import { Bricolage_Grotesque, Kalam, Space_Grotesk } from "next/font/google";
import "./globals.css";

const bodyFont = Bricolage_Grotesque({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const monoFont = Space_Grotesk({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const handwritingFont = Kalam({
  variable: "--font-handwriting",
  weight: ["400", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Name Place Thing Animal",
  description: "Play Name Place Thing Animal with your friends in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${monoFont.variable} ${handwritingFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
