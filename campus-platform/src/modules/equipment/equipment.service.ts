import { prisma } from "../../lib/prisma";
import { getIO } from "../../websocket";
import { ConflictError, NotFoundError } from "../../lib/errors";
import {
  requireNonIntegerOnlyString,
  requireTrimmedString,
} from "../../lib/validation";

export const getEquipments = async () => {
  return prisma.equipment.findMany();
};

export const createEquipment = async (name: string) => {
  const normalizedName = requireNonIntegerOnlyString(
    name,
    "Equipment name",
    2,
    80
  );

  const duplicate = await prisma.equipment.findFirst({
    where: {
      name: {
        equals: normalizedName,
        mode: "insensitive",
      },
    },
  });

  if (duplicate) {
    throw new ConflictError("Equipment with this name already exists");
  }

  const equipment = await prisma.equipment.create({
    data: { name: normalizedName },
  });

  const io = getIO();
  io.emit("equipment-created", equipment);

  return equipment;
};

export const updateEquipment = async (id: string, name: string) => {
  const normalizedId = requireTrimmedString(id, "Equipment id");
  const normalizedName = requireNonIntegerOnlyString(
    name,
    "Equipment name",
    2,
    80
  );

  const existing = await prisma.equipment.findUnique({
    where: { id: normalizedId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Equipment not found");
  }

  const duplicate = await prisma.equipment.findFirst({
    where: {
      name: {
        equals: normalizedName,
        mode: "insensitive",
      },
      NOT: { id: normalizedId },
    },
  });

  if (duplicate) {
    throw new ConflictError("Equipment with this name already exists");
  }

  const equipment = await prisma.equipment.update({
    where: { id: normalizedId },
    data: { name: normalizedName },
  });

  const io = getIO();
  io.emit("equipment-updated", equipment);

  return equipment;
};

export const deleteEquipment = async (id: string) => {
  const normalizedId = requireTrimmedString(id, "Equipment id");

  const equipment = await prisma.equipment.findUnique({
    where: { id: normalizedId },
  });

  if (!equipment) {
    throw new NotFoundError("Equipment not found");
  }

  const hasRooms = await prisma.room.findFirst({
    where: {
      equipments: {
        some: { id: normalizedId },
      },
    },
  });

  if (hasRooms) {
    throw new ConflictError(
      "Equipment cannot be deleted because it is linked to rooms"
    );
  }

  const deletedEquipment = await prisma.equipment.delete({
    where: { id: normalizedId },
  });

  const io = getIO();
  io.emit("equipment-deleted", {
    id: equipment.id,
    name: equipment.name,
  });

  return deletedEquipment;
};
