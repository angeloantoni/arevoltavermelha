import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import AuthorDetailClient from './AuthorDetailClient';
import { Author, Article } from '@/lib/types';
import { CONSELHO_EDITORIAL_UUID, isValidUuid } from '@/lib/uuid';
import { generateSlug } from '@/lib/slug';
import { doesArticleBelongToAuthor, ArticleLike } from '@/lib/authorMatching';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface AuthorPageProps {
  params: Promise<{
    slug: string;
  }>;
}

const DEFAULT_CONSELHO_EDITORIAL: Author = {
  id: CONSELHO_EDITORIAL_UUID,
  name: 'Conselho Editorial',
  slug: 'conselho-editorial',
  role: 'Direção Política e Editorial',
  gender: 'institucional',
  bio: 'Órgão de direção política e teórica da revista A Revolta Vermelha.',
  avatar_url: '/logo.webp',
};

/**
 * Busca resiliente de autor por slug, UUID ou nome normalizado (apenas SELECT).
 * Evita passar slugs de texto para colunas UUID no PostgreSQL (causa do erro 404/22P02).
 */
async function findAuthorByParam(rawParam: string): Promise<Author | null> {
  let decoded = rawParam;
  try {
    decoded = decodeURIComponent(rawParam).trim();
  } catch {
    decoded = rawParam.trim();
  }

  const normalizedSlug = generateSlug(decoded);

  try {
    if (supabase) {
      // 1. Busca exata por slug
      const { data: bySlug, error: slugErr } = await supabase
        .from('authors')
        .select('*')
        .eq('slug', decoded)
        .maybeSingle();

      if (!slugErr && bySlug) {
        return bySlug as Author;
      }

      // 2. Busca pelo slug normalizado (caso venha com acentos ou maiúsculas na URL)
      if (normalizedSlug && normalizedSlug !== decoded) {
        const { data: byNormSlug, error: normErr } = await supabase
          .from('authors')
          .select('*')
          .eq('slug', normalizedSlug)
          .maybeSingle();

        if (!normErr && byNormSlug) {
          return byNormSlug as Author;
        }
      }

      // 3. Busca por UUID apenas quando o parâmetro é um UUID válido
      if (isValidUuid(decoded)) {
        const { data: byId, error: idErr } = await supabase
          .from('authors')
          .select('*')
          .eq('id', decoded)
          .maybeSingle();

        if (!idErr && byId) {
          return byId as Author;
        }
      }

      // 4. Fallback seguro: lista autores e compara slug/nome normalizado em memória
      const { data: allAuthors, error: allErr } = await supabase
        .from('authors')
        .select('*');

      if (!allErr && Array.isArray(allAuthors)) {
        const matched = allAuthors.find((a: any) => {
          const aSlug = generateSlug(a?.slug || '');
          const aNameSlug = generateSlug(a?.name || '');
          return (
            (aSlug && aSlug === normalizedSlug) ||
            (aNameSlug && aNameSlug === normalizedSlug) ||
            a?.id === decoded
          );
        });

        if (matched) {
          return matched as Author;
        }
      }
    }
  } catch (err) {
    console.error('Erro protegido ao buscar autor em /autores/[slug]:', err);
  }

  if (
    normalizedSlug === 'conselho-editorial' ||
    decoded === CONSELHO_EDITORIAL_UUID
  ) {
    return DEFAULT_CONSELHO_EDITORIAL;
  }

  return null;
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const author = await findAuthorByParam(slug);

  if (!author) {
    return {
      title: 'Autor Não Encontrado — A Revolta Vermelha',
    };
  }

  return {
    title: `${author.name || 'Autor'} — A Revolta Vermelha`,
    description:
      author.bio || 'Quadro editorial e articulistas da revista A Revolta Vermelha.',
  };
}

export default async function AuthorDetailPage({ params }: AuthorPageProps) {
  const { slug } = await params;
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug).trim();
  } catch {
    decodedSlug = slug.trim();
  }

  const author = await findAuthorByParam(decodedSlug);

  if (!author) {
    notFound();
  }

  let articles: Article[] = [];

  // Busca pública simples em articles (select('*') evita falhas de nome de coluna)
  try {
    if (supabase) {
      const { data: articlesData, error: articlesError } = await supabase
        .from('articles')
        .select('*')
        .order('published_at', { ascending: false });

      if (!articlesError && Array.isArray(articlesData)) {
        articles = articlesData as unknown as Article[];
      } else if (articlesError) {
        console.warn('Aviso ao carregar artigos em /autores/[slug]:', articlesError.message);
      }
    }
  } catch (err) {
    console.error('Falha protegida ao listar artigos do autor:', err);
  }

  // Relacionamento em memória por author_id, translator_id ou fallback por nome/slug
  const authorArticles = articles.filter((art) =>
    doesArticleBelongToAuthor(art as unknown as ArticleLike, author)
  );

  return (
    <AuthorDetailClient
      initialAuthor={author}
      slug={decodedSlug}
      initialArticles={authorArticles}
    />
  );
}
