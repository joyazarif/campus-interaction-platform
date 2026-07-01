import { prisma } from "../../lib/prisma";
import { RoomStatus } from "@prisma/client";
import { emitToUser, getIO } from "../../websocket";
import { publishEvent } from "../../messaging/rabbitmq";
import { createNotificationFromEvent } from "../notification/notification.service";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors";
import {
  normalizeIdArray,
  requireNonIntegerOnlyString,
  requireIntegerInRange,
  requireTrimmedString,
} from "../../lib/validation";



//Queries 
const roomWithEquipmentsInclude = {
  equipments: true,
} as const;

const roomListQuery = {
  include: roomWithEquipmentsInclude,
  orderBy: {
    name: "asc",
  },
} as const;

const statusFromInput = (status?: string) => {
  if (typeof status !== "string") {
    return RoomStatus.available;
  }

  const normalizedStatus = status.trim().toLowerCase();
  if (!normalizedStatus) {
    return RoomStatus.available;
  }

  if (!Object.values(RoomStatus).includes(normalizedStatus as RoomStatus)) {
    throw new ValidationError(
      `Invalid room status. Allowed values: ${Object.values(RoomStatus).join(
        ", "
      )}`
    );
  }

  return normalizedStatus as RoomStatus;
};



const findRoomWithEquipments = async (roomId: string) => {
  return prisma.room.findUnique({
    where: { id: roomId },
    include: roomWithEquipmentsInclude,
  });
};

const listRoomsWithEquipments = () => prisma.room.findMany(roomListQuery);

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

const buildRoomRealtimePayload = (room: {
  id: string;
  name: string;
  location: string;
  capacity: number;
  status: RoomStatus;
  equipments: Array<{ id: string; name: string }>;
}) => ({
  ...room,
  status: String(room.status).toUpperCase(),
});

const emitRoomStatusChangedRealtime = (
  room: {
    id: string;
    name: string;
    location: string;
    capacity: number;
    status: RoomStatus;
    equipments: Array<{ id: string; name: string }>;
  },
  previousStatus: RoomStatus
) => {
  const io = getIO();
  const payload = buildRoomRealtimePayload(room);

  io.emit("room-updated", payload);
  io.emit("room-status-changed", {
    ...payload,
    previousStatus: String(previousStatus).toUpperCase(),
  });
};

const publishRoomStatusChangedEvent = async (
  room: {
    id: string;
    name: string;
    location: string;
    capacity: number;
    status: RoomStatus;
    equipments: Array<{ id: string; name: string }>;
  },
  previousStatus: RoomStatus,
  createdBy?: string,
  emitNotifications = true
) => {
  const roomStatusChangedEvent = {
    type: "ROOM_STATUS_CHANGED",
    payload: {
      id: room.id,
      name: room.name,
      location: room.location,
      capacity: room.capacity,
      status: room.status,
      previousStatus,
      createdBy,
    },
  };

  const published = publishEvent(roomStatusChangedEvent);
  if (!published && emitNotifications) {
    const fallbackNotifications = await createNotificationFromEvent(
      roomStatusChangedEvent
    );
    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }
};

export const syncRoomOccupancyStatus = async (
  roomId: string,
  options?: {
    createdBy?: string;
    emitNotifications?: boolean;
    referenceTime?: Date;
  }
) => {
  const normalizedId = requireTrimmedString(roomId, "Room id");
  const referenceTime = options?.referenceTime ?? new Date();
  const emitNotifications = options?.emitNotifications ?? true;

  const room = await findRoomWithEquipments(normalizedId);

  if (!room) {
    return null;
  }

  const activeAppointment = await prisma.appointment.findFirst({
    where: {
      roomId: normalizedId,
      startTime: { lte: referenceTime },
      endTime: { gt: referenceTime },
    },
    select: { id: true },
  });

  const expectedStatus = activeAppointment
    ? RoomStatus.occupied
    : RoomStatus.available;

  if (room.status === expectedStatus) {
    return room;
  }

  const updatedRoom = await prisma.room.update({
    where: { id: normalizedId },
    data: { status: expectedStatus },
    include: roomWithEquipmentsInclude,
  });

  emitRoomStatusChangedRealtime(updatedRoom, room.status);
  await publishRoomStatusChangedEvent(
    updatedRoom,
    room.status,
    options?.createdBy,
    emitNotifications
  );

  return updatedRoom;
};

export const syncAllRoomOccupancyStatuses = async (options?: {
  emitNotifications?: boolean;
  referenceTime?: Date;
}) => {
  const rooms = await prisma.room.findMany({
    select: { id: true },
    orderBy: { name: "asc" },
  });

  const results = await Promise.all(
    rooms.map((room) =>
      syncRoomOccupancyStatus(room.id, {
        ...(options?.emitNotifications !== undefined
          ? { emitNotifications: options.emitNotifications }
          : {}),
        ...(options?.referenceTime !== undefined
          ? { referenceTime: options.referenceTime }
          : {}),
      })
    )
  );

  return results.filter(Boolean);
};

export const getRooms = async () => {
  return listRoomsWithEquipments();
};

export const getRoomById = async (id: string) => {
  const normalizedId = requireTrimmedString(id, "Room id");
  return findRoomWithEquipments(normalizedId);
};

