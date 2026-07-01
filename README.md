## Campus Interaction Platform

Campus Interaction Platform ist ein Semesterprojekt-Prototyp zur Verwaltung von Campus-Räumen, Terminen und Live-Benachrichtigungen. Das Projekt kombiniert REST, GraphQL, WebSockets, Messaging und eine React-Single-Page-Application in einer TypeScript-basierten Codebasis.

## Projektziel

Die Plattform ist darauf ausgelegt, typische Campus-Koordinationsabläufe zu unterstützen:

- Mitarbeitende können Räume und Ausstattung anlegen und verwalten
- Mitarbeitende können Termine anlegen und verwalten
- das Dashboard kann aggregierte Raum- und Termindaten über GraphQL anzeigen
- Nutzeranwendungen erhalten Live-Updates über Socket.IO
- Terminereignisse werden an RabbitMQ publiziert und in In-App-Benachrichtigungen umgewandelt

## Aktuelle Architektur

Die aktuelle Implementierung verwendet einen **modularen Monolithen**:

- `frontend/` enthält die React- + Vite-SPA
- `campus-platform/` enthält die Backend-Module für REST, GraphQL, Messaging und WebSockets
- PostgreSQL speichert Räume, Termine, Benutzer, Teilnehmer, Benachrichtigungen und Events
- RabbitMQ wird für die asynchrone Zustellung von Terminereignissen verwendet

Dokumentation für dieses Projekt:

- Architekturdiagramm: [`docs/architecture.md`](docs/architecture.md)
- ER-Diagramm / Datenmodell: [`docs/data-model.md`](docs/data-model.md)
- ADR 0001: [`docs/adr/0001-modular-monolith.md`](docs/adr/0001-modular-monolith.md)
- ADR 0002: [`docs/adr/0002-rabbitmq-for-messaging.md`](docs/adr/0002-rabbitmq-for-messaging.md)
- REST-API (OpenAPI 3.0): [`docs/openapi.md`](docs/openapi.md)
- GraphQL-SDL: [`docs/schema.graphql`](docs/schema.graphql)

## Implementierte Funktionen

- Raumverwaltung über REST mit Create-, Read-, Update- und Delete-Operationen
- Terminverwaltung über REST mit Overlap-Validierung und Raumkonfliktprüfung
- GraphQL-API für Räume, Termine, freie-Räume-Abfragen, Räume mit Terminen, Räume mit nächstem Termin, Ausstattung, Benutzer und Benachrichtigungen
- Socket.IO-Live-Updates für Raumänderungen, Terminänderungen und In-App-Benachrichtigungen
- RabbitMQ-Event-Publishing und -Consuming für terminbezogene Ereignisse
- React-Dashboard mit Raumansichten, Terminansichten, Benachrichtigungen und Live-UI-Feedback
- Terminteilnehmer implementiert über Prisma, Backend, GraphQL und Frontend

## Tech-Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS, `graphql-request`, Socket.IO-Client
- Backend: Node.js, Express, TypeScript, Apollo Server, Socket.IO, Prisma
- Datenbank: PostgreSQL
- Messaging: RabbitMQ
- Tooling: Prisma-Migrationen, TypeScript-Typechecking, Docker Compose für PostgreSQL und RabbitMQ

## Repository-Struktur

```text
.
├── campus-platform/          # Backend
│   ├── prisma/               # Prisma-Schema und Migrationen
│   └── src/
│       ├── graphql/          # Apollo-Schema, Resolver, GraphQL-Server
│       ├── messaging/        # RabbitMQ-Publisher/Consumer
│       ├── modules/          # Raum, Termin, Ausstattung, Benachrichtigung
│       └── websocket.ts      # Socket.IO-Einrichtung
├── frontend/                 # React-SPA
└── docs/
    ├── architecture.md       # Mermaid-Systemdiagramm
    ├── openapi.md            # Lesbare OpenAPI-Zusammenfassung für GitLab
    ├── openapi.yaml          # OpenAPI-3.0-Spezifikation für REST-Endpunkte
    ├── schema.graphql        # GraphQL-SDL
    └── adr/                  # Architektur-Entscheidungsdokumente
```

## Lokale Entwicklung

### 1. Infrastruktur starten

PostgreSQL und RabbitMQ sind beide in [`campus-platform/docker-compose.yml`](campus-platform/docker-compose.yml) definiert.

```bash
cd campus-platform
docker compose up -d
```

