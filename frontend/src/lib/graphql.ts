import { GraphQLClient } from "graphql-request";

const GRAPHQL_ENDPOINT =
  import.meta.env.VITE_GRAPHQL_URL || "http://localhost:4000";

const gqlClient = new GraphQLClient(GRAPHQL_ENDPOINT, {
  credentials: "include",
  mode: "cors",
});

export const rawGqlRequest = async <
  TResponse,
  TVariables extends object | undefined = undefined,
>(
  query: string,
  variables?: TVariables
): Promise<TResponse> => {
  return gqlClient.request<TResponse>(query, variables);
};

export const gqlRequest = async <
  TResponse,
  TVariables extends object | undefined = undefined,
>(
  query: string,
  variables?: TVariables
): Promise<TResponse> => {
  return rawGqlRequest<TResponse, TVariables>(query, variables);
};
