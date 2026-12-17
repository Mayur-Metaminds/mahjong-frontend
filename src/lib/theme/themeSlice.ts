import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'mahjerie_theme';

function readInitialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return 'system';
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return mode;
}

export function applyThemeToDom(mode: ThemeMode): void {
  const resolved = resolveTheme(mode);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

interface ThemeState {
  mode: ThemeMode;
}

const initialState: ThemeState = {
  mode: readInitialMode(),
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setThemeMode(state, action: PayloadAction<ThemeMode>) {
      state.mode = action.payload;
      try {
        localStorage.setItem(STORAGE_KEY, action.payload);
      } catch {
        // Ignore storage errors
      }
      applyThemeToDom(action.payload);
    },
    toggleThemeMode(state) {
      const currentResolved = resolveTheme(state.mode);
      const next: ThemeMode = currentResolved === 'dark' ? 'light' : 'dark';
      state.mode = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      applyThemeToDom(next);
    },
  },
});

export const { setThemeMode, toggleThemeMode } = themeSlice.actions;
export const themeReducer = themeSlice.reducer;
