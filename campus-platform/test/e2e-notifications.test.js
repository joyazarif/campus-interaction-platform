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

test("e2e-notifications", async () => {
  const ctx = await setupE2E();
  const socket = createSocket();
  const roomName = `Notification Room ${ctx.suffix}`;
  const title = `Notification Appointment ${ctx.suffix}`;

  let roomId;
  let appointmentId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: "Notification Wing",
        capacity: 22,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    roomId = roomCreate.body.id;

    socket.connect();
    await once(socket, "connect");

    const { startTime, endTime } = createActiveAppointmentWindow(2_000, 6_000);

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
        description: "Notification flow",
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

    await notificationEvent;

    const notificationsData = await graphqlRequest(
      `
        query ($userId: ID) {
          notifications(userId: $userId) {
            id
            message
            isRead
          }
          unreadNotificationCount(userId: $userId)
        }
      `,
      { userId: ctx.user.id }
    );

    assert.ok(
      notificationsData.notifications.some((item) => item.message.includes(title)),
      "Notification message should mention the appointment title"
    );
    assert.ok(notificationsData.unreadNotificationCount >= 1);
  } finally {
    await ctx.cleanup({
      socket,
      roomId,
      appointmentId,
      userId: ctx.user.id,
    });
  }
});
