import React from 'react';
import { MessageSquare, Calendar, CheckSquare, ChevronLeft, ChevronRight } from 'lucide-react';

export const TaskCard = ({ task, onSelectTask, onMoveTask, isFirstColumn, isLastColumn }) => {
  const completedChecklist = task.checklist?.filter((c) => c.is_completed).length || 0;
  const totalChecklist = task.checklist?.length || 0;

  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.column_title !== 'Completed';

  return (
    <div className="task-card" onClick={() => onSelectTask(task)}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className={`task-priority-badge priority-${task.priority}`}>
          {task.priority}
        </span>

        {/* Quick move buttons */}
        <div
          style={{ display: 'flex', gap: '0.2rem' }}
          onClick={(e) => e.stopPropagation()}
        >
          {!isFirstColumn && (
            <button
              className="btn-icon"
              style={{ padding: '2px', width: '22px', height: '22px' }}
              title="Move Left"
              onClick={() => onMoveTask(task, 'left')}
            >
              <ChevronLeft size={14} />
            </button>
          )}
          {!isLastColumn && (
            <button
              className="btn-icon"
              style={{ padding: '2px', width: '22px', height: '22px' }}
              title="Move Right"
              onClick={() => onMoveTask(task, 'right')}
            >
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="task-title">{task.title}</div>

      {task.description && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.6rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {task.description}
        </p>
      )}

      <div className="task-footer">
        <div className="task-meta">
          {task.due_date && (
            <div
              className="task-meta-item"
              style={{ color: isOverdue ? 'var(--accent-rose)' : 'var(--text-muted)', fontWeight: isOverdue ? 700 : 400 }}
            >
              <Calendar size={13} />
              {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </div>
          )}

          {totalChecklist > 0 && (
            <div className="task-meta-item">
              <CheckSquare size={13} />
              {completedChecklist}/{totalChecklist}
            </div>
          )}

          {task.comment_count > 0 && (
            <div className="task-meta-item">
              <MessageSquare size={13} />
              {task.comment_count}
            </div>
          )}
        </div>

        <div className="avatar-stack">
          {task.assignees?.map((a) => (
            <img key={a.id} src={a.avatar} alt={a.name} title={a.name} className="user-avatar" style={{ width: '24px', height: '24px' }} />
          ))}
        </div>
      </div>
    </div>
  );
};
