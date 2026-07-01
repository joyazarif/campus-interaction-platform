import amqp from "amqplib";
import { emitToUser } from "../websocket";
import { createNotificationFromEvent } from "../modules/notification/notification.service";

const RABBITMQ_URL = process.env.RABBITMQ_URL ?? "amqp://campus:campus@localhost:5672";

let channel: amqp.Channel | undefined;
let hasWarnedRabbitMQUnavailable = false;

export const connectRabbitMQ = async () => {
  const connection = await amqp.connect(RABBITMQ_URL);
  channel = await connection.createChannel();

  await channel.assertQueue("appointments", { durable: false });

  channel.consume("appointments", async (msg) => {
    if (!msg) {
      return;
    }

    const activeChannel = channel;

    try {
      const data = JSON.parse(msg.content.toString());
      console.log("Received RabbitMQ event:", data);

      const notifications = await createNotificationFromEvent(data);

      if (notifications.length > 0) {
        console.log("Notifications persisted from Rabbit event:", notifications.length);
        try {
          for (const notification of notifications) {
            emitToUser(notification.userId, "notification-created", {
              ...notification,
              type: notification.type.toUpperCase(),
            });
          }
        } catch (error) {
          console.warn("WebSocket not ready for notification broadcast");
        }
      }

      activeChannel?.ack(msg);
    } catch (error) {
      console.error("RabbitMQ consume error:", error);
      activeChannel?.nack(msg, false, false);
    }
  });

  console.log("🐰 RabbitMQ connected");
};

export const publishEvent = (event: unknown) => {
  if (!channel) {
    if (!hasWarnedRabbitMQUnavailable) {
      console.warn("RabbitMQ not initialized, skipping event publishing");
      hasWarnedRabbitMQUnavailable = true;
    }

    return false;
  }

  channel.sendToQueue(
    "appointments",
    Buffer.from(JSON.stringify(event))
  );

  return true;
};
