# 🚀 NexusBoard - Real-Time Project Management App

NexusBoard is a modern, full-stack real-time project management application designed for seamless team collaboration. Built with a sleek glassmorphic dark UI, it enables teams to manage tasks, collaborate in real time using WebSockets, assign members, track activity logs, and stay updated with live notifications.

---

## ✨ Features

- **📋 Interactive Kanban Board**: Create, rename, reorder, and delete columns and tasks.
- **⚡ Real-Time WebSockets**: Live updates across all connected clients via Socket.IO for card moves, comments, and member additions.
- **👥 Team Collaboration**: Assign multiple team members to tasks and manage project access.
- **💬 Task Comments & Checklists**: Track progress with nested checklist items and live comment threads.
- **🔔 Live Notifications**: Get instant in-app alerts when assigned to tasks or mentioned in comments.
- **📜 Activity Stream**: View real-time audit logs of all actions performed within a project.
- **🎨 Glassmorphism Dark UI**: Built with modern CSS gradients, backdrop blurs, and responsive design.

---

## 🛠️ Tech Stack

### **Frontend**
- **Framework**: React 18 + Vite
- **Styling**: Vanilla CSS (CSS Variables, Flexbox, Grid, Glassmorphism design system)
- **Icons**: Lucide React
- **Real-Time Client**: Socket.IO Client

### **Backend**
- **Runtime**: Node.js + Express
- **Database**: SQLite (via `sqlite3` driver with auto-migrations and demo data seeding)
- **Authentication**: JWT (JSON Web Tokens) & Password Hashing (`bcryptjs`)
- **Real-Time Engine**: Socket.IO Server

---

## 📁 Project Structure

```text
project-management/
├── package.json         # Root scripts (runs client & server concurrently)
├── .gitignore           # Git ignore rules
├── server/              # Express backend & SQLite database layer
│   ├── database.js      # DB schema initialization & seed data
│   ├── server.js        # REST API routes & Socket.IO server
│   └── package.json
└── client/              # React + Vite frontend application
    ├── src/
    │   ├── components/  # Kanban Board, Task Modal, Auth, Notifications
    │   ├── context/     # Auth & Socket Context providers
    │   ├── App.jsx      # Main routing & layout
    │   └── index.css    # Core design system & glassmorphism theme
    ├── index.html
    └── package.json
```

---

## 🚀 Quick Start

### 1. Prerequisites
Ensure you have **Node.js** (v16+) and **npm** installed on your system.

### 2. Installation
Clone the repository and install dependencies for both `server` and `client` with a single command:

```bash
git clone <your-repo-url>
cd project-management
npm run install:all
```

### 3. Running the Application
Launch both the backend server and frontend client concurrently:

```bash
npm run dev
```

- 🔵 **Backend Server**: running on `http://localhost:5000`
- 🟣 **Frontend App**: running on `http://localhost:5173`

---

## 🔐 Default Demo Accounts

The database comes pre-seeded with demo accounts for testing:

| Email | Password | Role |
| :--- | :--- | :--- |
| `alex@nexus.io` | `password123` | Product Manager |
| `sarah@nexus.io` | `password123` | Lead Engineer |
| `marcus@nexus.io` | `password123` | UI/UX Designer |

*(You can also click **Sign Up** on the login page to create a new user).*

---

## 📝 License

This project is open-source and available under the [MIT License](LICENSE).
