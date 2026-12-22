/**
 * Pure expense-splitting and settlement calculation engine for Owe Me?
 * Uses integer paisa arithmetic internally to avoid floating-point rounding drift.
 */

/**
 * Converts a rupee number (with up to 2 decimal places) to integer paise.
 * @param {number} rupees
 * @returns {number}
 */
export function toPaise(rupees) {
  return Math.round(rupees * 100);
}

/**
 * Formats an integer paisa amount into an INR string (e.g., ₹200 or ₹33.33).
 * Uses Indian digit grouping (en-IN) and omits .00 for whole rupees.
 * @param {number} paise
 * @returns {string}
 */
export function formatINR(paise) {
  const safePaise = Math.round(paise);
  const sign = safePaise < 0 ? "-" : "";
  const absPaise = Math.abs(safePaise);
  const hasFraction = absPaise % 100 !== 0;
  const rupees = absPaise / 100;

  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });

  return `${sign}₹${formatted}`;
}

/**
 * Calculates total spent, per-person fair share, individual balances,
 * and simplified settlement transactions.
 *
 * @param {Array<{ id: string, name: string, amountPaise: number }>} participants
 * @returns {{
 *   participantCount: number,
 *   totalPaise: number,
 *   fairSharePaise: number,
 *   balances: Array<{
 *     id: string,
 *     name: string,
 *     paidPaise: number,
 *     sharePaise: number,
 *     netPaise: number,
 *     status: "receives" | "owes" | "settled"
 *   }>,
 *   settlements: Array<{
 *     from: string,
 *     to: string,
 *     amountPaise: number,
 *     statement: string
 *   }>
 * }}
 */
export function calculateSettlements(participants) {
  const count = participants.length;

  if (count === 0) {
    return {
      participantCount: 0,
      totalPaise: 0,
      fairSharePaise: 0,
      balances: [],
      settlements: [],
    };
  }

  const totalPaise = participants.reduce((sum, p) => sum + p.amountPaise, 0);
  const baseSharePaise = Math.floor(totalPaise / count);
  const remainderPaise = totalPaise % count;
  const fairSharePaise = Math.round(totalPaise / count);

  const balances = participants.map((participant, index) => {
    // Distribute any indivisible remainder paise (1 paisa each to the first `remainderPaise` entries)
    // so that sum(sharePaise) === totalPaise and credits always equal debits.
    const sharePaise = baseSharePaise + (index < remainderPaise ? 1 : 0);
    const netPaise = participant.amountPaise - sharePaise;

    let status = "settled";
    if (netPaise > 0) status = "receives";
    else if (netPaise < 0) status = "owes";

    return {
      id: participant.id,
      name: participant.name,
      paidPaise: participant.amountPaise,
      sharePaise,
      netPaise,
      status,
    };
  });

  if (count < 2 || totalPaise === 0) {
    return {
      participantCount: count,
      totalPaise,
      fairSharePaise,
      balances,
      settlements: [],
    };
  }

  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ name: b.name, remainingPaise: b.netPaise }))
    .sort((a, b) => b.remainingPaise - a.remainingPaise);

  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ name: b.name, remainingPaise: -b.netPaise }))
    .sort((a, b) => b.remainingPaise - a.remainingPaise);

  const settlements = [];
  let debtorIdx = 0;
  let creditorIdx = 0;

  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];
    const transferPaise = Math.min(debtor.remainingPaise, creditor.remainingPaise);

    if (transferPaise > 0) {
      settlements.push({
        from: debtor.name,
        to: creditor.name,
        amountPaise: transferPaise,
        statement: `${debtor.name} pays ${creditor.name} ${formatINR(transferPaise)}`,
      });
    }

    debtor.remainingPaise -= transferPaise;
    creditor.remainingPaise -= transferPaise;

    if (debtor.remainingPaise === 0) debtorIdx += 1;
    if (creditor.remainingPaise === 0) creditorIdx += 1;
  }

  return {
    participantCount: count,
    totalPaise,
    fairSharePaise,
    balances,
    settlements,
  };
}

/**
 * Formats settlement results into a shareable plain-text summary.
 * @param {ReturnType<typeof calculateSettlements>} result
 * @returns {string}
 */
export function formatSettlementSummary(result) {
  if (!result || result.participantCount < 2) {
    return "";
  }

  const lines = [
    "Owe Me? — Settlement Summary",
    `Total Spent: ${formatINR(result.totalPaise)} | Fair Share: ${formatINR(
      result.fairSharePaise
    )}/person`,
    "",
  ];

  if (result.settlements.length === 0) {
    lines.push("Everyone is settled! No payments needed.");
  } else {
    for (const item of result.settlements) {
      lines.push(`• ${item.statement}`);
    }
  }

  return lines.join("\n");
}
