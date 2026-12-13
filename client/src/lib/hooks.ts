import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { Category, GalleryImage, Promotion, PublicSettings, Review, Service } from "./types";
import { useI18n } from "../i18n";
import { money } from "./format";

export const useSettings = () => useQuery({ queryKey: ["settings"], queryFn: () => api.get<PublicSettings>("/settings"), staleTime: 5 * 60_000 });
export const useCategories = () => useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/categories"), staleTime: 60_000 });
export const useServices = (featured?: boolean) =>
  useQuery({ queryKey: ["services", featured], queryFn: () => api.get<Service[]>(`/services${featured ? "?featured=true" : ""}`), staleTime: 60_000 });
export const useGallery = (category?: string, featured?: boolean) =>
  useQuery({
    queryKey: ["gallery", category, featured],
    queryFn: () => api.get<GalleryImage[]>(`/gallery${category ? `?category=${encodeURIComponent(category)}` : featured ? "?featured=true" : ""}`),
    staleTime: 60_000,
  });
export const useReviews = () => useQuery({ queryKey: ["reviews"], queryFn: () => api.get<{ reviews: Review[]; average: number; count: number }>("/reviews"), staleTime: 60_000 });
export const usePromotions = () => useQuery({ queryKey: ["promotions"], queryFn: () => api.get<Promotion[]>("/promotions"), staleTime: 60_000 });

/** "À partir de" price: lowest variation price, or base price. */
export function startingPrice(s: Service) {
  const variation = s.optionGroups.find((g) => g.kind === "VARIATION");
  const prices = variation?.options.map((o) => o.priceCents).filter((p): p is number => p != null) ?? [];
  return prices.length ? Math.min(...prices) : s.basePriceCents;
}
export function shortestDuration(s: Service) {
  const variation = s.optionGroups.find((g) => g.kind === "VARIATION");
  const deltas = variation?.options.map((o) => o.durationDeltaMinutes) ?? [0];
  return s.durationMinutes + Math.min(0, ...deltas);
}
export function hasRange(s: Service) {
  return (s.optionGroups.find((g) => g.kind === "VARIATION")?.options.length ?? 0) > 1;
}

export function useDepositLabel() {
  const { data } = useSettings();
  const { lang } = useI18n();
  if (!data) return "";
  return data.payments.depositType === "FIXED" ? money(data.payments.depositValue, lang, data.currency) : `${data.payments.depositValue} %`;
}

/** Kept for compatibility: revealing is handled globally by useGlobalReveal(). */
export function useReveal<T extends HTMLElement>() {
  return useRef<T>(null);
}

/** Adds "is-visible" to every .reveal element when it scrolls into view, including ones rendered later. */
export function useGlobalReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("is-visible"), io.unobserve(e.target))),
      { threshold: 0.12 },
    );
    const scan = (root: ParentNode) => root.querySelectorAll(".reveal:not(.is-visible)").forEach((n) => io.observe(n));
    scan(document);
    const mo = new MutationObserver((muts) => {
      for (const m of muts)
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.classList.contains("reveal")) io.observe(n);
          scan(n);
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Ash Styles` : "Ash Styles — Hair by Ash";
  }, [title]);
}
