const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");

const {
  setupE2E,
  fetchJson,
  waitForSocketEvent,
  createSocket,
  createActiveAppointmentWindow,
  REST_URL,
} = require("./e2e-helpers");

test("e2e-room-status", async () => {
  const ctx = await setupE2E();
  const socket = createSocket();
  const roomName = `Status Room ${ctx.suffix}`;
  const title = `Status Appointment ${ctx.suffix}`;

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "Status Wing",
        capacity: 10,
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
        description: "Status flow",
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

    const occupiedRoom = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(occupiedRoom.response.ok, true);
    assert.equal(occupiedRoom.body.status, "occupied");

    const availableEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "AVAILABLE"
    );

    await fetchJson(`${REST_URL}/appointments/${appointmentId}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
    });

    await availableEvent;

    const availableRoom = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(availableRoom.response.ok, true);
    assert.equal(availableRoom.body.status, "available");
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
