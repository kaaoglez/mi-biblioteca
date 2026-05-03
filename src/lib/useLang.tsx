'use client';

import { useSyncExternalStore, useCallback, useEffect } from 'react';
import { getTranslations, type Language, type Translations } from './i18n';
export type { Translations } from './i18n';

// ─── External store: language in localStorage ─────────────────
// IMPORTANT: `currentLang` always starts as 'en' to match the server snapshot.
// It is only updated from localStorage AFTER the component mounts (in useEffect),
// preventing any hydration mismatch between server (en) and client (en initially).
let currentLang: Language = 'en';
let listeners: (() => void)[] = [];
let mounted = false;

function subscribe(callback: () => void): () => void {
  listeners.push(callback);
  return () => {
    listeners = listeners.filter(fn => fn !== callback);
  };
}

// Client snapshot — reads from the buffered variable, NOT from localStorage directly.
// This ensures hydration always starts with 'en' on both server and client.
function getSnapshot(): Language {
  return currentLang;
}

// Server always renders in English to match the client's initial value
function getServerSnapshot(): Language {
  return 'en';
}

function emitChange() {
  listeners.forEach(fn => fn());
}

export function getLang(): Language {
  return currentLang;
}

export function setLang(lang: Language): void {
  currentLang = lang;
  localStorage.setItem('mi-biblioteca-lang', lang);
  emitChange();
}

export function toggleLang(): Language {
  const next = currentLang === 'en' ? 'es' : 'en';
  setLang(next);
  return next;
}

// ─── Hook ──────────────────────────────────────────────────────
export function useLang(): { lang: Language; t: Translations; toggle: () => void } {
  // On mount (after hydration), read the stored preference and update if different.
  // This triggers a client-side re-render without any hydration mismatch.
  useEffect(() => {
    if (mounted) return; // Only run once globally
    mounted = true;
    const stored = localStorage.getItem('mi-biblioteca-lang');
    if (stored === 'en' || stored === 'es') {
      if (stored !== currentLang) {
        currentLang = stored;
        emitChange();
      }
    } else {
      // If no stored preference, set to English
      if (currentLang !== 'en') {
        currentLang = 'en';
        localStorage.setItem('mi-biblioteca-lang', 'en');
        emitChange();
      }
    }
  }, []);

  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const t = getTranslations(lang);

  return {
    lang,
    t,
    toggle: useCallback(() => {
      toggleLang();
    }, []),
  };
}
