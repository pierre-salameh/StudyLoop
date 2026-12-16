import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/cairo/600.css'
import '@fontsource/cairo/700.css'
import '@fontsource/jetbrains-mono/400.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider'
import { applyTheme, getTheme } from './lib/theme'
import { DEMO } from './lib/demo'
import { getToken, setToken } from './lib/api'

applyTheme(getTheme())

// النسخة التجريبية: الزائر داخل التطبيق مباشرة بلا تسجيل
if (DEMO && !getToken()) setToken('demo')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)