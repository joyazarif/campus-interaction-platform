import { Server } from "socket.io";

const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

export let io: Server;

export const initWebSocket = (httpServer: any) => {
  io = new Server(httpServer, {
    cors: {
      origin: FRONTEND_ORIGIN,
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);
  });
};

export const getIO = () => {
  if (!io) throw new Error("WebSocket not initialized");
  return io;
};

export const emitEvent = (event: string, data: unknown) => {
  if (!io) throw new Error("WebSocket not initialized");
  io.emit(event, data);
};

export const emitToUser = (userId: string, event: string, data: unknown) => {
  if (!io) throw new Error("WebSocket not initialized");

  void userId;
  io.emit(event, data);
};
