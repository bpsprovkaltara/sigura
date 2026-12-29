/**
 * SEMENTARA: ukur beban halaman depan (`/`) untuk membandingkan sebelum dan
 * sesudah gerak Motion. Bukan uji regresi; hasilnya dicetak ke log sebagai
 * baris `PERF_RESULT {json}` dan tidak menggagalkan CI.
 *
 * Tiap skenario dijalankan 3 kali pada halaman baru, lalu diambil median:
 * - muat: 5 detik pertama (gerak masuk + kamera peta), tugas panjang dan metrik CDP.
 * - gulir: roda tetikus dari atas sampai penutup dengan laju tetap; jeda bingkai dari rAF.
 * - diam: animasi yang masih berjalan dan elemen ber-`will-change` setelah 3 detik.
 */
import { test, type CDPSession, type Page } from "@playwright/test";

type Metrics = Record<string, number>;

const RUNS = 3;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value: number) => Math.round(value * 10) / 10;

async function cdpMetrics(cdp: CDPSession): Promise<Metrics> {
    const { metrics } = await cdp.send("Performance.getMetrics");
    return Object.fromEntries(metrics.map((metric) => [metric.name, metric.value]));
}

function delta(after: Metrics, before: Metrics) {
    return {
        taskMs: (after.TaskDuration - before.TaskDuration) * 1000,
        scriptMs: (after.ScriptDuration - before.ScriptDuration) * 1000,
        layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000,
        styleMs: (after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000,
        layouts: after.LayoutCount - before.LayoutCount,
        styles: after.RecalcStyleCount - before.RecalcStyleCount,
    };
}

/** Pencatat dipasang sebelum skrip halaman: tugas panjang, jeda bingkai, dan ukuran skrip. */
async function instrument(page: Page) {
    await page.addInitScript(() => {
        const w = window as unknown as { __perf: { long: number[]; frames: number[]; recording: boolean } };
        w.__perf = { long: [], frames: [], recording: false };
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) w.__perf.long.push(entry.duration);
        }).observe({ type: "longtask", buffered: true });
        let last = 0;
        const tick = (now: number) => {
            if (w.__perf.recording && last) w.__perf.frames.push(now - last);
            last = now;
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });
}

const perf = (page: Page) =>
    page.evaluate(() => {
        const w = window as unknown as { __perf: { long: number[]; frames: number[]; recording: boolean } };
        return { long: [...w.__perf.long], frames: [...w.__perf.frames] };
    });

async function run(page: Page, cdp: CDPSession) {
    await instrument(page);
    await cdp.send("Performance.enable");
    const start = await cdpMetrics(cdp);
    await page.goto("/");
    await page.waitForTimeout(5_000);
    const loaded = await cdpMetrics(cdp);
    const loadPerf = await perf(page);
    const scripts = await page.evaluate(() =>
        performance
            .getEntriesByType("resource")
            .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === "script")
            .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).encodedBodySize, 0),
    );

    // Gulir dengan laju tetap sampai bawah, sambil mencatat jeda bingkai.
    const viewport = page.viewportSize()!;
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    await page.evaluate(() => ((window as unknown as { __perf: { recording: boolean } }).__perf.recording = true));
    const beforeScroll = await cdpMetrics(cdp);
    for (let step = 0; step < 90; step++) {
        await page.mouse.wheel(0, 80);
        await page.waitForTimeout(50);
    }
    await page.waitForTimeout(1_000);
    await page.evaluate(() => ((window as unknown as { __perf: { recording: boolean } }).__perf.recording = false));
    const afterScroll = await cdpMetrics(cdp);
    const scrollPerf = await perf(page);

    await page.waitForTimeout(3_000);
    const idle = await page.evaluate(() => ({
        running: document.getAnimations().filter((animation) => animation.playState === "running").length,
        runningWhat: document
            .getAnimations()
            .filter((animation) => animation.playState === "running")
            .map((animation) => {
                const target = (animation.effect as KeyframeEffect | null)?.target as Element | null;
                const name = (animation as CSSAnimation).animationName ?? (animation as CSSTransition).transitionProperty ?? animation.id;
                return `${animation.constructor.name}:${name}:${target?.tagName}.${String(target?.getAttribute("class")).slice(0, 60)}`;
            })
            .join(" | "),
        scrolled: document.querySelector("main")?.scrollTop ?? 0,
        willChange: [...document.querySelectorAll("*")].filter((node) => getComputedStyle(node).willChange !== "auto").length,
    }));
    const end = await cdpMetrics(cdp);

    const frames = scrollPerf.frames;
    const sorted = [...frames].sort((a, b) => a - b);
    const longLoad = loadPerf.long;
    return {
        load: {
            ...delta(loaded, start),
            longTasks: longLoad.length,
            blockingMs: longLoad.reduce((sum, d) => sum + Math.max(0, d - 50), 0),
            scriptKB: scripts / 1024,
        },
        scroll: {
            ...delta(afterScroll, beforeScroll),
            frames: frames.length,
            fps: frames.length / (frames.reduce((sum, d) => sum + d, 0) / 1000),
            p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
            jankFrames: frames.filter((d) => d > 50).length,
            longTasks: scrollPerf.long.length - longLoad.length,
        },
        idle: { ...idle, heapMB: end.JSHeapUsedSize / 1024 / 1024 },
    };
}

function summarize(results: Awaited<ReturnType<typeof run>>[]) {
    const out: Record<string, Record<string, number>> = {};
    for (const phase of ["load", "scroll", "idle"] as const) {
        out[phase] = {};
        for (const key of Object.keys(results[0][phase])) {
            const values = results.map((result) => (result[phase] as Record<string, unknown>)[key]);
            if (typeof values[0] === "number") out[phase][key] = round(median(values as number[]));
        }
    }
    return out;
}

test.use({ storageState: { cookies: [], origins: [] } });

const SCENARIOS = [
    { name: "desktop", viewport: { width: 1280, height: 720 }, cpu: 1 },
    { name: "ponsel-cpu4x", viewport: { width: 390, height: 844 }, cpu: 4 },
];

for (const scenario of SCENARIOS) {
    test(`ukur halaman depan: ${scenario.name}`, async ({ browser }) => {
        test.setTimeout(240_000);
        const results = [];
        for (let index = 0; index < RUNS; index++) {
            const context = await browser.newContext({ viewport: scenario.viewport, storageState: { cookies: [], origins: [] } });
            const page = await context.newPage();
            const cdp = await context.newCDPSession(page);
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: scenario.cpu });
            results.push(await run(page, cdp));
            await context.close();
        }
        console.log(`PERF_RESULT ${JSON.stringify({ scenario: scenario.name, ...summarize(results), runs: results })}`);
    });
}
