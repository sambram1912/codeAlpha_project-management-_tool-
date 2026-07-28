import React from 'react';
import { Layers, Plus, CheckCircle2, Users, ArrowRight } from 'lucide-react';

export const ProjectList = ({ projects, onSelectProject, onCreateProjectClick }) => {
  return (
    <div>
      <div className="project-header">
        <div>
          <h1 className="project-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Layers size={28} style={{ color: 'var(--accent-primary)' }} /> Workspace Projects
          </h1>
          <p className="project-desc">Select a project board to collaborate with your team in real time.</p>
        </div>
        <button className="btn btn-primary" onClick={onCreateProjectClick}>
          <Plus size={16} /> Create New Project
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: '1.5rem',
          marginTop: '1.5rem'
        }}
      >
        {projects.map((proj) => {
          const progressPercent = proj.total_tasks > 0
            ? Math.round((proj.completed_tasks / proj.total_tasks) * 100)
            : 0;

          return (
            <div
              key={proj.id}
              className="task-card"
              onClick={() => onSelectProject(proj)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justify: 'space-between',
                minHeight: '200px',
                borderLeft: `4px solid ${proj.color || 'var(--accent-primary)'}`
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="project-color-badge" style={{ backgroundColor: proj.color || 'var(--accent-primary)' }} />
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{proj.title}</h3>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', background: 'rgba(255, 255, 255, 0.05)', padding: '2px 8px', borderRadius: 'var(--radius-sm)' }}>
                    Owner: {proj.owner_name?.split(' ')[0]}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                  {proj.description || 'No description provided.'}
                </p>
              </div>

              <div>
                {/* Progress bar */}
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <CheckCircle2 size={13} style={{ color: 'var(--accent-teal)' }} /> Progress
                    </span>
                    <span>{proj.completed_tasks} / {proj.total_tasks} Tasks ({progressPercent}%)</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: 'var(--radius-full)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${progressPercent}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-teal))',
                        transition: 'width 0.4s ease'
                      }}
                    />
                  </div>
                </div>

                <div className="task-footer">
                  <div className="avatar-stack">
                    {proj.members?.map((m) => (
                      <img key={m.id} src={m.avatar} alt={m.name} title={`${m.name} (${m.role})`} className="user-avatar" />
                    ))}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.825rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                    Open Board <ArrowRight size={16} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
