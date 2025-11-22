import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout/Layout';
import Dashboard from './pages/Dashboard/Dashboard';
import Workspaces from './pages/Workspaces/Workspaces';
import WorkspaceDetail from './pages/Workspaces/WorkspaceDetail';
import AI from './pages/AI/AI';
import Chat from './pages/AI/Chat';
import Automations from './pages/Automations/Automations';
import Projects from './pages/Projects/Projects';
import Files from './pages/Files/Files';
import Agents from './pages/Agents/Agents';
import Teams from './pages/Teams/Teams';
import Billing from './pages/Billing/Billing';
import Settings from './pages/Settings/Settings';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Landing from './pages/Landing/Landing';
import LoadingSpinner from './components/UI/LoadingSpinner';

function App() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Landing />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <Register />} />
      
      {/* Protected routes */}
      {user && (
        <Route path="/" element={<Layout />}>
          <Route path="dashboard" element={<Dashboard />} />
          
          {/* Workspaces */}
          <Route path="workspaces" element={<Workspaces />} />
          <Route path="workspaces/:id" element={<WorkspaceDetail />} />
          
          {/* AI & Chat */}
          <Route path="ai" element={<AI />} />
          <Route path="ai/chat" element={<Chat />} />
          <Route path="ai/chat/:conversationId" element={<Chat />} />
          
          {/* Automations */}
          <Route path="automations" element={<Automations />} />
          
          {/* Projects & Files */}
          <Route path="projects" element={<Projects />} />
          <Route path="files" element={<Files />} />
          
          {/* Agents */}
          <Route path="agents" element={<Agents />} />
          
          {/* Teams & Billing */}
          <Route path="teams" element={<Teams />} />
          <Route path="billing" element={<Billing />} />
          
          {/* Settings */}
          <Route path="settings" element={<Settings />} />
        </Route>
      )}
      
      {/* Catch all route */}
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default App;