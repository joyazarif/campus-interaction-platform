import { ParticipantStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { emitToUser, getIO } from "../../websocket";
import { publishEvent } from "../../messaging/rabbitmq";
import { createNotificationFromEvent } from "../notification/notification.service";
import { syncRoomOccupancyStatus } from "../room/room.service";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors";
import {
  normalizeIdArray,
  optionalTrimmedString,
  requireNonIntegerOnlyString,
  requireTrimmedString,
} from "../../lib/validation";

const appointmentWithRelationsInclude = {
  room: {
    include: {
      equipments: true,
    },
  },
  creator: true,
  participants: {
    include: {
      user: true,
    },
  },
} as const;

const appointmentDeleteLookupInclude = {
  room: {
    select: {
      name: true,
    },
  },
  participants: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
} as const;

const mergeWhereClauses = (
  ...clauses: Array<Record<string, unknown> | undefined>
) => {
  const filteredClauses = clauses.filter(
    (clause): clause is Record<string, unknown> => Boolean(clause)
  );

  if (filteredClauses.length === 0) {
    return undefined;
  }

  if (filteredClauses.length === 1) {
    return filteredClauses[0];
  }

  return {
    AND: filteredClauses,
  };
};

const emitNotificationCreated = (
  notifications: Array<{
    id: string;
    userId: string;
    type: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
  }>
) => {
  for (const notification of notifications) {
    emitToUser(notification.userId, "notification-created", {
      ...notification,
      type: notification.type.toUpperCase(),
    });
  }
};

const buildAppointmentEventPayload = (appointment: {
  id: string;
  title: string;
  roomId: string;
  startTime: Date;
  endTime: Date;
  createdBy: string;
  room?: {
    name: string;
  };
  participants?: Array<{
    userId: string;
    user?: {
      id: string;
      name: string;
      email: string;
    };
  }>;
}) => ({
  id: appointment.id,
  title: appointment.title,
  roomId: appointment.roomId,
  roomName: appointment.room?.name,
  startTime: appointment.startTime,
  endTime: appointment.endTime,
  createdBy: appointment.createdBy,
  participants:
    appointment.participants
      ?.map((participant) => {
        if (!participant.user) {
          return null;
        }

        return {
          userId: participant.user.id,
          name: participant.user.name,
          email: participant.user.email,
        };
      })
      .filter(
        (
          participant
        ): participant is { userId: string; name: string; email: string } =>
          participant !== null
      ) ?? [],
});

const validateParticipantIds = async (participantIds: string[]) => {
  if (participantIds.length === 0) {
    return;
  }

  const participants = await prisma.user.findMany({
    where: {
      id: {
        in: participantIds,
      },
    },
    select: {
      id: true,
    },
  });

  if (participants.length !== participantIds.length) {
    throw new ValidationError("One or more appointment participant IDs are invalid");
  }
};

const resolveAppointmentCreatorId = async (createdBy?: string) => {
  const normalizedCreatedBy = createdBy?.trim();

  if (normalizedCreatedBy) {
    const creator = await prisma.user.findUnique({
      where: { id: normalizedCreatedBy },
      select: { id: true },
    });

    if (!creator) {
      throw new ValidationError("Appointment creator does not exist");
    }

    return normalizedCreatedBy;
  }

  const fallbackCreator = await prisma.user.findFirst({
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  if (!fallbackCreator) {
    throw new ValidationError("No users available to create appointment");
  }

  return fallbackCreator.id;
};

const buildAppointmentConflictWhere = (
  roomId: string,
  startTime: Date,
  endTime: Date,
  excludedId?: string
) => ({
  roomId,
  startTime: { lt: endTime },
  endTime: { gt: startTime },
  ...(excludedId ? { NOT: { id: excludedId } } : {}),
});

type AppointmentOccupancySyncTimer = {
  start?: NodeJS.Timeout;
  end?: NodeJS.Timeout;
};

const appointmentOccupancySyncTimers = new Map<string, AppointmentOccupancySyncTimer>();

const clearAppointmentOccupancySyncTimers = (appointmentId: string) => {
  const timers = appointmentOccupancySyncTimers.get(appointmentId);

  if (timers?.start) {
    clearTimeout(timers.start);
  }

  if (timers?.end) {
    clearTimeout(timers.end);
  }

  appointmentOccupancySyncTimers.delete(appointmentId);
};

const scheduleAppointmentOccupancySync = (appointment: {
  id: string;
  roomId: string;
  startTime: Date;
  endTime: Date;
}) => {
  clearAppointmentOccupancySyncTimers(appointment.id);

  const now = Date.now();
  const timers: AppointmentOccupancySyncTimer = {};

  if (appointment.startTime.getTime() > now) {
    timers.start = setTimeout(() => {
      void syncRoomOccupancyStatus(appointment.roomId, {
        referenceTime: appointment.startTime,
      }).catch((error) => {
        console.error(
          `Failed to sync room occupancy at appointment start for ${appointment.id}:`,
          error
        );
      });
    }, appointment.startTime.getTime() - now);
  }

  if (appointment.endTime.getTime() > now) {
    timers.end = setTimeout(() => {
      void syncRoomOccupancyStatus(appointment.roomId, {
        referenceTime: appointment.endTime,
      }).catch((error) => {
        console.error(
          `Failed to sync room occupancy at appointment end for ${appointment.id}:`,
          error
        );
      });
    }, appointment.endTime.getTime() - now);
  }

  appointmentOccupancySyncTimers.set(appointment.id, timers);
};

export const bootstrapAppointmentOccupancySyncTimers = async () => {
  const appointments = await prisma.appointment.findMany({
    select: {
      id: true,
      roomId: true,
      startTime: true,
      endTime: true,
    },
  });

  for (const appointment of appointments) {
    scheduleAppointmentOccupancySync(appointment);
  }
};

const assertAppointmentIsNotInThePast = (startTime: Date) => {
  if (startTime.getTime() < Date.now()) {
    throw new ValidationError("Start time cannot be in the past");
  }
};

export const createAppointment = async (data: {
  title: string;
  description?: string;
  startTime: Date | string;
  endTime: Date | string;
  roomId: string;
  createdBy?: string;
  participantIds?: string[];
}) => {
  const title = requireNonIntegerOnlyString(data.title, "Appointment title", 3, 140);
  const roomId = requireTrimmedString(data.roomId, "Room id");
  const participantIds = normalizeIdArray(
    data.participantIds,
    "Appointment participant IDs"
  );
  const descriptionInput = optionalTrimmedString(
    data.description,
    "Appointment description",
    1200
  );
  const description = descriptionInput ? descriptionInput : undefined;

  const startTime = new Date(data.startTime);
  const endTime = new Date(data.endTime);

  if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
    throw new ValidationError("Invalid date format. Use ISO string.");
  }

  assertAppointmentIsNotInThePast(startTime);

  if (endTime <= startTime) {
    throw new ValidationError("End time must be after start time");
  }

  const room = await prisma.room.findUnique({
    where: { id: roomId },
  });
  if (!room) {
    throw new ValidationError("Room does not exist");
  }

  const createdBy = await resolveAppointmentCreatorId(data.createdBy);

  await validateParticipantIds(participantIds);

  // 🔴 CRITICAL: conflict check
  const conflict = await prisma.appointment.findFirst({
    where: buildAppointmentConflictWhere(roomId, startTime, endTime),
  });

  if (conflict) {
    throw new ConflictError("Room already booked for this time");
  }

  const newAppointment = await prisma.appointment.create({
    data: {
      title,
      ...(description !== undefined ? { description } : {}),
      roomId,
      createdBy,
      startTime,
      endTime,
      ...(participantIds.length > 0
        ? {
            participants: {
              create: participantIds.map((userId) => ({
                userId,
                status: ParticipantStatus.pending,
              })),
            },
          }
        : {}),
    },
    include: appointmentWithRelationsInclude,
  });

  // Emit WebSocket event
  const io = getIO();
  io.emit("appointment-created", {
    id: newAppointment.id,
    title: newAppointment.title,
    roomId: newAppointment.roomId,
    startTime: newAppointment.startTime,
    endTime: newAppointment.endTime,
  });

  // Publish event to RabbitMQ
  const appointmentCreatedEvent = {
    type: "APPOINTMENT_CREATED",
    payload: buildAppointmentEventPayload(newAppointment),
  };

  const published = publishEvent(appointmentCreatedEvent);

  // Fallback: if RabbitMQ is unavailable, still persist in-app notification.
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(
      appointmentCreatedEvent
    );

    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  await syncRoomOccupancyStatus(newAppointment.roomId, {
    createdBy: newAppointment.createdBy,
  });
  scheduleAppointmentOccupancySync(newAppointment);

  return newAppointment;
};

export const updateAppointmentService = async (
  id: string,
  data: {
    title: string;
    description?: string;
    startTime: Date | string;
    endTime: Date | string;
    roomId: string;
    participantIds?: string[];
  }
) => {
  const normalizedId = requireTrimmedString(id, "Appointment id");
  const title = requireNonIntegerOnlyString(data.title, "Appointment title", 3, 140);
  const roomId = requireTrimmedString(data.roomId, "Room id");
  const participantIds = normalizeIdArray(
    data.participantIds,
    "Appointment participant IDs"
  );
  const hasDescriptionField = Object.prototype.hasOwnProperty.call(
    data,
    "description"
  );
  const descriptionInput = optionalTrimmedString(
    data.description,
    "Appointment description",
    1200
  );

  const existingAppointment = await prisma.appointment.findUnique({
    where: { id: normalizedId },
  });

  if (!existingAppointment) {
    throw new NotFoundError("Appointment not found");
  }

  const startTime = new Date(data.startTime);
  const endTime = new Date(data.endTime);

  if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
    throw new ValidationError("Invalid date format. Use ISO string.");
  }

  if (endTime <= startTime) {
    throw new ValidationError("End time must be after start time");
  }

  const room = await prisma.room.findUnique({
    where: { id: roomId },
  });
  if (!room) {
    throw new ValidationError("Room does not exist");
  }

  await validateParticipantIds(participantIds);

  const conflict = await prisma.appointment.findFirst({
    where: buildAppointmentConflictWhere(roomId, startTime, endTime, normalizedId),
  });

  if (conflict) {
    throw new ConflictError("Room already booked for this time");
  }

  const updatedAppointment = await prisma.appointment.update({
    where: { id: normalizedId },
    data: {
      title,
      roomId,
      startTime,
      endTime,
      participants: {
        deleteMany: {},
        ...(participantIds.length > 0
          ? {
              create: participantIds.map((userId) => ({
                userId,
                status: ParticipantStatus.pending,
              })),
            }
          : {}),
      },
      ...(hasDescriptionField
        ? { description: descriptionInput ? descriptionInput : null }
        : {}),
    },
    include: appointmentWithRelationsInclude,
  });

  const io = getIO();
  io.emit("appointment-updated", {
    id: updatedAppointment.id,
    title: updatedAppointment.title,
    roomId: updatedAppointment.roomId,
    startTime: updatedAppointment.startTime,
    endTime: updatedAppointment.endTime,
  });

  const appointmentUpdatedEvent = {
    type: "APPOINTMENT_UPDATED",
    payload: buildAppointmentEventPayload(updatedAppointment),
  };

  const published = publishEvent(appointmentUpdatedEvent);
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(
      appointmentUpdatedEvent
    );

    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  if (existingAppointment.roomId !== updatedAppointment.roomId) {
    await syncRoomOccupancyStatus(existingAppointment.roomId, {
      createdBy: updatedAppointment.createdBy,
    });
  }

  await syncRoomOccupancyStatus(updatedAppointment.roomId, {
    createdBy: updatedAppointment.createdBy,
  });
  scheduleAppointmentOccupancySync(updatedAppointment);

  return updatedAppointment;
};


export const getAppointments = async (
  roomId?: string,
  options?: {
    appointmentWhere?: Record<string, unknown>;
  }
) => {
  const normalizedRoomId =
    roomId === undefined ? undefined : requireTrimmedString(roomId, "Room id");
  const appointmentWhere = options?.appointmentWhere;
  const where = mergeWhereClauses(
    normalizedRoomId ? { roomId: normalizedRoomId } : undefined,
    appointmentWhere
  );

  return prisma.appointment.findMany({
    ...(where ? { where } : {}),
    include: appointmentWithRelationsInclude,
  });
};


export const getAppointmentById = async (
  id: string,
  options?: {
    appointmentWhere?: Record<string, unknown>;
  }
) => {
  const normalizedId = requireTrimmedString(id, "Appointment id");
  const appointmentWhere = options?.appointmentWhere;
  const where = mergeWhereClauses({ id: normalizedId }, appointmentWhere);

  return prisma.appointment.findFirst({
    ...(where ? { where } : {}),
    include: appointmentWithRelationsInclude,
  });
};


export const deleteAppointmentService = async (
  id: string,
  options?: {
    createdBy?: string;
  }
) => {
  const normalizedId = requireTrimmedString(id, "Appointment id");

  const appointment = await prisma.appointment.findUnique({
    where: { id: normalizedId },
    include: appointmentDeleteLookupInclude,
  });

  if (!appointment) {
    throw new NotFoundError("Appointment not found");
  }

  await prisma.appointment.delete({
    where: { id: normalizedId },
  });
  clearAppointmentOccupancySyncTimers(normalizedId);

  const io = getIO();
  io.emit("appointment-deleted", {
    id: appointment.id,
    title: appointment.title,
    roomId: appointment.roomId,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
  });

  const appointmentDeletedEvent = {
    type: "APPOINTMENT_DELETED",
    payload: {
      ...buildAppointmentEventPayload(appointment),
      createdBy: options?.createdBy ?? appointment.createdBy,
    },
  };

  const published = publishEvent(appointmentDeletedEvent);
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(
      appointmentDeletedEvent
    );

    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  await syncRoomOccupancyStatus(appointment.roomId, {
    createdBy: options?.createdBy ?? appointment.createdBy,
  });

  return true;
};
