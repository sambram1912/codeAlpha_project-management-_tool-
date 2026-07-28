import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import {
  initDb,
  runQuery,
  getRow,
  getAllRows
} from './database.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'nexusboard_secret_key_2026_super_secure';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

app.use(cors());
app.use(express.json());

// Initialize SQLite Database
await initDb();

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// Helper: create notification
const createNotification = async (userId, title, message, link = '') => {
  try {
    const res = await runQuery(
      `INSERT INTO notifications (user_id, title, message, link) VALUES (?, ?, ?, ?)`,
      [userId, title, message, link]
    );
    const notification = await getRow(`SELECT * FROM notifications WHERE id = ?`, [res.lastID]);
    // Send live socket event to user room
    io.to(`user_${userId}`).emit('notification_received', notification);
  } catch (err) {
    console.error('Error creating notification:', err);
  }
};

// Helper: log activity
const logActivity = async (projectId, taskId, userId, action) => {
  try {
    await runQuery(
      `INSERT INTO activity_logs (project_id, task_id, user_id, action) VALUES (?, ?, ?, ?)`,
      [projectId, taskId, userId, action]
    );
    io.to(`project_${projectId}`).emit('activity_added', {
      projectId,
      taskId,
      userId,
      action,
      created_at: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error logging activity:', err);
  }
};

// --- AUTH ROUTES ---

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    const existing = await getRow(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
    const result = await runQuery(
      `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
      [name, email, hashedPassword, avatar, role || 'Member']
    );

    const user = { id: result.lastID, name, email, avatar, role: role || 'Member' };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const userRow = await getRow(`SELECT * FROM users WHERE email = ?`, [email]);
    if (!userRow) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }
    const valid = await bcrypt.compare(password, userRow.password);
    if (!valid) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      avatar: userRow.avatar,
      role: userRow.role
    };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const userRow = await getRow(`SELECT id, name, email, avatar, role, created_at FROM users WHERE id = ?`, [req.user.id]);
    if (!userRow) return res.status(404).json({ error: 'User not found' });
    res.json({ user: userRow });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const users = await getAllRows(`SELECT id, name, email, avatar, role, created_at FROM users ORDER BY id ASC`);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users', authenticateToken, async (req, res) => {
  try {
    const { name, email, role, avatar } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    const existing = await getRow(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) {
      return res.status(400).json({ error: 'A team member with this email already exists' });
    }
    const hashedPassword = await bcrypt.hash('password123', 10);
    const userAvatar = avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
    const result = await runQuery(
      `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
      [name, email, hashedPassword, userAvatar, role || 'Member']
    );

    const newUser = await getRow(`SELECT id, name, email, avatar, role, created_at FROM users WHERE id = ?`, [result.lastID]);
    io.emit('user_added', newUser);
    res.json({ user: newUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- PROJECT ROUTES ---

app.get('/api/projects', authenticateToken, async (req, res) => {
  try {
    const projects = await getAllRows(
      `SELECT DISTINCT p.*, u.name as owner_name, u.avatar as owner_avatar
       FROM projects p
       JOIN users u ON p.owner_id = u.id
       LEFT JOIN project_members pm ON p.id = pm.project_id
       WHERE p.owner_id = ? OR pm.user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id, req.user.id]
    );

    // Fetch members count & tasks stats for each project
    for (let proj of projects) {
      const members = await getAllRows(
        `SELECT u.id, u.name, u.email, u.avatar, pm.role 
         FROM project_members pm 
         JOIN users u ON pm.user_id = u.id 
         WHERE pm.project_id = ?`,
        [proj.id]
      );
      proj.members = members;

      const stats = await getRow(
        `SELECT 
           COUNT(*) as total_tasks,
           SUM(CASE WHEN c.title = 'Completed' THEN 1 ELSE 0 END) as completed_tasks
         FROM tasks t
         LEFT JOIN columns c ON t.column_id = c.id
         WHERE t.project_id = ?`,
        [proj.id]
      );
      proj.total_tasks = stats?.total_tasks || 0;
      proj.completed_tasks = stats?.completed_tasks || 0;
    }

    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', authenticateToken, async (req, res) => {
  try {
    const { title, description, color, memberIds } = req.body;
    if (!title) return res.status(400).json({ error: 'Project title is required' });

    const proj = await runQuery(
      `INSERT INTO projects (title, description, color, owner_id) VALUES (?, ?, ?, ?)`,
      [title, description || '', color || '#6366f1', req.user.id]
    );
    const projectId = proj.lastID;

    // Add owner as member
    await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [projectId, req.user.id, 'Owner']);

    // Add other members if provided
    if (Array.isArray(memberIds)) {
      for (const mId of memberIds) {
        if (mId !== req.user.id) {
          await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [projectId, mId, 'Member']);
          await createNotification(mId, 'Added to New Project', `${req.user.name} added you to project "${title}".`, `/project/${projectId}`);
        }
      }
    }

    // Default Columns: Backlog, To Do, In Progress, Review, Completed
    const defaultCols = ['Backlog', 'To Do', 'In Progress', 'Review', 'Completed'];
    for (let i = 0; i < defaultCols.length; i++) {
      await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [projectId, defaultCols[i], i]);
    }

    await logActivity(projectId, null, req.user.id, `created project "${title}"`);

    res.json({ id: projectId, title, description, color, owner_id: req.user.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;
    const project = await getRow(
      `SELECT p.*, u.name as owner_name, u.avatar as owner_avatar 
       FROM projects p 
       JOIN users u ON p.owner_id = u.id 
       WHERE p.id = ?`,
      [projectId]
    );
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const members = await getAllRows(
      `SELECT u.id, u.name, u.email, u.avatar, u.role as global_role, pm.role 
       FROM project_members pm 
       JOIN users u ON pm.user_id = u.id 
       WHERE pm.project_id = ?`,
      [projectId]
    );
    project.members = members;

    const activityLogs = await getAllRows(
      `SELECT a.*, u.name as user_name, u.avatar as user_avatar, t.title as task_title 
       FROM activity_logs a 
       JOIN users u ON a.user_id = u.id 
       LEFT JOIN tasks t ON a.task_id = t.id 
       WHERE a.project_id = ? 
       ORDER BY a.created_at DESC LIMIT 30`,
      [projectId]
    );
    project.activity_logs = activityLogs;

    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/members', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;
    const { userId, role } = req.body;

    const existing = await getRow(`SELECT id FROM project_members WHERE project_id = ? AND user_id = ?`, [projectId, userId]);
    if (!existing) {
      await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [projectId, userId, role || 'Member']);
      const proj = await getRow(`SELECT title FROM projects WHERE id = ?`, [projectId]);
      await createNotification(userId, 'Project Invitation', `${req.user.name} added you to project "${proj?.title}".`, `/project/${projectId}`);
      await logActivity(projectId, null, req.user.id, `added member to project`);
    }

    const members = await getAllRows(
      `SELECT u.id, u.name, u.email, u.avatar, pm.role 
       FROM project_members pm 
       JOIN users u ON pm.user_id = u.id 
       WHERE pm.project_id = ?`,
      [projectId]
    );
    io.to(`project_${projectId}`).emit('members_updated', members);
    res.json({ members });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- BOARD & COLUMN & TASK ROUTES ---

app.get('/api/projects/:id/board', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;
    const columns = await getAllRows(
      `SELECT * FROM columns WHERE project_id = ? ORDER BY position ASC`,
      [projectId]
    );

    for (let col of columns) {
      const tasks = await getAllRows(
        `SELECT t.*, u.name as creator_name, u.avatar as creator_avatar 
         FROM tasks t 
         JOIN users u ON t.created_by = u.id 
         WHERE t.column_id = ? 
         ORDER BY t.position ASC`,
        [col.id]
      );

      for (let t of tasks) {
        // Fetch assignees
        t.assignees = await getAllRows(
          `SELECT u.id, u.name, u.avatar, u.email 
           FROM task_assignees ta 
           JOIN users u ON ta.user_id = u.id 
           WHERE ta.task_id = ?`,
          [t.id]
        );

        // Fetch comments count
        const commentCount = await getRow(`SELECT COUNT(*) as count FROM comments WHERE task_id = ?`, [t.id]);
        t.comment_count = commentCount?.count || 0;

        // Fetch checklist items count
        const checklist = await getAllRows(`SELECT * FROM task_checklists WHERE task_id = ?`, [t.id]);
        t.checklist = checklist;
      }
      col.tasks = tasks;
    }

    res.json({ columns });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/columns', authenticateToken, async (req, res) => {
  try {
    const { projectId, title } = req.body;
    if (!projectId || !title) return res.status(400).json({ error: 'Project ID and title required' });

    const maxPos = await getRow(`SELECT MAX(position) as max_pos FROM columns WHERE project_id = ?`, [projectId]);
    const nextPos = (maxPos?.max_pos ?? -1) + 1;

    const result = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [projectId, title, nextPos]);
    const column = { id: result.lastID, project_id: projectId, title, position: nextPos, tasks: [] };

    await logActivity(projectId, null, req.user.id, `created column "${title}"`);
    io.to(`project_${projectId}`).emit('column_created', column);

    res.json({ column });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/columns/:id', authenticateToken, async (req, res) => {
  try {
    const columnId = req.params.id;
    const { title, position } = req.body;
    const col = await getRow(`SELECT * FROM columns WHERE id = ?`, [columnId]);
    if (!col) return res.status(404).json({ error: 'Column not found' });

    if (title !== undefined) {
      await runQuery(`UPDATE columns SET title = ? WHERE id = ?`, [title, columnId]);
    }
    if (position !== undefined) {
      await runQuery(`UPDATE columns SET position = ? WHERE id = ?`, [position, columnId]);
    }

    io.to(`project_${col.project_id}`).emit('board_refreshed');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/columns/:id', authenticateToken, async (req, res) => {
  try {
    const columnId = req.params.id;
    const col = await getRow(`SELECT * FROM columns WHERE id = ?`, [columnId]);
    if (!col) return res.status(404).json({ error: 'Column not found' });

    await runQuery(`DELETE FROM columns WHERE id = ?`, [columnId]);
    await logActivity(col.project_id, null, req.user.id, `deleted column "${col.title}"`);
    io.to(`project_${col.project_id}`).emit('board_refreshed');

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create Task
app.post('/api/tasks', authenticateToken, async (req, res) => {
  try {
    const { column_id, project_id, title, description, priority, due_date, assignee_ids } = req.body;
    if (!column_id || !project_id || !title) {
      return res.status(400).json({ error: 'Column ID, Project ID, and Title are required' });
    }

    const maxPos = await getRow(`SELECT MAX(position) as max_pos FROM tasks WHERE column_id = ?`, [column_id]);
    const position = (maxPos?.max_pos ?? -1) + 1;

    const taskResult = await runQuery(
      `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [column_id, project_id, title, description || '', priority || 'Medium', due_date || null, position, req.user.id]
    );

    const taskId = taskResult.lastID;

    // Add Assignees
    if (Array.isArray(assignee_ids)) {
      for (const uid of assignee_ids) {
        await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [taskId, uid]);
        if (uid !== req.user.id) {
          await createNotification(uid, 'Assigned to Task', `${req.user.name} assigned you to "${title}".`, `/project/${project_id}?task=${taskId}`);
        }
      }
    }

    await logActivity(project_id, taskId, req.user.id, `created task "${title}"`);

    // Broadcast board update over socket
    io.to(`project_${project_id}`).emit('board_refreshed');

    res.json({ id: taskId, title, column_id, project_id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update Task (Move column, reorder, change details)
app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const { column_id, position, title, description, priority, due_date, assignee_ids } = req.body;

    const currentTask = await getRow(`SELECT * FROM tasks WHERE id = ?`, [taskId]);
    if (!currentTask) return res.status(404).json({ error: 'Task not found' });

    let updatedColumn = currentTask.column_id;
    if (column_id !== undefined && column_id !== currentTask.column_id) {
      updatedColumn = column_id;
      const targetCol = await getRow(`SELECT title FROM columns WHERE id = ?`, [column_id]);
      await logActivity(currentTask.project_id, taskId, req.user.id, `moved "${currentTask.title}" to ${targetCol?.title || 'new column'}`);
    }

    await runQuery(
      `UPDATE tasks SET 
        column_id = COALESCE(?, column_id),
        position = COALESCE(?, position),
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        priority = COALESCE(?, priority),
        due_date = COALESCE(?, due_date)
       WHERE id = ?`,
      [column_id, position, title, description, priority, due_date, taskId]
    );

    // Update assignees if provided
    if (Array.isArray(assignee_ids)) {
      await runQuery(`DELETE FROM task_assignees WHERE task_id = ?`, [taskId]);
      for (const uid of assignee_ids) {
        await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [taskId, uid]);
      }
    }

    // Broadcast update over WebSockets
    io.to(`project_${currentTask.project_id}`).emit('task_updated', {
      taskId,
      projectId: currentTask.project_id,
      column_id: updatedColumn,
      title: title || currentTask.title
    });
    io.to(`project_${currentTask.project_id}`).emit('board_refreshed');

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const task = await getRow(`SELECT * FROM tasks WHERE id = ?`, [taskId]);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    await runQuery(`DELETE FROM tasks WHERE id = ?`, [taskId]);
    await logActivity(task.project_id, null, req.user.id, `deleted task "${task.title}"`);

    io.to(`project_${task.project_id}`).emit('board_refreshed');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch Single Task Details
app.get('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const task = await getRow(
      `SELECT t.*, u.name as creator_name, u.avatar as creator_avatar, c.title as column_title
       FROM tasks t 
       JOIN users u ON t.created_by = u.id 
       JOIN columns c ON t.column_id = c.id
       WHERE t.id = ?`,
      [taskId]
    );
    if (!task) return res.status(404).json({ error: 'Task not found' });

    task.assignees = await getAllRows(
      `SELECT u.id, u.name, u.avatar, u.email 
       FROM task_assignees ta 
       JOIN users u ON ta.user_id = u.id 
       WHERE ta.task_id = ?`,
      [taskId]
    );

    task.checklist = await getAllRows(
      `SELECT * FROM task_checklists WHERE task_id = ? ORDER BY id ASC`,
      [taskId]
    );

    task.comments = await getAllRows(
      `SELECT com.*, u.name as user_name, u.avatar as user_avatar 
       FROM comments com 
       JOIN users u ON com.user_id = u.id 
       WHERE com.task_id = ? 
       ORDER BY com.created_at ASC`,
      [taskId]
    );

    res.json({ task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Task Checklists CRUD
app.post('/api/tasks/:id/checklist', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const { item_text } = req.body;
    if (!item_text) return res.status(400).json({ error: 'Checklist item text required' });

    const result = await runQuery(`INSERT INTO task_checklists (task_id, item_text) VALUES (?, ?)`, [taskId, item_text]);
    const item = { id: result.lastID, task_id: taskId, item_text, is_completed: 0 };

    const task = await getRow(`SELECT project_id FROM tasks WHERE id = ?`, [taskId]);
    if (task) io.to(`project_${task.project_id}`).emit('board_refreshed');

    res.json({ item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/checklist/:id', authenticateToken, async (req, res) => {
  try {
    const itemId = req.params.id;
    const { is_completed, item_text } = req.body;
    await runQuery(
      `UPDATE task_checklists SET 
        is_completed = COALESCE(?, is_completed),
        item_text = COALESCE(?, item_text)
       WHERE id = ?`,
      [is_completed, item_text, itemId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- COMMENTS ROUTES ---

app.post('/api/tasks/:id/comments', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.id;
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'Comment content is required' });

    const task = await getRow(`SELECT * FROM tasks WHERE id = ?`, [taskId]);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const commentRes = await runQuery(
      `INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)`,
      [taskId, req.user.id, content]
    );

    const comment = await getRow(
      `SELECT c.*, u.name as user_name, u.avatar as user_avatar 
       FROM comments c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.id = ?`,
      [commentRes.lastID]
    );

    await logActivity(task.project_id, taskId, req.user.id, `commented on "${task.title}"`);

    // Notify task assignees
    const assignees = await getAllRows(`SELECT user_id FROM task_assignees WHERE task_id = ?`, [taskId]);
    for (let a of assignees) {
      if (a.user_id !== req.user.id) {
        await createNotification(a.user_id, 'New Task Comment', `${req.user.name} commented on "${task.title}"`, `/project/${task.project_id}?task=${taskId}`);
      }
    }

    // Live socket broadcast
    io.to(`project_${task.project_id}`).emit('comment_added', { taskId, comment, projectId: task.project_id });

    res.json({ comment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/comments/:id', authenticateToken, async (req, res) => {
  try {
    const commentId = req.params.id;
    const comment = await getRow(`SELECT * FROM comments WHERE id = ?`, [commentId]);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    if (comment.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to delete this comment' });
    }

    await runQuery(`DELETE FROM comments WHERE id = ?`, [commentId]);
    const task = await getRow(`SELECT project_id FROM tasks WHERE id = ?`, [comment.task_id]);
    if (task) io.to(`project_${task.project_id}`).emit('comment_deleted', { commentId, taskId: comment.task_id });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- NOTIFICATION ROUTES ---

app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await getAllRows(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ notifications });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    await runQuery(`UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await runQuery(`UPDATE notifications SET read = 1 WHERE user_id = ?`, [req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- WEBSOCKET EVENT ENGINE ---

const projectActiveUsers = {}; // projectId -> Map(socketId -> user)

io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);

  socket.on('join_user', (userId) => {
    if (userId) {
      socket.join(`user_${userId}`);
      console.log(`[Socket] Socket ${socket.id} joined user room user_${userId}`);
    }
  });

  socket.on('join_project', ({ projectId, user }) => {
    if (!projectId) return;
    const room = `project_${projectId}`;
    socket.join(room);
    socket.projectId = projectId;
    socket.userData = user;

    if (!projectActiveUsers[projectId]) {
      projectActiveUsers[projectId] = {};
    }
    if (user) {
      projectActiveUsers[projectId][socket.id] = user;
    }

    // Broadcast current active members to room
    const activeList = Object.values(projectActiveUsers[projectId] || {});
    io.to(room).emit('active_users_updated', activeList);
    console.log(`[Socket] User ${user?.name || socket.id} joined ${room}`);
  });

  socket.on('leave_project', ({ projectId }) => {
    if (!projectId) return;
    const room = `project_${projectId}`;
    socket.leave(room);

    if (projectActiveUsers[projectId]) {
      delete projectActiveUsers[projectId][socket.id];
      const activeList = Object.values(projectActiveUsers[projectId]);
      io.to(room).emit('active_users_updated', activeList);
    }
  });

  socket.on('typing_start', ({ projectId, taskId, userName }) => {
    socket.to(`project_${projectId}`).emit('user_typing_status', { taskId, userName, isTyping: true });
  });

  socket.on('typing_stop', ({ projectId, taskId }) => {
    socket.to(`project_${projectId}`).emit('user_typing_status', { taskId, isTyping: false });
  });

  socket.on('disconnect', () => {
    if (socket.projectId && projectActiveUsers[socket.projectId]) {
      delete projectActiveUsers[socket.projectId][socket.id];
      const activeList = Object.values(projectActiveUsers[socket.projectId]);
      io.to(`project_${socket.projectId}`).emit('active_users_updated', activeList);
    }
    console.log(`[Socket] Disconnected: ${socket.id}`);
  });
});

server.listen(PORT, () => {
  console.log(`🚀 NexusBoard Server running on http://localhost:${PORT}`);
});
