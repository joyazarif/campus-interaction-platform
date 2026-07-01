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

test("e2e-create-appointment", async () => {
  const ctx = await setupE2E();
  const roomName = `Create Room ${ctx.suffix}`;
  const title = `Create Appointment ${ctx.suffix}`;
  const socket = createSocket();

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "Main Building",
        capacity: 20,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    socket.connect();
    await once(socket, "connect");

    const { startTime, endTime } = createActiveAppointmentWindow(2_000, 6_000);

    const freeRoomsBefore = await graphqlRequest(
      `
        query ($startTime: String!, $endTime: String!) {
          freeRooms(startTime: $startTime, endTime: $endTime) {
            id
          }
        }
      `,
      {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      }
    );

    assert.ok(freeRoomsBefore.freeRooms.some((room) => room.id === roomId));

    const createdEvent = waitForSocketEvent(
      socket,
      "appointment-created",
      (payload) => payload.roomId === roomId && payload.title === title
    );
    const statusEvent = waitForSocketEvent(
      socket,
      "room-status-changed",
      (payload) => payload.id === roomId && payload.status === "OCCUPIED"
    );
    const notificationEvent = waitForSocketEvent(
      socket,
      "notification-created",
      (payload) => typeof payload?.message === "string" && payload.message.includes(title)
    );

    const appointmentCreate = await fetchJson(`${REST_URL}/appointments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        description: "E2E create flow",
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

    await Promise.all([createdEvent, statusEvent, notificationEvent]);

    const appointmentData = await graphqlRequest(
      `
        query ($id: ID!) {
          appointment(id: $id) {
            id
            title
            room {
              id
            }
          }
        }
      `,
      { id: appointmentId }
    );

    assert.equal(appointmentData.appointment.id, appointmentId);
    assert.equal(appointmentData.appointment.title, title);
    assert.equal(appointmentData.appointment.room.id, roomId);
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
