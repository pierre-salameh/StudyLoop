import { Component, type ErrorInfo, type ReactNode } from 'react'
import StatePanel from './StatePanel'
import { linkButton } from './ui'

interface Props {
  children: ReactNode
  resetKey?: string
}

interface State {
  failed: boolean
}

// يلتقط أي خطأ غير متوقع أثناء رسم الصفحة، فلا تظهر شاشة بيضاء
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error:', error, info.componentStack)
  }

  // عند الانتقال إلى صفحة أخرى نعيد المحاولة تلقائياً
  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="mx-auto max-w-xl px-5 py-24">
        <StatePanel
          kind="error"
          title="حدث خطأ غير متوقع في الواجهة"
          text="لم تضع بياناتك. أعد تحميل الصفحة، وإن تكرر الأمر فارجع إلى الرئيسية."
          action={
            <div className="flex gap-3">
              <button onClick={() => window.location.reload()} className={linkButton('primary')}>
                إعادة التحميل
              </button>
              <a href="/" className={linkButton('ghost')}>
                الرئيسية
              </a>
            </div>
          }
        />
      </div>
    )
  }
}