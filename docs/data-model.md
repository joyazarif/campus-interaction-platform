# ER Diagram

This diagram summarizes the relational data model used in `campus-platform/prisma/schema.prisma`.

```mermaid
erDiagram
    USER {
        string id PK
        string name
        string email UK
        UserRole role
        datetime createdAt
    }

    ROOM {
        string id PK
        string name
        int capacity
        string location
        RoomStatus status
        datetime createdAt
        datetime updatedAt
    }

    EQUIPMENT {
        string id PK
        string name
    }

    APPOINTMENT {
        string id PK
        string title
        string description
        datetime startTime
        datetime endTime
        string roomId FK
        string createdBy FK
        datetime createdAt
        datetime updatedAt
    }

    APPOINTMENT_PARTICIPANT {
        string appointmentId PK, FK
        string userId PK, FK
        ParticipantStatus status
    }

    NOTIFICATION {
        string id PK
        string userId FK
        NotificationType type
        string message
        boolean isRead
        datetime createdAt
    }

    EVENT {
        string id PK
        EventType eventType
        json payload
        datetime createdAt
    }

    USER ||--o{ APPOINTMENT : creates
    USER ||--o{ APPOINTMENT_PARTICIPANT : participates
    USER ||--o{ NOTIFICATION : receives

    ROOM ||--o{ APPOINTMENT : hosts
    ROOM }o--o{ EQUIPMENT : uses

    APPOINTMENT ||--o{ APPOINTMENT_PARTICIPANT : has
```

## Notes

- `AppointmentParticipant` is the join table for the many-to-many relationship between users and appointments.
- `Room` and `Equipment` use a many-to-many relationship.
- `Notification` is stored per user so unread counters and inbox views can be queried directly.
- `Event` stores published domain events as JSON payloads for the messaging flow.
