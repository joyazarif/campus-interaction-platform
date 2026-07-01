import "dotenv/config";
// src/server.ts
import express from "express";
import roomRoutes from "./modules/room/room.routes";
import appointmentRoutes from "./modules/appointment/appointment.routes";
import { syncAllRoomOccupancyStatuses } from "./modules/room/room.service";
import { startGraphQLServer } from "./graphql/server";
import { connectRabbitMQ } from "./messaging/rabbitmq";
import http from "http";
import { initWebSocket } from "./websocket";


const ROOM_OCCUPANCY_SYNC_INTERVAL_MS = 30_000;
const app = express();
app.use(express.json());
app.use("/appointments", appointmentRoutes);
app.use("/rooms", roomRoutes);
app.get("/", (_, res) => {
  res.send("API running");
});
const server = http.createServer(app);



initWebSocket(server);
server.listen(3000, "127.0.0.1", async () => {
  console.log("Server running on http://localhost:3000");

  //  RabbitMQ should NOT block GraphQL
  try {
    await connectRabbitMQ();
    console.log("RabbitMQ connected");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      "RabbitMQ unavailable, continuing without async messaging:",
      message
    );
  }

  //  ALWAYS start GraphQL
  try {
    await startGraphQLServer();
    console.log("GraphQL server started");
  } catch (err) {
    console.error("GraphQL failed:", err);
  }

  try {
    await syncAllRoomOccupancyStatuses({ emitNotifications: false });
    console.log("Initial room occupancy status sync completed");
  } catch (err) {
    console.error("Initial room occupancy sync failed:", err);
  }

  const syncInterval = setInterval(() => {
    void syncAllRoomOccupancyStatuses().catch((err) => {
      console.error("Scheduled room occupancy sync failed:", err);
    });
  }, ROOM_OCCUPANCY_SYNC_INTERVAL_MS);

  if (typeof syncInterval.unref === "function") {
    syncInterval.unref();
  }
});
