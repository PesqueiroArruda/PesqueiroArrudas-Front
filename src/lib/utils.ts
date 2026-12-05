import type { ChangeEvent } from 'react';
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const LOWERCASE_CONNECTORS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'sem', 'para', 'ao', 'a', 'no', 'na']);

export type CapitalizeMode = 'words' | 'sentence';

// Coloca em maiúscula a primeira letra de cada palavra (e depois de hífen),
// sem mexer no resto do que foi digitado. Conectores como "de" e "da" ficam em minúsculo,
// menos quando abrem o texto.
export function capitalizeWords(value: string): string {
  return value.replace(/(^|[\s-])(\p{L}[\p{L}\p{M}]*)/gu, (match, sep: string, word: string, offset: number) => {
    const isFirst = offset === 0;
    if (!isFirst && sep !== '-' && LOWERCASE_CONNECTORS.has(word.toLowerCase())) {
      return match;
    }
    return `${sep}${word.charAt(0).toUpperCase()}${word.slice(1)}`;
  });
}

// Só a primeira letra do texto e a primeira depois de ponto final, para observações e descrições.
export function capitalizeSentence(value: string): string {
  return value.replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_m, sep: string, letter: string) => `${sep}${letter.toUpperCase()}`);
}

export function applyCapitalize(value: string, mode: CapitalizeMode): string {
  return mode === 'words' ? capitalizeWords(value) : capitalizeSentence(value);
}

// Ajusta o valor do campo dentro do próprio evento antes de repassar o onChange,
// assim funciona tanto com estado controlado quanto com react-hook-form.
export function capitalizeOnChange<T extends HTMLInputElement | HTMLTextAreaElement>(
  mode: CapitalizeMode,
  handler?: (e: ChangeEvent<T>) => void,
) {
  return (e: ChangeEvent<T>) => {
    const target = e.target;
    const next = applyCapitalize(target.value, mode);
    if (next !== target.value) {
      const { selectionStart, selectionEnd } = target;
      target.value = next;
      try {
        target.setSelectionRange(selectionStart, selectionEnd);
      } catch {
        // alguns tipos de input não aceitam seleção
      }
    }
    handler?.(e);
  };
}
