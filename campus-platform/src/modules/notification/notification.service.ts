import { NotificationType } from "@prisma/client";
import { prisma } from "../../lib/prisma";

type AppointmentCreatedEvent = {
  type: "APPOINTMENT_CREATED";
  payload: {
    id: string;
    title: string;
    roomId: string;
    roomName?: string;
    startTime: string | Date;
    endTime: string | Date;
    createdBy: string;
  };
};

type AppointmentDeletedEvent = {
  type: "APPOINTMENT_DELETED";
  payload: {
    id: string;
    title: string;
    roomId: string;
    roomName?: string;
    startTime: string | Date;
    endTime: string | Date;
    createdBy: string;
  };
};

type AppointmentUpdatedEvent = {
  type: "APPOINTMENT_UPDATED";
  payload: {
    id: string;
    title: string;
    roomId: string;
    roomName?: string;
    startTime: string | Date;
    endTime: string | Date;
    createdBy: string;
  };
};

type RoomEventPayload = {
  id: string;
  name: string;
  location: string;
  capacity: number;
  status: string | null;
  createdBy?: string;
};

type RoomCreatedEvent = {
  type: "ROOM_CREATED";
  payload: RoomEventPayload;
};

type RoomUpdatedEvent = {
  type: "ROOM_UPDATED";
  payload: RoomEventPayload;
};

type RoomDeletedEvent = {
  type: "ROOM_DELETED";
  payload: RoomEventPayload;
};

type RoomStatusChangedEvent = {
  type: "ROOM_STATUS_CHANGED";
  payload: RoomEventPayload & {
    previousStatus?: string | null;
  };
};

type AnyEvent = {
  type?: string;
  payload?: unknown;
};

export type NotificationEventKind =
  | "CREATED"
  | "UPDATED"
  | "DELETED"
  | "INFO";

const formatDateTime = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "an unknown time";
  }

  return date.toISOString();
};

const formatRoomLabel = (roomName?: string, roomId?: string) => {
  if (roomName) {
    return `room "${roomName}"`;
  }

  if (roomId) {
    return `room ${roomId}`;
  }

  return "an unknown room";
};

