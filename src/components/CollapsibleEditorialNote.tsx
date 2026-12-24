'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CollapsibleEditorialNoteProps {
  children: React.ReactNode;
  /**
   * Indica que a nota tem apenas 1 parágrafo curto e não precisa ser recolhida.
   */
  isShort?: boolean;
}

const COLLAPSED_MAX_HEIGHT = 128; // ~4 a 5 linhas de texto confortável

export default function CollapsibleEditorialNote({
  children,
  isShort = false,
}: CollapsibleEditorialNoteProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [shouldCollapse, setShouldCollapse] = useState(!isShort);
  const [contentHeight, setContentHeight] = useState<number>(COLLAPSED_MAX_HEIGHT);
  const contentRef = useRef<HTMLDivElement>(null);
  const contentId = useId();

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const measure = () => {
      const fullHeight = el.scrollHeight;
      setContentHeight(fullHeight);
      if (isShort) {
        setShouldCollapse(false);
      } else {
        // Só ativa o recolhimento se o conteúdo realmente ultrapassar ~5 linhas
        setShouldCollapse(fullHeight > COLLAPSED_MAX_HEIGHT + 20);
      }
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [children, isShort]);

  const isCollapsed = shouldCollapse && !isExpanded;

  return (
    <aside
      aria-label="Nota editorial"
      className="article-callout article-callout--nota w-full my-8 bg-[#f4f4f5] border-l-2 border-[#18181b] px-5 py-6 sm:px-7 sm:py-6 text-[#27272a] text-[0.95em] leading-[1.75] not-italic normal-case"
    >
      {/* Rótulo superior discreto */}
      <div className="mb-3 flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-[#991b1b] select-none">
        <span className="inline-block h-1.5 w-1.5 bg-[#991b1b]" aria-hidden="true" />
        <span>NOTA EDITORIAL</span>
      </div>

      {/* Área de conteúdo com transição suave de altura e degradê quando recolhido */}
      <div className="relative">
        <div
          id={contentId}
          ref={contentRef}
          style={
            shouldCollapse
              ? {
                  maxHeight: isExpanded
                    ? `${Math.max(contentHeight, COLLAPSED_MAX_HEIGHT) + 32}px`
                    : `${COLLAPSED_MAX_HEIGHT}px`,
                }
              : undefined
          }
          className={`[&>*:last-child]:mb-0 ${
            shouldCollapse
              ? 'overflow-hidden transition-[max-height] duration-300 ease-in-out'
              : ''
          }`}
        >
          {children}
        </div>

        {/* Fade suave na base quando recolhido */}
        {isCollapsed && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#f4f4f5] via-[#f4f4f5]/85 to-transparent"
          />
        )}
      </div>

      {/* Botão discreto de expandir/recolher (oculto em notas curtas) */}
      {shouldCollapse && (
        <div className="mt-4 pt-3 border-t border-zinc-200/80">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={contentId}
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 py-1 text-xs font-mono font-semibold text-zinc-700 hover:text-[#991b1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f4f5]"
          >
            <span>
              {isExpanded ? 'Recolher nota editorial' : 'Ler nota editorial completa'}
            </span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </aside>
  );
}
