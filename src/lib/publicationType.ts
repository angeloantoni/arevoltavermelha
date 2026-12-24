import { ArticleCategory, PublicationType } from './types';

export interface PublicationTypeOption {
  value: PublicationType;
  label: 'Editorial' | 'Opinião';
}

/**
 * Opções padronizadas de selo/tipo de publicação exibidas no painel /admin.
 * Os valores internos preservam compatibilidade com a restrição CHECK da coluna
 * `publication_type` no banco Supabase, enquanto a interface exibe estritamente
 * "Editorial" e "Opinião".
 */
export const PUBLICATION_TYPE_OPTIONS: PublicationTypeOption[] = [
  { value: 'ARTIGO EDITORIAL', label: 'Editorial' },
  { value: 'ARTIGO DE OPINIÃO', label: 'Opinião' },
];

/**
 * Determina se a publicação pertence à linha editorial/traduções ("Editorial")
 * ou a textos assinados de opinião ("Opinião").
 */
export function isEditorialPublication(
  publicationType?: string | null,
  category?: ArticleCategory | string | null
): boolean {
  const normalizedType = (publicationType || '').trim().toUpperCase();
  const normalizedCat = (category || '').trim().toUpperCase();

  if (normalizedType === 'ARTIGO EDITORIAL' || normalizedType === 'EDITORIAL') {
    return true;
  }

  if (normalizedType === 'ARTIGO DE OPINIÃO' || normalizedType === 'OPINIÃO') {
    // Traduções seguem o selo Editorial conforme diretriz da revista
    return normalizedCat === 'TRADUÇÕES';
  }

  return normalizedCat === 'EDITORIAL' || normalizedCat === 'TRADUÇÕES';
}

/**
 * Retorna o rótulo padronizado exibido nos selos/badges da revista:
 * "Editorial" ou "Opinião".
 */
export function getPublicationTypeLabel(
  publicationType?: string | null,
  category?: ArticleCategory | string | null
): 'Editorial' | 'Opinião' {
  return isEditorialPublication(publicationType, category) ? 'Editorial' : 'Opinião';
}
