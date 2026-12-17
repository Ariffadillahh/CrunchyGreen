"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

const DEFAULT_MOBILE_VH = 75;
const EXPANDED_MOBILE_VH = 94;
const ANIMATION_DURATION = 220;

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const [sheetHeightVh, setSheetHeightVh] = useState<number>(DEFAULT_MOBILE_VH);
  const [dragTranslateY, setDragTranslateY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragStartYRef = useRef<number>(0);
  const dragStartHeightVhRef = useRef<number>(DEFAULT_MOBILE_VH);
  const currentTranslateYRef = useRef<number>(0);
  const currentHeightVhRef = useRef<number>(DEFAULT_MOBILE_VH);

  // Sync render state saat prop isOpen berubah tanpa memanggil setState di dalam useEffect
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setShouldRender(true);
      setSheetHeightVh(DEFAULT_MOBILE_VH);
      setDragTranslateY(0);
    }
  }

  useEffect(() => {
    let rafId1: number;
    let rafId2: number;
    let timerId: number;

    if (isOpen) {
      currentHeightVhRef.current = DEFAULT_MOBILE_VH;
      currentTranslateYRef.current = 0;

      // Double rAF agar browser merender posisi awal (translate-y-full di mobile)
      // sebelum transisi slide-up dimulai
      rafId1 = requestAnimationFrame(() => {
        rafId2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      timerId = window.setTimeout(() => {
        setIsVisible(false);
        setShouldRender(false);
      }, ANIMATION_DURATION);
    }

    return () => {
      cancelAnimationFrame(rafId1);
      cancelAnimationFrame(rafId2);
      window.clearTimeout(timerId);
    };
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setIsDragging(false);
    setDragTranslateY(0);
    currentTranslateYRef.current = 0;
    setIsVisible(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    if (shouldRender) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [shouldRender, handleClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined" && window.innerWidth >= 640) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartYRef.current = e.clientY;
    dragStartHeightVhRef.current = currentHeightVhRef.current;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;

    const deltaY = e.clientY - dragStartYRef.current;
    const deltaVh = (-deltaY / window.innerHeight) * 100;
    const rawNewVh = dragStartHeightVhRef.current + deltaVh;

    if (rawNewVh >= DEFAULT_MOBILE_VH) {
      const clampedVh = Math.min(EXPANDED_MOBILE_VH, rawNewVh);
      setSheetHeightVh(clampedVh);
      currentHeightVhRef.current = clampedVh;
      setDragTranslateY(0);
      currentTranslateYRef.current = 0;
    } else {
      setSheetHeightVh(DEFAULT_MOBILE_VH);
      currentHeightVhRef.current = DEFAULT_MOBILE_VH;
      const translateDown = Math.max(0, deltaY);
      setDragTranslateY(translateDown);
      currentTranslateYRef.current = translateDown;
    }
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    if (currentTranslateYRef.current > 110) {
      handleClose();
      return;
    }

    setDragTranslateY(0);
    currentTranslateYRef.current = 0;

    const snappedVh =
      currentHeightVhRef.current >= 84 ? EXPANDED_MOBILE_VH : DEFAULT_MOBILE_VH;
    setSheetHeightVh(snappedVh);
    currentHeightVhRef.current = snappedVh;
  };

  if (!shouldRender) return null;

  const isShown = isOpen && isVisible;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs transition-opacity duration-200 ease-out ${
        isShown ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="fixed inset-0" onClick={handleClose} />

      <div
        style={
          {
            "--sheet-h": `${sheetHeightVh}dvh`,
            ...(isDragging && dragTranslateY > 0
              ? { transform: `translateY(${dragTranslateY}px)` }
              : {}),
          } as React.CSSProperties
        }
        className={`relative z-10 flex flex-col w-full sm:max-w-md max-h-[var(--sheet-h)] sm:max-h-[90vh] bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border-t sm:border border-slate-200/80 overflow-hidden will-change-transform ${
          isDragging
            ? ""
            : "transition-[transform,opacity,max-height] duration-200 ease-out"
        } ${
          isShown
            ? "translate-y-0 opacity-100 sm:scale-100"
            : "translate-y-full sm:translate-y-3 opacity-0 sm:scale-95"
        }`}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="px-6 pt-3 sm:pt-5 shrink-0 bg-white touch-none select-none cursor-grab active:cursor-grabbing sm:cursor-default"
        >
          <div
            onClick={() => {
              const next =
                sheetHeightVh >= 84 ? DEFAULT_MOBILE_VH : EXPANDED_MOBILE_VH;
              setSheetHeightVh(next);
              currentHeightVhRef.current = next;
            }}
            className="w-12 h-1.5 bg-slate-300 hover:bg-slate-400 rounded-full mx-auto mb-4 sm:hidden transition-colors"
            title="Geser ke atas untuk layar penuh, atau ke bawah untuk menutup"
          />

          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Tutup Modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pt-4 pb-7 sm:pb-6 custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};