export const createRoom = async (data: {
  name: string;
  location: string;
  capacity: number;
  status?: string;
  equipmentIds?: string[];
  createdBy?: string;
}) => {
  const name = requireNonIntegerOnlyString(data.name, "Room name", 2, 120);
  const location = requireTrimmedString(data.location, "Room location", 2, 160);
  const capacity = requireIntegerInRange(data.capacity, "Room capacity", 1, 5000);
  const equipmentIds = normalizeIdArray(data.equipmentIds, "Equipment IDs");

  const status = statusFromInput(data.status);

  if (equipmentIds.length > 0) {
    const existingEquipments = await prisma.equipment.findMany({
      where: { id: { in: equipmentIds } },
      select: { id: true },
    });

    if (existingEquipments.length !== equipmentIds.length) {
      throw new ValidationError("One or more equipment IDs are invalid");
    }
  }

  const room = await prisma.room.create({
    data: {
      name,
      location,
      capacity,
      status,
      ...(equipmentIds.length
        ? {
            equipments: {
              connect: equipmentIds.map((id) => ({ id })),
            },
          }
        : {}),
    },
    include: roomWithEquipmentsInclude,
  });

  const io = getIO();
  io.emit("room-created", room);

  const roomCreatedEvent = {
    type: "ROOM_CREATED",
    payload: {
      id: room.id,
      name: room.name,
      location: room.location,
      capacity: room.capacity,
      status: room.status,
      createdBy: data.createdBy,
    },
  };

  const published = publishEvent(roomCreatedEvent);
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(roomCreatedEvent);
    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  return room;
};


export const deleteRoom = async (
  id: string,
  options?: {
    createdBy?: string;
  }
) => {
  const normalizedId = requireTrimmedString(id, "Room id");

  const room = await prisma.room.findUnique({
    where: { id: normalizedId },
    include: { equipments: true },
  });

  if (!room) {
    throw new NotFoundError("Room not found");
  }

  const hasAppointments = await prisma.appointment.findFirst({
    where: { roomId: normalizedId },
  });

  if (hasAppointments) {
    throw new ConflictError(
      "Room cannot be deleted because it is linked to existing appointments"
    );
  }

  const deletedRoom = await prisma.room.delete({
    where: { id: normalizedId },
  });

  const io = getIO();
  io.emit("room-deleted", {
    id: room.id,
    name: room.name,
    location: room.location,
  });

  const roomDeletedEvent = {
    type: "ROOM_DELETED",
    payload: {
      id: room.id,
      name: room.name,
      location: room.location,
      capacity: room.capacity,
      status: room.status,
      createdBy: options?.createdBy,
    },
  };

  const published = publishEvent(roomDeletedEvent);
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(roomDeletedEvent);
    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  return deletedRoom;
};

export const updateRoom = async (
  id: string,
  data: {
    name: string;
    capacity: number;
    location: string;
    status: string;
    equipmentIds: string[];
    createdBy?: string;
  }
) => {
  const normalizedId = requireTrimmedString(id, "Room id");
  const name = requireNonIntegerOnlyString(data.name, "Room name", 2, 120);
  const location = requireTrimmedString(data.location, "Room location", 2, 160);
  const capacity = requireIntegerInRange(data.capacity, "Room capacity", 1, 5000);
  const equipmentIds = normalizeIdArray(data.equipmentIds, "Equipment IDs");

  const statusInput = requireTrimmedString(data.status, "Room status", 3, 32)
    .toLowerCase();
  const status = statusInput as RoomStatus;

  if (!Object.values(RoomStatus).includes(status)) {
    throw new ValidationError(
      `Invalid room status. Allowed values: ${Object.values(RoomStatus).join(
        ", "
      )}`
    );
  }

  const existingRoom = await prisma.room.findUnique({
    where: { id: normalizedId },
    select: { id: true },
  });

  if (!existingRoom) {
    throw new NotFoundError("Room not found");
  }

  if (equipmentIds.length > 0) {
    const existingEquipments = await prisma.equipment.findMany({
      where: { id: { in: equipmentIds } },
      select: { id: true },
    });

    if (existingEquipments.length !== equipmentIds.length) {
      throw new ValidationError("One or more equipment IDs are invalid");
    }
  }

  const room = await prisma.room.update({
    where: { id: normalizedId },
    data: {
      name,
      capacity,
      location,
      status,
      equipments: {
        set: equipmentIds.map((equipmentId) => ({ id: equipmentId })),
      },
    },
    include: roomWithEquipmentsInclude,
  });

  const io = getIO();
  io.emit("room-updated", room);

  const roomUpdatedEvent = {
    type: "ROOM_UPDATED",
    payload: {
      id: room.id,
      name: room.name,
      location: room.location,
      capacity: room.capacity,
      status: room.status,
      createdBy: data.createdBy,
    },
  };

  const published = publishEvent(roomUpdatedEvent);
  if (!published) {
    const fallbackNotifications = await createNotificationFromEvent(roomUpdatedEvent);
    if (fallbackNotifications.length > 0) {
      emitNotificationCreated(fallbackNotifications);
    }
  }

  return room;
};
