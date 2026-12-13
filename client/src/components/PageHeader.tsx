import { RevealWords } from "./motion";
import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, text, children }: { eyebrow?: string; title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <img src="/placeholders/hero.svg" alt="" className="absolute inset-0 size-full object-cover opacity-20" />
      <div className="absolute -top-24 right-0 size-80 rounded-full bg-pink/20 blur-3xl" />
      <div className="container-page relative py-16 sm:py-20">
        {eyebrow && (
          <p className="eyebrow animate-fade-up !text-blush">
            <span className="text-pink">★</span> {eyebrow}
          </p>
        )}
        <h1 className="mt-4 text-5xl font-light sm:text-6xl">{typeof title === "string" ? <RevealWords text={title} delay={0.1} /> : title}</h1>
        {text && <div className="mt-4 max-w-2xl animate-fade-up text-lg text-white/70 [animation-delay:120ms]">{text}</div>}
        {children}
      </div>
    </section>
  );
}
