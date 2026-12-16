import { DEMO } from './demo'
import { ApiError } from './errors'

export { ApiError }

const TOKEN_KEY = 'studyloop_token'

export const UNAUTHORIZED_EVENT = 'studyloop:unauthorized'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

// رسائل عربية واضحة بدل رسائل Laravel الإنجليزية الافتراضية
const fallbackMessage = (status: number) => {
  if (status === 0) return 'تعذّر الاتصال بالخادم. تأكد أنه يعمل ثم أعد المحاولة.'
  if (status === 401) return 'انتهت الجلسة. سجّل الدخول من جديد.'
  if (status === 403) return 'لا تملك صلاحية لهذا الإجراء.'
  if (status === 404) return 'المطلوب غير موجود.'
  if (status === 429) return 'طلبات كثيرة في وقت قصير. انتظر قليلاً ثم أعد المحاولة.'
  if (status >= 500) return 'حدث خطأ في الخادم. حاول بعد قليل.'

  return 'حدث خطأ غير متوقع.'
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  // النسخة التجريبية: لا خادم، والمحوّل يخدم المحتوى المصدَّر من المتصفح نفسه
  if (DEMO) {
    const { demoApi } = await import('../demo/demoApi')

    return demoApi<T>(path, options)
  }

  const token = getToken()
  const isAuthCall = path === '/login' || path === '/register'

  let res: Response

  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  } catch {
    // الخادم متوقف أو الشبكة مقطوعة
    throw new ApiError(0, fallbackMessage(0))
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    // جلسة منتهية أثناء الاستخدام: نمسح التوكن ونُعلم التطبيق ليعيدك إلى الدخول
    if (res.status === 401 && !isAuthCall) {
      clearToken()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }

    const useFallback =
      (res.status === 401 && !isAuthCall) ||
      res.status === 403 ||
      res.status === 404 ||
      res.status === 429 ||
      res.status >= 500

    throw new ApiError(
      res.status,
      useFallback ? fallbackMessage(res.status) : (data.message ?? fallbackMessage(res.status)),
      data.errors ?? {},
    )
  }

  return data as T
}