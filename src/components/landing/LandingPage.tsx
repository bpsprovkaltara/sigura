"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Check, Send, WifiOff, X } from "lucide-react";
import { useReducedMotion, useScroll, useTransform, type Variants } from "motion/react";
import * as m from "motion/react-m";
import { SiguraMark } from "@/components/layout/SiguraMark";
import { StatusLabel } from "@/components/StatusLabel";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/status-badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { LandingStep, SampleStatus } from "./landing-data";
import { draw, EASE, fade, group, inView, MotionRoot, nudge, rise, Swap } from "./motion";

const LandingMap = dynamic(() => import("./LandingMap"), { ssr: false });
const LandingPicture = dynamic(() => import("./LandingPicture"), { ssr: false });

/** Indeks = titik pertama di kaltara.json; isian pertama adalah yang diikuti dari lapangan. */
const QUEUE = ["Usaha Contoh 1", "Usaha Contoh 2", "Usaha Contoh 3"];

const TITLE = ["Dari", "satu", "titik", "menjadi", "peta"];

const ROLES = [
  ["Admin", "Menyusun kegiatan dan formulir, membagi wilayah tugas, dan meninjau isian yang masuk."],
  ["Enumerator", "Mengisi formulir di wilayah tugasnya dari ponsel, termasuk saat tidak ada sinyal."],
  ["Supervisor", "Membaca peta tematik dan mengelola data indikator per wilayah."],
  ["Responden", "Mengisi formulir publik lewat tautan, tanpa membuat akun."],
];

const card: Variants = {
  hidden: { opacity: 0, y: 48 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE, staggerChildren: 0.08, delayChildren: 0.2 } },
};

function Chapter({ id, title, text, children }: { id: string; title: string; text: string; children: ReactNode }) {
  return (
    <section id={id} data-step className="flex min-h-[150dvh] scroll-mt-[-25dvh] px-4 sm:px-8 lg:px-16">
      <div className="pointer-events-auto sticky bottom-12 w-full self-end lg:static lg:w-[26rem] lg:self-center">
        {/* Kartu naik saat bagiannya terlihat, lalu isinya menyusul bergiliran. */}
        <m.div {...inView(0.4)} variants={card}>
          <Card variant="surface">
            <CardContent className="space-y-4 p-5 sm:p-8">
              <m.h2 variants={nudge} className="mb-3 font-display text-2xl font-bold text-balance sm:text-3xl">
                {title}
              </m.h2>
              <m.p variants={nudge} className="text-muted-foreground">
                {text}
              </m.p>
              <m.div variants={nudge}>{children}</m.div>
            </CardContent>
          </Card>
        </m.div>
      </div>
    </section>
  );
}

/** Tanpa WebGL (akselerasi grafis mati) petanya digambar sebagai SVG. */
const hasWebGL = () => Boolean(document.createElement("canvas").getContext("webgl2"));

