/**
 * Motion toolkit for the public site: smooth scroll, preloader, magnetic hover,
 * word reveals, scroll-driven marquee and sliding strips, page transitions.
 * Everything falls back to static content when the visitor prefers reduced motion.
 */
import Lenis from "lenis";
import {
  AnimatePresence,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
  type MotionValue,
} from "motion/react";
import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

export const EASE = [0.76, 0, 0.24, 1] as const;
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

const finePointer = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ---------------- Smooth scroll ---------------- */

export function useSmoothScroll() {
  const reduce = useReducedMotion();
  const { pathname } = useLocation();
  useEffect(() => {
    if (reduce) return;
    const lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), prevent: (node) => !!node.closest?.("[role=dialog]") });
    window.__lenis = lenis;
    let id = requestAnimationFrame(function raf(time) {
      lenis.raf(time);
      id = requestAnimationFrame(raf);
    });
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
      window.__lenis = undefined;
    };
  }, [reduce]);
  useEffect(() => {
    window.__lenis?.scrollTo(0, { immediate: true, force: true });
  }, [pathname]);
}

/** Pause smooth scrolling while a dialog is open. */
export function lockScroll(locked: boolean) {
  if (locked) window.__lenis?.stop();
  else window.__lenis?.start();
}

/* ---------------- Preloader (once per visit) ---------------- */

const WORDS = ["Bonjour", "Hello", "Knotless", "Goddess", "Fulani", "Soft locs", "Twists", "★ Ash'Styles"];

export function Preloader() {
  const reduce = useReducedMotion();
  const [show, setShow] = useState(() => !reduce && typeof sessionStorage !== "undefined" && sessionStorage.getItem("ash.intro") !== "1");
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ w: 1440, h: 900 });

  useEffect(() => {
    if (!show) return;
    setSize({ w: window.innerWidth, h: window.innerHeight });
    sessionStorage.setItem("ash.intro", "1");
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [show]);

  useEffect(() => {
    if (!show) return;
    if (index === WORDS.length - 1) {
      const t = setTimeout(() => setShow(false), 650);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setIndex((i) => i + 1), index === 0 ? 900 : 170);
    return () => clearTimeout(t);
  }, [index, show]);

  const { w, h } = size;
  const curved = `M0 0 L${w} 0 L${w} ${h} Q${w / 2} ${h + 300} 0 ${h} L0 0`;
  const flat = `M0 0 L${w} 0 L${w} ${h} Q${w / 2} ${h} 0 ${h} L0 0`;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          className="fixed inset-0 z-[200] flex items-center justify-center"
          initial={{ top: 0 }}
          exit={{ top: "-100vh", transition: { duration: 0.8, ease: EASE, delay: 0.2 } }}
          aria-hidden
        >
          <svg className="absolute top-0 left-0 h-[calc(100%+300px)] w-full">
            <motion.path fill="#17111a" initial={{ d: curved }} exit={{ d: flat, transition: { duration: 0.7, ease: EASE, delay: 0.3 } }} />
          </svg>
          <motion.p
            key={index}
            initial={{ opacity: index === 0 ? 0 : 0.75 }}
            animate={{ opacity: 1, transition: { duration: 0.8, delay: index === 0 ? 0.2 : 0 } }}
            className="relative z-10 flex items-center gap-3 font-display text-4xl text-white sm:text-6xl"
          >
            <span className="size-2.5 rounded-full bg-pink" />
            {WORDS[index]}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Page transition ---------------- */

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <motion.div key={pathname} initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE_OUT }}>
      {children}
    </motion.div>
  );
}

/* ---------------- Magnetic hover ---------------- */

export function Magnetic({ children, strength = 0.35, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const x = useSpring(0, { stiffness: 180, damping: 12, mass: 0.6 });
  const y = useSpring(0, { stiffness: 180, damping: 12, mass: 0.6 });
  const reduce = useReducedMotion();
  if (reduce) return <span className={className ?? "inline-flex"}>{children}</span>;
  return (
    <motion.span
      ref={ref}
      className={className ?? "inline-flex"}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}

/* ---------------- Text reveals ---------------- */

/** Each word slides up from behind a mask when it scrolls into view. */
export function RevealWords({ text, className, delay = 0, as: Tag = "span" }: { text: string; className?: string; delay?: number; as?: "span" | "h1" | "h2" | "p" }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const reduce = useReducedMotion();
  const words = text.split(" ");
  const Comp = motion[Tag] as typeof motion.span;
  return (
    <Comp ref={ref as never} className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.12em] align-top -mb-[0.12em]">
          <motion.span
            className="inline-block"
            initial={reduce ? false : { y: "105%" }}
            animate={inView || reduce ? { y: 0 } : { y: "105%" }}
            transition={{ duration: 0.75, ease: EASE_OUT, delay: delay + i * 0.045 }}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </motion.span>
        </span>
      ))}
    </Comp>
  );
}

