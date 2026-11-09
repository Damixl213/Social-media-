"use client";

import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  count?: number;
  max?: number;
  showZero?: boolean;
  dot?: boolean;
  label?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  count,
  max = 99,
  showZero = false,
  dot = false,
  label,
  className = "",
  children,
  ...props
}) => {
  if (count === 0 && !showZero && !dot) {
    return <>{children}</>;
  }

  const displayCount =
    count !== undefined && count > max ? `${max}+` : count?.toString();

  const accessibleLabel =
    label || (dot ? "New notification" : `${displayCount} notifications`);

  const badgeElement = (
    <span
      role="status"
      aria-label={accessibleLabel}
      className={`inline-flex items-center justify-center bg-like text-on-accent font-body font-bold tabular-nums select-none ${
        dot
          ? "w-2.5 h-2.5 rounded-full ring-2 ring-surface"
          : "min-w-[18px] h-[18px] px-1 text-[11px] leading-none rounded-full ring-2 ring-surface shadow-xs"
      } ${className}`}
      {...props}
    >
      {!dot && displayCount}
    </span>
  );

  if (!children) {
    return badgeElement;
  }

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      {children}
      <span className="absolute -top-1 -right-1 flex items-center justify-center z-10 pointer-events-none">
        {badgeElement}
      </span>
    </div>
  );
};
