"use client";

import React, { forwardRef } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      className = "",
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    // Base styles: font-body, minimum touch target 44px, visible focus ring using accent with 2px offset
    const baseStyles =
      "inline-flex items-center justify-center font-body font-medium rounded-xl select-none min-h-[44px] min-w-[44px] transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg active:scale-[0.98]";

    const variantStyles: Record<ButtonVariant, string> = {
      primary: "bg-accent text-on-accent hover:bg-accent-hover shadow-sm",
      secondary: "bg-surface hover:bg-surface-hover text-text border border-border shadow-xs",
      ghost: "bg-transparent hover:bg-surface-hover text-text border border-transparent",
    };

    const sizeStyles: Record<ButtonSize, string> = {
      sm: "text-[14px] px-3.5 py-2 gap-1.5",
      md: "text-[15px] px-4 py-2.5 gap-2",
      lg: "text-[16px] px-6 py-3 gap-2.5 text-base",
      icon: "p-2.5 aspect-square rounded-xl",
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <svg
              className="animate-spin h-4 w-4 text-current"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
            <span>Loading...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
