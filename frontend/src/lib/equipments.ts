import { gqlRequest } from "./graphql";

export type Equipment = {
  id: string;
  name: string;
};

const DIGITS_ONLY_PATTERN = /^\d+$/;

const normalizeEquipmentName = (name: string) => {
  const normalizedName = name.trim();

  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw new Error("Equipment name must be between 2 and 80 characters.");
  }

  if (DIGITS_ONLY_PATTERN.test(normalizedName)) {
    throw new Error("Equipment name cannot contain only numbers.");
  }

  return normalizedName;
};

export const getEquipments = async () => {
  const query = `
    query {
      equipments {
        id
        name
      }
    }
  `;

  const res = await gqlRequest<{ equipments: Equipment[] }>(query);
  return res.equipments;
};

export const createEquipment = async (name: string) => {
  const normalizedName = normalizeEquipmentName(name);

  const mutation = `
    mutation ($name: String!) {
      createEquipment(name: $name) {
        id
        name
      }
    }
  `;

  return gqlRequest(mutation, { name: normalizedName });
};

export const deleteEquipment = async (id: string) => {
  const mutation = `
    mutation ($id: ID!) {
      deleteEquipment(id: $id)
    }
  `;

  return gqlRequest(mutation, { id });
};

export const updateEquipment = async (id: string, name: string) => {
  const normalizedName = normalizeEquipmentName(name);

  const mutation = `
    mutation ($id: ID!, $name: String!) {
      updateEquipment(id: $id, name: $name) {
        id
        name
      }
    }
  `;

  return gqlRequest(mutation, { id, name: normalizedName });
};
