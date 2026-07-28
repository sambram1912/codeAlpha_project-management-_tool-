import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Bell, Zap, LogOut, UserCheck, Layers, Plus, Users } from 'lucide-react';
import NotificationsModal from './NotificationsModal';
import { TeamMembersModal } from './TeamMembersModal';

export const Navbar = ({ activeProject, onGoHome, onOpenCreateProject, onOpenAuth }) => {
  const { user, logout, login } = useAuth();
  const { isConnected, unreadCount } = useSocket();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showTeamMembers, setShowTeamMembers] = useState(false);

  const demoUsers = [
    { name: 'Alex Rivera', email: 'alex@nexus.io', role: 'Product Manager' },
    { name: 'Sarah Chen', email: 'sarah@nexus.io', role: 'Lead Engineer' },
    { name: 'Marcus Vance', email: 'marcus@nexus.io', role: 'UI/UX Designer' },
    { name: 'Elena Rostova', email: 'elena@nexus.io', role: 'QA Lead' }
  ];

  const handleSwitchDemoUser = async (email) => {
    try {
      await login(email, 'password123');
      setShowUserMenu(false);
    } catch (err) {
      console.error('Failed to switch demo user:', err);
    }
  };

  return (
    <nav className="navbar">
      <div className="nav-brand" onClick={onGoHome}>
        <div className="nav-brand-icon">
          <Zap size={22} />
        </div>
        <span>NexusBoard</span>
      </div>

      {activeProject && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onGoHome}>
            <Layers size={16} /> All Projects
          </button>
          <span style={{ color: 'var(--text-subtle)' }}>/</span>
          <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{activeProject.title}</span>
        </div>
      )}

      <div className="nav-actions">
        {/* Real-time socket indicator */}
        <div
          title={isConnected ? 'Real-time WebSocket connected' : 'Connecting WebSocket...'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.75rem',
            color: isConnected ? 'var(--accent-teal)' : 'var(--accent-amber)',
            background: 'rgba(255, 255, 255, 0.04)',
            padding: '0.35rem 0.75rem',
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <span className={isConnected ? 'online-pulse' : ''} />
          {isConnected ? 'Live Syncing' : 'Connecting...'}
        </div>

        {user ? (
          <>
            <button className="btn btn-secondary" onClick={() => setShowTeamMembers(true)}>
              <Users size={16} /> Team Members
            </button>

            <button className="btn btn-primary" onClick={onOpenCreateProject}>
              <Plus size={16} /> New Project
            </button>

            {/* Notification Bell */}
            <div style={{ position: 'relative' }}>
              <button
                className="btn-icon"
                onClick={() => setShowNotifs(!showNotifs)}
                title="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="badge-counter">{unreadCount}</span>}
              </button>
              {showNotifs && <NotificationsModal onClose={() => setShowNotifs(false)} />}
            </div>

            {showTeamMembers && <TeamMembersModal onClose={() => setShowTeamMembers(false)} />}

            {/* User Profile & Demo Switcher */}
            <div style={{ position: 'relative' }}>
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}
                onClick={() => setShowUserMenu(!showUserMenu)}
              >
                <img src={user.avatar} alt={user.name} className="user-avatar" />
                <div style={{ display: 'none', mdDisplay: 'block' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{user.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{user.role}</div>
                </div>
              </div>

              {showUserMenu && (
                <div
                  style={{
                    position: 'absolute',
                    top: '50px',
                    right: 0,
                    width: '240px',
                    background: '#0f172a',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-lg)',
                    padding: '0.75rem',
                    zIndex: 200
                  }}
                >
                  <div style={{ padding: '0.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{user.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
                  </div>

                  <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', textTransform: 'uppercase', padding: '0.3rem 0.5rem', fontWeight: 700 }}>
                      Switch Demo User (Live Testing)
                    </div>
                    {demoUsers.map((d) => (
                      <div
                        key={d.email}
                        onClick={() => handleSwitchDemoUser(d.email)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.5rem',
                          borderRadius: 'var(--radius-md)',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          background: user.email === d.email ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                          color: user.email === d.email ? 'var(--accent-primary)' : 'var(--text-muted)'
                        }}
                      >
                        <UserCheck size={14} />
                        <span>{d.name} ({d.role.split(' ')[0]})</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-subtle)', pt: '0.5rem' }}>
                    <button
                      className="btn btn-danger"
                      style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
                      onClick={logout}
                    >
                      <LogOut size={16} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <button className="btn btn-primary" onClick={onOpenAuth}>
            Sign In / Demo Login
          </button>
        )}
      </div>
    </nav>
  );
};
