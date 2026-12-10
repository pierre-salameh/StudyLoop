import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestRoute, ProtectedRoute } from './auth/ProtectedRoute'
import CoursePage from './pages/CoursePage'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import LecturePage from './pages/LecturePage'
import Login from './pages/Login'
import QuizPage from './pages/QuizPage'
import Register from './pages/Register'
import NewCourse from './pages/NewCourse'

export default function App() {
  return (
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
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}