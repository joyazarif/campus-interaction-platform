const assert = require("node:assert/strict");
const test = require("node:test");

const {
  setupE2E,
  fetchJson,
  createActiveAppointmentWindow,
  REST_URL,
} = require("./e2e-helpers");

test("e2e-double-booking", async () => {
  const ctx = await setupE2E();
  const roomName = `Conflict Room ${ctx.suffix}`;

  let roomId;
  let firstAppointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "Conflict Wing",
        capacity: 14,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    const { startTime, endTime } = createActiveAppointmentWindow(2_000, 6_000);

    const firstCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: `Booked ${ctx.suffix}`,
        description: "First booking",
        roomId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        participantIds: [],
      }),
    });

    assert.equal(firstCreate.response.ok, true, JSON.stringify(firstCreate.body));
    firstAppointmentId = firstCreate.body.id;

    const secondCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: `Booked Again ${ctx.suffix}`,
        description: "Overlap booking",
        roomId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        participantIds: [],
      }),
    });

    assert.equal(secondCreate.response.status, 409);
    assert.ok(
      typeof secondCreate.body?.error === "string" &&
        secondCreate.body.error.includes("Room already booked"),
      JSON.stringify(secondCreate.body)
    );
  } finally {
    await ctx.cleanup({
      roomId,
      appointmentId: firstAppointmentId,
      userId: ctx.user.id,
    });
  }
});
