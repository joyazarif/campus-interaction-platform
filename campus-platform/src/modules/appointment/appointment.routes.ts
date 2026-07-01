import { Router } from "express";
import {
  createAppointment,
  deleteAppointmentService,
  getAppointmentById,
  getAppointments,
  updateAppointmentService,
} from "./appointment.service";
import { getErrorDetails } from "../../lib/errors";

const router = Router();
const getRouteParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] || "" : value || "";

// GET all appointments
router.get("/", async (req, res) => {
  try {
    const { roomId } = req.query;
    const appointments = await getAppointments(
      roomId ? (roomId as string) : undefined
    );

    res.json(appointments);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to fetch appointments"
    );
    res.status(statusCode).json({ error: message });
  }
});

// POST appointment
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      roomId,
      startTime,
      endTime,
      participantIds,
    } = req.body;
    const appointment = await createAppointment({
      title,
      description,
      roomId,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      participantIds,
    });

    res.json(appointment);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to create appointment"
    );
    res.status(statusCode).json({ error: message });
  }
});

// GET appointment by ID
router.get("/:id", async (req, res) => {
  try {
    const appointment = await getAppointmentById(getRouteParam(req.params.id));

    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    res.json(appointment);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to fetch appointment"
    );
    res.status(statusCode).json({ error: message });
  }
});

// PUT appointment
router.put("/:id", async (req, res) => {
  try {
    const {
      title,
      description,
      roomId,
      startTime,
      endTime,
      participantIds,
    } = req.body;
    const appointment = await updateAppointmentService(
      getRouteParam(req.params.id),
      {
        title,
        description,
        roomId,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        participantIds,
      }
    );

    res.json(appointment);
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to update appointment"
    );
    res.status(statusCode).json({ error: message });
  }
});

// DELETE appointment
router.delete("/:id", async (req, res) => {
  try {
    await deleteAppointmentService(getRouteParam(req.params.id));
    res.json({ message: "Appointment deleted" });
  } catch (error: unknown) {
    const { statusCode, message } = getErrorDetails(
      error,
      "Failed to delete appointment"
    );
    res.status(statusCode).json({ error: message });
  }
});

export default router;
