import { generateSlug } from './slug';
import { CONSELHO_EDITORIAL_UUID } from './uuid';

export interface AuthorLike {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
}

export interface ArticleLike {
  id?: string | null;
  author_id?: string | null;
  translator_id?: string | null;
  author_name?: string | null;
  author?: AuthorLike | string | null;
  translator?: AuthorLike | string | null;
  status?: string | null;
}

/**
 * Resolve o slug seguro para o link de perfil de um autor (`/autores/[slug]`).
 */
export function resolveAuthorSlug(author?: AuthorLike | null, fallbackName?: string): string {
  const rawSlug = typeof author?.slug === 'string' ? author.slug.trim() : '';
  if (rawSlug) return rawSlug;

  const rawName = (typeof author?.name === 'string' ? author.name : fallbackName || '').trim();
  const slugFromName = generateSlug(rawName);
  if (slugFromName) return slugFromName;

  if (author?.id && typeof author.id === 'string') return author.id;
  return 'conselho-editorial';
}

/**
 * Retorna a URL pública de perfil do autor.
 */
export function getAuthorProfileHref(author?: AuthorLike | null, fallbackName?: string): string {
  return `/autores/${encodeURIComponent(resolveAuthorSlug(author, fallbackName))}`;
}

/**
 * Verifica se um artigo pertence a um autor (como autor principal ou tradutor),
 * comparando UUIDs e, como fallback para registros legados, nome ou slug normalizado.
 */
export function doesArticleBelongToAuthor(
  art: ArticleLike | null | undefined,
  author: AuthorLike | null | undefined
): boolean {
  if (!art || !author) return false;

  // Ignora rascunhos explícitos na listagem/contagem pública
  if (typeof art.status === 'string' && art.status.toLowerCase() === 'draft') {
    return false;
  }

  const authorId = typeof author.id === 'string' ? author.id.trim() : '';
  const authorSlug = generateSlug(
    (typeof author.slug === 'string' && author.slug.trim()) ||
      (typeof author.name === 'string' ? author.name : '')
  );

  // 1. Comparação direta por UUID (author_id ou translator_id)
  if (authorId) {
    if (art.author_id === authorId || art.translator_id === authorId) {
      return true;
    }
    if (
      art.author &&
      typeof art.author === 'object' &&
      art.author.id === authorId
    ) {
      return true;
    }
    if (
      art.translator &&
      typeof art.translator === 'object' &&
      art.translator.id === authorId
    ) {
      return true;
    }
  }

  // 2. Fallback por nome/slug normalizado (caso existam artigos sem author_id preenchido)
  if (authorSlug) {
    const candidates: string[] = [];

    if (typeof art.author_name === 'string' && art.author_name.trim()) {
      candidates.push(art.author_name);
    }
    if (typeof art.author === 'string' && art.author.trim()) {
      candidates.push(art.author);
    } else if (art.author && typeof art.author === 'object') {
      if (art.author.slug) candidates.push(art.author.slug);
      if (art.author.name) candidates.push(art.author.name);
    }
    if (typeof art.translator === 'string' && art.translator.trim()) {
      candidates.push(art.translator);
    } else if (art.translator && typeof art.translator === 'object') {
      if (art.translator.slug) candidates.push(art.translator.slug);
      if (art.translator.name) candidates.push(art.translator.name);
    }

    for (const c of candidates) {
      if (generateSlug(c) === authorSlug) {
        return true;
      }
    }

    // Artigos legados sem author_id e sem nome associado pertencem ao Conselho Editorial
    if (
      !art.author_id &&
      candidates.length === 0 &&
      (authorId === CONSELHO_EDITORIAL_UUID || authorSlug === 'conselho-editorial')
    ) {
      return true;
    }
  }

  return false;
}
