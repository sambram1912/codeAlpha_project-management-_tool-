import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  X,
  MessageSquare,
  User,
  Calendar,
  Tag,
  Trash2,
  Send,
  Plus,
  CheckSquare,
  Clock
} from 'lucide-react';

export const TaskModal = ({ taskId, projectId, columns, members, onClose, onRefreshBoard }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);

  // Edit fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState('');
  const [columnId, setColumnId] = useState('');
  const [assigneeIds, setAssigneeIds] = useState([]);

  // Comments & Checklists
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [typingStatus, setTypingStatus] = useState('');
  const [checklists, setChecklists] = useState([]);
  const [newChecklistItem, setNewChecklistItem] = useState('');

  const typingTimeoutRef = useRef(null);

  const fetchTaskDetails = async () => {
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch(`/api/tasks/${taskId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTask(data.task);
        setTitle(data.task.title);
        setDescription(data.task.description || '');
        setPriority(data.task.priority || 'Medium');
        setDueDate(data.task.due_date || '');
        setColumnId(data.task.column_id);
        setAssigneeIds(data.task.assignees?.map((a) => a.id) || []);
        setComments(data.task.comments || []);
        setChecklists(data.task.checklist || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTaskDetails();
  }, [taskId]);

  // WebSocket listeners for comment updates and typing status
  useEffect(() => {
    if (!socket) return;

    const handleCommentAdded = (data) => {
      if (data.taskId === parseInt(taskId)) {
        setComments((prev) => [...prev, data.comment]);
      }
    };

    const handleCommentDeleted = (data) => {
      if (data.taskId === parseInt(taskId)) {
        setComments((prev) => prev.filter((c) => c.id !== data.commentId));
      }
    };

    const handleUserTyping = (data) => {
      if (data.taskId === parseInt(taskId)) {
        if (data.isTyping && data.userName !== user?.name) {
          setTypingStatus(`${data.userName} is typing a comment...`);
        } else {
          setTypingStatus('');
        }
      }
    };

    socket.on('comment_added', handleCommentAdded);
    socket.on('comment_deleted', handleCommentDeleted);
    socket.on('user_typing_status', handleUserTyping);

    return () => {
      socket.off('comment_added', handleCommentAdded);
      socket.off('comment_deleted', handleCommentDeleted);
      socket.off('user_typing_status', handleUserTyping);
    };
  }, [socket, taskId, user?.name]);

  const handleSaveDetails = async () => {
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          description,
          priority,
          due_date: dueDate,
          column_id: columnId,
          assignee_ids: assigneeIds
        })
      });
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Are you sure you want to delete this task card?')) return;
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      onRefreshBoard();
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAssignee = (userId) => {
    const updated = assigneeIds.includes(userId)
      ? assigneeIds.filter((id) => id !== userId)
      : [...assigneeIds, userId];
    setAssigneeIds(updated);
  };

  // Add Comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content: newComment })
      });
      if (res.ok) {
        setNewComment('');
        socket?.emit('typing_stop', { projectId, taskId });
        onRefreshBoard();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCommentChange = (e) => {
    setNewComment(e.target.value);
    if (socket) {
      socket.emit('typing_start', { projectId, taskId, userName: user.name });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing_stop', { projectId, taskId });
      }, 2000);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch(`/api/comments/${commentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  // Checklist Item Add & Toggle
  const handleAddChecklistItem = async (e) => {
    e.preventDefault();
    if (!newChecklistItem.trim()) return;
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch(`/api/tasks/${taskId}/checklist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ item_text: newChecklistItem })
      });
      if (res.ok) {
        const data = await res.json();
        setChecklists((prev) => [...prev, data.item]);
        setNewChecklistItem('');
        onRefreshBoard();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleChecklist = async (itemId, currentVal) => {
    try {
      const token = localStorage.getItem('nexus_token');
      const newVal = currentVal ? 0 : 1;
      await fetch(`/api/checklist/${itemId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ is_completed: newVal })
      });
      setChecklists((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, is_completed: newVal } : item))
      );
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading || !task) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" style={{ padding: '2rem', textAlign: 'center' }}>
          Loading task details...
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '750px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className={`task-priority-badge priority-${priority}`}>{priority}</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Task #{task.id}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button className="btn btn-danger" onClick={handleDeleteTask} title="Delete Task">
              <Trash2 size={16} />
            </button>
            <button className="btn-icon" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Title & Column Selector */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700 }}>TASK TITLE</label>
              <input
                type="text"
                className="form-control"
                style={{ fontSize: '1.15rem', fontWeight: 700 }}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleSaveDetails}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700 }}>STAGE / COLUMN</label>
              <select
                className="select-input"
                style={{ width: '100%', padding: '0.65rem' }}
                value={columnId}
                onChange={(e) => {
                  setColumnId(e.target.value);
                  setTimeout(handleSaveDetails, 100);
                }}
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div className="form-group">
            <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700 }}>DESCRIPTION</label>
            <textarea
              className="form-control"
              placeholder="Add details or context for this task..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={handleSaveDetails}
            />
          </div>

          {/* Priority & Due Date & Assignees */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Tag size={13} /> PRIORITY
              </label>
              <select
                className="select-input"
                style={{ width: '100%', padding: '0.6rem' }}
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setTimeout(handleSaveDetails, 100);
                }}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Calendar size={13} /> DUE DATE
              </label>
              <input
                type="date"
                className="form-control"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  setTimeout(handleSaveDetails, 100);
                }}
              />
            </div>
          </div>

          {/* Assignees Toggle */}
          <div className="form-group">
            <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <User size={13} /> ASSIGNED TEAM MEMBERS
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.4rem' }}>
              {members?.map((m) => {
                const isAssigned = assigneeIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      handleToggleAssignee(m.id);
                      setTimeout(handleSaveDetails, 100);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.4rem 0.75rem',
                      borderRadius: 'var(--radius-full)',
                      border: isAssigned ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                      background: isAssigned ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                      color: isAssigned ? '#a5b4fc' : 'var(--text-muted)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <img src={m.avatar} alt={m.name} style={{ width: '20px', height: '20px', borderRadius: '50%' }} />
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Checklist */}
          <div style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.5rem' }}>
              <CheckSquare size={13} /> SUBTASKS / CHECKLIST ({checklists.filter((c) => c.is_completed).length}/{checklists.length})
            </label>

            {checklists.map((item) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={!!item.is_completed}
                  onChange={() => handleToggleChecklist(item.id, item.is_completed)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '0.875rem', textDecoration: item.is_completed ? 'line-through' : 'none', color: item.is_completed ? 'var(--text-subtle)' : 'var(--text-main)' }}>
                  {item.item_text}
                </span>
              </div>
            ))}

            <form onSubmit={handleAddChecklistItem} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Add a checklist item..."
                value={newChecklistItem}
                onChange={(e) => setNewChecklistItem(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary">
                <Plus size={16} /> Add
              </button>
            </form>
          </div>

          {/* Comments & Real-Time Discussion Stream */}
          <div className="comments-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <MessageSquare size={13} /> REAL-TIME TASK DISCUSSION ({comments.length})
              </label>
              {typingStatus && (
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-teal)', fontStyle: 'italic' }}>
                  {typingStatus}
                </span>
              )}
            </div>

            <div style={{ maxHeight: '250px', overflowY: 'auto', marginBottom: '1rem', paddingRight: '0.5rem' }}>
              {comments.map((c) => (
                <div key={c.id} className="comment-item">
                  <img src={c.user_avatar} alt={c.user_name} className="user-avatar" />
                  <div className="comment-bubble">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <span className="comment-author">{c.user_name}</span>
                        <span className="comment-time">
                          {new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {c.user_id === user.id && (
                        <button
                          className="btn-icon"
                          style={{ padding: '2px', border: 'none', background: 'transparent' }}
                          onClick={() => handleDeleteComment(c.id)}
                          title="Delete Comment"
                        >
                          <Trash2 size={13} style={{ color: 'var(--accent-rose)' }} />
                        </button>
                      )}
                    </div>
                    <p className="comment-text">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Comment Form */}
            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Write a comment... (@mention team members)"
                value={newComment}
                onChange={handleCommentChange}
              />
              <button type="submit" className="btn btn-primary">
                <Send size={16} /> Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
