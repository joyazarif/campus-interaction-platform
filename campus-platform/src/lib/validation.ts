import { ValidationError } from "./errors";

const isIntegerNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && Number.isFinite(value);

export const requireTrimmedString = (
  value: unknown,
  fieldLabel: string,
  minLength = 1,
  maxLength = 255
) => {
  if (typeof value !== "string") {
    throw new ValidationError(`${fieldLabel} must be a string`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw new ValidationError(`${fieldLabel} is required`);
  }

  if (trimmed.length < minLength) {
    throw new ValidationError(
      `${fieldLabel} must be at least ${minLength} characters`
    );
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError(
      `${fieldLabel} must be at most ${maxLength} characters`
    );
  }

  return trimmed;
};

export const requireNonIntegerOnlyString = (
  value: unknown,
  fieldLabel: string,
  minLength = 1,
  maxLength = 255
) => {
  const trimmed = requireTrimmedString(value, fieldLabel, minLength, maxLength);

  if (/^\d+$/.test(trimmed)) {
    throw new ValidationError(`${fieldLabel} cannot contain only numbers`);
  }

  return trimmed;
};

export const optionalTrimmedString = (
  value: unknown,
  fieldLabel: string,
  maxLength = 1000
) => {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new ValidationError(`${fieldLabel} must be a string`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError(
      `${fieldLabel} must be at most ${maxLength} characters`
    );
  }

  return trimmed;
};

export const requireIntegerInRange = (
  value: unknown,
  fieldLabel: string,
  min: number,
  max: number
) => {
  if (!isIntegerNumber(value)) {
    throw new ValidationError(`${fieldLabel} must be an integer`);
  }

  if (value < min || value > max) {
    throw new ValidationError(`${fieldLabel} must be between ${min} and ${max}`);
  }

  return value;
};

export const normalizeIdArray = (value: unknown, fieldLabel: string) => {
  if (value === undefined || value === null) {
    return [] as string[];
  }

  if (!Array.isArray(value)) {
    throw new ValidationError(`${fieldLabel} must be an array`);
  }

  const normalized = value.map((item) => {
    if (typeof item !== "string") {
      throw new ValidationError(`${fieldLabel} must contain only string IDs`);
    }

    const trimmed = item.trim();
    if (!trimmed) {
      throw new ValidationError(`${fieldLabel} contains an empty ID`);
    }

    return trimmed;
  });

  return Array.from(new Set(normalized));
};