const resolveNotificationRecipients = async () => {
  const recipient = await prisma.user.findFirst({
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  return recipient ? [recipient.id] : [];
};

const createBroadcastNotifications = async (message: string) => {
  const userIds = await resolveNotificationRecipients();

  return prisma.$transaction(
    userIds.map((userId) =>
      prisma.notification.create({
        data: {
          userId,
          type: NotificationType.in_app,
          message,
        },
      })
    )
  );
};

const createAppointmentCreatedNotification = async (
  event: AppointmentCreatedEvent
) => {
  const { title, roomId, roomName, startTime, createdBy } = event.payload;
  const start = formatDateTime(startTime);

  void createdBy;

  return createBroadcastNotifications(
    `Appointment "${title}" was created for ${formatRoomLabel(roomName, roomId)} at ${start}`
  );
};

const createAppointmentDeletedNotification = async (
  event: AppointmentDeletedEvent
) => {
  const { title, roomId, roomName, startTime, createdBy } = event.payload;
  const start = formatDateTime(startTime);

  void createdBy;

  return createBroadcastNotifications(
    `Appointment "${title}" in ${formatRoomLabel(roomName, roomId)} at ${start} was deleted`
  );
};

const createAppointmentUpdatedNotification = async (
  event: AppointmentUpdatedEvent
) => {
  const { title, roomId, roomName, startTime, createdBy } = event.payload;
  const start = formatDateTime(startTime);

  void createdBy;

  return createBroadcastNotifications(
    `Appointment "${title}" was updated for ${formatRoomLabel(roomName, roomId)} at ${start}`
  );
};

const createRoomCreatedNotification = async (event: RoomCreatedEvent) => {
  const { name, location, capacity, createdBy } = event.payload;
  void createdBy;

  return createBroadcastNotifications(
    `Room "${name}" was created (${location}, capacity ${capacity})`
  );
};

const createRoomUpdatedNotification = async (event: RoomUpdatedEvent) => {
  const { name, location, capacity, status, createdBy } = event.payload;
  const normalizedStatus = status ? status.toUpperCase() : "UNKNOWN";
  void createdBy;

  return createBroadcastNotifications(
    `Room "${name}" was updated (${location}, capacity ${capacity}, status ${normalizedStatus})`
  );
};

const createRoomDeletedNotification = async (event: RoomDeletedEvent) => {
  const { name, location, createdBy } = event.payload;
  void createdBy;

  return createBroadcastNotifications(`Room "${name}" at ${location} was deleted`);
};

const createRoomStatusChangedNotification = async (
  event: RoomStatusChangedEvent
) => {
  const { name, status, createdBy } = event.payload;
  void createdBy;

  const normalizedStatus = status ? String(status).toLowerCase() : "updated";

  return createBroadcastNotifications(`Room "${name}" is now ${normalizedStatus}`);
};

export const createNotificationFromEvent = async (event: AnyEvent) => {
  if (!event?.type) {
    return [];
  }

  if (event.type === "APPOINTMENT_CREATED") {
    const payload = event.payload as AppointmentCreatedEvent["payload"] | undefined;

    if (!payload?.createdBy || !payload?.title || !payload?.roomId) {
      return [];
    }

    return createAppointmentCreatedNotification({
      type: "APPOINTMENT_CREATED",
      payload,
    });
  }

  if (event.type === "APPOINTMENT_DELETED") {
    const payload = event.payload as AppointmentDeletedEvent["payload"] | undefined;

    if (!payload?.createdBy || !payload?.title || !payload?.roomId) {
      return [];
    }

    return createAppointmentDeletedNotification({
      type: "APPOINTMENT_DELETED",
      payload,
    });
  }

  if (event.type === "APPOINTMENT_UPDATED") {
    const payload = event.payload as AppointmentUpdatedEvent["payload"] | undefined;

    if (!payload?.createdBy || !payload?.title || !payload?.roomId) {
      return [];
    }

    return createAppointmentUpdatedNotification({
      type: "APPOINTMENT_UPDATED",
      payload,
    });
  }

  if (event.type === "ROOM_CREATED") {
    const payload = event.payload as RoomCreatedEvent["payload"] | undefined;

    if (!payload?.name || !payload?.location) {
      return [];
    }

    return createRoomCreatedNotification({
      type: "ROOM_CREATED",
      payload,
    });
  }

  if (event.type === "ROOM_UPDATED") {
    const payload = event.payload as RoomUpdatedEvent["payload"] | undefined;

    if (!payload?.name || !payload?.location) {
      return [];
    }

    return createRoomUpdatedNotification({
      type: "ROOM_UPDATED",
      payload,
    });
  }

  if (event.type === "ROOM_DELETED") {
    const payload = event.payload as RoomDeletedEvent["payload"] | undefined;

    if (!payload?.name || !payload?.location) {
      return [];
    }

    return createRoomDeletedNotification({
      type: "ROOM_DELETED",
      payload,
    });
  }

  if (event.type === "ROOM_STATUS_CHANGED") {
    const payload = event.payload as RoomStatusChangedEvent["payload"] | undefined;

    if (!payload?.name || !payload?.status) {
      return [];
    }

    return createRoomStatusChangedNotification({
      type: "ROOM_STATUS_CHANGED",
      payload,
    });
  }

  return [];
};

export const getNotifications = async (userId?: string) => {
  return prisma.notification.findMany({
    where: userId ? { userId } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
  });
};

export const getUnreadNotificationCount = async (userId?: string) => {
  return prisma.notification.count({
    where: {
      ...(userId ? { userId } : {}),
      isRead: false,
    },
  });
};

export const inferNotificationEventKind = (
  message: string
): NotificationEventKind => {
  const lower = message.toLowerCase();

  if (lower.includes(" was created")) {
    return "CREATED";
  }

  if (lower.includes(" was updated")) {
    return "UPDATED";
  }

  if (lower.includes(" is now ")) {
    return "UPDATED";
  }

  if (lower.includes(" was deleted")) {
    return "DELETED";
  }

  return "INFO";
};

export const markNotificationReadState = async (
  id: string,
  isRead: boolean
) => {
  return prisma.notification.update({
    where: { id },
    data: { isRead },
  });
};

export const markAllNotificationsRead = async (userId?: string) => {
  const result = await prisma.notification.updateMany({
    where: {
      ...(userId ? { userId } : {}),
      isRead: false,
    },
    data: { isRead: true },
  });

  return result.count;
};

export const deleteNotificationById = async (id: string) => {
  await prisma.notification.delete({
    where: { id },
  });

  return true;
};
