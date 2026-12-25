import Image from "next/image";
import type { ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  LoaderCircle,
  RefreshCw,
  Search,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="type-h1">{title}</h1>
        <p className="mt-1 max-w-[65ch] text-pretty text-sm leading-6 text-body">
          {description}
        </p>
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
      )}
    </div>
  );
}

export function Panel({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel overflow-hidden">
      <div className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
        <div>
          <h2 className="type-h2">{title}</h2>
          {description && (
            <p className="text-sm leading-6 text-body">{description}</p>
          )}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Field({
  name,
  label,
  error,
  hint,
  count,
  required,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  count?: [number, number];
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={name} className="text-sm font-medium">
          {label}
          {required && (
            <span className="ml-1 text-accent" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {count && (
          <span
            className={`text-xs tabular-nums ${count[0] > count[1] ? "font-semibold text-bad" : "text-body"}`}
          >
            {count[0]}/{count[1]}
          </span>
        )}
      </div>
      {children}
      <div id={`${name}-note`}>
        {error ? (
          <p
            role="alert"
            className="note-enter mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-bad"
          >
            <CircleAlert
              aria-hidden="true"
              size={16}
              className="mt-0.5 shrink-0"
            />
            {error}
          </p>
        ) : (
          hint && (
            <div className="mt-1.5 text-[13px] leading-5 text-body">{hint}</div>
          )
        )}
      </div>
    </div>
  );
}

const tones = {
  good: "bg-good/10 text-good",
  warn: "bg-warn/10 text-warn",
  bad: "bg-bad/10 text-bad",
  neutral: "bg-ink/[0.07] text-body",
};

export type Tone = keyof typeof tones;

export const toneIcons: Record<Tone, LucideIcon> = {
  good: CircleCheck,
  warn: TriangleAlert,
  bad: CircleX,
  neutral: CircleHelp,
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  const Icon = toneIcons[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      <Icon aria-hidden="true" size={14} />
      {children}
    </span>
  );
}

export function Alert({
  tone = "bad",
  children,
}: {
  tone?: "bad" | "warn";
  children: ReactNode;
}) {
  const Icon = toneIcons[tone];
  return (
    <div
      role="alert"
      className={`note-enter flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm leading-6 ${tones[tone]}`}
    >
      <Icon aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

export function SubmitButton({
  busy,
  busyLabel,
  className = "button button-primary",
  children,
  ...props
}: React.ComponentProps<"button"> & { busy: boolean; busyLabel: string }) {
  return (
    <button
      type="submit"
      {...props}
      disabled={busy || props.disabled}
      className={className}
    >
      {busy && (
        <LoaderCircle aria-hidden="true" size={17} className="animate-spin" />
      )}
      {busy ? busyLabel : children}
    </button>
  );
}

export function RefreshButton({
  loading,
  onClick,
}: {
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="button button-secondary"
    >
      <RefreshCw
        aria-hidden="true"
        size={16}
        className={loading ? "animate-spin" : ""}
      />
      {loading ? "Memuat…" : "Muat ulang"}
    </button>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Icon
        aria-hidden="true"
        size={26}
        strokeWidth={1.6}
        className="text-body"
      />
      <p className="type-h3 mt-4">{title}</p>
      <p className="mt-1 max-w-[46ch] text-pretty text-sm leading-6 text-body">
        {children}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center px-6 py-14 text-center"
    >
      <CircleX
        aria-hidden="true"
        size={30}
        strokeWidth={1.6}
        className="text-bad"
      />
      <p className="type-h3 mt-4">Data gagal dimuat</p>
      <p className="mt-1 max-w-[52ch] text-pretty text-sm leading-6 text-body">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="button button-secondary mt-5"
      >
        Coba lagi
      </button>
    </div>
  );
}

export function RowSkeletons({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="border-t border-line">
      <span className="sr-only">Memuat data…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-0 sm:px-5"
        >
          <div className="skeleton h-9 w-9 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-1/4" />
          </div>
          <div className="skeleton hidden h-6 w-20 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        aria-hidden="true"
        size={17}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-body"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={label}
        className="input pl-10"
      />
    </div>
  );
}

export function Filters<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full gap-1 self-start overflow-x-auto rounded-lg bg-ink/[0.06] p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className="flex min-h-8 items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium text-body transition-colors duration-150 hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-sm dark:aria-pressed:bg-white/15 pointer-coarse:min-h-10"
        >
          {option.label}
          <span className="text-xs tabular-nums text-body">{option.count}</span>
        </button>
      ))}
    </div>
  );
}

function canOptimize(src: string) {
  return (
    src.startsWith("https://") &&
    src.includes("/storage/v1/object/public/") &&
    !src.endsWith(".svg")
  );
}

export function Thumbnail({
  src,
  icon: Icon,
  fit = "cover",
}: {
  src: string | null;
  icon: LucideIcon;
  fit?: "cover" | "contain";
}) {
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-ink/[0.06] text-body">
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="36px"
          unoptimized={!canOptimize(src)}
          className={fit === "cover" ? "object-cover" : "object-contain p-1"}
        />
      ) : (
        <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
      )}
    </span>
  );
}
