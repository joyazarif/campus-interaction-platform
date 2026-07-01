import { gql } from "graphql-request";
import { gqlRequest } from "./graphql";

export type Room = {
  id: string;
  name: string;
};

type GetRoomsResponse = {
  rooms: {
    id: string;
    name: string;
  }[];
};

type AppointmentInput = {
  title: string;
  description?: string;
  roomId: string;
  start: string;
  end: string;
  participantIds?: string[];
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

const parseInputDate = (value: string, field: "start" | "end") => {
  const numericDate = new Date(Number(value));
  const parsed = Number.isNaN(numericDate.getTime()) ? new Date(value) : numericDate;

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ${field} time.`);
  }

  return parsed;
};

const validateAppointmentInput = (data: AppointmentInput) => {
  const title = data.title.trim();
  const description = data.description?.trim() ?? "";
  const roomId = data.roomId.trim();
  const participantIds = Array.from(
    new Set((data.participantIds ?? []).map((participantId) => participantId.trim()))
  ).filter(Boolean);
  const startDate = parseInputDate(data.start, "start");
  const endDate = parseInputDate(data.end, "end");

  if (title.length < 3 || title.length > 140) {
    throw new Error("Appointment title must be between 3 and 140 characters.");
  }

  if (DIGITS_ONLY_PATTERN.test(title)) {
    throw new Error("Appointment title cannot contain only numbers.");
  }

  if (description.length > 1200) {
    throw new Error("Appointment description must be at most 1200 characters.");
  }

  if (!roomId) {
    throw new Error("Room is required.");
  }

  if (endDate <= startDate) {
    throw new Error("End time must be after start time.");
  }

  return {
    title,
    description: description || undefined,
    roomId,
    startTime: startDate.toISOString(),
    endTime: endDate.toISOString(),
    participantIds,
  };
};

export type AppointmentParticipant = {
  appointmentId: string;
  userId: string;
  status: "ACCEPTED" | "DECLINED" | "PENDING";
  user: {
    id: string;
    name: string;
    email: string;
    role: "STUDENT" | "STAFF";
    createdAt: string;
  };
};

export type Appointment = {
  id: string;
  title: string;
  description?: string;
  start: string;
  end: string;
  room: {
    id: string;
    name: string;
  };
  participants: AppointmentParticipant[];
};

type GetAppointmentsResponse = {
  appointments: {
    id: string;
    title: string;
    description?: string | null;
    startTime: string;
    endTime: string;
    room: {
      id: string;
      name: string;
    };
    participants: AppointmentParticipant[];
  }[];
};

export const getAppointments = async (
  roomId?: string
): Promise<{ appointments: Appointment[] }> => {
  const query = `
    query ($roomId: ID) {
      appointments(roomId: $roomId) {
        id
        title
        description
        startTime
        endTime
        room {
          id
          name
        }
        participants {
          appointmentId
          userId
          status
          user {
            id
            name
            email
            role
            createdAt
          }
        }
      }
    }
  `;

  const res = await gqlRequest<
    GetAppointmentsResponse,
    { roomId?: string }
  >(query, roomId ? { roomId } : undefined);

  return {
    appointments: res.appointments
      .map((appointment) => ({
        id: appointment.id,
        title: appointment.title,
        description: appointment.description ?? undefined,
        start: appointment.startTime,
        end: appointment.endTime,
        room: appointment.room,
        participants: appointment.participants,
      }))
      .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime()),
  };
};

export const createAppointment = async (data: AppointmentInput) => {
  const valid = validateAppointmentInput(data);

  const mutation = gql`
    mutation (
      $title: String!
      $description: String
      $roomId: ID!
      $startTime: String!
      $endTime: String!
      $participantIds: [ID!]!
    ) {
      createAppointment(
        title: $title
        description: $description
        roomId: $roomId
        startTime: $startTime
        endTime: $endTime
        participantIds: $participantIds
      ) {
        id
      }
    }
  `;

  return gqlRequest(mutation, {
    title: valid.title,
    description: valid.description,
    roomId: valid.roomId,
    startTime: valid.startTime,
    endTime: valid.endTime,
    participantIds: valid.participantIds,
  });
};

export const updateAppointment = async (id: string, data: AppointmentInput) => {
  const valid = validateAppointmentInput(data);

  const mutation = gql`
    mutation (
      $id: ID!
      $title: String!
      $description: String
      $roomId: ID!
      $startTime: String!
      $endTime: String!
      $participantIds: [ID!]!
    ) {
      updateAppointment(
        id: $id
        title: $title
        description: $description
        roomId: $roomId
        startTime: $startTime
        endTime: $endTime
        participantIds: $participantIds
      ) {
        id
      }
    }
  `;

  return gqlRequest(mutation, {
    id,
    title: valid.title,
    description: valid.description,
    roomId: valid.roomId,
    startTime: valid.startTime,
    endTime: valid.endTime,
    participantIds: valid.participantIds,
  });
};

export const deleteAppointment = async (id: string) => {
  const mutation = gql`
    mutation ($id: ID!) {
      deleteAppointment(id: $id)
    }
  `;

  return gqlRequest(mutation, { id });
};

export const getRooms = async (): Promise<Room[]> => {
  const query = `
    query {
      rooms {
        id
        name
      }
    }
  `;

  const res = await gqlRequest<GetRoomsResponse>(query);

  return res.rooms;
};
