'use client';

import React from 'react';
import CollapsibleEditorialNote from './CollapsibleEditorialNote';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

type BlockquoteVariant = 'default' | 'nota' | 'destaque' | 'caixa-alta';
type TableAlign = 'left' | 'center' | 'right';

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('//');
}

/**
 * Remove pontuações finais de frase que não pertencem à URL,
 * preservando parênteses balanceados (ex: links da Wikipédia).
 */
function splitAutolinkTrailingPunct(rawUrl: string): { cleanUrl: string; trailing: string } {
  let cleanUrl = rawUrl;
  let trailing = '';

  while (cleanUrl.length > 0) {
    const lastChar = cleanUrl[cleanUrl.length - 1];
    if (/[.,;:!?]/.test(lastChar)) {
      trailing = lastChar + trailing;
      cleanUrl = cleanUrl.slice(0, -1);
      continue;
    }
    if (lastChar === ')') {
      const openCount = (cleanUrl.match(/\(/g) || []).length;
      const closeCount = (cleanUrl.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        trailing = lastChar + trailing;
        cleanUrl = cleanUrl.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { cleanUrl, trailing };
}

/**
 * Renderiza formatação inline em Markdown:
 * - Links: [texto](url)
 * - Código inline: `código`
 * - Autolinks diretos: https://... ou http://...
 * - Negrito + Itálico: ***texto***
 * - Negrito: **texto**
 * - Itálico: *texto*
 */
function renderInlineFormatting(text: string, depth = 0): React.ReactNode {
  if (!text || depth > 3) return text;

  const inlineRegex =
    /(\[[^\]]+\]\([^)]+\)|`[^`]+`|https?:\/\/[^\s<>"]+|\*\*\*[^*]+\*\*\*|\*\*(?:(?!\*\*).)+\*\*|\*[^*\n]+\*)/g;
  const parts = text.split(inlineRegex);

  return parts.map((part, i) => {
    if (!part) return null;

    // Link em Markdown: [texto](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, linkText, linkUrl] = linkMatch;
      const cleanUrl = linkUrl.trim();
      const isExternal = isExternalUrl(cleanUrl);
      return (
        <a
          key={`link-${depth}-${i}`}
          href={cleanUrl}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-[#991b1b] font-medium underline decoration-[#991b1b]/45 underline-offset-4 hover:text-[#18181b] hover:decoration-[#18181b] transition-colors duration-150 break-words"
        >
          {renderInlineFormatting(linkText, depth + 1)}
        </a>
      );
    }

    // Código inline: `código`
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={`code-${depth}-${i}`}
          className="px-1.5 py-0.5 bg-zinc-100 text-[#991b1b] font-mono text-[0.875em] border border-zinc-200 mx-0.5"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    // Autolink direto: https://... ou http://...
    if (/^https?:\/\//i.test(part)) {
      const { cleanUrl, trailing } = splitAutolinkTrailingPunct(part);
      return (
        <React.Fragment key={`autolink-${depth}-${i}`}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#991b1b] font-medium underline decoration-[#991b1b]/45 underline-offset-4 hover:text-[#18181b] hover:decoration-[#18181b] transition-colors duration-150 break-words"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    }

    // Negrito + Itálico: ***texto***
    if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
      return (
        <strong key={`bold-italic-${depth}-${i}`} className="font-bold">
          <em className="italic">{renderInlineFormatting(part.slice(3, -3), depth + 1)}</em>
        </strong>
      );
    }

    // Negrito: **texto**
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`bold-${depth}-${i}`} className="font-bold text-[#18181b]">
          {renderInlineFormatting(part.slice(2, -2), depth + 1)}
        </strong>
      );
    }

    // Itálico: *texto*
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={`italic-${depth}-${i}`} className="italic">
          {renderInlineFormatting(part.slice(1, -1), depth + 1)}
        </em>
      );
    }

    return part;
  });
}

function isHorizontalRule(trimmed: string): boolean {
  return /^(?:[-*_]\s*){3,}$/.test(trimmed);
}

function isUnorderedListItem(trimmed: string): boolean {
  return /^[-*+]\s+/.test(trimmed);
}

function isOrderedListItem(trimmed: string): boolean {
  return /^\d+\.\s+/.test(trimmed);
}

function isTableSeparatorLine(trimmed: string): boolean {
  if (!trimmed.includes('-')) return false;
  return /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  const cleaned = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return cleaned.split('|').map((cell) => cell.trim());
}

function parseTableAlignments(separatorLine: string): TableAlign[] {
  return splitTableRow(separatorLine).map((cell) => {
    const startsColon = cell.startsWith(':');
    const endsColon = cell.endsWith(':');
    if (startsColon && endsColon) return 'center';
    if (endsColon) return 'right';
    return 'left';
  });
}

function trimEmptyEdges(lines: string[]): string[] {
  let start = 0;
  let end = lines.length - 1;
  while (start <= end && lines[start].trim() === '') start++;
  while (end >= start && lines[end].trim() === '') end--;
  return start <= end ? lines.slice(start, end + 1) : [];
}

/**
 * Detecta a tag opcional na primeira linha útil de um bloco de citação (`>`),
 * removendo a tag literal para a renderização final.
 */
function detectBlockquoteVariant(rawLines: string[]): {
  variant: BlockquoteVariant;
  bodyLines: string[];
} {
  const cleaned = trimEmptyEdges(rawLines);
  if (cleaned.length === 0) {
    return { variant: 'default', bodyLines: [] };
  }

  const firstLine = cleaned[0].trim();
  const restLines = cleaned.slice(1);

  // 1. Nota Editorial: [!NOTA], [!NOTA EDITORIAL], **Nota editorial**, **Nota editorial:**
  const notaTagMatch =
    firstLine.match(/^\[!\s*NOTA(?:\s+EDITORIAL)?\s*\](.*)$/i) ||
    firstLine.match(/^\*\*\s*NOTA(?:\s+EDITORIAL|\s+DA\s+REDA[ÇC][ÃA]O)\s*:?\s*\*\*:?\s*(.*)$/i) ||
    firstLine.match(/^NOTA\s+EDITORIAL\s*:\s*(.*)$/i);

  if (notaTagMatch) {
    const remainder = notaTagMatch[1].trim();
    const combined = remainder ? [remainder, ...restLines] : restLines;
    return { variant: 'nota', bodyLines: trimEmptyEdges(combined) };
  }

  // 2. Destaque / Pull Quote: [!DESTAQUE] ou [!PULLQUOTE]
  const destaqueMatch = firstLine.match(/^\[!\s*(?:DESTAQUE|PULLQUOTE)\s*\](.*)$/i);
  if (destaqueMatch) {
    const remainder = destaqueMatch[1].trim();
    const combined = remainder ? [remainder, ...restLines] : restLines;
    return { variant: 'destaque', bodyLines: trimEmptyEdges(combined) };
  }

  // 3. Destaque em Caixa Alta: [!CAIXA-ALTA], [!CAIXA_ALTA], [!IMPACTO]
  const caixaAltaMatch = firstLine.match(/^\[!\s*(?:CAIXA[-\s_]?ALTA|IMPACTO)\s*\](.*)$/i);
  if (caixaAltaMatch) {
    const remainder = caixaAltaMatch[1].trim();
    const combined = remainder ? [remainder, ...restLines] : restLines;
    return { variant: 'caixa-alta', bodyLines: trimEmptyEdges(combined) };
  }

  // 4. Citação direta padrão (> sem tag)
  return { variant: 'default', bodyLines: cleaned };
}

interface ParseOptions {
  insideBlockquote?: boolean;
  keyPrefix?: string;
}

/**
 * Parser estrutural de Markdown que agrupa blocos consecutivos:
 * parágrafos, blockquotes/callouts multiparágrafo, listas (ul/ol),
 * tabelas, blocos de código, imagens e títulos.
 */
function parseMarkdownBlocks(lines: string[], options: ParseOptions = {}): React.ReactNode[] {
  const { insideBlockquote = false, keyPrefix = 'root' } = options;
  const nodes: React.ReactNode[] = [];
  let paragraphBuffer: string[] = [];

  const flushParagraph = (idx: number) => {
    if (paragraphBuffer.length === 0) return;
    const text = paragraphBuffer.join(' ').trim();
    paragraphBuffer = [];
    if (!text) return;

    if (insideBlockquote) {
      nodes.push(
        <p key={`${keyPrefix}-qp-${idx}`} className="mb-3.5 last:mb-0 leading-[inherit] text-inherit">
          {renderInlineFormatting(text)}
        </p>
      );
    } else {
      nodes.push(
        <p
          key={`${keyPrefix}-p-${idx}`}
          className="mb-5 leading-[1.8] text-[#27272a] font-mono text-[1em]"
        >
          {renderInlineFormatting(text)}
        </p>
      );
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Linha vazia finaliza o parágrafo atual
    if (trimmed === '') {
      flushParagraph(i);
      continue;
    }

    // Bloco de código delimitado por ```
    if (trimmed.startsWith('```')) {
      flushParagraph(i);
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      nodes.push(
        <pre
          key={`${keyPrefix}-code-${i}`}
          className="my-7 p-4 sm:p-5 bg-[#18181b] text-zinc-100 font-mono text-[0.85em] leading-relaxed overflow-x-auto border-l-2 border-[#991b1b]"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Bloco de citação / Callout (> ...) — agrupa TODAS as linhas consecutivas iniciadas por >
    if (trimmed.startsWith('>')) {
      flushParagraph(i);
      const quoteStartIdx = i;
      const quoteLines: string[] = [];

      while (i < lines.length && lines[i].trim().startsWith('>')) {
        // Remove apenas o primeiro '>' e no máximo um espaço seguinte
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      // Recua 1 índice pois o for fará i++
      i--;

      const { variant, bodyLines } = detectBlockquoteVariant(quoteLines);
      if (bodyLines.length === 0) continue;

      const innerNodes = parseMarkdownBlocks(bodyLines, {
        insideBlockquote: true,
        keyPrefix: `${keyPrefix}-bq-${quoteStartIdx}`,
      });

      if (variant === 'nota') {
        const plainText = bodyLines.join(' ').trim();
        const hasMultipleBlocks =
          bodyLines.some((l) => l.trim() === '') ||
          bodyLines.some(
            (l) =>
              isUnorderedListItem(l.trim()) ||
              isOrderedListItem(l.trim()) ||
              l.trim().startsWith('>') ||
              l.trim().startsWith('#')
          );
        const isShortNote = !hasMultipleBlocks && plainText.length <= 240;

        nodes.push(
          <CollapsibleEditorialNote
            key={`${keyPrefix}-nota-${quoteStartIdx}`}
            isShort={isShortNote}
          >
            {innerNodes}
          </CollapsibleEditorialNote>
        );
      } else if (variant === 'destaque') {
        nodes.push(
          <blockquote
            key={`${keyPrefix}-destaque-${quoteStartIdx}`}
            className="article-quote article-quote--destaque my-10 border-y border-zinc-200 py-6 px-4 sm:px-8 text-center text-[#18181b] text-[1.25rem] sm:text-[1.35rem] leading-[1.55] font-semibold not-italic normal-case tracking-[-0.01em] [&>*:last-child]:mb-0"
          >
            <span
              className="mx-auto mb-4 block h-[2px] w-10 bg-[#991b1b]"
              aria-hidden="true"
            />
            {innerNodes}
          </blockquote>
        );
      } else if (variant === 'caixa-alta') {
        nodes.push(
          <blockquote
            key={`${keyPrefix}-caixa-alta-${quoteStartIdx}`}
            className="article-quote article-quote--caixa-alta my-9 border-l-2 border-[#991b1b] bg-[#fafafa] py-4 pl-5 pr-4 sm:py-5 sm:pl-6 sm:pr-5 text-[#18181b] uppercase tracking-[0.04em] text-[0.95rem] sm:text-[1.02rem] leading-[1.7] font-medium not-italic [&>*:last-child]:mb-0"
          >
            {innerNodes}
          </blockquote>
        );
      } else {
        nodes.push(
          <blockquote
            key={`${keyPrefix}-quote-${quoteStartIdx}`}
            className="article-quote article-quote--default my-7 border-l-2 border-[#991b1b] bg-[#f8f8f8] px-5 py-4 sm:px-6 sm:py-5 text-[#27272a] text-[1em] leading-[1.75] not-italic normal-case [&>*:last-child]:mb-0"
          >
            {innerNodes}
          </blockquote>
        );
      }
      continue;
    }

    // Tabela em Markdown (GFM)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1].trim())
    ) {
      flushParagraph(i);
      const tableStartIdx = i;
      const headers = splitTableRow(trimmed);
      const alignments = parseTableAlignments(lines[i + 1].trim());
      const rows: string[][] = [];
      i += 2;

      while (i < lines.length && lines[i].trim() !== '' && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i].trim()));
        i++;
      }
      i--;

      const alignClass = (colIdx: number) => {
        const align = alignments[colIdx] || 'left';
        if (align === 'center') return 'text-center';
        if (align === 'right') return 'text-right';
        return 'text-left';
      };

      nodes.push(
        <div
          key={`${keyPrefix}-table-${tableStartIdx}`}
          className="my-8 w-full overflow-x-auto"
        >
          <table className="w-full border-collapse text-[0.875em] leading-relaxed text-[#27272a]">
            <thead>
              <tr className="border-b-2 border-[#18181b] text-[#18181b]">
                {headers.map((header, colIdx) => (
                  <th
                    key={`th-${colIdx}`}
                    className={`py-2.5 px-3 sm:py-3 sm:px-4 font-semibold uppercase tracking-[0.04em] text-[0.8rem] ${alignClass(colIdx)}`}
                  >
                    {renderInlineFormatting(header)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr
                  key={`tr-${rowIdx}`}
                  className="border-b border-zinc-200 hover:bg-zinc-50/70 transition-colors"
                >
                  {headers.map((_, colIdx) => (
                    <td
                      key={`td-${rowIdx}-${colIdx}`}
                      className={`py-2.5 px-3 sm:py-3 sm:px-4 align-top ${alignClass(colIdx)}`}
                    >
                      {renderInlineFormatting(row[colIdx] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Divisor horizontal minimalista (---, ***, ___)
    if (isHorizontalRule(trimmed)) {
      flushParagraph(i);
      nodes.push(
        <hr
          key={`${keyPrefix}-hr-${i}`}
          className="my-10 border-0 border-t border-zinc-200 w-24 mx-auto"
        />
      );
      continue;
    }

    // Títulos (Hierarquia limpa e minimalista sem linhas divisórias pesadas)
    if (trimmed.startsWith('# ')) {
      flushParagraph(i);
      nodes.push(
        <h2
          key={`${keyPrefix}-h1-${i}`}
          className="font-display text-[1.5rem] sm:text-[1.75rem] uppercase tracking-tight text-[#18181b] mt-12 mb-5 leading-[1.2]"
        >
          {renderInlineFormatting(trimmed.slice(2).trim())}
        </h2>
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph(i);
      nodes.push(
        <h3
          key={`${keyPrefix}-h2-${i}`}
          className="font-display text-[1.2rem] sm:text-[1.4rem] uppercase tracking-tight text-[#18181b] mt-10 mb-4 leading-[1.25]"
        >
          {renderInlineFormatting(trimmed.slice(3).trim())}
        </h3>
      );
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph(i);
      nodes.push(
        <h4
          key={`${keyPrefix}-h3-${i}`}
          className="font-mono font-bold text-[1.05rem] sm:text-[1.125rem] tracking-tight text-[#991b1b] mt-8 mb-3 leading-[1.35]"
        >
          {renderInlineFormatting(trimmed.slice(4).trim())}
        </h4>
      );
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      flushParagraph(i);
      nodes.push(
        <h5
          key={`${keyPrefix}-h4-${i}`}
          className="font-mono font-semibold text-[0.95rem] sm:text-[1rem] uppercase tracking-[0.04em] text-[#27272a] mt-6 mb-2.5 leading-[1.4]"
        >
          {renderInlineFormatting(trimmed.slice(5).trim())}
        </h5>
      );
      continue;
    }

    // Imagem em Markdown: ![legenda](url)
    const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch) {
      flushParagraph(i);
      const [, imgAlt, imgSrc] = imgMatch;
      nodes.push(
        <figure
          key={`${keyPrefix}-img-${i}`}
          className="my-8 border border-zinc-200 bg-white p-2"
        >
          <img
            src={imgSrc.trim()}
            alt={imgAlt || 'Imagem do artigo'}
            className="w-full h-auto object-cover max-h-[520px] filter grayscale contrast-125"
            loading="lazy"
          />
          {imgAlt && (
            <figcaption className="text-[0.75rem] font-mono text-zinc-500 mt-2.5 px-2 py-1 text-center">
              {imgAlt}
            </figcaption>
          )}
        </figure>
      );
      continue;
    }

    // Lista não ordenada (- item, * item, + item) agrupada em <ul>
    if (isUnorderedListItem(trimmed)) {
      flushParagraph(i);
      const listStartIdx = i;
      const items: string[] = [];

      while (i < lines.length && isUnorderedListItem(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      i--;

      nodes.push(
        <ul
          key={`${keyPrefix}-ul-${listStartIdx}`}
          className={`${
            insideBlockquote ? 'my-3.5 text-inherit' : 'my-6 text-[#27272a] text-[1em]'
          } pl-5 sm:pl-6 space-y-2.5 list-disc marker:text-[#991b1b]`}
        >
          {items.map((itemText, itemIdx) => (
            <li key={`uli-${itemIdx}`} className="pl-1 leading-[1.75]">
              {renderInlineFormatting(itemText)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Lista ordenada (1. item) agrupada em <ol>
    if (isOrderedListItem(trimmed)) {
      flushParagraph(i);
      const listStartIdx = i;
      const items: string[] = [];

      while (i < lines.length && isOrderedListItem(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      i--;

      nodes.push(
        <ol
          key={`${keyPrefix}-ol-${listStartIdx}`}
          className={`${
            insideBlockquote ? 'my-3.5 text-inherit' : 'my-6 text-[#27272a] text-[1em]'
          } pl-5 sm:pl-6 space-y-2.5 list-decimal marker:text-[#991b1b] marker:font-semibold`}
        >
          {items.map((itemText, itemIdx) => (
            <li key={`oli-${itemIdx}`} className="pl-1 leading-[1.75]">
              {renderInlineFormatting(itemText)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Linha de texto regular: acumula no buffer do parágrafo
    paragraphBuffer.push(trimmed);
  }

  flushParagraph(lines.length);

  return nodes;
}

/**
 * Componente unificado de renderização tipográfica e Markdown editorial.
 * Compartilhado identicamente entre a página pública de leitura (/artigo/[slug])
 * e a aba de Pré-visualização do editor administrativo (/admin/novo e /admin/editar).
 */
export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
  if (!content || !content.trim()) {
    return (
      <div className="py-12 text-center text-neutral-400 font-mono text-xs uppercase">
        Nenhum conteúdo redigido para pré-visualização.
      </div>
    );
  }

  const normalizedLines = content.replace(/\r\n?/g, '\n').split('\n');
  const nodes = parseMarkdownBlocks(normalizedLines);

  return (
    <div className={`article-body font-mono text-[#27272a] antialiased ${className}`}>
      {nodes}
    </div>
  );
}
