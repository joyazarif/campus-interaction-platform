# Architecture Diagram

The system is implemented as a modular monolith with a separate React SPA and supporting infrastructure services.

```mermaid
flowchart LR
    U[Campus User]

    subgraph FE[Frontend SPA - React + Vite]
        UI[Pages and Components]
        GQLC[GraphQL Client]
        SOCKC[Socket.IO Client]
    end

    subgraph BE[Backend - TypeScript Modular Monolith]
        REST[Express REST API]
        GQL[Apollo GraphQL API]
        ROOM[Room Module]
        APPT[Appointment Module]
        EQUIP[Equipment Module]
        NOTIF[Notification Module]
        WS[Socket.IO Server]
        MQPUB[RabbitMQ Publisher]
        MQCON[RabbitMQ Consumer]
    end

    DB[(PostgreSQL)]
    MQ[(RabbitMQ)]

    U --> UI
    UI --> GQLC
    UI --> SOCKC

    GQLC -->|HTTP /graphql| GQL
    SOCKC -->|WebSocket| WS
    UI -->|REST /rooms, /appointments| REST

    REST --> ROOM
    REST --> APPT
    GQL --> ROOM
    GQL --> APPT
    GQL --> EQUIP
    GQL --> NOTIF

    ROOM --> DB
    APPT --> DB
    EQUIP --> DB
    NOTIF --> DB

    APPT --> MQPUB
    MQPUB --> MQ
    MQ --> MQCON
    MQCON --> NOTIF
    MQCON --> WS

    ROOM -->|room status events| WS
    APPT -->|appointment events| WS
```

## Interaction Overview

- The React SPA uses GraphQL for most data access and Socket.IO for live updates.
- Express exposes REST endpoints for room and appointment management.
- Apollo GraphQL aggregates room, appointment, equipment, and notification data in one API.
- Prisma handles persistence in PostgreSQL.
- Appointment events are published to RabbitMQ.
- The RabbitMQ consumer stores notifications and sends WebSocket updates to connected clients.
