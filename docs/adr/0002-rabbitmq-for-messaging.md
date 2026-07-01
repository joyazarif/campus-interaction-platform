# ADR 0002: Choose RabbitMQ for Asynchronous Messaging

- Status: Accepted
- Date: 2026-04-23

## Context

The project needs an asynchronous messaging layer so background work can happen outside the main request-response flow. In this platform, room- and appointment-related actions should trigger events that can later be consumed for notifications and other follow-up processing.

The system should:

- publish events when appointments are created, updated, or deleted
- consume those events to create notifications
- keep the REST and GraphQL paths responsive
- demonstrate realistic but manageable messaging infrastructure
- stay lightweight enough for a prototype

The main options considered were:

- RabbitMQ
- Kafka

## Decision

RabbitMQ is used as the messaging technology.

Appointment-related events are published to a RabbitMQ queue and consumed by the backend notification flow, which stores notifications and sends WebSocket updates to connected clients.

## Rationale

- The use case is closer to asynchronous command processing than large-scale event streaming.
- RabbitMQ is a strong fit for queue-based work distribution and simple publish/consume flows.
- The application does not currently need event replay, retention windows, partitioning strategies, or stream reprocessing.
- RabbitMQ has a lower conceptual and operational cost for this project size.
- The existing workflow maps cleanly to a queue-based setup for notification generation.

## Consequences

### Positive

- easy local setup
- clear mental model for asynchronous notifications
- a good fit for low to medium event volume
- simple to demonstrate in a project demo

### Negative

- weaker support for long-lived event history and replay than Kafka
- less natural for analytics or multiple downstream consumers with independent offsets
- the current implementation uses a single queue and would need extension for broader event-driven use cases

## Alternatives Considered

### Kafka

Kafka would be the stronger choice for event streaming with high throughput, event replay, and multiple long-lived consumers such as analytics, auditing, and search indexing. For this project, however:

- event volume is low
- the primary asynchronous requirement is notification processing
- the operational overhead would be higher
- the extra streaming features would remain unused

Kafka remains a good future option if the platform evolves toward audit logs, stream analytics, or event sourcing.

## Revisit Trigger

This decision should be revisited if:

- the project adds multiple independent consumers such as analytics, search indexing, or audit pipelines
- event replay becomes a functional requirement
- the system needs to retain large event histories for analysis or projection rebuilding
