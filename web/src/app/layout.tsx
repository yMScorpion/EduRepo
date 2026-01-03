import type { Metadata } from "next";
import { Inter, Roboto_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistSans = Inter({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Roboto_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EduRepo",
  description: "Repositório acadêmico colaborativo",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <header className="border-b">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link href="/" className="font-bold text-lg">EduRepo</Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/explore" className="hover:underline">Explorar</Link>
              <Link href="/search" className="hover:underline">Busca</Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
