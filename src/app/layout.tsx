import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mi Biblioteca - Catálogo Personal de Libros",
  description: "Organiza y cataloga tu colección de libros. Inventario completo con búsqueda, categorías e identificación por IA.",
  keywords: ["biblioteca", "libros", "catálogo", "inventario", "lectura"],
  authors: [{ name: "Mi Biblioteca" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "Mi Biblioteca - Catálogo Personal de Libros",
    description: "Organiza y cataloga tu colección de libros con IA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mi Biblioteca",
    description: "Organiza y cataloga tu colección de libros con IA",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
