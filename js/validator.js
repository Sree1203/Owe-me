/**
 * Input validation rules and friendly error messages for Owe Me?
 */

export const MAX_AMOUNT_RUPEES = 10_000_000;
const AMOUNT_PATTERN = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

/**
 * Validates a participant name against emptiness and length.
 * Duplicate names are allowed because new payments merge into the existing participant.
 * @param {string} rawName
 * @returns {{ valid: boolean, value: string, error: string | null }}
 */
export function validateName(rawName) {
  const trimmed = String(rawName ?? "").trim();

  if (!trimmed) {
    return {
      valid: false,
      value: "",
      error: "Please enter a participant name.",
    };
  }

  if (trimmed.length > 40) {
    return {
      valid: false,
      value: trimmed,
      error: "Name must be 40 characters or fewer.",
    };
  }

  return { valid: true, value: trimmed, error: null };
}

/**
 * Validates an amount string paid by a participant.
 * Allows 0 and positive decimals with up to 2 decimal places.
 * @param {string | number} rawAmount
 * @returns {{ valid: boolean, value: number, error: string | null }}
 */
export function validateAmount(rawAmount) {
  const trimmed = String(rawAmount ?? "").trim();

  if (!trimmed) {
    return {
      valid: false,
      value: 0,
      error: "Please enter the amount paid (use 0 if they paid nothing).",
    };
  }

  if (trimmed.startsWith("-")) {
    return {
      valid: false,
      value: 0,
      error: "Amount cannot be negative.",
    };
  }

  if (!AMOUNT_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: 0,
      error: "Enter a valid number with up to 2 decimal places (e.g., 250 or 125.50).",
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      valid: false,
      value: 0,
      error: "Please enter a valid numeric amount.",
    };
  }

  if (parsed > MAX_AMOUNT_RUPEES) {
    return {
      valid: false,
      value: 0,
      error: "Amount cannot exceed ₹1,00,00,000.",
    };
  }

  return { valid: true, value: parsed, error: null };
}

/**
 * Validates both participant name and amount together.
 * @param {string} rawName
 * @param {string | number} rawAmount
 */
export function validateParticipantInput(rawName, rawAmount) {
  const nameResult = validateName(rawName);
  const amountResult = validateAmount(rawAmount);

  return {
    valid: nameResult.valid && amountResult.valid,
    name: nameResult.value,
    amount: amountResult.value,
    errors: {
      name: nameResult.error,
      amount: amountResult.error,
    },
  };
}
