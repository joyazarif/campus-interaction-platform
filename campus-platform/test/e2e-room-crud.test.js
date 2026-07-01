const assert = require("node:assert/strict");
const test = require("node:test");

const { setupE2E, fetchJson, REST_URL } = require("./e2e-helpers");

test("e2e-room-crud", async () => {
  const ctx = await setupE2E();

  const roomName = `CRUD Room ${ctx.suffix}`;
  const updatedRoomName = `CRUD Room ${ctx.suffix} Updated`;
  const roomLocation = "CRUD Wing";
  const updatedLocation = "CRUD Wing B";

  let roomId;

  try {
    const roomCreate = await fetchJson(`${REST_URL}/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: roomName,
        location: roomLocation,
        capacity: 24,
        status: "AVAILABLE",
        equipmentIds: [],
      }),
    });

    assert.equal(roomCreate.response.ok, true, JSON.stringify(roomCreate.body));
    assert.ok(roomCreate.body?.id, "Room creation did not return an id");
    roomId = roomCreate.body.id;
    assert.equal(roomCreate.body.name, roomName);
    assert.equal(roomCreate.body.location, roomLocation);
    assert.equal(roomCreate.body.capacity, 24);
    assert.equal(roomCreate.body.status, "available");

    const roomGet = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(roomGet.response.ok, true, JSON.stringify(roomGet.body));
    assert.equal(roomGet.body.id, roomId);
    assert.equal(roomGet.body.name, roomName);

    const roomList = await fetchJson(`${REST_URL}/rooms`);
    assert.equal(roomList.response.ok, true, JSON.stringify(roomList.body));
    assert.ok(
      Array.isArray(roomList.body) &&
        roomList.body.some((room) => room.id === roomId && room.name === roomName),
      "Created room should appear in the rooms list"
    );

    const roomUpdate = await fetchJson(`${REST_URL}/rooms/${roomId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: updatedRoomName,
        location: updatedLocation,
        capacity: 30,
        status: "OCCUPIED",
        equipmentIds: [],
      }),
    });

    assert.equal(roomUpdate.response.ok, true, JSON.stringify(roomUpdate.body));
    assert.equal(roomUpdate.body.id, roomId);
    assert.equal(roomUpdate.body.name, updatedRoomName);
    assert.equal(roomUpdate.body.location, updatedLocation);
    assert.equal(roomUpdate.body.capacity, 30);
    assert.equal(roomUpdate.body.status, "occupied");

    const updatedRoomGet = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(updatedRoomGet.response.ok, true, JSON.stringify(updatedRoomGet.body));
    assert.equal(updatedRoomGet.body.name, updatedRoomName);
    assert.equal(updatedRoomGet.body.location, updatedLocation);
    assert.equal(updatedRoomGet.body.status, "occupied");

    const roomDelete = await fetchJson(`${REST_URL}/rooms/${roomId}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
    });

    assert.equal(roomDelete.response.ok, true, JSON.stringify(roomDelete.body));
    assert.equal(roomDelete.body.message, "Room deleted");

    const deletedRoomGet = await fetchJson(`${REST_URL}/rooms/${roomId}`);
    assert.equal(deletedRoomGet.response.status, 404);
  } finally {
    if (roomId) {
      await fetchJson(`${REST_URL}/rooms/${roomId}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
      });
    }

    await ctx.cleanup({
      roomId,
      userId: ctx.user.id,
    });
  }
});
