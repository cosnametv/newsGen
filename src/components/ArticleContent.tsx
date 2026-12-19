import React from 'react';

/** Wrap selected text in a textarea with open/close markers. */
export function wrapTextareaSelection(
  textarea: HTMLTextAreaElement,
  value: string,
  before: string,
  after: string,
  placeholder = 'text'
): { next: string; selectionStart: number; selectionEnd: number } {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = value.slice(start, end) || placeholder;
  const insertion = `${before}${selected}${after}`;
  const next = value.slice(0, start) + insertion + value.slice(end);
  const selectionStart = start + before.length;
  const selectionEnd = selectionStart + selected.length;
  return { next, selectionStart, selectionEnd };
}

/** Prefix each selected line (or current line) with a marker. */
export function prefixTextareaLines(
  textarea: HTMLTextAreaElement,
  value: string,
  prefix: string
): { next: string; selectionStart: number; selectionEnd: number } {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEndIdx = value.indexOf('\n', end);
  const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
  const block = value.slice(lineStart, lineEnd);
  const isHeadingPrefix = /^#{1,6}\s/.test(prefix);
  const lines = block.split('\n').map((line) => {
    const leading = line.match(/^\s*/)?.[0] || '';
    let trimmed = line.replace(/^\s+/, '');
    if (!trimmed) return line;

    if (isHeadingPrefix) {
      trimmed = trimmed.replace(/^#{1,6}\s+/, '');
      return `${leading}${prefix}${trimmed}`;
    }

    if (prefix === '> ') {
      if (/^>\s?/.test(trimmed)) return line;
      return `${leading}${prefix}${trimmed}`;
    }

    if (trimmed.startsWith(prefix)) return line;
    return `${leading}${prefix}${trimmed}`;
  });
  const replaced = lines.join('\n');
  const next = value.slice(0, lineStart) + replaced + value.slice(lineEnd);
  return {
    next,
    selectionStart: lineStart,
    selectionEnd: lineStart + replaced.length,
  };
}

/** Insert text at the current textarea caret (or replace selection). */
export function insertTextareaSnippet(
  textarea: HTMLTextAreaElement,
  value: string,
  snippet: string
): { next: string; selectionStart: number; selectionEnd: number } {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const needsLead =
    before.length > 0 && !before.endsWith('\n') && !before.endsWith('\n\n');
  const needsTrail = after.length > 0 && !after.startsWith('\n');
  const insertion = `${needsLead ? '\n\n' : ''}${snippet}${needsTrail ? '\n\n' : ''}`;
  const next = before + insertion + after;
  const caret = before.length + insertion.length;
  return { next, selectionStart: caret, selectionEnd: caret };
}

function safeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(\[([^\]\n]+)\]\(([^)\s]+)\))|(\[caps\]([\s\S]*?)\[\/caps\])|(\[roman\]([\s\S]*?)\[\/roman\])|(\[bold\]([\s\S]*?)\[\/bold\])|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(!!([^!]+)!!)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const label = match[2];
      const href = safeHref(match[3]);
      if (href) {
        const isInternal = href.startsWith('/');
        nodes.push(
          <a
            key={`${keyPrefix}-link-${i}`}
            href={href}
            {...(isInternal
              ? {}
              : { target: '_blank', rel: 'noopener noreferrer' })}
            className="text-[#b91c1c] font-medium underline decoration-[#b91c1c]/40 underline-offset-2 hover:decoration-[#b91c1c] transition-colors"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(match[0]);
      }
    } else if (match[4]) {
      nodes.push(
        <span
          key={`${keyPrefix}-caps-${i}`}
          className="uppercase tracking-wider font-semibold text-[#2f3338]"
        >
          {match[5]}
        </span>
      );
    } else if (match[6]) {
      nodes.push(
        <em
          key={`${keyPrefix}-roman-${i}`}
          className="italic font-news text-[1.05em] text-[#464b52]"
        >
          {match[7]}
        </em>
      );
    } else if (match[8] || match[10]) {
      nodes.push(
        <strong key={`${keyPrefix}-bold-${i}`} className="font-semibold text-[#2f3338]">
          {match[9] || match[11]}
        </strong>
      );
    } else if (match[12]) {
      nodes.push(
        <em key={`${keyPrefix}-em-${i}`} className="italic font-news text-[#464b52]">
          {match[13]}
        </em>
      );
    } else if (match[14]) {
      nodes.push(
        <span
          key={`${keyPrefix}-bang-${i}`}
          className="uppercase tracking-wider font-semibold text-[#2f3338]"
        >
          {match[15]}
        </span>
      );
    }

    lastIndex = match.index + match[0].length;
    i += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

