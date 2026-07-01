# REST API Overview

This page is a readable Markdown summary of the OpenAPI specification in [`openapi.yaml`](openapi.yaml). The YAML file remains the source of truth; this document is meant for easier browsing in GitHub or GitLab.

## General

| Field | Value |
|---|---|
| OpenAPI version | `3.0.3` |
| Title | `Campus Interaction Platform REST API` |
| Base URL | `http://localhost:3000` |
| Server | Local development server |

## Tags

| Tag | Description |
|---|---|
| `Rooms` | Room management, CRUD, and availability |
| `Appointments` | Appointment management with conflict checks |

## Endpoints

### Rooms

| Method | Path | Purpose | Key responses |
|---|---|---|---|
| `GET` | `/rooms` | List all rooms | `200`, `500` |
| `POST` | `/rooms` | Create a room | `200`, `400`, `500` |
| `GET` | `/rooms/{id}` | Get a room by ID | `200`, `404`, `500` |
| `PUT` | `/rooms/{id}` | Update a room | `200`, `400`, `404`, `500` |
| `DELETE` | `/rooms/{id}` | Delete a room | `200`, `404`, `409`, `500` |

### Appointments

| Method | Path | Purpose | Key responses |
|---|---|---|---|
| `GET` | `/appointments` | List appointments, optionally filtered by `roomId` | `200`, `400`, `500` |
| `POST` | `/appointments` | Create an appointment | `200`, `400`, `409`, `500` |
| `GET` | `/appointments/{id}` | Get an appointment by ID | `200`, `404`, `500` |
| `PUT` | `/appointments/{id}` | Update an appointment | `200`, `400`, `404`, `409`, `500` |
| `DELETE` | `/appointments/{id}` | Delete an appointment | `200`, `404`, `500` |

## Data Models

### Room

| Field | Type | Description |
|---|---|---|
| `id` | `uuid` | Primary key |
| `name` | `string` | Room name |
| `location` | `string` | Location |
| `capacity` | `integer` | Maximum capacity |
| `status` | `available \| occupied` | Room status |
| `equipments` | `Equipment[]` | Assigned equipment |
| `createdAt` | `date-time` | Creation timestamp |
| `updatedAt` | `date-time` | Last update timestamp |

### RoomInput

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | `string` | Yes | Room name |
| `location` | `string` | Yes | Room location |
| `capacity` | `integer` | Yes | Room capacity |
| `status` | `string` | Yes | `available` or `occupied` |
| `equipmentIds` | `uuid[]` | Yes | Related equipment IDs |

### Appointment

| Field | Type | Description |
|---|---|---|
| `id` | `uuid` | Primary key |
| `title` | `string` | Appointment title |
| `description` | `string \| null` | Description |
| `startTime` | `date-time` | Start time |
| `endTime` | `date-time` | End time |
| `roomId` | `uuid` | Assigned room |
| `createdBy` | `uuid` | Creator |
| `room` | `Room` | Full room object |
| `creator` | `User` | Full creator object |
| `participants` | `AppointmentParticipant[]` | Participant list |

### AppointmentInput

| Field | Type | Required | Description |
|---|---|---|---|
| `title` | `string` | Yes | Appointment title |
| `description` | `string \| null` | No | Description |
| `roomId` | `uuid` | Yes | Room ID |
| `startTime` | `date-time` | Yes | Start time |
| `endTime` | `date-time` | Yes | End time |
| `participantIds` | `uuid[]` | No | Participant IDs, defaults to an empty array |

### Additional Schemas

| Schema | Description |
|---|---|
| `Equipment` | Equipment record with `id` and `name` |
| `User` | User with `id`, `name`, `email`, `role`, `createdAt` |
| `AppointmentParticipant` | Join table between users and appointments |
| `Notification` | Notification with type, message, read state, and timestamp |
| `ErrorResponse` | Standard error object with an `error` field |
| `RoomStatus` | Values: `available`, `occupied` |
| `ParticipantStatus` | Values: `pending`, `accepted`, `declined` |

## Error Responses

| Status | Meaning | Example |
|---|---|---|
| `404` | Resource not found | `{"error":"Room not found"}` |
| `400` | Invalid input | `{"error":"End time must be after start time"}` |
| `409` | Business conflict | `{"error":"The room is already booked for this time range"}` |
| `500` | Unexpected server error | `{"error":"Failed to fetch rooms"}` |

## Notes

- For technical reference, [`openapi.yaml`](openapi.yaml) remains the authoritative source.
- This Markdown file is a human-readable companion for quick review.