Dadurch werden gestartet:
- **PostgreSQL** auf Port `5432` - die Standardwerte stehen in [`campus-platform/.env.example`](campus-platform/.env.example)
- **RabbitMQ** auf Port `5672` (AMQP) und `15672` (Verwaltungsoberfläche) - die Standardwerte stehen in [`campus-platform/.env.example`](campus-platform/.env.example)

Die Daten werden in einem benannten Docker-Volume (`postgres_data`) gespeichert, sodass sie Container-Neustarts überstehen.

### 2. Backend starten

Abhängigkeiten installieren und Prisma-Migrationen anwenden:

```bash
cd campus-platform
npm install
npx prisma migrate deploy
```

Das Backend starten:

```bash
cd campus-platform
npm run dev
```

Backend-Endpunkte:

- REST-API: `http://localhost:3000`
- GraphQL-API: `http://localhost:4000`
- Socket.IO-Server: `http://localhost:3000`

### 3. Frontend starten

```bash
cd frontend
npm install
npm run dev
```

Frontend-Entwicklungsserver:

- SPA: `http://localhost:5173`

Das Frontend verwendet standardmäßig:

- GraphQL-URL: `http://localhost:4000`
- Socket.IO-URL: `http://localhost:3000`

## Hinweise zur Umgebung

Wichtige Backend-Umgebungsvariablen, die der aktuelle Code verwendet:

- `DATABASE_URL`
- `RABBITMQ_URL`

Wenn die Infrastruktur über Docker Compose gestartet wird, kannst du die Standardwerte aus [`campus-platform/.env.example`](campus-platform/.env.example) in eine lokale `campus-platform/.env` übernehmen.

## API-Dokumentation

### REST

Lesbare OpenAPI-Zusammenfassung: [`docs/openapi.md`](docs/openapi.md)

Vollständige OpenAPI-3.0-Spezifikation: [`docs/openapi.yaml`](docs/openapi.yaml)

Die REST-Services werden in [`campus-platform/src/server.ts`](campus-platform/src/server.ts) eingebunden:

| Methode | Pfad | Beschreibung |
|--------|------|-------------|
| `GET` | `/rooms` | Alle Räume auflisten |
| `GET` | `/rooms/:id` | Raum nach ID abrufen |
| `POST` | `/rooms` | Einen Raum anlegen |
| `PUT` | `/rooms/:id` | Einen Raum aktualisieren |
| `DELETE` | `/rooms/:id` | Einen Raum löschen (schlägt fehl, wenn Termine existieren) |
| `GET` | `/appointments` | Termine auflisten, optional mit `?roomId=`-Filter |
| `GET` | `/appointments/:id` | Termin nach ID abrufen |
| `POST` | `/appointments` | Einen Termin anlegen (prüft Zeitkonflikte) |
| `PUT` | `/appointments/:id` | Einen Termin aktualisieren |
| `DELETE` | `/appointments/:id` | Einen Termin löschen |

Alle Fehlerantworten folgen dem Format `{ "error": "<message>" }` mit den üblichen HTTP-Statuscodes (400 Validierung, 404 nicht gefunden, 409 Konflikt).

### GraphQL

Vollständige SDL: [`docs/schema.graphql`](docs/schema.graphql)

GraphQL-Schema und Resolver befinden sich in:

- [`campus-platform/src/graphql/schema.ts`](campus-platform/src/graphql/schema.ts)
- [`campus-platform/src/graphql/resolvers.ts`](campus-platform/src/graphql/resolvers.ts)

Wichtige Abfragen:

- `rooms` — alle Räume mit Ausstattung
- `freeRooms(startTime, endTime)` — Räume ohne überlappende Buchung
- `appointments(roomId)` — alle Termine oder gefiltert nach Raum
- `roomsWithAppointments` / `roomsWithNextAppointment` — aggregierte Ansichten
- `users`, `equipments`, `notifications`, `unreadNotificationCount`

Wichtige Mutationen:

- `createRoom`, `updateRoom`, `deleteRoom`
- `createAppointment`, `updateAppointment`, `deleteAppointment`
- `createEquipment`, `updateEquipment`, `deleteEquipment`
- `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification`

## Echtzeit- und Messaging-Flow

