"use client";

import React from "react";
import Image from "next/image";

interface AuthSplitLayoutProps {
  children: React.ReactNode;
}

export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-white select-none">
      <div className="relative hidden lg:flex flex-col justify-between p-12 xl:p-16 bg-gradient-to-br from-[#181818] via-[#121212] to-[#0B0B0B] text-white overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 w-96 h-96 rounded-full bg-amber-200/5 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <Image
            src="/cg-logo.webp"
            alt="Crunchy Green"
            width={36}
            height={36}
            className="w-9 h-9 rounded-full object-contain bg-white/95 p-0.5"
          />
          <span className="text-sm font-semibold tracking-wider uppercase text-neutral-300">
            Crunchy Green
          </span>
        </div>

        <div className="relative z-10 my-auto">
          <p className="text-xs font-medium uppercase tracking-[0.35em] text-neutral-400 mb-3">
            Point of Sale &amp; Operations
          </p>
          <h2 className="text-4xl xl:text-5xl font-light tracking-[0.22em] leading-tight text-white uppercase">
            CRUNCHY
            <br />
            <span className="font-semibold tracking-[0.18em] text-neutral-200">
              GREEN
            </span>
          </h2>
          <p className="mt-3 font-serif italic text-2xl text-amber-200/80">
            system
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-neutral-500">
          <span>&copy; 2026 Crunchy Green</span>
          <span>Multi-Branch Management</span>
        </div>
      </div>

      <div className="flex flex-col justify-center min-h-screen bg-white text-slate-900 px-6 py-12 sm:px-12 lg:px-20 xl:px-28">
        <div className="flex items-center justify-center gap-2.5 mb-8 lg:hidden">
          <Image
            src="/cg-logo.webp"
            alt="Crunchy Green"
            width={32}
            height={32}
            className="w-8 h-8 rounded-full object-contain"
          />
          <span className="text-sm font-bold tracking-wide text-slate-900">
            Crunchy Green
          </span>
        </div>

        <div className="w-full max-w-sm mx-auto">{children}</div>
      </div>
    </div>
  );
}
