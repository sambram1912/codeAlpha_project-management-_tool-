import React from 'react';
import { useSocket } from '../context/SocketContext';
import { Bell, CheckCheck, X, ArrowRight } from 'lucide-react';

export const NotificationsModal = ({ onClose }) => {
  const { notifications, markAllNotificationsRead } = useSocket();

  return (
    <div className="notifications-popover">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justify: 'space-between',
          padding: '1rem 1.25rem',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'rgba(255, 255, 255, 0.02)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.95rem' }}>
          <Bell size={18} style={{ color: 'var(--accent-primary)' }} /> Notifications
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
            onClick={markAllNotificationsRead}
          >
            <CheckCheck size={14} /> Mark all read
          </button>
          <button className="btn-icon" style={{ padding: '2px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>

      <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
        {notifications.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No notifications yet. You're all caught up!
          </div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`notif-item ${!n.read ? 'unread' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-main)' }}>{n.title}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                  {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
export default NotificationsModal;