- Das Frontend verbindet sich beim Laden sofort mit Socket.IO.
- Backend-Module senden Live-Ereignisse, wenn sich Räume oder Termine ändern.
- Das Erstellen und Aktualisieren von Terminen publiziert Nachrichten an RabbitMQ.
- Der RabbitMQ-Consumer speichert Benachrichtigungen und sendet `notification-created`-Ereignisse über Socket.IO zurück.

Dadurch bleibt der Haupt-Request-Flow reaktionsfähig, während die asynchrone Benachrichtigungsverarbeitung erhalten bleibt.

## Zusammenfassung des Datenmodells

Zentrale Prisma-Entitäten:

- `User`
- `Room`
- `Equipment`
- `Appointment`
- `AppointmentParticipant`
- `Notification`
- `Event`

Das Prisma-Schema ist in [`campus-platform/prisma/schema.prisma`](campus-platform/prisma/schema.prisma) definiert. Das ER-Diagramm ist in [`docs/data-model.md`](docs/data-model.md) dokumentiert.

## Teststatus

Das Repository enthält inzwischen automatisierte End-to-End-Abdeckung für den wichtigsten Campus-Workflow. Aktuell gilt:

- `npm test` im Backend führt TypeScript-Typechecking und den E2E-Workflow-Test aus
- `npm run test:e2e` im Backend führt nur den E2E-Workflow-Test aus
- das Frontend baut erfolgreich mit `npm run build`

Die E2E-Abdeckung umfasst:

- `e2e-room-crud.test.js`
- `e2e-create-appointment.test.js`
- `e2e-update-appointment.test.js`
- `e2e-delete-appointment.test.js`
- `e2e-double-booking.test.js`
- `e2e-room-status.test.js`
- `e2e-notifications.test.js`

Zusammen decken sie Raum-CRUD, Termin-Lifecycle-Operationen, GraphQL-Aggregation, Socket.IO-Updates, Benachrichtigungszustellung, Raumstatus-Übergänge und Double-Booking-Validierung ab.

## Bekannte Lücken und Folgearbeiten

- CI/CD-Workflow hinzufügen (GitHub Actions)
- Benachrichtigungen werden im aktuellen Prototyp an alle verbundenen Anwendungen gesendet, statt benutzerspezifisch zugestellt zu werden

## Demo-Ablauf

Ein sinnvoller Demo-Ablauf für den aktuellen Prototypen ist:

1. Das Dashboard öffnen und GraphQL-gestützte Widgets wie freie Räume und nächste Buchungen zeigen.
2. Einen Termin erstellen oder aktualisieren.
3. Zeigen, wie sich die Raum- und Terminansichten aktualisieren.
4. Zeigen, wie RabbitMQ-gestützte Benachrichtigungen mit Live-Glockenanimation und Sound in der Benutzeroberfläche ankommen.

## Bereitstellung

Das Projekt ist für den lokalen Betrieb mit Docker Compose sowie getrennten Frontend- und Backend-Prozessen vorgesehen.

### Lokale Bereitstellungsschritte

1. Die Infrastruktur-Services starten:

```bash
cd campus-platform
docker compose up -d
```

2. Die Backend-API starten:

```bash
cd campus-platform
npm run dev
```

3. Die Frontend-SPA starten:

```bash
cd frontend
npm run dev
```

4. Die Anwendung im Browser öffnen:

- Frontend: `http://localhost:5173`
- REST-API: `http://localhost:3000`
- GraphQL-API: `http://localhost:4000`

### Prüfungen vor der Abgabe

Vor der Präsentation oder Abgabe sollte geprüft werden:

```bash
cd campus-platform
npm test
```

und

```bash
cd frontend
npm run build
```

## Einschränkungen

- Die Benachrichtigungszustellung ist für den Prototyp vereinfacht und erfolgt broadcast-artig statt vollständig authentifiziert pro Benutzer.
- Das Backend ist als modularer Monolith implementiert, daher laufen alle Serverfunktionen in einem deploybaren Prozess statt in getrennten Microservices.
- Das aktuelle Setup ist für lokale Entwicklung und Demos ausgelegt, nicht für produktionsreife Skalierung oder Multi-Node-Deployment.
- CI/CD ist im Repository noch nicht umgesetzt, daher müssen automatisierte Deployment-Pipelines bei Bedarf noch ergänzt werden.

## AI Usage

