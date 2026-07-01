import { ParticipantStatus, RoomStatus, UserRole } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ValidationError } from "../lib/errors";
import { requireTrimmedString } from "../lib/validation";
import {
  createAppointment,
  deleteAppointmentService,
  getAppointmentById,
  getAppointments,
  updateAppointmentService,
} from "../modules/appointment/appointment.service";
import {
  createRoom,
  deleteRoom,
  updateRoom,
} from "../modules/room/room.service";
import {
  createEquipment,
  deleteEquipment,
  getEquipments,
  updateEquipment as updateEquipmentService,
} from "../modules/equipment/equipment.service";
import {
  deleteNotificationById,
  getNotifications as getNotificationsService,
  getUnreadNotificationCount,
  inferNotificationEventKind,
  markAllNotificationsRead,
  markNotificationReadState,
} from "../modules/notification/notification.service";

type AppGraphQLContext = {
  req: unknown;
  res: unknown;
};

const toGraphQLUserRole = (role: UserRole) => role.toUpperCase();

const parseUserRoleInput = (role: string | undefined): UserRole => {
  const normalized = (role || "STUDENT").trim().toLowerCase();

  if (normalized !== UserRole.student && normalized !== UserRole.staff) {
    return UserRole.student;
  }

  return normalized as UserRole;
};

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

const parseGraphQLDate = (value: string, fieldLabel: string) => {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`${fieldLabel} must be a valid ISO date string`);
  }

  return parsed;
};

const validateTimeWindow = (startTime: string, endTime: string) => {
  const parsedStartTime = parseGraphQLDate(startTime, "startTime");
  const parsedEndTime = parseGraphQLDate(endTime, "endTime");

  if (parsedEndTime <= parsedStartTime) {
    throw new ValidationError("endTime must be after startTime");
  }

  return {
    startTime: parsedStartTime,
    endTime: parsedEndTime,
  };
};

const roomAppointmentsInclude = {
  room: {
    include: {
      equipments: true,
    },
  },
  participants: {
    include: {
      user: true,
    },
  },
} as const;

const getRoomsWithAppointmentsData = async (options?: {
  roomId?: string;
  upcomingOnly?: boolean;
  roomWhere?: Record<string, unknown>;
  appointmentWhere?: Record<string, unknown>;
}) => {
  const now = new Date();
  const appointmentWhere = mergeWhereClauses(
    options?.appointmentWhere,
    options?.upcomingOnly
      ? {
          endTime: {
            gte: now,
          },
        }
      : undefined
  );
  const roomWhere = mergeWhereClauses(
    options?.roomId ? { id: options.roomId } : undefined,
    options?.roomWhere
  );

  return prisma.room.findMany({
    ...(roomWhere ? { where: roomWhere } : {}),
    include: {
      equipments: true,
      appointments: {
        ...(appointmentWhere ? { where: appointmentWhere } : {}),
        include: roomAppointmentsInclude,
        orderBy: {
          startTime: "asc",
        },
      },
    },
    orderBy: {
      name: "asc",
    },
  });
};

