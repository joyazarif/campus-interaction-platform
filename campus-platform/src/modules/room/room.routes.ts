import { Router } from "express";
import {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
} from "./room.service";
import { getErrorDetails } from "../../lib/errors";

const router = Router();

//Get Rout Details like room id...
const getRouteParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] || "" : value || "";

// GET all
router.get("/", async (_req, res) => {
  try {
    const rooms = await getRooms();
    res.json(rooms);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to fetch rooms"
    );
    res.status(statusCode).json({ error: message });
  }
});

// GET by id
router.get("/:id", async (req, res) => {
  try {
    const room = await getRoomById(getRouteParam(req.params.id));
    if (!room) return res.status(404).json({ error: "Room not found" });
    res.json(room);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to fetch room"
    );
    res.status(statusCode).json({ error: message });
  }
});

// POST create room 
router.post("/", async (req, res) => {
  try {
    const { name, location, capacity, status, equipmentIds } = req.body;
    const room = await createRoom({
      name,
      location,
      capacity,
      status,
      equipmentIds,
    });
    res.json(room);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to create room"
    );
    res.status(statusCode).json({ error: message });
  }
});

// PUT update Room
router.put("/:id", async (req, res) => {
  try {
    const room = await updateRoom(getRouteParam(req.params.id), {
      name: req.body.name,
      capacity: req.body.capacity,
      location: req.body.location,
      status: req.body.status,
      equipmentIds: req.body.equipmentIds,
    });
    res.json(room);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to update room"
    );
    res.status(statusCode).json({ error: message });
  }
});

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    await deleteRoom(getRouteParam(req.params.id));
    res.json({ message: "Room deleted" });
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to delete room"
    );
    res.status(statusCode).json({ error: message });
  }
});

export default router;
