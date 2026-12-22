import {
  calculateSettlements,
  formatINR,
  formatSettlementSummary,
  toPaise,
} from "./calculator.js";
import { upsertParticipant } from "./participants.js";
import { validateAmount, validateParticipantInput } from "./validator.js";

/** @type {Array<{ id: string, name: string, amountPaise: number }>} */
let participants = [];
let nextId = 1;
let lastCalculation = calculateSettlements([]);
let copyResetTimer = null;

const elements = {
  form: document.getElementById("add-participant-form"),
  nameInput: document.getElementById("participant-name"),
  amountInput: document.getElementById("participant-amount"),
  nameError: document.getElementById("name-error"),
  amountError: document.getElementById("amount-error"),
  formFeedback: document.getElementById("form-feedback"),
  countPill: document.getElementById("participant-count-pill"),
  participantsEmpty: document.getElementById("participants-empty"),
  participantsList: document.getElementById("participants-list"),
  loadSampleBtn: document.getElementById("load-sample-btn"),
  resetBtn: document.getElementById("reset-calculator-btn"),
  clearBtn: document.getElementById("clear-all-btn"),
  copySummaryBtn: document.getElementById("copy-summary-btn"),
  copySummaryLabel: document.getElementById("copy-summary-label"),
  totalSpent: document.getElementById("total-spent-value"),
  fairShare: document.getElementById("fair-share-value"),
  participantsStat: document.getElementById("participants-stat-value"),
  settlementsContainer: document.getElementById("settlements-container"),
  breakdownContainer: document.getElementById("breakdown-container"),
};

function createId() {
  const id = `p-${nextId}`;
  nextId += 1;
  return id;
}

function formatPaiseForInput(paise) {
  if (paise % 100 === 0) return String(paise / 100);
  return (paise / 100).toFixed(2);
}

