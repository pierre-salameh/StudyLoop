export type Theme = 'dark' | 'light'

const KEY = 'studyloop_theme'

export function getTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY)

    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // التخزين غير متاح، نعود إلى الافتراضي
  }

  return 'dark'
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme

  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // لا بأس إن تعذّر الحفظ
  }
}