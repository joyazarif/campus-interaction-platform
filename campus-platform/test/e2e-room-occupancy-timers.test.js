const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");

const {
  setupE2E,
  fetchJson,
  waitForSocketEvent,
  createSocket,
  REST_URL,
} = require("./e2e-helpers");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("e2e-room-occupancy-timers", async () => {
  const ctx = await setupE2E();
  const socket = createSocket();
  const roomName = `Timer Room ${ctx.suffix}`;
  const title = `Timer Appointment ${ctx.suffix}`;

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "Timer Wing",
        capacity: 15,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    socket.connect();
    await once(socket, "connect");

    const startTime = new Date(Date.now() + 2_000);
    const endTime = new Date(Date.now() + 4_500);

    const occupiedEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "OCCUPIED",
      10_000
    );

    const appointmentCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        description: "Timer-based occupancy flow",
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

    const roomAfterCreate = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(roomAfterCreate.response.ok, true);
    assert.equal(roomAfterCreate.body.status, "available");

    await occupiedEvent;

    const roomAfterStart = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(roomAfterStart.response.ok, true);
    assert.equal(roomAfterStart.body.status, "occupied");

    const availableEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "AVAILABLE",
      10_000
    );

    await availableEvent;

    const roomAfterEnd = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(roomAfterEnd.response.ok, true);
    assert.equal(roomAfterEnd.body.status, "available");

    await sleep(200);
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