/** Letters rise one by one (used for short hero lines). */
export function RevealLetters({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <span className={className} aria-label={text}>
      {text.split(" ").map((word, wi, all) => (
        <span key={wi} aria-hidden className="inline-block overflow-hidden whitespace-nowrap pb-[0.1em] align-top -mb-[0.1em]">
          {[...word].map((ch, ci) => (
            <motion.span
              key={ci}
              className="inline-block"
              initial={reduce ? false : { y: "110%", rotate: 6 }}
              animate={{ y: 0, rotate: 0 }}
              transition={{ duration: 0.8, ease: EASE_OUT, delay: delay + (wi * 6 + ci) * 0.03 }}
            >
              {ch}
            </motion.span>
          ))}
          {wi < all.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

/** Fade + rise for any block when it enters the viewport. */
export function FadeIn({ children, delay = 0, y = 32, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.8, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Children appear one after another (cards, list items). */
export function Stagger({ children, className, step = 0.08 }: { children: ReactNode; className?: string; step?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : "hidden"} whileInView="show" viewport={{ once: true, margin: "0px 0px -10% 0px" }} transition={{ staggerChildren: step }}>
      {Children.map(children, (c) =>
        isValidElement(c) ? (
          <motion.div variants={{ hidden: { opacity: 0, y: 40, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: EASE_OUT } } }}>
            {c}
          </motion.div>
        ) : (
          c
        ),
      )}
    </motion.div>
  );
}

/* ---------------- Scroll-driven marquee ---------------- */

/** Infinite marquee whose speed and direction follow the scroll. */
export function ScrollMarquee({ children, baseVelocity = -2.5, className }: { children: ReactNode; baseVelocity?: number; className?: string }) {
  const reduce = useReducedMotion();
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const factor = useTransform(velocity, [0, 1000], [0, 4], { clamp: false });
  const x = useTransform(baseX, (v) => `${wrap(-25, -50, v)}%`);
  const dir = useRef(1);
  useAnimationFrame((_, delta) => {
    if (reduce) return;
    let move = dir.current * baseVelocity * (delta / 1000);
    const f = factor.get();
    if (f < 0) dir.current = -1;
    else if (f > 0) dir.current = 1;
    move += dir.current * move * f;
    baseX.set(baseX.get() + move);
  });
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className ?? ""}`}>
      <motion.div className="flex w-max flex-nowrap" style={{ x: reduce ? "-25%" : x }}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex shrink-0 items-center" aria-hidden={i > 0}>
            {children}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/* ---------------- Sliding image strips ---------------- */

export function SlidingStrips({ top, bottom, render }: { top: string[]; bottom: string[]; render: (src: string, i: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x1 = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [0, -220]);
  const x2 = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-220, 0]);
  return (
    <div ref={ref} className="relative flex flex-col gap-4 overflow-hidden py-4">
      <Strip x={x1} items={top} render={render} />
      <Strip x={x2} items={bottom} render={render} offset />
    </div>
  );
}

function Strip({ x, items, render, offset }: { x: MotionValue<number>; items: string[]; render: (src: string, i: number) => ReactNode; offset?: boolean }) {
  return (
    <motion.div style={{ x }} className={`flex w-max gap-4 ${offset ? "-ml-[8vw]" : "ml-[-2vw]"}`}>
      {items.map((src, i) => (
        <div key={i} className="shrink-0">
          {render(src, i)}
        </div>
      ))}
    </motion.div>
  );
}

/* ---------------- Parallax ---------------- */

export function Parallax({ children, offset = 80, className }: { children: ReactNode; offset?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-offset, offset]);
  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Curved edge that flattens as the next section scrolls in (reference-style footer curve). */
export function CurveIntoFooter({ color = "#fbf6f3" }: { color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const reduce = useReducedMotion();
  const h = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [90, 0]);
  return (
    <div ref={ref} className="relative h-0">
      <motion.div style={{ height: h, backgroundColor: color }} className="absolute inset-x-0 top-0 z-10 rounded-b-[50%] shadow-[0_40px_60px_-30px_rgba(23,17,26,0.35)]" />
    </div>
  );
}

/* ---------------- Cursor bubble ---------------- */

/** A round "View" bubble that follows the cursor over a group of cards (desktop only). */
export function CursorBubble({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  const [active, setActive] = useState(false);
  const x = useSpring(0, { stiffness: 300, damping: 30 });
  const y = useSpring(0, { stiffness: 300, damping: 30 });
  const reduce = useReducedMotion();
  const enabled = !reduce && finePointer();
  return (
    <div
      className={className}
      onPointerMove={(e) => {
        if (!enabled) return;
        x.set(e.clientX);
        y.set(e.clientY);
        const overCard = !!(e.target as HTMLElement).closest?.("[data-cursor]") && !(e.target as HTMLElement).closest?.("a[data-cta], button");
        if (overCard !== active) setActive(overCard);
      }}
      onPointerLeave={() => setActive(false)}
    >
      {children}
      {enabled && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-[80] flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-pink text-sm font-semibold text-ink shadow-glow"
          style={{ x, y, translateX: "-50%", translateY: "-50%" }}
          initial={false}
          animate={{ scale: active ? 1 : 0, opacity: active ? 1 : 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
        >
          {label}
        </motion.div>
      )}
    </div>
  );
}