KI-Tools wurden in mehreren Phasen des Projekts eingesetzt, vor allem für Planung, Unterstützung beim Coding, Dokumentation und sprachliche Überarbeitung. Die folgende Tabelle dokumentiert das verwendete Tool, ein englisches Beispiel-Prompt, die betroffenen Projektteile und ein kurzes Beispiel für das Ergebnis. Reine Umformulierungen ohne neuen Inhalt wurden nicht separat erfasst.

| Phase | Zweck | KI-Tool | Beispiel-Prompt auf Englisch | Betroffene Teile | Beispielausgabe | Hinweise |
|---|---|---|---|---|---|---|
| Planung | Gesamtstruktur und Modulgrenzen skizzieren | ChatGPT | `Suggest a modular architecture for a campus platform with rooms, appointments, notifications, REST, GraphQL, and WebSockets.` | `docs/architecture.md`, `docs/adr/0001-modular-monolith.md` | Ein modularer Monolith mit getrennten Room-, Appointment-, Equipment- und Notification-Modulen | Der Vorschlag wurde an die tatsächliche Codebasis angepasst und auf Umsetzbarkeit geprüft. |
| Coding | Unterstützung bei Backend-Routen und Validierung | Codex | `Generate a TypeScript Express route for creating a room and validate the request body.` | `campus-platform/src/**` | Entwurf einer REST-Route mit Request-Validierung | Die generierte Idee wurde manuell integriert, getestet und an die Projektkonventionen angepasst. |
| Coding | Unterstützung bei Frontend-Design, Styling, Komponentenstruktur und initialem Setup | Claude | `Refactor this React component to make the appointment list easier to read and maintain.` | `frontend/src/App.tsx`, `frontend/src/App.css`, `frontend/src/index.css`, `frontend/src/main.tsx`, `frontend/src/pages/**`, `frontend/src/components/**`, `frontend/src/lib/**`, `frontend/public/**` | Klarere React-Komponentenstruktur, konsistentes Layout-Styling, wiederverwendbare UI-Bausteine und ein sauberer aufgebautes Frontend | Die Vorschläge wurden an das vorhandene Frontend-Design, das Styling-System und die Projektanforderungen angepasst. |
| Dokumentation | Projektdokumentation umschreiben und sprachlich glätten | ChatGPT | `Rewrite this project description in clear German and keep technical names unchanged.` | `README.md`, `docs/architecture.md`, `docs/data-model.md`, `docs/openapi.md`, `docs/openapi.yaml` | Eine klarere und konsistentere Projektbeschreibung | Technische Namen, API-Felder und Schema-IDs blieben unverändert. |
| Dokumentation | Architekturentscheidungen formulieren und vereinheitlichen | ChatGPT | `Improve the wording of this architecture decision record and keep the meaning unchanged.` | `docs/adr/0001-modular-monolith.md`, `docs/adr/0002-rabbitmq-for-messaging.md` | Prägnantere ADR-Texte mit einheitlicher Terminologie | Der Text wurde auf Widersprüche geprüft und anschließend manuell verfeinert. |
| Diagramme | Text für Architektur- und Datenmodell-Diagramme vorbereiten | ChatGPT | `Help me describe a Mermaid architecture diagram for a modular monolith and its message flow.` | `docs/architecture.md`, `docs/data-model.md` | Textliche Unterstützung für den Diagrammaufbau und den Nachrichtenfluss | Die Diagramme selbst wurden manuell erstellt und nicht direkt aus KI-Ausgabe übernommen. |
| Review | KI-generierte Inhalte auf Konsistenz und Korrektheit prüfen | ChatGPT | `Review this text for consistency, missing details, and technical inaccuracies.` | Alle oben genannten Dokumentationsdateien | Eine korrigierte Endfassung des Textes und der technischen Hinweise | Die Ergebnisse wurden geprüft, bearbeitet und an die tatsächliche Implementierung angepasst. |

### Kritische Prüfung

Die KI-Ausgabe wurde nicht unverändert übernommen. Folgende Punkte wurden manuell überprüft und angepasst:

- technische Begriffe und API-Namen wurden einheitlich gehalten
- die englische Formulierung wurde in der gesamten Dokumentation abgeglichen
- die OpenAPI-Datei wurde nach den Änderungen validiert
- Beispiele und Beschreibungen wurden an den tatsächlichen Projektkontext angepasst
- ungenaue oder zu allgemeine Formulierungen wurden überarbeitet
- die Mermaid-Diagramme in `docs/architecture.md` und `docs/data-model.md` wurden manuell erstellt und nicht aus KI-Ausgabe übernommen
