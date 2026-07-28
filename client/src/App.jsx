import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { Navbar } from './components/Navbar';
import { ProjectList } from './components/ProjectList';
import { BoardView } from './components/BoardView';
import { AuthModal } from './components/AuthModal';
import { CreateProjectModal } from './components/CreateProjectModal';

const MainApp = () => {
  const { user, loading } = useAuth();
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);

  // Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);

  const fetchProjects = async () => {
    const token = localStorage.getItem('nexus_token');
    if (!token) return;
    try {
      const res = await fetch('/api/projects', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects);
        // If active project is selected, update reference
        if (activeProject) {
          const updated = data.projects.find((p) => p.id === activeProject.id);
          if (updated) setActiveProject(updated);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProjects();
    } else {
      setProjects([]);
      setActiveProject(null);
    }
  }, [user]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: 'var(--text-muted)' }}>
        Loading NexusBoard Workspace...
      </div>
    );
  }

  return (
    <div className="app-container">
      <Navbar
        activeProject={activeProject}
        onGoHome={() => setActiveProject(null)}
        onOpenCreateProject={() => {
          if (!user) setShowAuthModal(true);
          else setShowCreateProjectModal(true);
        }}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      <main className="main-layout">
        {!user ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem', maxWidth: '600px', margin: '0 auto' }}>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '1rem', background: 'linear-gradient(135deg, #a5b4fc, #c084fc)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Real-time Team Collaboration & Task Boards
            </h1>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', marginBottom: '2rem' }}>
              Manage group projects, assign team tasks, communicate with live comments, and stay synchronized with real-time WebSockets.
            </p>
            <button className="btn btn-primary" style={{ padding: '0.85rem 2rem', fontSize: '1rem' }} onClick={() => setShowAuthModal(true)}>
              Sign In or Try Demo Accounts
            </button>
          </div>
        ) : activeProject ? (
          <BoardView
            project={activeProject}
            onRefreshProject={fetchProjects}
          />
        ) : (
          <ProjectList
            projects={projects}
            onSelectProject={(proj) => setActiveProject(proj)}
            onCreateProjectClick={() => setShowCreateProjectModal(true)}
          />
        )}
      </main>

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
      {showCreateProjectModal && (
        <CreateProjectModal
          onClose={() => setShowCreateProjectModal(false)}
          onProjectCreated={() => {
            fetchProjects();
          }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <MainApp />
      </SocketProvider>
    </AuthProvider>
  );
}
