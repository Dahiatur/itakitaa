import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-rule bg-paper p-5 shadow-lift sm:p-8">
      <h1 className="text-[1.75rem] font-bold">{title}</h1>
      {subtitle ? <p className="mt-2 text-muted">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? (
        <div className="mt-6 border-t border-rule pt-5 text-small text-muted">{footer}</div>
      ) : null}
    </div>
  );
}
