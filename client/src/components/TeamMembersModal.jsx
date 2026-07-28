import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  Users,
  UserPlus,
  Search,
  X,
  UserCheck,
  Mail,
  Briefcase,
  CheckCircle
} from 'lucide-react';

export const TeamMembersModal = ({ onClose, onMemberAdded }) => {
  const { user: currentUser, login } = useAuth();
  const { socket } = useSocket();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('list');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Software Engineer',
    avatar: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('nexus_token');
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMembers(data.users || []);
      }
    } catch (err) {
      console.error('Error loading team members:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  // Real-time backend updates via Socket.IO
  useEffect(() => {
    if (!socket) return;
    const handleUserAdded = (newUser) => {
      setMembers((prev) => {
        if (prev.some((u) => u.id === newUser.id)) return prev;
        return [...prev, newUser];
      });
    };
    socket.on('user_added', handleUserAdded);
    return () => {
      socket.off('user_added', handleUserAdded);
    };
  }, [socket]);

  const handleSwitchUser = async (email) => {
    try {
      await login(email, 'password123');
      onClose();
    } catch (err) {
      console.error('Failed to switch user:', err);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      setError('Please provide both name and email.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      setSuccessMsg('');
      const token = localStorage.getItem('nexus_token');
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save member to database');
      }

      setSuccessMsg(`Member ${data.user.name} saved to database!`);
      setFormData({ name: '', email: '', role: 'Software Engineer', avatar: '' });
      fetchMembers();
      if (onMemberAdded) onMemberAdded();

      setTimeout(() => {
        setSuccessMsg('');
        setActiveTab('list');
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMembers = members.filter((m) => {
    const query = searchQuery.toLowerCase();
    return (
      m.name.toLowerCase().includes(query) ||
      m.email.toLowerCase().includes(query) ||
      (m.role && m.role.toLowerCase().includes(query))
    );
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content team-modal" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-primary)' }}>
              <Users size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>Team Members Database</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                {members.length} team members stored in database
              </p>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Tab Selector */}
        <div className="team-tab-bar">
          <button
            className={`btn ${activeTab === 'list' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem' }}
            onClick={() => setActiveTab('list')}
          >
            <Users size={15} /> All Members ({members.length})
          </button>
          <button
            className={`btn ${activeTab === 'add' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem' }}
            onClick={() => setActiveTab('add')}
          >
            <UserPlus size={15} /> Add New Member
          </button>
        </div>

        {/* Body Content */}
        <div className="modal-body" style={{ overflowY: 'auto', padding: '1.25rem', flex: 1 }}>
          {activeTab === 'list' && (
            <>
              <div style={{ position: 'relative', marginBottom: '1rem' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }} />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search members by name, email, or role..."
                  style={{ paddingLeft: '2.4rem' }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {loading ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Loading database records...
                </div>
              ) : filteredMembers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  No members found.
                </div>
              ) : (
                <div className="team-members-grid">
                  {filteredMembers.map((m) => {
                    const isSelf = currentUser?.id === m.id;
                    return (
                      <div key={m.id} className={`team-member-card ${isSelf ? 'is-self' : ''}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <img
                            src={m.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(m.name)}`}
                            alt={m.name}
                            className="user-avatar"
                            style={{ width: '40px', height: '40px', borderRadius: '50%' }}
                          />
                          <div style={{ overflow: 'hidden' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.875rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {m.name} {isSelf && <span style={{ fontSize: '0.65rem', background: 'var(--accent-primary)', color: '#fff', padding: '1px 5px', borderRadius: '10px', marginLeft: '4px' }}>You</span>}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--accent-teal)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '1px' }}>
                              <Briefcase size={12} /> {m.role || 'Member'}
                            </div>
                            <div style={{ fontSize: '0.725rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <Mail size={12} /> {m.email}
                            </div>
                          </div>
                        </div>

                        {!isSelf ? (
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem', width: '100%', justifyContent: 'center' }}
                            onClick={() => handleSwitchUser(m.email)}
                          >
                            <UserCheck size={14} /> Switch User Context
                          </button>
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: 'var(--accent-primary)', textAlign: 'center', fontWeight: 600 }}>
                            ✓ Active Session
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'add' && (
            <form onSubmit={handleAddMember} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid var(--accent-rose)', color: 'var(--accent-rose)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', fontSize: '0.825rem' }}>
                  {error}
                </div>
              )}

              {successMsg && (
                <div style={{ background: 'rgba(16, 185, 129, 0.15)', border: '1px solid var(--accent-emerald)', color: 'var(--accent-emerald)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-md)', fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CheckCircle size={16} /> {successMsg}
                </div>
              )}

              <div>
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Alex Vance"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="e.g. alex.vance@nexus.io"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label">Role / Job Title</label>
                <select
                  className="select-input"
                  style={{ width: '100%' }}
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                >
                  <option value="Software Engineer">Software Engineer</option>
                  <option value="Product Manager">Product Manager</option>
                  <option value="UI/UX Designer">UI/UX Designer</option>
                  <option value="QA Engineer">QA Engineer</option>
                  <option value="DevOps Engineer">DevOps Engineer</option>
                  <option value="Backend Developer">Backend Developer</option>
                  <option value="Frontend Developer">Frontend Developer</option>
                  <option value="Full Stack Developer">Full Stack Developer</option>
                  <option value="Mobile Developer">Mobile Developer</option>
                  <option value="Data Scientist">Data Scientist</option>
                  <option value="Cyber Security Specialist">Cyber Security Specialist</option>
                  <option value="Marketing Lead">Marketing Lead</option>
                </select>
              </div>

              <div>
                <label className="form-label">Avatar Image URL (Optional)</label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="Leave blank for auto-generated avatar"
                  value={formData.avatar}
                  onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} disabled={submitting}>
                  {submitting ? 'Saving to Database...' : 'Save Member to Database'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('list')}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamMembersModal;
