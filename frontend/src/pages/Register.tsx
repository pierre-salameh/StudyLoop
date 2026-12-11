import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import AuthLayout from '../components/AuthLayout'
import { Alert, Button, Field } from '../components/ui'
import { ApiError } from '../lib/api'
import { useDocumentTitle } from '../lib/useDocumentTitle'


const fields = [
  { name: 'name', label: 'الاسم', type: 'text', complete: 'name' },
  { name: 'email', label: 'البريد الإلكتروني', type: 'email', complete: 'email' },
  { name: 'password', label: 'كلمة السر', type: 'password', complete: 'new-password' },
  {
    name: 'password_confirmation',
    label: 'تأكيد كلمة السر',
    type: 'password',
    complete: 'new-password',
  },
] as const

export default function Register() {
  useDocumentTitle('إنشاء حساب')
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
  })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrors({})
    setSubmitting(true)

    try {
      await register(form)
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
      title="ابدأ حلقتك الأولى"
      subtitle="حساب واحد لكل محاضراتك."
      footer={
        <>
          لديك حساب؟{' '}
          <Link to="/login" className="text-accent underline">
            تسجيل الدخول
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {errors.general && <Alert>{errors.general[0]}</Alert>}

        {fields.map((f) => (
          <Field
            key={f.name}
            label={f.label}
            type={f.type}
            dir={f.type === 'text' ? undefined : 'ltr'}
            autoComplete={f.complete}
            value={form[f.name]}
            onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
            required
            error={errors[f.name]?.[0]}
          />
        ))}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
        </Button>
      </form>
    </AuthLayout>
  )
}