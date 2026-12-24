import { AuthorGender } from './types';

export interface GenderOption {
  value: AuthorGender;
  label: string;
}

export const GENDER_OPTIONS: GenderOption[] = [
  { value: 'feminino', label: 'Feminino (ex.: Autora, Tradutora, Editora)' },
  { value: 'masculino', label: 'Masculino (ex.: Autor, Tradutor, Editor)' },
  { value: 'nao_binario', label: 'Não-binário / Neutro (ex.: Autor(a), Tradutor(a), Editor(a))' },
  { value: 'institucional', label: 'Coletivo / Institucional (ex.: Conselho Editorial, Direção)' },
];

interface InflectionEntry {
  pattern: RegExp;
  masculino: string;
  feminino: string;
  nao_binario: string;
}

/**
 * Regras de flexão gramatical para funções e adjetivos editoriais comuns.
 * Usa fronteiras Unicode (`[^\p{L}]`) para evitar alterar palavras derivadas
 * como "Editorial", "Autoria" ou "Autoridade".
 */
const ROLE_INFLECTIONS: InflectionEntry[] = [
  {
    pattern: /(^|[^\p{L}])(tradutor(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'tradutor',
    feminino: 'tradutora',
    nao_binario: 'tradutor(a)',
  },
  {
    pattern: /(^|[^\p{L}])(autor(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'autor',
    feminino: 'autora',
    nao_binario: 'autor(a)',
  },
  {
    pattern: /(^|[^\p{L}])(editor(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'editor',
    feminino: 'editora',
    nao_binario: 'editor(a)',
  },
  {
    pattern: /(^|[^\p{L}])(revisor(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'revisor',
    feminino: 'revisora',
    nao_binario: 'revisor(a)',
  },
  {
    pattern: /(^|[^\p{L}])(pesquisador(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'pesquisador',
    feminino: 'pesquisadora',
    nao_binario: 'pesquisador(a)',
  },
  {
    pattern: /(^|[^\p{L}])(coordenador(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'coordenador',
    feminino: 'coordenadora',
    nao_binario: 'coordenador(a)',
  },
  {
    pattern: /(^|[^\p{L}])(colaborador(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'colaborador',
    feminino: 'colaboradora',
    nao_binario: 'colaborador(a)',
  },
  {
    pattern: /(^|[^\p{L}])(historiador(?:a|\(a\))?)(?=$|[^\p{L}])/giu,
    masculino: 'historiador',
    feminino: 'historiadora',
    nao_binario: 'historiador(a)',
  },
  {
    pattern: /(^|[^\p{L}])(hist[óo]ric(?:o|a|o\(a\)))(?=$|[^\p{L}])/giu,
    masculino: 'histórico',
    feminino: 'histórica',
    nao_binario: 'histórico(a)',
  },
  {
    pattern: /(^|[^\p{L}])(convidad(?:o|a|o\(a\)))(?=$|[^\p{L}])/giu,
    masculino: 'convidado',
    feminino: 'convidada',
    nao_binario: 'convidado(a)',
  },
];

function applyOriginalCasing(originalWord: string, targetLower: string): string {
  const lettersOnly = originalWord.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (!lettersOnly) return targetLower;

  // TUDO EM MAIÚSCULAS (ex.: TRADUTOR -> TRADUTORA / TRADUTOR(A))
  if (lettersOnly === lettersOnly.toUpperCase() && lettersOnly !== lettersOnly.toLowerCase()) {
    return targetLower.toUpperCase();
  }

  // Capitalizado / Title Case (ex.: Tradutor -> Tradutora / Tradutor(a))
  const firstChar = originalWord[0];
  if (firstChar && firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
    return targetLower.charAt(0).toUpperCase() + targetLower.slice(1);
  }

  // Minúsculas (ex.: tradutor -> tradutora / tradutor(a))
  return targetLower;
}

/**
 * Normaliza o valor do campo `gender` com fallback seguro.
 */
export function normalizeGender(gender?: string | null): AuthorGender | null {
  if (!gender || typeof gender !== 'string') return null;
  const g = gender.trim().toLowerCase();
  if (g === 'feminino' || g === 'masculino' || g === 'nao_binario' || g === 'institucional') {
    return g;
  }
  return null;
}

/**
 * Flexiona automaticamente termos comuns de função editorial conforme o gênero
 * selecionado, preservando a capitalização original e mantendo termos neutros ou
 * institucionais intactos.
 */
export function formatAuthorRole(role?: string | null, gender?: string | null): string {
  if (!role || typeof role !== 'string') return '';
  const trimmed = role.trim();
  if (!trimmed) return '';

  const normalized = normalizeGender(gender);
  if (!normalized || normalized === 'institucional') {
    return trimmed;
  }

  let result = trimmed;
  for (const entry of ROLE_INFLECTIONS) {
    const replacementBase = entry[normalized];
    result = result.replace(entry.pattern, (_match, prefix: string, word: string) => {
      return `${prefix}${applyOriginalCasing(word, replacementBase)}`;
    });
  }

  return result;
}

/**
 * Formata o rótulo da seção biográfica ao final do artigo ("SOBRE O AUTOR" / "SOBRE A AUTORA").
 */
export function formatAboutAuthorHeading(gender?: string | null): string {
  const normalized = normalizeGender(gender);
  if (normalized === 'feminino') return 'SOBRE A AUTORA';
  if (normalized === 'masculino') return 'SOBRE O AUTOR';
  if (normalized === 'institucional') return 'SOBRE A AUTORIA';
  return 'SOBRE O AUTOR / AUTORA';
}

/**
 * Retorna um rótulo legível do gênero para exibição administrativa.
 */
export function getGenderBadgeLabel(gender?: string | null): string {
  const normalized = normalizeGender(gender);
  if (normalized === 'feminino') return 'Feminino';
  if (normalized === 'masculino') return 'Masculino';
  if (normalized === 'nao_binario') return 'Não-binário / Neutro';
  if (normalized === 'institucional') return 'Institucional';
  return 'Padrão';
}
