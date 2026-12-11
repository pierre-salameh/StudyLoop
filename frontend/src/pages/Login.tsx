import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import AuthLayout from '../components/AuthLayout'
import { Alert, Button, Field } from '../components/ui'
import { ApiError } from '../lib/api'
import { useDocumentTitle } from '../lib/useDocumentTitle'


export default function Login() {
  useDocumentTitle('تسجيل الدخول')
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrors({})
    setSubmitting(true)

    try {
      await login({ email, password })
      navigate('/dashboard')
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setErrors(err.errors)
      } else {
        setErrors({ general: ['تعذّر الاتصال بالخادم، حاول مرة أخرى.'] })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="أهلاً بعودتك"
      subtitle="أكمل من حيث توقفت."
      footer={
        <>
          ليس لديك حساب؟{' '}
          <Link to="/register" className="text-accent underline">
            إنشاء حساب
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {errors.general && <Alert>{errors.general[0]}</Alert>}

        <Field
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          error={errors.email?.[0]}
        />
        <Field
          label="كلمة السر"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          error={errors.password?.[0]}
        />

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'جارٍ الدخول...' : 'دخول'}
        </Button>
      </form>
    </AuthLayout>
  )
}