import React, { useState, useEffect } from 'react';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { TaskCard } from './TaskCard';
import { TaskModal } from './TaskModal';
import {
  Plus,
  Search,
  Filter,
  Users,
  UserPlus,
  Activity,
  X,
  Layers
} from 'lucide-react';

export const BoardView = ({ project, onRefreshProject }) => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [columns, setColumns] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterAssignee, setFilterAssignee] = useState('All');

  // Modals & UI forms
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [addingTaskColId, setAddingTaskColId] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Add Member Modal
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);

  const fetchBoardData = async () => {
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch(`/api/projects/${project.id}/board`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setColumns(data.columns);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBoardData();
  }, [project.id]);

  // Join WebSocket project room for real-time sync
  useEffect(() => {
    if (!socket || !project.id) return;

    socket.emit('join_project', { projectId: project.id, user });

    const handleBoardRefreshed = () => {
      fetchBoardData();
    };

    const handleActiveUsers = (userList) => {
      setActiveUsers(userList);
    };

    socket.on('board_refreshed', handleBoardRefreshed);
    socket.on('active_users_updated', handleActiveUsers);

    return () => {
      socket.emit('leave_project', { projectId: project.id });
      socket.off('board_refreshed', handleBoardRefreshed);
      socket.off('active_users_updated', handleActiveUsers);
    };
  }, [socket, project.id, user?.id]);

  // Handle Card Move (Move Left / Move Right)
  const handleMoveTask = async (task, direction) => {
    const colIndex = columns.findIndex((c) => c.id === task.column_id);
    if (colIndex === -1) return;

    let targetColIndex = direction === 'right' ? colIndex + 1 : colIndex - 1;
    if (targetColIndex < 0 || targetColIndex >= columns.length) return;

    const targetCol = columns[targetColIndex];
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ column_id: targetCol.id })
      });
      fetchBoardData();
    } catch (err) {
      console.error(err);
    }
  };

  // Create Column
  const handleCreateColumn = async (e) => {
    e.preventDefault();
    if (!newColumnTitle.trim()) return;
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch('/api/columns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ projectId: project.id, title: newColumnTitle })
      });
      setNewColumnTitle('');
      setShowAddColumn(false);
      fetchBoardData();
    } catch (err) {
      console.error(err);
    }
  };

  // Create Task
  const handleCreateTask = async (colId) => {
    if (!newTaskTitle.trim()) return;
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          column_id: colId,
          project_id: project.id,
          title: newTaskTitle
        })
      });
      setNewTaskTitle('');
      setAddingTaskColId(null);
      fetchBoardData();
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Users for Add Member Modal
  const openAddMemberModal = async () => {
    setShowAddMemberModal(true);
    try {
      const token = localStorage.getItem('nexus_token');
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAllUsers(data.users);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMemberToProject = async (userId) => {
    try {
      const token = localStorage.getItem('nexus_token');
      await fetch(`/api/projects/${project.id}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ userId, role: 'Member' })
      });
      setShowAddMemberModal(false);
      onRefreshProject();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      {/* Board Title Header */}
      <div className="project-header">
        <div>
          <div className="project-title-group">
            <span className="project-color-badge" style={{ backgroundColor: project.color }} />
            <h1 className="project-title">{project.title}</h1>
          </div>
          <p className="project-desc">{project.description}</p>
        </div>

        {/* Live Active Viewers & Member Stack */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          {activeUsers.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem', color: 'var(--accent-teal)' }}>
              <span className="online-pulse" />
              <span>{activeUsers.length} Active Member{activeUsers.length > 1 ? 's' : ''} Online</span>
              <div className="avatar-stack">
                {activeUsers.map((u, i) => (
                  <img key={i} src={u.avatar} alt={u.name} title={`Online: ${u.name}`} className="user-avatar" />
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div className="avatar-stack">
              {project.members?.map((m) => (
                <img key={m.id} src={m.avatar} alt={m.name} title={`${m.name} (${m.role})`} className="user-avatar" />
              ))}
            </div>
            <button className="btn btn-secondary" onClick={openAddMemberModal}>
              <UserPlus size={16} /> Invite
            </button>
          </div>
        </div>
      </div>

      {/* Board Filter Toolbar */}
      <div className="board-toolbar">
        <div className="search-box">
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search task title or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <span style={{ fontSize: '0.825rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <Filter size={14} /> Priority:
          </span>
          <select
            className="select-input"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <span style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>Assignee:</span>
          <select
            className="select-input"
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
          >
            <option value="All">All Team Members</option>
            {project.members?.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Kanban Board Grid */}
      <div className="board-grid">
        {columns.map((col, idx) => {
          // Filter tasks per column
          const filteredTasks = col.tasks.filter((t) => {
            const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
              (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
            const matchesPriority = filterPriority === 'All' || t.priority === filterPriority;
            const matchesAssignee = filterAssignee === 'All' ||
              t.assignees?.some((a) => a.id === parseInt(filterAssignee));

            return matchesSearch && matchesPriority && matchesAssignee;
          });

          return (
            <div key={col.id} className="kanban-column">
              <div className="column-header">
                <div className="column-title">
                  <span>{col.title}</span>
                  <span className="column-count">{filteredTasks.length}</span>
                </div>
                <button
                  className="btn-icon"
                  style={{ padding: '2px' }}
                  onClick={() => setAddingTaskColId(col.id)}
                  title="Add Task to Column"
                >
                  <Plus size={16} />
                </button>
              </div>

              <div className="task-list">
                {/* Inline Add Task Form */}
                {addingTaskColId === col.id && (
                  <div className="task-card" style={{ border: '1px solid var(--accent-primary)' }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter task title..."
                      autoFocus
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateTask(col.id);
                        if (e.key === 'Escape') setAddingTaskColId(null);
                      }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
                      <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => handleCreateTask(col.id)}>
                        Add Task
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => setAddingTaskColId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {filteredTasks.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    onSelectTask={(task) => setSelectedTaskId(task.id)}
                    onMoveTask={handleMoveTask}
                    isFirstColumn={idx === 0}
                    isLastColumn={idx === columns.length - 1}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {/* Add Column Button */}
        {showAddColumn ? (
          <div className="kanban-column" style={{ padding: '1rem' }}>
            <form onSubmit={handleCreateColumn}>
              <input
                type="text"
                className="form-control"
                placeholder="Column title (e.g. Backlog, Testing)..."
                autoFocus
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
              />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
                <button type="submit" className="btn btn-primary">Save Column</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddColumn(false)}>Cancel</button>
              </div>
            </form>
          </div>
        ) : (
          <button
            className="btn btn-secondary"
            style={{ minWidth: '220px', height: '48px', justifyContent: 'center' }}
            onClick={() => setShowAddColumn(true)}
          >
            <Plus size={16} /> Add Another Column
          </button>
        )}
      </div>

      {/* Task Details Drawer Modal */}
      {selectedTaskId && (
        <TaskModal
          taskId={selectedTaskId}
          projectId={project.id}
          columns={columns}
          members={project.members}
          onClose={() => setSelectedTaskId(null)}
          onRefreshBoard={fetchBoardData}
        />
      )}

      {/* Invite Member Modal */}
      {showAddMemberModal && (
        <div className="modal-overlay" onClick={() => setShowAddMemberModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Add Member to Project</h3>
              <button className="btn-icon" onClick={() => setShowAddMemberModal(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                Select a user to invite to <strong>{project.title}</strong>:
              </p>
              {allUsers.map((u) => {
                const isMember = project.members?.some((m) => m.id === u.id);
                return (
                  <div
                    key={u.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justify: 'space-between',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      background: 'rgba(255, 255, 255, 0.04)',
                      marginBottom: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <img src={u.avatar} alt={u.name} className="user-avatar" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{u.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</div>
                      </div>
                    </div>
                    {isMember ? (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-subtle)' }}>Already Member</span>
                    ) : (
                      <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => handleAddMemberToProject(u.id)}>
                        Add Member
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
