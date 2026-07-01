# ADR 0001: Choose a Modular Monolith Architecture

- Status: Accepted
- Date: 2026-04-23

## Context

The project needs several integration styles in one system:

- REST endpoints for room and appointment management
- GraphQL aggregation across those domains
- WebSocket updates for live client feedback
- messaging for asynchronous notifications
- a frontend SPA that consumes the APIs

At the same time, the project scope is small enough that a maintainable prototype matters more than a distributed production platform.

The main architecture options considered were:

- a modular monolith
- independently deployable microservices

## Decision

The current implementation uses a **modular monolith**.

The backend keeps separate modules for rooms, appointments, equipment, notifications, GraphQL, messaging, and WebSockets, but they live inside one deployable Node.js application under `campus-platform/`.

## Rationale

- It delivers all required functionality without the operational overhead of multiple deployable services.
- Cross-cutting flows such as appointment creation, conflict checking, event publishing, notification persistence, and live updates are easier to implement and debug in one codebase.
- Prisma and a shared PostgreSQL schema are simpler to manage than separate databases per service.
- The modular structure still preserves clean boundaries and leaves room for later extraction if the system grows.
- The current goal is a clear, working integration of the product features, not service isolation for its own sake.

## Consequences

### Positive

- faster implementation and easier onboarding
- simpler local development and debugging
- no service discovery or API gateway complexity
- shared types and direct module reuse
- lower deployment overhead for a prototype

### Negative

- backend modules are not independently deployable
- failures in one backend process can affect the whole application
- scaling is coarse-grained because the backend scales as one unit
- boundaries are conventions rather than network-enforced contracts

## Alternatives Considered

### Microservices

Microservices would fit a more production-oriented architecture with independent deployment of room, appointment, and notification services. However, they would add significant overhead:

- separate build and runtime pipelines
- more local development infrastructure
- more network and contract management
- higher testing and debugging complexity

For the current scope, those costs outweigh the benefits.

## Revisit Trigger

This decision should be revisited if:

- the notification consumer becomes a fully separate service
- the system needs independent scaling for read-heavy or event-heavy workloads
- deployment automation for multiple independently deployable services is introduced
