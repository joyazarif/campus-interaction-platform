import { gqlRequest } from "./graphql";

type RoomEquipment = {
  id: string;
  name: string;
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

export type Room = {
  id: string;
  name: string;
  capacity: number;
  location: string;
  status: "AVAILABLE" | "OCCUPIED";
  equipments: RoomEquipment[];
};

export type RoomWithNextAppointment = Room & {
  nextAppointment: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    room: {
      id: string;
      name: string;
    };
  } | null;
};

export type AggregatedAppointment = {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  room: {
    id: string;
    name: string;
  };
  participants?: Array<{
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
  }>;
};

export type RoomWithAppointments = Room & {
  appointments: AggregatedAppointment[];
};

const validateRoomPayload = (payload: {
  name: string;
  capacity: number;
  location: string;
  status: string;
  equipmentIds: string[];
}) => {
  const name = payload.name.trim();
  const location = payload.location.trim();

  if (name.length < 2 || name.length > 120) {
    throw new Error("Room name must be between 2 and 120 characters.");
  }

  if (DIGITS_ONLY_PATTERN.test(name)) {
    throw new Error("Room name cannot contain only numbers.");
  }

  if (location.length < 2 || location.length > 160) {
    throw new Error("Room location must be between 2 and 160 characters.");
  }

  if (!Number.isInteger(payload.capacity) || payload.capacity < 1 || payload.capacity > 5000) {
    throw new Error("Room capacity must be an integer between 1 and 5000.");
  }

  if (![
    "AVAILABLE",
    "OCCUPIED",
  ].includes(payload.status)) {
    throw new Error("Room status must be AVAILABLE or OCCUPIED.");
  }

  payload.name = name;
  payload.location = location;
  payload.equipmentIds = Array.from(new Set(payload.equipmentIds));
};

export const getRooms = async () => {
  const query = `
    query {
      rooms {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
      }
    }
  `;

  const res = await gqlRequest<{ rooms: Room[] }>(query);
  return res.rooms;
};

export const getFreeRooms = async (payload: {
  startTime: string;
  endTime: string;
}) => {
  const query = `
    query ($startTime: String!, $endTime: String!) {
      freeRooms(startTime: $startTime, endTime: $endTime) {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
      }
    }
  `;

  const res = await gqlRequest<
    { freeRooms: Room[] },
    { startTime: string; endTime: string }
  >(query, payload);
  return res.freeRooms;
};

export const getRoomsWithNextAppointment = async () => {
  const query = `
    query {
      roomsWithNextAppointment {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
        nextAppointment {
          id
          title
          startTime
          endTime
          room {
            id
            name
          }
        }
      }
    }
  `;

  const res = await gqlRequest<{
    roomsWithNextAppointment: RoomWithNextAppointment[];
  }>(query);

  return res.roomsWithNextAppointment;
};

export const getRoomsWithUpcomingAppointments = async () => {
  const query = `
    query {
      roomsWithUpcomingAppointments {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
        appointments {
          id
          title
          description
          startTime
          endTime
          room {
            id
            name
          }
        }
      }
    }
  `;

  const res = await gqlRequest<{
    roomsWithUpcomingAppointments: RoomWithAppointments[];
  }>(query);

  return res.roomsWithUpcomingAppointments;
};

export const getRoomsWithAppointments = async () => {
  const query = `
    query {
      roomsWithAppointments {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
        appointments {
          id
          title
          description
          startTime
          endTime
          room {
            id
            name
          }
        }
      }
    }
  `;

  const res = await gqlRequest<{
    roomsWithAppointments: RoomWithAppointments[];
  }>(query);

  return res.roomsWithAppointments;
};

export const getAppointmentsPerRoom = async (roomId?: string) => {
  const query = `
    query ($roomId: ID) {
      appointmentsPerRoom(roomId: $roomId) {
        id
        name
        capacity
        location
        status
        equipments {
          id
          name
        }
        appointments {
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
    }
  `;

  const res = await gqlRequest<
    { appointmentsPerRoom: RoomWithAppointments[] },
    { roomId?: string }
  >(query, roomId ? { roomId } : undefined);

  return res.appointmentsPerRoom;
};

export const getRoomWithAppointments = async (roomId: string) => {
  const rooms = await getAppointmentsPerRoom(roomId);
  return rooms[0] ?? null;
};

export const createRoom = async (payload: {
  name: string;
  capacity: number;
  location: string;
  status: string;
  equipmentIds: string[];
}) => {
  validateRoomPayload(payload);

  const mutation = `
    mutation (
      $name: String!
      $capacity: Int!
      $location: String!
      $status: RoomStatus!
      $equipmentIds: [ID!]!
    ) {
      createRoom(
        name: $name
        capacity: $capacity
        location: $location
        status: $status
        equipmentIds: $equipmentIds
      ) {
        id
      }
    }
  `;

  return gqlRequest(mutation, payload);
};

export const updateRoom = async (
  id: string,
  payload: {
    name: string;
    capacity: number;
    location: string;
    status: string;
    equipmentIds: string[];
  }
) => {
  validateRoomPayload(payload);

  const mutation = `
    mutation (
      $id: ID!
      $name: String!
      $capacity: Int!
      $location: String!
      $status: RoomStatus!
      $equipmentIds: [ID!]!
    ) {
      updateRoom(
        id: $id
        name: $name
        capacity: $capacity
        location: $location
        status: $status
        equipmentIds: $equipmentIds
      ) {
        id
      }
    }
  `;

  return gqlRequest(mutation, { id, ...payload });
};

export const deleteRoom = async (id: string) => {
  const mutation = `
    mutation ($id: ID!) {
      deleteRoom(id: $id)
    }
  `;

  return gqlRequest(mutation, { id });
};
