import { ApolloServer, HeaderMap } from "@apollo/server";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import http from "http";
import { parse as parseUrl } from "url";
import { typeDefs } from "./schema";
import { resolvers } from "./resolvers";

const FRONTEND_ORIGIN =
  process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

type GraphQLContext = {
  req: http.IncomingMessage;
  res: http.ServerResponse;
};

const setCorsHeaders = (res: http.ServerResponse) => {
  res.setHeader("Access-Control-Allow-Origin", FRONTEND_ORIGIN);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
};

const readJsonBody = async (req: http.IncomingMessage) => {
  const chunks: Buffer[] = [];

  await new Promise<void>((resolve, reject) => {
    req.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    req.on("end", () => resolve());
    req.on("error", (error) => reject(error));
  });

  if (chunks.length === 0) {
    return undefined;
  }

  const payload = Buffer.concat(chunks).toString("utf8").trim();

  if (!payload) {
    return undefined;
  }

  return JSON.parse(payload) as unknown;
};

export const startGraphQLServer = async () => {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  const httpServer = http.createServer(async (req, res) => {
    setCorsHeaders(res);

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      const headers = new HeaderMap();

      for (const [key, value] of Object.entries(req.headers)) {
        if (value !== undefined) {
          headers.set(key, Array.isArray(value) ? value.join(", ") : value);
        }
      }

      const body = req.method === "POST" ? await readJsonBody(req) : undefined;

      const httpGraphQLRequest = {
        method: (req.method || "GET").toUpperCase(),
        headers,
        search: parseUrl(req.url || "").search || "",
        body,
      };

      const httpGraphQLResponse = await server.executeHTTPGraphQLRequest({
        httpGraphQLRequest,
        context: async () => ({ req, res } satisfies GraphQLContext),
      });

      for (const [key, value] of httpGraphQLResponse.headers) {
        res.setHeader(key, value);
      }

      res.statusCode = httpGraphQLResponse.status || 200;

      if (httpGraphQLResponse.body.kind === "complete") {
        res.end(httpGraphQLResponse.body.string);
        return;
      }

      for await (const chunk of httpGraphQLResponse.body.asyncIterator) {
        res.write(chunk);
      }

      res.end();
    } catch (error) {
      console.error("GraphQL request failed", error);

      if (!res.headersSent) {
        res.statusCode = 500;
      }

      res.end(JSON.stringify({ errors: [{ message: "Internal server error" }] }));
    }
  });

  server.addPlugin(ApolloServerPluginDrainHttpServer({ httpServer }));
  await server.start();

  await new Promise<void>((resolve) => {
    httpServer.listen({ port: 4000, host: "127.0.0.1" }, resolve);
  });

  console.log("GraphQL running at http://localhost:4000");
};
