# Campus Interaction Platform

Campus Interaction Platform is a full-stack campus operations prototype for managing rooms, appointments, equipment, and real-time notifications. It combines REST, GraphQL, WebSockets, RabbitMQ, and a React single-page application in a TypeScript codebase.

## Highlights

- Room management with create, update, delete, and availability tracking
- Appointment management with overlap checks and room conflict validation
- GraphQL queries for dashboard-style aggregation and filtering
- Socket.IO live updates for room changes, appointment changes, and notifications
- RabbitMQ-based asynchronous event processing
- React dashboard for rooms, appointments, equipment, and notifications
- Automated end-to-end tests for the main user flows

## Architecture

The backend is implemented as a modular monolith:

- `frontend/` contains the React + Vite SPA
- `campus-platform/` contains the REST, GraphQL, messaging, and WebSocket backend modules
- PostgreSQL stores rooms, appointments, users, participants, notifications, and events
- RabbitMQ handles asynchronous appointment events and notification delivery

Project documentation:

- Architecture diagram: [`docs/architecture.md`](docs/architecture.md)
- Data model: [`docs/data-model.md`](docs/data-model.md)
- ADR 0001: [`docs/adr/0001-modular-monolith.md`](docs/adr/0001-modular-monolith.md)
- ADR 0002: [`docs/adr/0002-rabbitmq-for-messaging.md`](docs/adr/0002-rabbitmq-for-messaging.md)
- REST API overview: [`docs/openapi.md`](docs/openapi.md)
- GraphQL SDL: [`docs/schema.graphql`](docs/schema.graphql)

## Tech Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS, `graphql-request`, Socket.IO Client
- Backend: Node.js, Express, TypeScript, Apollo Server, Socket.IO, Prisma
- Database: PostgreSQL
- Messaging: RabbitMQ
- Tooling: Prisma migrations, TypeScript type checking, Docker Compose

## Repository Structure

```text
.
├── campus-platform/          # Backend
│   ├── prisma/               # Prisma schema and migrations
│   └── src/
│       ├── graphql/          # Apollo schema, resolvers, GraphQL server
│       ├── messaging/        # RabbitMQ publisher/consumer
│       ├── modules/          # Room, appointment, equipment, notification
│       └── websocket.ts      # Socket.IO setup
├── frontend/                 # React SPA
└── docs/
    ├── architecture.md       # Mermaid system diagram
    ├── openapi.md            # Readable OpenAPI summary
    ├── openapi.yaml          # OpenAPI 3.0 specification
    ├── schema.graphql        # GraphQL SDL
    └── adr/                  # Architecture decision records
```

## Local Setup

### 1. Start Infrastructure

PostgreSQL and RabbitMQ are defined in [`campus-platform/docker-compose.yml`](campus-platform/docker-compose.yml).

```bash
cd campus-platform
docker compose up -d
```

The default values are documented in [`campus-platform/.env.example`](campus-platform/.env.example).

### 2. Start the Backend

Install dependencies and apply Prisma migrations:

```bash
cd campus-platform
npm install
npx prisma migrate deploy
```

Start the backend:

```bash
cd campus-platform
npm run dev
```

Backend endpoints:

- REST API: `http://localhost:3000`
- GraphQL API: `http://localhost:4000`
- Socket.IO server: `http://localhost:3000`

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend dev server:

- SPA: `http://localhost:5173`

The frontend expects:

- GraphQL URL: `http://localhost:4000`
- Socket.IO URL: `http://localhost:3000`

## Environment Variables

The backend uses the following environment variables:

- `DATABASE_URL`
- `RABBITMQ_URL`

Use [`campus-platform/.env.example`](campus-platform/.env.example) as the local template.

## API Overview

### REST

Readable summary: [`docs/openapi.md`](docs/openapi.md)

Full OpenAPI 3.0 spec: [`docs/openapi.yaml`](docs/openapi.yaml)

REST routes are wired up in [`campus-platform/src/server.ts`](campus-platform/src/server.ts):

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/rooms` | List all rooms |
| `GET` | `/rooms/:id` | Get a room by ID |
| `POST` | `/rooms` | Create a room |
| `PUT` | `/rooms/:id` | Update a room |
| `DELETE` | `/rooms/:id` | Delete a room |
| `GET` | `/appointments` | List appointments, optionally filtered by `roomId` |
| `GET` | `/appointments/:id` | Get an appointment by ID |
| `POST` | `/appointments` | Create an appointment |
| `PUT` | `/appointments/:id` | Update an appointment |
| `DELETE` | `/appointments/:id` | Delete an appointment |

All error responses use the shape `{ "error": "<message>" }`.

### GraphQL

SDL: [`docs/schema.graphql`](docs/schema.graphql)

Schema and resolvers:

- [`campus-platform/src/graphql/schema.ts`](campus-platform/src/graphql/schema.ts)
- [`campus-platform/src/graphql/resolvers.ts`](campus-platform/src/graphql/resolvers.ts)

Useful queries:

- `rooms`
- `freeRooms(startTime, endTime)`
- `appointments(roomId)`
- `roomsWithAppointments`
- `roomsWithNextAppointment`
- `users`
- `equipments`
- `notifications`
- `unreadNotificationCount`

Useful mutations:

- `createRoom`, `updateRoom`, `deleteRoom`
- `createAppointment`, `updateAppointment`, `deleteAppointment`
- `createEquipment`, `updateEquipment`, `deleteEquipment`
- `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification`

## Real-Time and Messaging Flow

- The frontend connects to Socket.IO on load.
- Backend modules emit live events when rooms or appointments change.
- Appointment events are published to RabbitMQ.
- The RabbitMQ consumer stores notifications and emits `notification-created` events back to connected clients.

## Data Model

Core Prisma entities:

- `User`
- `Room`
- `Equipment`
- `Appointment`
- `AppointmentParticipant`
- `Notification`
- `Event`

The Prisma schema is defined in [`campus-platform/prisma/schema.prisma`](campus-platform/prisma/schema.prisma). The ER diagram is documented in [`docs/data-model.md`](docs/data-model.md).

## Testing

The repository includes end-to-end coverage for the main workflows.

- `npm test` in `campus-platform/` runs TypeScript type checking and the E2E suite
- `npm run test:e2e` in `campus-platform/` runs only the E2E suite
- `npm run build` in `frontend/` builds the client for production

E2E coverage includes:

- room CRUD
- appointment lifecycle operations
- GraphQL aggregation
- Socket.IO updates
- notification delivery
- room status transitions
- double-booking validation

## Demo Flow

A good demo sequence is:

1. Open the dashboard and show the GraphQL-powered widgets.
2. Create or update an appointment.
3. Show how room and appointment views update in real time.
4. Show the notification bell, live updates, and notification sound.

## Known Limitations

- Notification delivery is broadcast-style rather than fully user-scoped in the current prototype.
- The backend is a modular monolith, so all server functionality runs in one deployable process.
- The current setup is optimized for local development and demos rather than production-scale deployment.

## Notes for Reviewers

- The project is intentionally documented with enough detail to make local setup and architecture review straightforward.
- For a quick first pass, start with the architecture diagram, the REST overview, and the dashboard demo flow.
