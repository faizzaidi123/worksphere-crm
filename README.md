# WorkSphere

A multi-tenant CRM, sales pipeline, and project management web application built with TypeScript and the MERN stack.

## Features

- **CRM**: Lead and customer management with search, filtering, CSV import/export, and lead-to-deal conversion.
- **Sales Pipeline**: Drag-and-drop Kanban board for tracking deals across stages with revenue analytics.
- **Project & Task Management**: Projects, milestones, and tasks with Kanban, List, and Calendar views.
- **Team & Real-Time Updates**: Role-based access control, team management, and live Socket.IO notifications.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, TanStack Query, Recharts, Socket.IO Client
- **Backend**: Node.js, TypeScript, Express, MongoDB, Mongoose, JWT Authentication, Socket.IO, Zod
- **Monorepo**: `apps/web`, `apps/api`, `packages/shared`

## Getting Started

### Prerequisites
- Node.js 20+
- MongoDB (or uses embedded MongoDB in development)

### Setup & Run

```bash
# Install dependencies and build shared package
npm install
npm run build:shared

# Start backend API
npm run dev:api

# Start frontend app
npm run dev:web
```

Configure environment variables using `apps/api/.env.example`.