function setFieldError(inputEl, errorEl, message) {
  if (message) {
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

function clearFormErrors() {
  setFieldError(elements.nameInput, elements.nameError, null);
  setFieldError(elements.amountInput, elements.amountError, null);
}

function setFormFeedback(message) {
  if (message) {
    elements.formFeedback.textContent = message;
    elements.formFeedback.hidden = false;
  } else {
    elements.formFeedback.textContent = "";
    elements.formFeedback.hidden = true;
  }
}

function renderParticipants() {
  const count = participants.length;
  elements.countPill.textContent = `${count} ${count === 1 ? "person" : "people"}`;
  elements.participantsEmpty.hidden = count > 0;
  elements.participantsList.hidden = count === 0;
  elements.clearBtn.disabled = count === 0;
  elements.resetBtn.disabled =
    count === 0 || participants.every((participant) => participant.amountPaise === 0);

  elements.participantsList.replaceChildren();

  for (const participant of participants) {
    const item = document.createElement("li");
    item.className = "participant-item";

    const mainRow = document.createElement("div");
    mainRow.className = "participant-main";

    const nameSpan = document.createElement("span");
    nameSpan.className = "participant-name";
    nameSpan.textContent = participant.name;
    nameSpan.title = participant.name;

    const controls = document.createElement("div");
    controls.className = "participant-controls";

    const amountWrap = document.createElement("div");
    amountWrap.className = "inline-amount-wrap";

    const currencySpan = document.createElement("span");
    currencySpan.className = "inline-currency";
    currencySpan.setAttribute("aria-hidden", "true");
    currencySpan.textContent = "₹";

    const amountInput = document.createElement("input");
    amountInput.type = "text";
    amountInput.inputMode = "decimal";
    amountInput.className = "inline-amount-input";
    amountInput.value = formatPaiseForInput(participant.amountPaise);
    amountInput.setAttribute("aria-label", `Amount paid by ${participant.name}`);

    const inlineError = document.createElement("p");
    inlineError.className = "field-error";
    inlineError.setAttribute("role", "alert");
    inlineError.hidden = true;

    amountInput.addEventListener("input", () => {
      const check = validateAmount(amountInput.value);
      if (!check.valid) {
        amountInput.setAttribute("aria-invalid", "true");
        inlineError.textContent = check.error;
        inlineError.hidden = false;
        return;
      }

      amountInput.removeAttribute("aria-invalid");
      inlineError.textContent = "";
      inlineError.hidden = true;
      participant.amountPaise = toPaise(check.value);
      elements.resetBtn.disabled = participants.every((p) => p.amountPaise === 0);
      renderResults();
    });

    amountInput.addEventListener("blur", () => {
      const check = validateAmount(amountInput.value);
      if (check.valid) {
        amountInput.value = formatPaiseForInput(participant.amountPaise);
      }
    });

    amountWrap.append(currencySpan, amountInput);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-btn";
    removeBtn.setAttribute("aria-label", `Remove ${participant.name}`);
    removeBtn.title = `Remove ${participant.name}`;
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => {
      participants = participants.filter((p) => p.id !== participant.id);
      clearFormErrors();
      setFormFeedback(null);
      renderAll();
    });

    controls.append(amountWrap, removeBtn);
    mainRow.append(nameSpan, controls);
    item.append(mainRow, inlineError);
    elements.participantsList.append(item);
  }
}

function resetCopyButtonState() {
  if (copyResetTimer) {
    clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }
  elements.copySummaryBtn.classList.remove("is-copied");
  elements.copySummaryLabel.textContent = "Copy Settlement Summary";
}

function renderResults() {
  const result = calculateSettlements(participants);
  lastCalculation = result;

  elements.totalSpent.textContent = formatINR(result.totalPaise);
  elements.fairShare.textContent = formatINR(result.fairSharePaise);
  elements.participantsStat.textContent = String(result.participantCount);
  elements.copySummaryBtn.disabled = result.participantCount < 2;
  if (result.participantCount < 2) {
    resetCopyButtonState();
  }

  renderSettlements(result);
  renderBreakdown(result);
}

function renderSettlements(result) {
  elements.settlementsContainer.replaceChildren();

  if (result.participantCount === 0) {
    const banner = document.createElement("div");
    banner.className = "status-banner";
    banner.textContent =
      "Add participants and the amounts they paid to see who owes whom.";
    elements.settlementsContainer.append(banner);
    return;
  }

  if (result.participantCount === 1) {
    const banner = document.createElement("div");
    banner.className = "status-banner";
    banner.textContent = "Add at least one more participant to split this expense.";
    elements.settlementsContainer.append(banner);
    return;
  }

  if (result.settlements.length === 0) {
    const banner = document.createElement("div");
    banner.className = "status-banner is-settled";
    banner.textContent = "Everyone is settled! No payments needed.";
    elements.settlementsContainer.append(banner);
    return;
  }

  const list = document.createElement("ul");
  list.className = "settlement-list";

  for (const item of result.settlements) {
    const li = document.createElement("li");
    li.className = "settlement-item";

    const text = document.createElement("span");
    text.className = "settlement-text";

    const fromStrong = document.createElement("strong");
    fromStrong.textContent = item.from;

    const toStrong = document.createElement("strong");
    toStrong.textContent = item.to;

    const amountStrong = document.createElement("span");
    amountStrong.className = "settlement-amount";
    amountStrong.textContent = formatINR(item.amountPaise);

    text.append(
      fromStrong,
      document.createTextNode(" pays "),
      toStrong,
      document.createTextNode(" "),
      amountStrong
    );

    li.append(text);
    list.append(li);
  }

  elements.settlementsContainer.append(list);
}

function renderBreakdown(result) {
  elements.breakdownContainer.replaceChildren();

  if (result.balances.length === 0) {
    const banner = document.createElement("div");
    banner.className = "status-banner";
    banner.textContent = "Individual shares and balances will appear here.";
    elements.breakdownContainer.append(banner);
    return;
  }

  const list = document.createElement("ul");
  list.className = "breakdown-list";

  for (const balance of result.balances) {
    const li = document.createElement("li");
    li.className = `breakdown-item ${balance.status}`;

    const info = document.createElement("div");
    info.className = "breakdown-info";

    const name = document.createElement("span");
    name.className = "breakdown-name";
    name.textContent = balance.name;

    const meta = document.createElement("span");
    meta.className = "breakdown-meta";
    meta.textContent = `Paid ${formatINR(balance.paidPaise)} • Share ${formatINR(
      balance.sharePaise
    )}`;

    info.append(name, meta);

    const badge = document.createElement("span");
    badge.className = `balance-badge ${balance.status}`;

    if (balance.status === "receives") {
      badge.textContent = `Gets back ${formatINR(balance.netPaise)}`;
    } else if (balance.status === "owes") {
      badge.textContent = `Owes ${formatINR(Math.abs(balance.netPaise))}`;
    } else {
      badge.textContent = "Settled";
    }

    li.append(info, badge);
    list.append(li);
  }

  elements.breakdownContainer.append(list);
}

function renderAll() {
  renderParticipants();
  renderResults();
}

function handleFormSubmit(event) {
  event.preventDefault();
  setFormFeedback(null);

  const validation = validateParticipantInput(
    elements.nameInput.value,
    elements.amountInput.value
  );

  setFieldError(elements.nameInput, elements.nameError, validation.errors.name);
  setFieldError(elements.amountInput, elements.amountError, validation.errors.amount);

  if (!validation.valid) {
    if (validation.errors.name) {
      elements.nameInput.focus();
    } else if (validation.errors.amount) {
      elements.amountInput.focus();
    }
    return;
  }

  const outcome = upsertParticipant(
    participants,
    validation.name,
    validation.amount,
    createId
  );

  if (!outcome.ok) {
    setFieldError(elements.amountInput, elements.amountError, outcome.error);
    elements.amountInput.focus();
    return;
  }

  participants = outcome.participants;

  elements.form.reset();
  clearFormErrors();

  if (outcome.merged) {
    setFormFeedback(
      `Added ${formatINR(outcome.addedPaise)} to ${outcome.participant.name} (total: ${formatINR(
        outcome.participant.amountPaise
      )}).`
    );
  }

  elements.nameInput.focus();
  renderAll();
}

function handleResetCalculator() {
  participants = participants.map((participant) => ({
    ...participant,
    amountPaise: 0,
  }));
  elements.form.reset();
  clearFormErrors();
  setFormFeedback(null);
  renderAll();
}

function handleClearAll() {
  participants = [];
  elements.form.reset();
  clearFormErrors();
  setFormFeedback(null);
  elements.nameInput.focus();
  renderAll();
}

function handleLoadSample() {
  participants = [
    { id: createId(), name: "Hridyasree", amountPaise: toPaise(600) },
    { id: createId(), name: "Anu", amountPaise: toPaise(100) },
    { id: createId(), name: "Rahul", amountPaise: toPaise(200) },
  ];
  clearFormErrors();
  setFormFeedback(null);
  renderAll();
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) {
    throw new Error("Clipboard copy failed");
  }
}

