import { gqlRequest } from "./graphql";

export type NotificationItem = {
  id: string;
  userId: string;
  type: "EMAIL" | "IN_APP";
  eventKind: "CREATED" | "UPDATED" | "DELETED" | "INFO";
  message: string;
  isRead: boolean;
  createdAt: string;
};

type NotificationsResponse = {
  notifications: NotificationItem[];
};

type UnreadCountResponse = {
  unreadNotificationCount: number;
};

type MarkNotificationReadResponse = {
  markNotificationRead: NotificationItem;
};

type MarkAllNotificationsReadResponse = {
  markAllNotificationsRead: number;
};

type DeleteNotificationResponse = {
  deleteNotification: boolean;
};

export const getNotifications = async (): Promise<NotificationItem[]> => {
  const query = `
    query {
      notifications {
        id
        userId
        type
        eventKind
        message
        isRead
        createdAt
      }
    }
  `;

  const res = await gqlRequest<NotificationsResponse>(query);

  return res.notifications;
};

export const getUnreadNotificationCount = async (): Promise<number> => {
  const query = `
    query {
      unreadNotificationCount
    }
  `;

  const res = await gqlRequest<UnreadCountResponse>(query);

  return res.unreadNotificationCount;
};

export const markNotificationRead = async (
  id: string,
  isRead: boolean
): Promise<NotificationItem> => {
  const mutation = `
    mutation ($id: ID!, $isRead: Boolean!) {
      markNotificationRead(id: $id, isRead: $isRead) {
        id
        userId
        type
        eventKind
        message
        isRead
        createdAt
      }
    }
  `;

  const res = await gqlRequest<
    MarkNotificationReadResponse,
    { id: string; isRead: boolean }
  >(mutation, {
    id,
    isRead,
  });

  return res.markNotificationRead;
};

export const markAllNotificationsRead = async (): Promise<number> => {
  const mutation = `
    mutation {
      markAllNotificationsRead
    }
  `;

  const res = await gqlRequest<MarkAllNotificationsReadResponse>(mutation);

  return res.markAllNotificationsRead;
};

export const deleteNotification = async (id: string): Promise<boolean> => {
  const mutation = `
    mutation ($id: ID!) {
      deleteNotification(id: $id)
    }
  `;

  const res = await gqlRequest<DeleteNotificationResponse, { id: string }>(
    mutation,
    {
      id,
    }
  );

  return res.deleteNotification;
};
