import { toPaise } from "./calculator.js";
import { MAX_AMOUNT_RUPEES } from "./validator.js";

const MAX_AMOUNT_PAISE = toPaise(MAX_AMOUNT_RUPEES);

/**
 * Adds a new participant or merges the payment into an existing participant
 * matched case-insensitively by trimmed name.
 *
 * @param {Array<{ id: string, name: string, amountPaise: number }>} participants
 * @param {string} name
 * @param {number} amountRupees
 * @param {() => string} createId
 * @returns {{
 *   ok: boolean,
 *   merged: boolean,
 *   participants: Array<{ id: string, name: string, amountPaise: number }>,
 *   participant?: { id: string, name: string, amountPaise: number },
 *   addedPaise?: number,
 *   error?: string
 * }}
 */
export function upsertParticipant(participants, name, amountRupees, createId) {
  const normalized = name.trim().toLowerCase();
  const addedPaise = toPaise(amountRupees);
  const existingIndex = participants.findIndex(
    (p) => p.name.trim().toLowerCase() === normalized
  );

  if (existingIndex === -1) {
    const created = {
      id: createId(),
      name: name.trim(),
      amountPaise: addedPaise,
    };
    return {
      ok: true,
      merged: false,
      participants: [...participants, created],
      participant: created,
      addedPaise,
    };
  }

  const existing = participants[existingIndex];
  const mergedPaise = existing.amountPaise + addedPaise;

  if (mergedPaise > MAX_AMOUNT_PAISE) {
    return {
      ok: false,
      merged: true,
      participants,
      error: "Combined total for a participant cannot exceed ₹1,00,00,000.",
    };
  }

  const updated = {
    ...existing,
    amountPaise: mergedPaise,
  };

  const nextParticipants = participants.map((p, idx) =>
    idx === existingIndex ? updated : p
  );

  return {
    ok: true,
    merged: true,
    participants: nextParticipants,
    participant: updated,
    addedPaise,
  };
}