export const resolvers = {
  Query: {
    rooms: async () => {
      const rooms = await prisma.room.findMany({
        include: {
          equipments: true,
        },
        orderBy: {
          name: "asc",
        },
      });

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
      }));
    },

    freeRooms: async (
      _: unknown,
      args: { startTime: string; endTime: string }
    ) => {
      const { startTime, endTime } = validateTimeWindow(
        args.startTime,
        args.endTime
      );

      const rooms = await prisma.room.findMany({
        where: {
          appointments: {
            none: {
              startTime: { lt: endTime },
              endTime: { gt: startTime },
            },
          },
        },
        include: {
          equipments: true,
        },
        orderBy: {
          name: "asc",
        },
      });

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
      }));
    },

    roomsWithAppointments: async () => {
      const rooms = await getRoomsWithAppointmentsData();

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
      }));
    },

    roomsWithUpcomingAppointments: async () => {
      const rooms = await getRoomsWithAppointmentsData({ upcomingOnly: true });

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
      }));
    },

    appointmentsPerRoom: async (_: unknown, args: { roomId?: string }) => {
      const roomId = args.roomId
        ? requireTrimmedString(args.roomId, "Room id")
        : undefined;

      const rooms = await getRoomsWithAppointmentsData({
        ...(roomId ? { roomId } : {}),
      });

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
      }));
    },

    roomsWithNextAppointment: async () => {
      const now = new Date();
      const rooms = await prisma.room.findMany({
        include: {
          equipments: true,
          appointments: {
            where: {
              endTime: {
                gte: now,
              },
            },
            include: {
              room: {
                include: {
                  equipments: true,
                },
              },
              participants: {
                include: {
                  user: true,
                },
              },
            },
            orderBy: {
              startTime: "asc",
            },
            take: 1,
          },
        },
        orderBy: {
          name: "asc",
        },
      });

      return rooms.map((room) => ({
        ...room,
        status: (room.status as string).toUpperCase(),
        nextAppointment: room.appointments[0] ?? null,
      }));
    },

    appointments: async (_: unknown, args: { roomId?: string }) => {
      const roomId = args.roomId
        ? requireTrimmedString(args.roomId, "Room id")
        : undefined;
      const appointments = await getAppointments(roomId);
      return appointments.sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );
    },

    appointment: async (_: unknown, args: { id: string }) => {
      return getAppointmentById(args.id);
    },

    users: async () => {
      return prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
        orderBy: [
          {
            name: "asc",
          },
          {
            email: "asc",
          },
        ],
      });
    },

    equipments: async () => {
      return getEquipments();
    },

    notifications: async (
      _: unknown,
      args: { userId?: string }
    ) => {
      const userId = args.userId ? requireTrimmedString(args.userId, "User id") : undefined;
      return getNotificationsService(userId);
    },

    unreadNotificationCount: async (
      _: unknown,
      args: { userId?: string }
    ) => {
      const userId = args.userId ? requireTrimmedString(args.userId, "User id") : undefined;
      return getUnreadNotificationCount(userId);
    },
  },

  Notification: {
    type: (notification: { type: string }) => notification.type.toUpperCase(),
    eventKind: (notification: { message: string }) =>
      inferNotificationEventKind(notification.message),
  },

  Room: {
    status: (room: { status: RoomStatus | string }) =>
      String(room.status).toUpperCase(),
  },

  AppointmentParticipant: {
    status: (participant: { status: ParticipantStatus | string }) =>
      String(participant.status).toUpperCase(),
  },

  CampusUser: {
    role: (user: { role: UserRole }) => toGraphQLUserRole(user.role),
    createdAt: (user: { createdAt: Date }) => user.createdAt.toISOString(),
  },

  Mutation: {
    updateUser: async (
      _: unknown,
      args: {
        id: string;
        name: string;
        role: string;
      }
    ) => {
      return prisma.user.update({
        where: { id: args.id },
        data: {
          name: args.name,
          role: parseUserRoleInput(args.role),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });
    },

    deleteUser: async (_: unknown, args: { id: string }) => {
      await prisma.appointment.deleteMany({
        where: {
          createdBy: args.id,
        },
      });

      await prisma.appointmentParticipant.deleteMany({
        where: {
          userId: args.id,
        },
      });

      await prisma.notification.deleteMany({
        where: {
          userId: args.id,
        },
      });

      await prisma.user.delete({
        where: { id: args.id },
      });

      return true;
    },

    createAppointment: async (
      _: unknown,
      args: {
        title: string;
        description?: string;
        roomId: string;
        startTime: string;
        endTime: string;
        participantIds?: string[];
      }
    ) => {
      return createAppointment({
        startTime: new Date(args.startTime),
        endTime: new Date(args.endTime),
        title: args.title,
        roomId: args.roomId,
        ...(args.participantIds !== undefined
          ? { participantIds: args.participantIds }
          : {}),
        ...(args.description !== undefined
          ? { description: args.description }
          : {}),
      });
    },

    updateAppointment: async (
      _: unknown,
      args: {
        id: string;
        title: string;
        description?: string;
        roomId: string;
        startTime: string;
        endTime: string;
        participantIds?: string[];
      }
    ) => {
      return updateAppointmentService(args.id, {
        title: args.title,
        roomId: args.roomId,
        startTime: new Date(args.startTime),
        endTime: new Date(args.endTime),
        ...(args.participantIds !== undefined
          ? { participantIds: args.participantIds }
          : {}),
        ...(args.description !== undefined
          ? { description: args.description }
          : {}),
      });
    },

    updateEquipment: async (
      _: unknown,
      { id, name }: { id: string; name: string }
    ) => {
      return updateEquipmentService(id, name);
    },

    deleteRoom: async (_: unknown, { id }: { id: string }) => {
      await deleteRoom(id);
      return true;
    },

    updateRoom: async (
      _: unknown,
      args: {
        id: string;
        name: string;
        capacity: number;
        location: string;
        status: RoomStatus;
        equipmentIds: string[];
      }
    ) => {
      return updateRoom(args.id, {
        ...args,
      });
    },

    deleteAppointment: async (_: unknown, args: { id: string }) => {
      await deleteAppointmentService(args.id);
      return true;
    },

    markNotificationRead: async (
      _: unknown,
      args: { id: string; isRead: boolean }
    ) => {
      return markNotificationReadState(args.id, args.isRead);
    },

    markAllNotificationsRead: async (
      _: unknown,
      args: { userId?: string }
    ) => {
      const userId = args.userId ? requireTrimmedString(args.userId, "User id") : undefined;
      return markAllNotificationsRead(userId);
    },

    deleteNotification: async (_: unknown, args: { id: string }) => {
      return deleteNotificationById(args.id);
    },

    createEquipment: async (_: unknown, args: { name: string }) => {
      return createEquipment(args.name);
    },

    deleteEquipment: async (_: unknown, args: { id: string }) => {
      await deleteEquipment(args.id);
      return true;
    },

    createRoom: async (
      _: unknown,
      args: {
        name: string;
        capacity: number;
        location: string;
        status: RoomStatus;
        equipmentIds: string[];
      }
    ) => {
      return createRoom({
        name: args.name,
        capacity: args.capacity,
        location: args.location,
        status: args.status as unknown as string,
        equipmentIds: args.equipmentIds,
      });
    },
  },
};