async function handleCopySummary() {
  const summaryText = formatSettlementSummary(lastCalculation);
  if (!summaryText) return;

  try {
    await copyTextToClipboard(summaryText);
    if (copyResetTimer) {
      clearTimeout(copyResetTimer);
    }
    elements.copySummaryBtn.classList.add("is-copied");
    elements.copySummaryLabel.textContent = "Copied!";
    copyResetTimer = setTimeout(() => {
      resetCopyButtonState();
    }, 2000);
  } catch {
    elements.copySummaryLabel.textContent = "Copy failed";
    copyResetTimer = setTimeout(() => {
      resetCopyButtonState();
    }, 2000);
  }
}

elements.form.addEventListener("submit", handleFormSubmit);
elements.nameInput.addEventListener("input", () => {
  setFieldError(elements.nameInput, elements.nameError, null);
  setFormFeedback(null);
});
elements.amountInput.addEventListener("input", () => {
  setFieldError(elements.amountInput, elements.amountError, null);
  setFormFeedback(null);
});
elements.resetBtn.addEventListener("click", handleResetCalculator);
elements.clearBtn.addEventListener("click", handleClearAll);
elements.loadSampleBtn.addEventListener("click", handleLoadSample);
elements.copySummaryBtn.addEventListener("click", handleCopySummary);

renderAll();
