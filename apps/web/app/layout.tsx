import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import QueryProvider from "@/app/providers/QueryProvider";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Crunchy Green",
  description: "Multi-Branch POS & Operations System",
  icons: {
    icon: "/cg-logo.webp",
    shortcut: "/cg-logo.webp",
    apple: "/cg-logo.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body
        className={`${inter.className} bg-[#F8FAFC] text-neutral-900 antialiased`}
      >
        <QueryProvider>
          {children}
          <Toaster
            position="top-right"
            gutter={10}
            containerStyle={{
              top: 24,
              right: 24,
            }}
            toastOptions={{
              duration: 3500,
              style: {
                background: "#ffffff",
                color: "#171717",
                border: "1px solid #e2e8f0",
                padding: "12px 16px",
                borderRadius: "14px",
                fontSize: "13px",
                fontWeight: 500,
                boxShadow:
                  "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 4px 10px -2px rgba(0, 0, 0, 0.04)",
                maxWidth: "380px",
              },
              success: {
                iconTheme: {
                  primary: "#222222",
                  secondary: "#ffffff",
                },
                style: {
                  borderLeft: "4px solid #222222",
                },
              },
              error: {
                iconTheme: {
                  primary: "#e11d48",
                  secondary: "#ffffff",
                },
                style: {
                  borderLeft: "4px solid #e11d48",
                },
              },
              loading: {
                iconTheme: {
                  primary: "#222222",
                  secondary: "#e2e8f0",
                },
              },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}