export function LandingPage() {
  const stage = useRef<HTMLDivElement>(null);
  const [Backdrop, setBackdrop] = useState<typeof LandingMap | null>(null);
  const [step, setStep] = useState<LandingStep>(0);
  const [online, setOnline] = useState(false);
  const [sent, setSent] = useState(false);
  const [decisions, setDecisions] = useState<Record<number, SampleStatus>>({});
  const decide = (index: number, status: SampleStatus) =>
    // Tombol yang sedang memudar keluar masih bisa tersentuh; keputusan pertama yang berlaku.
    setDecisions((all) => (all[index] ? all : { ...all, [index]: status }));

  // Teks pembuka memudar dan sedikit naik saat digulir, memberi tempat pada peta.
  // Halaman depan bergulir di <main> milik AppFrame, bukan di window. Diisi sebelum useScroll memasang pengamatnya.
  const hero = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    scroller.current = hero.current?.closest("main") ?? null;
  }, []);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ container: scroller, target: hero, offset: ["start start", "end start"] });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const heroY = useTransform(scrollYProgress, [0, 1], [0, -80]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hanya diketahui di browser
    setBackdrop(() => (hasWebGL() ? LandingMap : LandingPicture));
    const sections = [...stage.current!.querySelectorAll("[data-step]")];
    const observer = new IntersectionObserver(
      (entries) => {
        const active = entries.find((entry) => entry.isIntersecting);
        if (active) setStep(sections.indexOf(active.target) as LandingStep);
      },
      { rootMargin: "-55% 0px -45% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <MotionRoot>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background px-4 sm:px-8 lg:px-16">
        <m.span initial="hidden" animate="show" variants={fade} className="flex items-center gap-2.5 font-display text-lg font-bold">
          <SiguraMark className="size-9" />
          SIGURA
        </m.span>
        <Link href="/login" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
          Masuk
        </Link>
      </header>

      <div ref={stage} className="relative">
        {/* opacity-99: tanpa ini Chromium headless mengosongkan kanvas saat sebagian tergulir. */}
        <div className="sticky top-16 h-[calc(100dvh-4rem)] overflow-hidden bg-muted opacity-99">
          {Backdrop && <Backdrop step={step} decisions={decisions} />}
          <m.span
            initial="hidden"
            animate="show"
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { delay: 0.9, duration: 0.6 } } }}
            className="absolute top-4 right-4 border border-foreground bg-card px-2 py-1 text-xs"
          >
            Data contoh
          </m.span>
        </div>

        <div className="pointer-events-none relative -mt-[calc(100dvh-4rem)]">
          <section
            ref={hero}
            data-step
            className="flex h-[calc(100dvh-4rem)] flex-col px-4 pt-14 sm:px-8 lg:justify-center lg:px-16 lg:pt-0"
          >
            <m.div
              initial="hidden"
              animate="show"
              variants={group(0.14, 0.15)}
              style={{ opacity: heroOpacity, y: still ? 0 : heroY }}
            >
              <m.h1
                variants={group(0.07)}
                className="mb-0 max-w-[11ch] font-display text-[clamp(2.5rem,5.6vw,5.25rem)] leading-[1.02] font-bold tracking-tight text-balance"
              >
                {/* Judul naik per kata; spasinya tetap teks biasa, jadi baris dan nama judul tidak berubah. */}
                {TITLE.map((word, index) => (
                  <Fragment key={word}>
                    {index > 0 && " "}
                    <m.span variants={rise} className="inline-block">
                      {word}
                    </m.span>
                  </Fragment>
                ))}
              </m.h1>
              <m.p variants={rise} className="mt-5 max-w-[42ch] sm:text-lg">
                SIGURA mengumpulkan, memeriksa, dan menyajikan data spasial Kalimantan Utara.
              </m.p>
              <m.div variants={rise} className="pointer-events-auto mt-7 flex flex-wrap gap-2 sm:gap-3">
                <Link href="/login" className={buttonVariants({ size: "lg" })}>
                  Masuk Aplikasi
                </Link>
                <a href="#lapangan" className={cn(buttonVariants({ variant: "tertiary", size: "lg" }))}>
                  Ikuti satu isian
                  <ArrowDown />
                </a>
              </m.div>
            </m.div>
          </section>

          <Chapter
            id="lapangan"
            title="Diisi di tempatnya"
            text="Petugas mengisi formulir dari ponsel, lengkap dengan koordinat. Saat sinyal hilang, isian tetap tersimpan di perangkat dan dikirim setelah jaringan kembali."
          >
            <div className="space-y-4 border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium">{QUEUE[0]}</div>
                  <div className="font-mono text-xs text-muted-foreground">3,3192 LU 117,6015 BT</div>
                </div>
                <Swap id={sent ? "terkirim" : "perangkat"} className="justify-items-end">
                  <StatusBadge variant={sent ? "approved" : "pending"}>{sent ? "Terkirim" : "Di perangkat"}</StatusBadge>
                </Swap>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3">
                <Label htmlFor="sinyal" className="flex min-h-11 items-center gap-3">
                  <Switch id="sinyal" checked={online} onCheckedChange={setOnline} disabled={sent} />
                  Ada sinyal
                </Label>
                <Button className="h-11" disabled={!online || sent} onClick={() => setSent(true)}>
                  <Swap id={online ? "kirim" : "luring"}>{online ? <Send /> : <WifiOff />}</Swap>
                  Kirim
                </Button>
              </div>
            </div>
          </Chapter>

          <Chapter
            id="pemeriksaan"
            title="Diperiksa sebelum dipakai"
            text="Setiap isian dicocokkan dengan versi formulirnya, lalu ditinjau. Setiap perubahan status tercatat. Coba putuskan tiga isian ini dan lihat titiknya di peta."
          >
            <ul className="m-0 list-none divide-y border p-0">
              {QUEUE.map((name, index) => (
                <li key={name} className="m-0 flex min-h-16 items-center justify-between gap-3 px-4 py-2">
                  <span className="font-medium">{name}</span>
                  <Swap id={decisions[index] ?? "menunggu"} className="justify-items-end">
                    {decisions[index] ? (
                      <StatusLabel kind="submission" status={decisions[index]} />
                    ) : (
                      <span className="flex gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-11"
                          aria-label={`Tolak ${name}`}
                          onClick={() => decide(index, "REJECTED")}
                        >
                          <X />
                        </Button>
                        <Button
                          size="icon"
                          className="size-11"
                          aria-label={`Setujui ${name}`}
                          onClick={() => decide(index, "APPROVED")}
                        >
                          <Check />
                        </Button>
                      </span>
                    )}
                  </Swap>
                </li>
              ))}
            </ul>
          </Chapter>

          <Chapter
            id="peta"
            title="Dibaca sebagai peta"
            text="Hasilnya dapat diunduh sebagai CSV atau GeoJSON. Indikator per wilayah tampil di peta tematik, dari kabupaten/kota hingga wilayah di bawahnya."
          >
            <p className="border p-4 text-sm">
              <Swap id={decisions[0] === "APPROVED" ? "tarakan" : "umum"}>
                Tinggi dan warna menunjukkan jumlah isian contoh yang disetujui
                {decisions[0] === "APPROVED" ? ", termasuk yang baru saja Anda setujui di Kota Tarakan." : " di tiap kabupaten/kota."}
              </Swap>
            </p>
          </Chapter>
        </div>
      </div>

      <section className="relative border-t bg-background px-4 py-20 sm:px-8 lg:px-16 lg:py-32">
        <m.h2 {...inView(0.6)} variants={rise} className="mb-0 max-w-[18ch] font-display text-3xl font-bold text-balance sm:text-5xl">
          Satu aplikasi, empat cara bekerja
        </m.h2>
        {/* Setiap peran masuk bergiliran; garis di bawahnya ditarik dari kiri. */}
        <m.dl {...inView(0.2)} variants={group(0.12)} className="relative mt-12">
          <m.span aria-hidden variants={draw} className="absolute inset-x-0 top-0 h-px origin-left bg-border" />
          {ROLES.map(([role, work]) => (
            <m.div
              key={role}
              variants={nudge}
              className="relative grid gap-2 py-6 lg:grid-cols-[2fr_3fr] lg:items-baseline lg:py-8"
            >
              <dt className="font-display text-xl font-bold sm:text-3xl">{role}</dt>
              <dd className="m-0 max-w-[60ch] text-muted-foreground sm:text-lg">{work}</dd>
              <m.span aria-hidden variants={draw} className="absolute inset-x-0 bottom-0 h-px origin-left bg-border" />
            </m.div>
          ))}
        </m.dl>
      </section>

      <footer className="relative bg-sidebar px-4 pt-20 pb-8 text-sidebar-foreground sm:px-8 lg:px-16 lg:pt-32">
        <m.div
          {...inView(0.5)}
          variants={group(0.15)}
          className="flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <m.h2
            variants={rise}
            className="mb-0 max-w-[14ch] font-display text-4xl leading-none font-bold text-balance text-sidebar-foreground sm:text-6xl"
          >
            Titik berikutnya menunggu dicatat
          </m.h2>
          <m.div variants={rise}>
            <Link
              href="/login"
              className={cn(buttonVariants({ size: "lg" }), "bg-sidebar-active text-sidebar hover:bg-sidebar-active/90")}
            >
              Masuk Aplikasi
            </Link>
          </m.div>
        </m.div>
        <p className="mt-20 border-t border-sidebar-border pt-6 text-sm text-sidebar-muted">
          &copy; 2026 Badan Pusat Statistik Provinsi Kalimantan Utara
        </p>
      </footer>
    </MotionRoot>
  );
}
