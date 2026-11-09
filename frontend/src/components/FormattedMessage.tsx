"use client";

import React from "react";

interface FormattedMessageProps {
  content: string;
  isUser?: boolean;
  className?: string;
}

/**
 * Tokenizes and renders inline text:
 * - Turns **bold** and __bold__ into styled <strong> elements (removing raw asterisks)
 * - Turns *italic* and _italic_ into styled <em> elements
 * - Turns `code` into styled <code> elements
 * - Turns [title](url) into styled clickable links
 */
function renderInline(text: string, lineKey: string | number): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  // Matches:
  // 1: [link](url)
  // 4: **bold**
  // 5: __bold__
  // 6: `code`
  // 7: *italic*
  // 8: _italic_
  const regex = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|(\*\*([^*]+)\*\*)|(__([^_]+)__)|(`([^`]+)`)|(\*([^*]+)\*)|(_([^_]+)_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      elements.push(
        <span key={`${lineKey}-txt-${idx++}`}>
          {text.slice(lastIndex, match.index)}
        </span>
      );
    }

    if (match[2] && match[3]) {
      // Link [title](url)
      elements.push(
        <a
          key={`${lineKey}-lnk-${idx++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline font-semibold hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity"
        >
          <span>{match[2]}</span>
          <span className="text-[10px] select-none">↗</span>
        </a>
      );
    } else if (match[5] || match[7]) {
      // Bold **text** or __text__
      const boldContent = match[5] || match[7];
      elements.push(
        <strong key={`${lineKey}-bld-${idx++}`} className="font-bold text-text">
          {boldContent}
        </strong>
      );
    } else if (match[9]) {
      // Inline code `text`
      elements.push(
        <code
          key={`${lineKey}-cd-${idx++}`}
          className="px-1.5 py-0.5 rounded-md bg-surface-container border border-border/40 text-accent font-mono text-[11px]"
        >
          {match[9]}
        </code>
      );
    } else if (match[11] || match[13]) {
      // Italic *text* or _text_
      const italicContent = match[11] || match[13];
      elements.push(
        <em key={`${lineKey}-it-${idx++}`} className="italic text-text/90">
          {italicContent}
        </em>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    elements.push(
      <span key={`${lineKey}-txt-${idx++}`}>
        {text.slice(lastIndex)}
      </span>
    );
  }

  return elements.length > 0 ? elements : [<span key={`${lineKey}-raw`}>{text}</span>];
}

/**
 * Main FormattedMessage Component
 * Converts markdown-style raw text into beautifully styled, readable typography.
 * Strips raw markdown syntax like **some** and turns it into clean bold text.
 */
