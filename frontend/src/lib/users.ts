import { gqlRequest } from "./graphql";

export type CampusUser = {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "STAFF";
  createdAt: string;
};

export const getUsers = async (): Promise<CampusUser[]> => {
  const query = `
    query {
      users {
        id
        name
        email
        role
        createdAt
      }
    }
  `;

  const res = await gqlRequest<{ users: CampusUser[] }>(query);
  return res.users;
};

export const updateUser = async (input: {
  id: string;
  name: string;
  role: "STUDENT" | "STAFF";
}) => {
  const mutation = `
    mutation ($id: ID!, $name: String!, $role: UserRole!) {
      updateUser(id: $id, name: $name, role: $role) {
        id
        name
        email
        role
        createdAt
      }
    }
  `;

  const res = await gqlRequest<{ updateUser: CampusUser }, typeof input>(
    mutation,
    input
  );

  return res.updateUser;
};

export const deleteUser = async (id: string) => {
  const mutation = `
    mutation ($id: ID!) {
      deleteUser(id: $id)
    }
  `;

  const res = await gqlRequest<{ deleteUser: boolean }, { id: string }>(
    mutation,
    { id }
  );

  return res.deleteUser;
};
