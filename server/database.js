import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath);

// Helper function to run SQL queries as Promises
export const runQuery = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

export const getRow = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const getAllRows = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

// Initialize schema and seed data
export const initDb = async () => {
  db.serialize(async () => {
    // 1. Users
    await runQuery(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        avatar TEXT,
        role TEXT DEFAULT 'Member',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 2. Projects
    await runQuery(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        color TEXT DEFAULT '#4f46e5',
        owner_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES users (id)
      )
    `);

    // 3. Project Members
    await runQuery(`
      CREATE TABLE IF NOT EXISTS project_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        role TEXT DEFAULT 'Member',
        UNIQUE(project_id, user_id),
        FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    // 4. Columns
    await runQuery(`
      CREATE TABLE IF NOT EXISTS columns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
      )
    `);

    // 5. Tasks
    await runQuery(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        column_id INTEGER NOT NULL,
        project_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        priority TEXT DEFAULT 'Medium',
        due_date TEXT,
        position INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (column_id) REFERENCES columns (id) ON DELETE CASCADE,
        FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES users (id)
      )
    `);

    // 6. Task Assignees
    await runQuery(`
      CREATE TABLE IF NOT EXISTS task_assignees (
        task_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        PRIMARY KEY (task_id, user_id),
        FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    // 7. Task Checklists
    await runQuery(`
      CREATE TABLE IF NOT EXISTS task_checklists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        item_text TEXT NOT NULL,
        is_completed INTEGER DEFAULT 0,
        FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
      )
    `);

    // 8. Comments
    await runQuery(`
      CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    // 9. Notifications
    await runQuery(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        link TEXT,
        read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);

    // 10. Activity Logs
    await runQuery(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        task_id INTEGER,
        user_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `);

// Seed Initial Data if empty or add missing default team members
    const userCount = await getRow('SELECT COUNT(*) as count FROM users');
    if (userCount && userCount.count === 0) {
      await seedDefaultData();
    } else {
      await seedMissingMembers();
    }
  });
};

const defaultMembersData = [
  { name: 'Alex Rivera', email: 'alex@nexus.io', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', role: 'Product Manager' },
  { name: 'Sarah Chen', email: 'sarah@nexus.io', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', role: 'Lead Engineer' },
  { name: 'Marcus Vance', email: 'marcus@nexus.io', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', role: 'UI/UX Designer' },
  { name: 'Elena Rostova', email: 'elena@nexus.io', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150', role: 'QA Lead' },
  { name: 'David Miller', email: 'david@nexus.io', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', role: 'DevOps Engineer' },
  { name: 'Aisha Patel', email: 'aisha@nexus.io', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150', role: 'Backend Developer' },
  { name: 'Liam O\'Connor', email: 'liam@nexus.io', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150', role: 'Mobile Developer' },
  { name: 'Sophia Al-Mansoor', email: 'sophia@nexus.io', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150', role: 'Data Scientist' },
  { name: 'Carlos Rodriguez', email: 'carlos@nexus.io', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150', role: 'Full Stack Developer' },
  { name: 'Emily Watson', email: 'emily@nexus.io', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150', role: 'Marketing Lead' }
];

const seedMissingMembers = async () => {
  const passwordHash = await bcrypt.hash('password123', 10);
  for (const m of defaultMembersData) {
    const existing = await getRow(`SELECT id FROM users WHERE email = ?`, [m.email]);
    if (!existing) {
      await runQuery(
        `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
        [m.name, m.email, passwordHash, m.avatar, m.role]
      );
    }
  }
};

const seedDefaultData = async () => {
  console.log('Seeding initial demo data...');
  const passwordHash = await bcrypt.hash('password123', 10);

  // Demo users
  const alex = await runQuery(
    `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
    ['Alex Rivera', 'alex@nexus.io', passwordHash, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', 'Product Manager']
  );
  const sarah = await runQuery(
    `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
    ['Sarah Chen', 'sarah@nexus.io', passwordHash, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', 'Lead Engineer']
  );
  const marcus = await runQuery(
    `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
    ['Marcus Vance', 'marcus@nexus.io', passwordHash, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', 'UI/UX Designer']
  );
  const elena = await runQuery(
    `INSERT INTO users (name, email, password, avatar, role) VALUES (?, ?, ?, ?, ?)`,
    ['Elena Rostova', 'elena@nexus.io', passwordHash, 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150', 'QA Lead']
  );

  const alexId = alex.lastID;
  const sarahId = sarah.lastID;
  const marcusId = marcus.lastID;
  const elenaId = elena.lastID;

  // Additional members
  await seedMissingMembers();

  // Project 1: Nexus Mobile App V2
  const p1 = await runQuery(
    `INSERT INTO projects (title, description, color, owner_id) VALUES (?, ?, ?, ?)`,
    ['Nexus Mobile App V2', 'Redesigning the core mobile experience with real-time collaboration and dark theme.', '#6366f1', alexId]
  );
  const p1Id = p1.lastID;

  // Members
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p1Id, alexId, 'Owner']);
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p1Id, sarahId, 'Admin']);
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p1Id, marcusId, 'Member']);
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p1Id, elenaId, 'Member']);

  // Columns for Project 1
  const col1 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p1Id, 'Backlog', 0]);
  const col2 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p1Id, 'In Progress', 1]);
  const col3 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p1Id, 'Code Review', 2]);
  const col4 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p1Id, 'Completed', 3]);

  // Tasks for Project 1
  const t1 = await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [col2.lastID, p1Id, 'Implement WebSocket Live Card Updates', 'Connect Socket.IO client to update board columns dynamically on card drop.', 'Urgent', '2026-08-05', 0, alexId]
  );
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t1.lastID, sarahId]);
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t1.lastID, alexId]);
  await runQuery(`INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)`, [t1.lastID, sarahId, 'Socket connections working smoothly! Testing sync across rooms.']);
  await runQuery(`INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)`, [t1.lastID, alexId, 'Awesome! Make sure we trigger notification alerts on task reassignment.']);

  const t2 = await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [col2.lastID, p1Id, 'Dark Mode Glassmorphism Dashboard', 'Design glassmorphic cards, gradients, and micro-animations.', 'High', '2026-08-01', 1, marcusId]
  );
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t2.lastID, marcusId]);
  await runQuery(`INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)`, [t2.lastID, marcusId, 'Figma prototypes updated with indigo glassmorphism theme.']);

  const t3 = await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [col1.lastID, p1Id, 'JWT Auth & User Session Security', 'Implement refresh tokens and secure HTTP-only cookies.', 'Medium', '2026-08-10', 0, sarahId]
  );
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t3.lastID, sarahId]);

  const t4 = await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [col3.lastID, p1Id, 'Notification Bell Popover & Badge Counter', 'Real-time WebSocket alerts for user mentions and assignment notifications.', 'High', '2026-07-30', 0, alexId]
  );
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t4.lastID, elenaId]);

  const t5 = await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [col4.lastID, p1Id, 'Database Schema & SQLite Migrations', 'Configured initial SQLite table structure for projects, tasks, and users.', 'Low', '2026-07-25', 0, alexId]
  );
  await runQuery(`INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)`, [t5.lastID, alexId]);

  // Project 2: Marketing & Growth Strategy
  const p2 = await runQuery(
    `INSERT INTO projects (title, description, color, owner_id) VALUES (?, ?, ?, ?)`,
    ['Q3 Growth & Launch Campaign', 'Strategy for product hunt launch, press release, and user onboarding flows.', '#10b981', sarahId]
  );
  const p2Id = p2.lastID;
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p2Id, sarahId, 'Owner']);
  await runQuery(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`, [p2Id, alexId, 'Member']);
  const p2Col1 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p2Id, 'Ideas', 0]);
  const p2Col2 = await runQuery(`INSERT INTO columns (project_id, title, position) VALUES (?, ?, ?)`, [p2Id, 'In Progress', 1]);
  await runQuery(
    `INSERT INTO tasks (column_id, project_id, title, description, priority, due_date, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [p2Col1.lastID, p2Id, 'Draft Product Hunt Pitch Video', 'Outline key features: real-time updates, team channels, and notifications.', 'High', '2026-08-15', 0, sarahId]
  );

  // Initial notification for demo users
  await runQuery(
    `INSERT INTO notifications (user_id, title, message, link) VALUES (?, ?, ?, ?)`,
    [alexId, 'Welcome to NexusBoard!', 'You have been assigned to Nexus Mobile App V2.', `/project/${p1Id}`]
  );
  await runQuery(
    `INSERT INTO notifications (user_id, title, message, link) VALUES (?, ?, ?, ?)`,
    [sarahId, 'Task Assignment', 'Alex Rivera assigned you to: Implement WebSocket Live Card Updates', `/project/${p1Id}`]
  );

  console.log('Demo data seeded successfully!');
};

export default db;