/** Renders article body with Markdown (+ legacy bracket tags). */
export const ArticleContent: React.FC<{
  content: string;
  midSlot?: React.ReactNode;
}> = ({ content, midSlot }) => {
  if (!content?.trim()) {
    return midSlot ? (
      <div className="py-5 my-2 border-y border-neutral-100">{midSlot}</div>
    ) : null;
  }

  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const splitAt =
    midSlot && blocks.length >= 3
      ? Math.max(1, Math.floor(blocks.length / 2))
      : -1;

  const renderBlock = (block: string, idx: number) => {
    const key = `block-${idx}`;

        // Inline / block images: ![alt](https://...)
        const imageMatch = block.match(/^!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)$/i);
        if (imageMatch) {
          const [, alt, src] = imageMatch;
          return (
            <figure key={key} className="my-4 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-50 w-fit max-w-full mx-auto">
              <img
                src={src}
                alt={alt || 'Article image'}
                referrerPolicy="no-referrer"
                className="block h-auto w-auto max-w-full max-h-[min(80vh,720px)] mx-auto"
                loading="lazy"
              />
              <figcaption className="p-3 text-xs text-neutral-500 bg-neutral-50 border-t border-neutral-200 italic text-center">
                {alt || 'Image'}
              </figcaption>
            </figure>
          );
        }

        // Check ### before ## before # so markdown levels don't collide
        if (/^\[heading\]/i.test(block) || /^###\s/.test(block)) {
          const text = /^###\s/.test(block)
            ? block.replace(/^###\s+/, '').trim()
            : block.replace(/^\[heading\]/i, '').replace(/\[\/heading\]$/i, '').trim();
          return (
            <h3
              key={key}
              className="font-news text-xl font-semibold text-[#2f3338] pt-3 pb-1 border-b border-[#e3dfd6]"
            >
              {renderInline(text, key)}
            </h3>
          );
        }

        if (/^\[subtitle\]/i.test(block) || /^##\s/.test(block)) {
          const text = /^##\s/.test(block)
            ? block.replace(/^##\s+/, '').trim()
            : block.replace(/^\[subtitle\]/i, '').replace(/\[\/subtitle\]$/i, '').trim();
          return (
            <h2
              key={key}
              className="font-news text-xl sm:text-2xl font-semibold text-[#464b52] leading-snug"
            >
              {renderInline(text, key)}
            </h2>
          );
        }

        if (/^\[title\]/i.test(block) || /^#\s/.test(block)) {
          const text = /^#\s/.test(block)
            ? block.replace(/^#\s+/, '').trim()
            : block.replace(/^\[title\]/i, '').replace(/\[\/title\]$/i, '').trim();
          return (
            <h1
              key={key}
              className="font-news text-3xl sm:text-4xl font-semibold tracking-tight text-[#2f3338] leading-tight"
            >
              {renderInline(text, key)}
            </h1>
          );
        }

        if (/^\[quote\]/i.test(block) || block.startsWith('> ')) {
          const text = block.startsWith('> ')
            ? block
                .split('\n')
                .map((l) => l.replace(/^>\s?/, ''))
                .join(' ')
                .trim()
            : block.replace(/^\[quote\]/i, '').replace(/\[\/quote\]$/i, '').trim();
          return (
            <blockquote
              key={key}
              className="font-news p-5 my-3 border border-[#e3dfd6] bg-[#fcfbf8] text-[#3a3f46] text-lg rounded-xl italic leading-relaxed"
            >
              {renderInline(text, key)}
            </blockquote>
          );
        }

        if (/^(\s*[-*]\s+)/.test(block)) {
          const items = block
            .split('\n')
            .map((l) => l.replace(/^\s*[-*]\s+/, '').trim())
            .filter(Boolean);
          return (
            <ul key={key} className="list-disc pl-5 space-y-1.5 text-neutral-800">
              {items.map((item, i) => (
                <li key={`${key}-li-${i}`}>{renderInline(item, `${key}-${i}`)}</li>
              ))}
            </ul>
          );
        }

        if (/^\[caps\]/i.test(block) && /\[\/caps\]$/i.test(block)) {
          const text = block.replace(/^\[caps\]/i, '').replace(/\[\/caps\]$/i, '').trim();
          return (
            <p
              key={key}
              className="uppercase tracking-wider font-semibold text-neutral-900 leading-relaxed"
            >
              {renderInline(text, key)}
            </p>
          );
        }

        if (/^\[roman\]/i.test(block) && /\[\/roman\]$/i.test(block)) {
          const text = block.replace(/^\[roman\]/i, '').replace(/\[\/roman\]$/i, '').trim();
          return (
            <p key={key} className="italic font-serif text-lg text-neutral-800 leading-relaxed">
              {renderInline(text, key)}
            </p>
          );
        }

        return (
          <p key={key} className="leading-relaxed">
            {renderInline(block, key)}
          </p>
        );
  };

  return (
    <div className="max-w-[70ch] text-[#464b52] text-[16px] sm:text-[17px] leading-[1.75] space-y-5">
      {blocks.map((block, idx) => (
        <React.Fragment key={`wrap-${idx}`}>
          {idx === splitAt ? (
            <div className="py-5 my-2 border-y border-neutral-100">
              {midSlot}
            </div>
          ) : null}
          {renderBlock(block, idx)}
        </React.Fragment>
      ))}
      {splitAt < 0 && midSlot ? (
        <div className="py-5 my-2 border-y border-neutral-100">{midSlot}</div>
      ) : null}
    </div>
  );
};
