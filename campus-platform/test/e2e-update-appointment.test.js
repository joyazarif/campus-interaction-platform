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

test("e2e-update-appointment", async () => {
  const ctx = await setupE2E();
  const socket = createSocket();
  const roomName = `Update Room ${ctx.suffix}`;
  const initialTitle = `Update Appointment ${ctx.suffix}`;
  const updatedTitle = `Update Appointment ${ctx.suffix} v2`;

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "North Wing",
        capacity: 16,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    socket.connect();
    await once(socket, "connect");

    const { startTime, endTime } = createActiveAppointmentWindow(2_000, 6_000);

    const appointmentCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: initialTitle,
        description: "Initial appointment",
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

    const updatedEvent = waitForSocketEvent(
      socket,
      "appointment-updated",
      (payload) => payload.id === appointmentId && payload.title === updatedTitle
    );
    const notificationEvent = waitForSocketEvent(
      socket,
      "notification-created",
      (payload) =>
        typeof payload?.message === "string" && payload.message.includes(updatedTitle)
    );

    const appointmentUpdate = await fetchJson(`${REST_URL}/appointments/${appointmentId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: updatedTitle,
        description: "Updated appointment",
        roomId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        participantIds: [],
      }),
    });

    assert.equal(
      appointmentUpdate.response.ok,
      true,
      JSON.stringify(appointmentUpdate.body)
    );

    await Promise.all([updatedEvent, notificationEvent]);

    const appointmentData = await graphqlRequest(
      `
        query ($id: ID!) {
          appointment(id: $id) {
            id
            title
          }
        }
      `,
      { id: appointmentId }
    );

    assert.equal(appointmentData.appointment.title, updatedTitle);
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
