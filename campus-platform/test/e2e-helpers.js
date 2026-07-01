require("dotenv/config");

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const path = require("node:path");

const { PrismaClient } = require("@prisma/client");
const { io } = require("socket.io-client");

const BACKEND_DIR = path.resolve(__dirname, "..");
const REST_URL = "http://127.0.0.1:3000";
const GRAPHQL_URL = "http://127.0.0.1:4000";
const GRAPHQL_HEADERS = {
  "content-type": "application/json",
};

const prisma = new PrismaClient();

let backendProcess;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const createActiveAppointmentWindow = (startDelayMs = 2_000, durationMs = 6_000) => {
  const startTime = new Date(Date.now() + startDelayMs);
  const endTime = new Date(startTime.getTime() + durationMs);

  return { startTime, endTime };
};

const fetchJson = async (url, options = {}) => {
  const response = await fetch(url, options);
  const text = await response.text();

  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  return { response, body };
};

const isRestReady = async () => {
  try {
    const { response } = await fetchJson(REST_URL);
    return response.ok;
  } catch {
    return false;
  }
};

const isGraphQLReady = async () => {
  try {
    const { response, body } = await fetchJson(GRAPHQL_URL, {
      method: "POST",
      headers: GRAPHQL_HEADERS,
      body: JSON.stringify({
        query: "query { __typename }",
      }),
    });

    return response.ok && !body?.errors;
  } catch {
    return false;
  }
};

const waitFor = async (checkFn, options = {}) => {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const intervalMs = options.intervalMs ?? 250;
  const deadline = Date.now() + timeoutMs;
  let lastError = null;

  while (Date.now() < deadline) {
    try {
      const result = await checkFn();
      if (result) {
        return result;
      }
    } catch (error) {
      lastError = error;
    }

    await sleep(intervalMs);
  }

  const suffix = lastError instanceof Error ? `: ${lastError.message}` : "";
  throw new Error(`Timed out waiting for condition${suffix}`);
};

const waitForServer = async () => {
  await waitFor(async () => (await isRestReady()) && (await isGraphQLReady()), {
    timeoutMs: 60_000,
  });
};

const ensureBackendRunning = async () => {
  if ((await isRestReady()) && (await isGraphQLReady())) {
    return false;
  }

  backendProcess = spawn("npm", ["run", "dev"], {
    cwd: BACKEND_DIR,
    env: process.env,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  backendProcess.unref();

  const stdoutChunks = [];
  const stderrChunks = [];

  backendProcess.stdout.on("data", (chunk) => {
    stdoutChunks.push(String(chunk));
  });

  backendProcess.stderr.on("data", (chunk) => {
    stderrChunks.push(String(chunk));
  });

  try {
    await waitForServer();
  } catch (error) {
    const stdout = stdoutChunks.slice(-20).join("");
    const stderr = stderrChunks.slice(-20).join("");
    throw new Error(
      `${error.message}\n\nBackend stdout:\n${stdout}\nBackend stderr:\n${stderr}`
    );
  }

  return true;
};

const graphqlRequest = async (query, variables) => {
  const { response, body } = await fetchJson(GRAPHQL_URL, {
    method: "POST",
    headers: GRAPHQL_HEADERS,
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  assert.equal(
    response.ok,
    true,
    `GraphQL request failed: ${JSON.stringify(body)}`
  );

  assert.ok(
    body && !body.errors,
    `GraphQL returned errors: ${JSON.stringify(body?.errors ?? body)}`
  );

  return body.data;
};

const waitForSocketEvent = (socket, eventName, predicate, timeoutMs = 20_000) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for socket event ${eventName}`));
    }, timeoutMs);

    const handler = (payload) => {
      try {
        if (predicate && !predicate(payload)) {
          return;
        }

        cleanup();
        resolve(payload);
      } catch (error) {
        cleanup();
        reject(error);
      }
    };

    const cleanup = () => {
      clearTimeout(timer);
      socket.off(eventName, handler);
    };

    socket.on(eventName, handler);
  });
};

const createTestUser = async (suffix) => {
  const id = randomUUID();
  const name = `E2E User ${suffix}`;
  const email = `e2e-${suffix}@example.com`;
  const createdAt = new Date("1970-01-01T00:00:00.000Z");

  const shapeRows = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'User'
        AND column_name = 'passwordHash'
    ) AS "hasPasswordHash"
  `;

  const hasPasswordHash = Boolean(shapeRows[0]?.hasPasswordHash);

  const rows = hasPasswordHash
    ? await prisma.$queryRaw`
        INSERT INTO "User" ("id", "name", "email", "role", "createdAt", "passwordHash")
        VALUES (${id}, ${name}, ${email}, CAST(${"student"} AS "UserRole"), ${createdAt}, ${""})
        RETURNING "id", "name", "email", "role", "createdAt"
      `
    : await prisma.$queryRaw`
        INSERT INTO "User" ("id", "name", "email", "role", "createdAt")
        VALUES (${id}, ${name}, ${email}, CAST(${"student"} AS "UserRole"), ${createdAt})
        RETURNING "id", "name", "email", "role", "createdAt"
      `;

  return rows[0];
};

const createSocket = () =>
  io(REST_URL, {
    autoConnect: false,
    withCredentials: true,
  });

const setupE2E = async () => {
  const startedBackend = await ensureBackendRunning();
  await prisma.$connect();

  const suffix = randomUUID().slice(0, 8);
  const user = await createTestUser(suffix);

  const cleanup = async (options = {}) => {
    if (options.socket) {
      options.socket.removeAllListeners();
      options.socket.disconnect();
    }

    if (options.appointmentId) {
      await prisma.appointment.deleteMany({
        where: {
          id: options.appointmentId,
        },
      });
    }

    if (options.roomId) {
      await prisma.room.deleteMany({
        where: {
          id: options.roomId,
        },
      });
    }

    if (options.userId) {
      await prisma.notification.deleteMany({
        where: {
          userId: options.userId,
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: options.userId,
        },
      });
    }

    await prisma.$disconnect();

    if (startedBackend && backendProcess) {
      try {
        process.kill(-backendProcess.pid, "SIGTERM");
      } catch {
        backendProcess.kill("SIGTERM");
      }

      await Promise.race([once(backendProcess, "exit"), sleep(5_000)]);
    }
  };

  return {
    suffix,
    user,
    fetchJson,
    graphqlRequest,
    waitForSocketEvent,
    createSocket,
    cleanup,
    REST_URL,
    GRAPHQL_URL,
  };
};

module.exports = {
  setupE2E,
  fetchJson,
  graphqlRequest,
  waitForSocketEvent,
  createSocket,
  createActiveAppointmentWindow,
  REST_URL,
  GRAPHQL_URL,
};
