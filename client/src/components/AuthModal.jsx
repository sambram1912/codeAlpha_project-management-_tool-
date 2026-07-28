import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, User, Lock, Mail, Zap, UserCheck } from 'lucide-react';

export const AuthModal = ({ onClose }) => {
  const { login, signup } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Engineer');
  const [error, setError] = useState('');

  const demoUsers = [
    { name: 'Alex Rivera', email: 'alex@nexus.io', role: 'Product Manager', color: '#6366f1' },
    { name: 'Sarah Chen', email: 'sarah@nexus.io', role: 'Lead Engineer', color: '#10b981' },
    { name: 'Marcus Vance', email: 'marcus@nexus.io', role: 'UI/UX Designer', color: '#a855f7' },
    { name: 'Elena Rostova', email: 'elena@nexus.io', role: 'QA Lead', color: '#f43f5e' }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isSignUp) {
        await signup(name, email, password, role);
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleQuickDemoLogin = async (demoEmail) => {
    setError('');
    try {
      await login(demoEmail, 'password123');
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.1rem', fontWeight: 800 }}>
            <Zap size={20} style={{ color: 'var(--accent-primary)' }} />
            {isSignUp ? 'Create Nexus Account' : 'Sign In to NexusBoard'}
          </div>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="modal-body">
          {/* Quick Demo Login Shortcuts */}
          <div style={{ marginBottom: '1.25rem', background: 'rgba(99, 102, 241, 0.08)', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#a5b4fc', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              ⚡ 1-Click Demo Login (Instant Access)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
              {demoUsers.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => handleQuickDemoLogin(d.email)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.4rem 0.6rem',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <UserCheck size={14} style={{ color: d.color }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{d.name.split(' ')[0]}</div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{d.role.split(' ')[0]}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div style={{ textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.75rem', margin: '0.85rem 0' }}>
            OR SIGN IN WITH EMAIL
          </div>

          {error && (
            <div style={{ background: 'rgba(244, 63, 94, 0.15)', color: '#fda4af', padding: '0.6rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {isSignUp && (
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Alex Rivera"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                className="form-control"
                placeholder="alex@nexus.io"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {isSignUp && (
              <div className="form-group">
                <label>Job Role</label>
                <select className="select-input" style={{ width: '100%', padding: '0.65rem' }} value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="Product Manager">Product Manager</option>
                  <option value="Lead Engineer">Lead Engineer</option>
                  <option value="UI/UX Designer">UI/UX Designer</option>
                  <option value="QA Specialist">QA Specialist</option>
                </select>
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem', padding: '0.75rem' }}>
              {isSignUp ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
            <span
              style={{ color: 'var(--accent-primary)', fontWeight: 700, cursor: 'pointer' }}
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError('');
              }}
            >
              {isSignUp ? 'Sign In' : 'Sign Up'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
