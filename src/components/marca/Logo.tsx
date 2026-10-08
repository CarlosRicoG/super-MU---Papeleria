import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10", className)} aria-hidden="true">
      <defs>
        <linearGradient id="mu-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#mu-g)" />
      <path d="M16 47V19l15 17 15-17v28" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 47v-7" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
      <path d="M55 24h3M55 30h2M55 36h3" stroke="#facc15" strokeWidth="2" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}

const TAMANOS = { sm: "size-8", md: "size-10", lg: "size-14" } as const;
const TEXTOS = { sm: "text-xl", md: "text-2xl", lg: "text-4xl" } as const;

export function Logo({ size = "md", claro = false }: { size?: keyof typeof TAMANOS; claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={TAMANOS[size]} />
      <span className={cn("font-display font-bold leading-none tracking-tight", TEXTOS[size], claro ? "text-white" : "text-foreground")}>
        Super <span className={claro ? "text-accent" : "text-primary"}>MU</span>
      </span>
    </span>
  );
}
