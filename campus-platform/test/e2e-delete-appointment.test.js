const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");

const {
  setupE2E,
  fetchJson,
  graphqlRequest,
  waitForSocketEvent,
  createSocket,
  createActiveAppointmentWindow,
  REST_URL,
} = require("./e2e-helpers");

test("e2e-delete-appointment", async () => {
  const ctx = await setupE2E();
  const socket = createSocket();
  const roomName = `Delete Room ${ctx.suffix}`;
  const title = `Delete Appointment ${ctx.suffix}`;

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "South Wing",
        capacity: 18,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    socket.connect();
    await once(socket, "connect");

    const { startTime, endTime } = createActiveAppointmentWindow(2_000, 6_000);

    const occupiedEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "OCCUPIED"
    );

    const appointmentCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        description: "Delete flow",
        roomId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        participantIds: [],
      }),
    });

    assert.equal(
      appointmentCreate.response.ok,
      true,
      JSON.stringify(appointmentCreate.body)
    );
    appointmentId = appointmentCreate.body.id;

    await occupiedEvent;

    const deletedEvent = waitForSocketEvent(
      socket,
      "appointment-deleted",
      (payload) => payload.id === appointmentId && payload.roomId === roomId
    );
    const roomAvailableEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "AVAILABLE"
    );

    const appointmentDelete = await fetchJson(`${REST_URL}/appointments/${appointmentId}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
    });

    assert.equal(
      appointmentDelete.response.ok,
      true,
      JSON.stringify(appointmentDelete.body)
    );

    await Promise.all([deletedEvent, roomAvailableEvent]);

    const result = await graphqlRequest(
      `
        query ($id: ID!, $startTime: String!, $endTime: String!) {
          appointment(id: $id) {
            id
          }
          freeRooms(startTime: $startTime, endTime: $endTime) {
            id
          }
        }
      `,
      {
        id: appointmentId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      }
    );

    assert.equal(result.appointment, null);
    assert.ok(result.freeRooms.some((room) => room.id === roomId));
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
