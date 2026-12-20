// src/App.js
// The map of the whole dashboard: which address shows which page.
// Everything except /login is wrapped in <ProtectedRoute>, so a visitor who is
// not logged in is always sent to the login page.
import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Overview from './pages/Overview';
import Projects from './pages/Projects';
import ProjectForm from './pages/ProjectForm';
import Messages from './pages/Messages';
import Settings from './pages/Settings';
import { Achievements, Categories, Education, Experience, Skills, Technologies } from './pages/simplePages';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Overview />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/new" element={<ProjectForm />} />
        <Route path="projects/:id" element={<ProjectForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="technologies" element={<Technologies />} />
        <Route path="education" element={<Education />} />
        <Route path="experience" element={<Experience />} />
        <Route path="skills" element={<Skills />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="messages" element={<Messages />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      {/* any address that does not exist shows the 404 page */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
