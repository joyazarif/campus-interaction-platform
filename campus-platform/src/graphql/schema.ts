export const typeDefs = `#graphql
  type Equipment {
    id: ID!
    name: String!
  }

  enum RoomStatus {
    AVAILABLE
    OCCUPIED
  }

  enum NotificationType {
    EMAIL
    IN_APP
  }

  enum UserRole {
    STUDENT
    STAFF
  }

  enum NotificationEventKind {
    CREATED
    UPDATED
    DELETED
    INFO
  }

  enum ParticipantStatus {
    ACCEPTED
    DECLINED
    PENDING
  }

  type Room {
    id: ID!
    name: String!
    location: String!
    capacity: Int!
    status: RoomStatus!
    equipments: [Equipment!]!
  }

  type Appointment {
    id: ID!
    title: String!
    description: String
    startTime: String!
    endTime: String!
    room: Room!
    createdBy: ID!
    participants: [AppointmentParticipant!]!
  }

  type AppointmentParticipant {
    appointmentId: ID!
    userId: ID!
    status: ParticipantStatus!
    user: CampusUser!
  }

  type Notification {
    id: ID!
    userId: ID!
    type: NotificationType!
    eventKind: NotificationEventKind!
    message: String!
    isRead: Boolean!
    createdAt: String!
  }

  type RoomWithAppointments {
    id: ID!
    name: String!
    location: String!
    capacity: Int!
    status: RoomStatus!
    equipments: [Equipment!]!
    appointments: [Appointment!]!
  }

  type RoomWithNextAppointment {
    id: ID!
    name: String!
    location: String!
    capacity: Int!
    status: RoomStatus!
    equipments: [Equipment!]!
    nextAppointment: Appointment
  }

  type CampusUser {
    id: ID!
    name: String!
    email: String!
    role: UserRole!
    createdAt: String!
  }

  type Query {
    rooms: [Room!]!
    freeRooms(startTime: String!, endTime: String!): [Room!]!
    appointments(roomId: ID): [Appointment!]!
    appointment(id: ID!): Appointment
    roomsWithAppointments: [RoomWithAppointments!]!
    roomsWithUpcomingAppointments: [RoomWithAppointments!]!
    appointmentsPerRoom(roomId: ID): [RoomWithAppointments!]!
    roomsWithNextAppointment: [RoomWithNextAppointment!]!
    users: [CampusUser!]!
    equipments: [Equipment!]!
    notifications(userId: ID): [Notification!]!
    unreadNotificationCount(userId: ID): Int!
  }

  type Mutation {
    # Equipment
    createEquipment(name: String!): Equipment!
    updateEquipment(id: ID!, name: String!): Equipment!
    deleteEquipment(id: ID!): Boolean!

    # Room
    createRoom(
      name: String!
      capacity: Int!
      location: String!
      status: RoomStatus!
      equipmentIds: [ID!]!
    ): Room!

    updateRoom(
      id: ID!
      name: String!
      capacity: Int!
      location: String!
      status: RoomStatus!
      equipmentIds: [ID!]!
    ): Room!

    deleteRoom(id: ID!): Boolean!

    # Users
    updateUser(
      id: ID!
      name: String!
      role: UserRole!
    ): CampusUser!

    deleteUser(id: ID!): Boolean!

    # Appointment
    createAppointment(
      title: String!
      description: String
      roomId: ID!
      startTime: String!
      endTime: String!
      participantIds: [ID!]! = []
    ): Appointment!

    updateAppointment(
      id: ID!
      title: String!
      description: String
      roomId: ID!
      startTime: String!
      endTime: String!
      participantIds: [ID!]! = []
    ): Appointment!

    deleteAppointment(id: ID!): Boolean!

    markNotificationRead(id: ID!, isRead: Boolean!): Notification!
    markAllNotificationsRead(userId: ID): Int!
    deleteNotification(id: ID!): Boolean!
  }
`;
