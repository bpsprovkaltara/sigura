"use client";

import { AnimatePresence, LazyMotion, MotionConfig, type Transition, type Variants } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Fitur animasi Motion diunduh terpisah, setelah halaman tampil. */
const loadFeatures = () => import("./motion-features").then((module) => module.default);

/** Sama dengan `--motion-ease-out` di bps-tokens.css: cepat di awal, mendarat pelan, tanpa pantulan. */
export const EASE = [0.16, 1, 0.3, 1] as const;
const settle: Transition = { duration: 0.9, ease: EASE };

/**
 * Akar gerak halaman depan. `reducedMotion="user"` mematikan gerak pindah (transform) bagi pengunjung
 * yang meminta gerak dikurangi; konten tetap muncul dengan pudar saja.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={settle}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/** Naik pelan sambil memudar masuk. */
export const rise: Variants = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0 } };
/** Seperti `rise`, dengan jarak lebih pendek untuk butir daftar. */
export const nudge: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};
/** Hanya memudar. */
export const fade: Variants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.6, ease: EASE } } };
/** Garis yang ditarik dari kiri ke kanan. */
export const draw: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 0.9, ease: EASE } },
};
/** Menjalankan anak-anaknya bergiliran. */
export const group = (stagger = 0.1, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
});
/** Dijalankan sekali ketika bagiannya mulai terlihat. */
export const inView = (amount = 0.3) => ({ initial: "hidden", whileInView: "show", viewport: { once: true, amount } }) as const;

/**
 * Isi yang berganti memudar keluar ke atas, isi barunya naik masuk di tempat yang sama.
 * `id` menandai isi mana yang tampil; ganti `id` untuk memulai pergantian.
 */
export function Swap({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn("grid", className)}>
      <AnimatePresence initial={false}>
        <m.span
          key={id}
          className="[grid-area:1/1]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.2, ease: "easeIn" } }}
        >
          {children}
        </m.span>
      </AnimatePresence>
    </span>
  );
}
