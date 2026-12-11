import { Route, Routes, useLocation } from 'react-router-dom'
import { GuestRoute, ProtectedRoute } from './auth/ProtectedRoute'
import ErrorBoundary from './components/ErrorBoundary'
import About from './pages/About'
import CoursePage from './pages/CoursePage'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import LecturePage from './pages/LecturePage'
import Login from './pages/Login'
import NewCourse from './pages/NewCourse'
import NotFound from './pages/NotFound'
import QuizPage from './pages/QuizPage'
import Register from './pages/Register'

export default function App() {
  const { pathname } = useLocation()

  return (
    <ErrorBoundary resetKey={pathname}>
      <Routes>
        <Route path="/" element={<Landing />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/courses/new" element={<NewCourse />} />
          <Route path="/courses/:courseId" element={<CoursePage />} />
          <Route path="/lectures/:lectureId" element={<LecturePage />} />
          <Route path="/attempts/:attemptId" element={<QuizPage />} />
          <Route path="/about" element={<About />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  )
}