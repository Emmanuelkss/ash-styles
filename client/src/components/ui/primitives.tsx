/**
 * shadcn/ui-style components built on Radix primitives, themed for Ash Styles
 * (ink / pink / blush / cream). Accessible by default: focus trapping, keyboard
 * navigation, screen-reader labels and animated open/close states.
 */
import { Accordion as AccordionPrimitive, Checkbox as CheckboxPrimitive, Dialog as DialogPrimitive, DropdownMenu as DropdownPrimitive, Switch as SwitchPrimitive, Tabs as TabsPrimitive, Tooltip as TooltipPrimitive, VisuallyHidden } from "radix-ui";
import { Check, ChevronDown, X } from "lucide-react";
import { type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/utils";

/* ---------------- Dialog / Sheet ---------------- */

export const DialogRoot = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

const widths = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-5xl" } as const;

export function DialogContent({
  children,
  title,
  hideTitle,
  footer,
  size = "md",
  side,
  className,
}: {
  children: ReactNode;
  title?: ReactNode;
  hideTitle?: boolean;
  footer?: ReactNode;
  size?: keyof typeof widths;
  side?: "left" | "right";
  className?: string;
}) {
  const titleNode = <DialogPrimitive.Title className="font-display text-xl leading-tight">{title ?? ""}</DialogPrimitive.Title>;
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="ui-overlay fixed inset-0 z-[60] bg-ink/55 backdrop-blur-sm" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          // Focus the panel itself rather than the first input (avoids the mobile keyboard popping up).
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className={cn(
          "fixed z-[61] flex flex-col overflow-hidden bg-white shadow-lift outline-none",
          side
            ? cn("ui-sheet inset-y-0 w-full max-w-[min(100vw,44rem)]", side === "right" ? "right-0 rounded-l-[2rem]" : "left-0 max-w-72 rounded-r-[2rem]")
            : cn("ui-dialog inset-x-0 bottom-0 max-h-[92vh] w-full rounded-t-[2rem] sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:rounded-[2rem]", widths[size]),
          className,
        )}
        data-side={side}
      >
        {title !== undefined && !hideTitle ? (
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            {titleNode}
            <DialogPrimitive.Close className="rounded-full p-2 text-mauve transition hover:rotate-90 hover:bg-sand hover:text-ink" aria-label="Close">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
        ) : (
          <>
            <VisuallyHidden.Root>{titleNode}</VisuallyHidden.Root>
            {side !== "left" && (
              <DialogPrimitive.Close className="absolute top-4 right-4 z-10 rounded-full bg-white/90 p-2 text-mauve shadow-soft transition hover:rotate-90 hover:text-ink" aria-label="Close">
                <X className="size-5" />
              </DialogPrimitive.Close>
            )}
          </>
        )}
        <div className={cn("flex-1 overflow-y-auto overscroll-contain", side === "left" ? "" : "px-6 py-5")} data-lenis-prevent>
          {children}
        </div>
        {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-cream/60 px-6 py-4">{footer}</div>}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/* ---------------- Tabs ---------------- */

export function SegmentedTabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={(v) => onChange(v as T)} activationMode="manual">
      <TabsPrimitive.List className={cn("-mx-1 flex gap-1 overflow-x-auto px-1 pb-1", className)}>
        {items.map((it) => (
          <TabsPrimitive.Trigger
            key={it.value}
            value={it.value}
            className={cn(
              "group inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all duration-300 outline-none focus-visible:ring-4 focus-visible:ring-pink/30",
              "bg-white text-ink/70 ring-1 ring-line hover:text-ink data-[state=active]:bg-ink data-[state=active]:text-white data-[state=active]:shadow-soft data-[state=active]:ring-ink",
            )}
          >
            {it.label}
            {it.count != null && <span className="rounded-full bg-sand px-1.5 text-xs transition group-data-[state=active]:bg-pink group-data-[state=active]:text-ink">{it.count}</span>}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}

/* ---------------- Switch & Checkbox ---------------- */

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-line transition-colors outline-none focus-visible:ring-4 focus-visible:ring-pink/30 data-[state=checked]:bg-ink disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 translate-x-1 rounded-full bg-white shadow-md transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] data-[state=checked]:translate-x-6 data-[state=checked]:bg-pink" />
    </SwitchPrimitive.Root>
  );
}

export function CheckboxBox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "peer mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2 border-ink/25 bg-white transition outline-none focus-visible:ring-4 focus-visible:ring-pink/30 data-[state=checked]:border-ink data-[state=checked]:bg-ink",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="ui-pop text-pink">
        <Check className="size-3.5" strokeWidth={3.5} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

/* ---------------- Tooltip ---------------- */

export const TooltipProvider = TooltipPrimitive.Provider;

export function Tip({ label, children, side = "top" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} className="ui-pop z-[90] rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white shadow-lift">
          {label}
          <TooltipPrimitive.Arrow className="fill-ink" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ---------------- Dropdown menu ---------------- */

export const Menu = DropdownPrimitive.Root;
export const MenuTrigger = DropdownPrimitive.Trigger;

export function MenuContent({ children, align = "end" }: { children: ReactNode; align?: "start" | "end" | "center" }) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content align={align} sideOffset={10} className="ui-pop z-[70] min-w-56 overflow-hidden rounded-3xl bg-white p-2 text-ink shadow-lift ring-1 ring-line">
        {children}
      </DropdownPrimitive.Content>
    </DropdownPrimitive.Portal>
  );
}

export function MenuItem({ className, ...props }: ComponentProps<typeof DropdownPrimitive.Item>) {
  return (
    <DropdownPrimitive.Item
      className={cn("flex cursor-pointer items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium outline-none select-none data-[highlighted]:bg-blush-soft [&_svg]:size-4 [&_svg]:text-mauve", className)}
      {...props}
    />
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownPrimitive.Label className="px-3 pt-2 pb-1.5 text-xs text-mauve">{children}</DropdownPrimitive.Label>;
}

export function MenuSeparator() {
  return <DropdownPrimitive.Separator className="my-1.5 h-px bg-line" />;
}

/* ---------------- Accordion ---------------- */

export function Accordion({ items, className }: { items: { q: ReactNode; a: ReactNode }[]; className?: string }) {
  return (
    <AccordionPrimitive.Root type="single" collapsible className={cn("divide-y divide-line overflow-hidden rounded-[2rem] bg-white shadow-soft ring-1 ring-line", className)}>
      {items.map((it, i) => (
        <AccordionPrimitive.Item key={i} value={String(i)} className="group">
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left font-display text-lg transition outline-none hover:text-mauve focus-visible:bg-blush-soft sm:px-8 sm:text-xl">
              {it.q}
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sand transition duration-300 group-data-[state=open]:rotate-180 group-data-[state=open]:bg-pink">
                <ChevronDown className="size-4" />
              </span>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="ui-accordion overflow-hidden">
            <div className="px-6 pb-6 leading-relaxed text-ink/75 sm:px-8">{it.a}</div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}

/** Icon button whose `title` becomes an animated tooltip (and its accessible name). */
export function TipButton({ title, children, ...props }: ComponentProps<"button"> & { title: string }) {
  return (
    <Tip label={title}>
      <button type="button" aria-label={title} {...props}>
        {children}
      </button>
    </Tip>
  );
}