export function FormattedMessage({ content, isUser = false, className = "" }: FormattedMessageProps) {
  if (isUser) {
    return <div className={`whitespace-pre-wrap ${className}`}>{content}</div>;
  }

  if (!content) return null;

  // Split content into lines for block-level parsing
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];

  let currentListItems: React.ReactNode[] = [];
  let currentListType: "ul" | "ol" | null = null;
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];

  const flushList = (key: string) => {
    if (currentListItems.length > 0) {
      if (currentListType === "ol") {
        blocks.push(
          <ol key={`list-${key}`} className="space-y-1.5 my-2 list-decimal list-inside pl-1 text-text">
            {currentListItems}
          </ol>
        );
      } else {
        blocks.push(
          <ul key={`list-${key}`} className="space-y-1.5 my-2 pl-0 text-text">
            {currentListItems}
          </ul>
        );
      }
      currentListItems = [];
      currentListType = null;
    }
  };

  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();

    // Check code blocks
    if (trimmed.startsWith("```")) {
      if (inCodeBlock) {
        blocks.push(
          <pre
            key={`codeblock-${lineIndex}`}
            className="p-3 my-2 rounded-xl bg-surface-container border border-border font-mono text-xs overflow-x-auto text-text"
          >
            <code>{codeBlockLines.join("\n")}</code>
          </pre>
        );
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        flushList(`before-code-${lineIndex}`);
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      return;
    }

    // Verdict Tag Parsing for Fact-Check Messages
    if (trimmed.startsWith("**[TRUE]**") || trimmed.startsWith("[TRUE]")) {
      flushList(`verdict-${lineIndex}`);
      blocks.push(
        <div key={`verdict-${lineIndex}`} className="mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-verified/15 text-verified border border-verified/30 text-xs font-bold font-heading shadow-xs">
            <span className="w-2 h-2 rounded-full bg-verified animate-pulse" />
            <span>✓ VERIFIED / ACCURATE CLAIM</span>
          </span>
        </div>
      );
      const remaining = trimmed.replace(/^\*\*\[TRUE\]\*\*\s*|^\[TRUE\]\s*/, "").trim();
      if (remaining) {
        blocks.push(
          <p key={`verdict-text-${lineIndex}`} className="my-1.5 leading-relaxed text-text">
            {renderInline(remaining, `vtext-${lineIndex}`)}
          </p>
        );
      }
      return;
    }

    if (trimmed.startsWith("**[FALSE/FAKE]**") || trimmed.startsWith("[FALSE/FAKE]") || trimmed.startsWith("**[FALSE]**") || trimmed.startsWith("[FALSE]")) {
      flushList(`verdict-${lineIndex}`);
      blocks.push(
        <div key={`verdict-${lineIndex}`} className="mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-like/15 text-like border border-like/30 text-xs font-bold font-heading shadow-xs">
            <span className="w-2 h-2 rounded-full bg-like animate-pulse" />
            <span>✕ DEBUNKED / MISINFORMATION</span>
          </span>
        </div>
      );
      const remaining = trimmed.replace(/^\*\*\[(FALSE\/FAKE|FALSE)\]\*\*\s*|^\[(FALSE\/FAKE|FALSE)\]\s*/, "").trim();
      if (remaining) {
        blocks.push(
          <p key={`verdict-text-${lineIndex}`} className="my-1.5 leading-relaxed text-text">
            {renderInline(remaining, `vtext-${lineIndex}`)}
          </p>
        );
      }
      return;
    }

    if (trimmed.startsWith("**[UNVERIFIED]**") || trimmed.startsWith("[UNVERIFIED]")) {
      flushList(`verdict-${lineIndex}`);
      blocks.push(
        <div key={`verdict-${lineIndex}`} className="mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning/15 text-warning border border-warning/30 text-xs font-bold font-heading shadow-xs">
            <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
            <span>? UNVERIFIED / INCONCLUSIVE EVIDENCE</span>
          </span>
        </div>
      );
      const remaining = trimmed.replace(/^\*\*\[UNVERIFIED\]\*\*\s*|^\[UNVERIFIED\]\s*/, "").trim();
      if (remaining) {
        blocks.push(
          <p key={`verdict-text-${lineIndex}`} className="my-1.5 leading-relaxed text-text">
            {renderInline(remaining, `vtext-${lineIndex}`)}
          </p>
        );
      }
      return;
    }

    // Markdown Headings
    if (/^#{1,4}\s+/.test(trimmed)) {
      flushList(`head-${lineIndex}`);
      const headingText = trimmed.replace(/^#{1,4}\s+/, "");
      blocks.push(
        <h4 key={`h-${lineIndex}`} className="font-heading font-bold text-sm sm:text-base text-text mt-3 mb-1.5">
          {renderInline(headingText, `h-${lineIndex}`)}
        </h4>
      );
      return;
    }

    // Unordered List Items (- or * or •)
    if (/^[-*•]\s+/.test(trimmed)) {
      currentListType = "ul";
      const itemText = trimmed.replace(/^[-*•]\s+/, "");
      currentListItems.push(
        <li key={`li-${lineIndex}`} className="flex items-start gap-2 text-xs sm:text-sm">
          <span className="text-accent font-bold mt-0.5 select-none">•</span>
          <span className="flex-1 leading-relaxed">{renderInline(itemText, `li-${lineIndex}`)}</span>
        </li>
      );
      return;
    }

    // Ordered List Items (1. , 2. )
    if (/^\d+\.\s+/.test(trimmed)) {
      currentListType = "ol";
      const itemText = trimmed.replace(/^\d+\.\s+/, "");
      currentListItems.push(
        <li key={`oli-${lineIndex}`} className="text-xs sm:text-sm leading-relaxed">
          {renderInline(itemText, `oli-${lineIndex}`)}
        </li>
      );
      return;
    }

    // Non-list line: flush pending list
    flushList(`line-${lineIndex}`);

    // Empty line creates spacing
    if (!trimmed) {
      blocks.push(<div key={`sp-${lineIndex}`} className="h-2" />);
      return;
    }

    // Regular Paragraph
    blocks.push(
      <p key={`p-${lineIndex}`} className="my-1 leading-relaxed text-xs sm:text-sm text-text">
        {renderInline(trimmed, `p-${lineIndex}`)}
      </p>
    );
  });

  flushList("end");

  return <div className={`flex flex-col gap-0.5 ${className}`}>{blocks}</div>;
}
