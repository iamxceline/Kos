import Link from "next/link";

/* ---------------------------------------------------------------------------
 * Kos UI building blocks. Kept deliberately small: type, space and a few
 * well-made controls do most of the work.
 * ------------------------------------------------------------------------- */

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`font-display text-[1.75rem] leading-none tracking-tight text-ink ${className}`}
      style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1', fontWeight: 600 }}
    >
      Kos<span className="text-paprika">.</span>
    </span>
  );
}

export function mediaUrl(bucket: "recipe-media" | "avatars", path: string) {
  return `/media/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

const AVATAR_TINTS = ["#e9d3b4", "#dcc6a8", "#e6c9b9", "#d5d1b0", "#e8d9c0"];

export function Avatar({
  name,
  path,
  size = 40,
}: {
  name: string;
  path?: string | null;
  size?: number;
}) {
  const initials = name
    .replace(/^(aunty|auntie|uncle|gogo|mama|papa|granny|gran)\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const tint = AVATAR_TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_TINTS.length];

  if (path) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- private, permission-checked images
      <img
        src={mediaUrl("avatars", path)}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="voice inline-flex shrink-0 items-center justify-center rounded-full text-ink"
      style={{ width: size, height: size, background: tint, fontSize: size * 0.4 }}
    >
      {initials || "·"}
    </span>
  );
}

type ButtonVariant = "primary" | "secondary" | "quiet";

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-paprika text-paper hover:bg-paprika-deep active:bg-paprika-deep disabled:opacity-60",
  secondary:
    "border border-ink/25 bg-transparent text-ink hover:border-ink/60 hover:bg-paper disabled:opacity-60",
  quiet: "text-paprika underline-offset-4 hover:underline",
};

export function buttonClass(variant: ButtonVariant = "primary", extra = "") {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[1rem] font-semibold transition-colors ${buttonStyles[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: React.ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

export function Field({
  label,
  hint,
  error,
  id,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  id: string;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.95rem] font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="min-h-12 rounded-soft border border-line bg-paper px-4 text-[1.05rem] text-ink placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-paprika aria-invalid:border-paprika"
        {...input}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-paprika">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ tone = "error", children }: { tone?: "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-soft border-l-[3px] px-4 py-3 text-[0.95rem] ${
        tone === "error" ? "border-paprika bg-paprika/[0.06] text-ink" : "border-olive bg-olive/[0.07] text-ink"
      }`}
    >
      {children}
    </p>
  );
}

/** Thin rule with a small centred ornament, used between editorial sections. */
export function Ornament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-4 text-saffron ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
        <path d="M7 0c.6 3.3 3.7 6.4 7 7-3.3.6-6.4 3.7-7 7-.6-3.3-3.7-6.4-7-7C3.3 6.4 6.4 3.3 7 0Z" />
      </svg>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** A considered empty state: one line of voice, one of guidance, one action. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <Ornament className="mb-8 w-24" />
      <h2 className="voice text-[1.6rem] text-ink">{title}</h2>
      {children && <div className="mt-3 max-w-sm text-ink-soft">{children}</div>}
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
}

const inputBase =
  "rounded-soft border border-line bg-paper px-4 text-[1.05rem] text-ink placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-paprika aria-invalid:border-paprika";

export function TextArea({
  label,
  hint,
  error,
  id,
  className = "",
  ...input
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
  id: string;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.95rem] font-semibold text-ink">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="-mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputBase} min-h-32 py-3 leading-relaxed ${className}`}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-paprika">
          {error}
        </p>
      )}
    </div>
  );
}

export function Select({
  label,
  id,
  children,
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.95rem] font-semibold text-ink">
        {label}
      </label>
      <select id={id} className={`${inputBase} min-h-12 appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10`} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%2365554a' stroke-width='1.6'/%3E%3C/svg%3E\")" }} {...select}>
        {children}
      </select>
    </div>
  );
}
