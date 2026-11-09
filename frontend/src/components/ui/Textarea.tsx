"use client";

import React, { forwardRef } from "react";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, id, className = "", disabled, rows = 3, ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const errorId = textareaId && error ? `${textareaId}-error` : undefined;
    const helperId = textareaId && helperText ? `${textareaId}-helper` : undefined;

    return (
      <div className="w-full flex flex-col gap-1.5 font-body">
        {label && (
          <label
            htmlFor={textareaId}
            className="text-[14px] font-medium text-text select-none"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={errorId || helperId}
          className={`w-full min-h-[88px] p-3.5 rounded-xl bg-surface border text-[16px] text-text placeholder:text-text-muted transition-colors duration-150 resize-y focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent focus:ring-offset-1 focus:ring-offset-bg disabled:opacity-50 disabled:cursor-not-allowed ${
            error ? "border-like ring-1 ring-like" : "border-border-input"
          } ${className}`}
          {...props}
        />
        {error && (
          <p id={errorId} className="text-[12px] text-like font-medium" role="alert">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={helperId} className="text-[12px] text-text-muted">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
