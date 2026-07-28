import React, { useState, useEffect } from 'react';
import { X, Plus, Layers, UserCheck } from 'lucide-react';

export const CreateProjectModal = ({ onClose, onProjectCreated }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const colors = ['#6366f1', '#10b981', '#a855f7', '#f43f5e', '#0ea5e9', '#f59e0b', '#ec4899'];

  useEffect(() => {
    const token = localStorage.getItem('nexus_token');
    fetch('/api/users', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.users) setAvailableUsers(data.users);
      })
      .catch((err) => console.error(err));
  }, []);

  const handleToggleMember = (userId) => {
    if (selectedMembers.includes(userId)) {
      setSelectedMembers(selectedMembers.filter((id) => id !== userId));
    } else {
      setSelectedMembers([...selectedMembers, userId]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          description,
          color,
          memberIds: selectedMembers
        })
      });
      if (res.ok) {
        onProjectCreated();
        onClose();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.1rem' }}>
            <Layers size={20} style={{ color }} /> Create Group Project
          </div>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Project Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Q4 Mobile App Redesign"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                className="form-control"
                placeholder="Briefly describe the objectives and goals..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Color Accent Picker */}
            <div className="form-group">
              <label>Color Badge</label>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.3rem' }}>
                {colors.map((c) => (
                  <div
                    key={c}
                    onClick={() => setColor(c)}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: c,
                      cursor: 'pointer',
                      border: color === c ? '2px solid #ffffff' : 'none',
                      boxShadow: color === c ? `0 0 12px ${c}` : 'none',
                      transition: 'var(--transition-fast)'
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Invite Initial Members */}
            <div className="form-group">
              <label>Invite Team Members</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.4rem', maxHeight: '160px', overflowY: 'auto' }}>
                {availableUsers.map((u) => {
                  const selected = selectedMembers.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      onClick={() => handleToggleMember(u.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justify: 'space-between',
                        padding: '0.5rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        background: selected ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                        border: selected ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <img src={u.avatar} alt={u.name} className="user-avatar" style={{ width: '26px', height: '26px' }} />
                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{u.name} ({u.role})</span>
                      </div>
                      {selected && <UserCheck size={16} style={{ color: 'var(--accent-primary)' }} />}
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
