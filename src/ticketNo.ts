// src/ticketNo.ts
//
// THE TICKET NUMBER RULE, ONE FOR ALL THREE APPS: wherever a person types a DSP ticket number by hand (the affected person in IMS's Raise form, the colleague of the biometric steps, the ESS reset window, the "view as" search in ESS, the employee finder in the intranet), and wherever a server receives one that was typed, this is the rule.
// A ticket number is exactly six digits. An empty box is not an error (it simply waits); anything else that is not six digits is, at once. Six digits that the directory does not know are the lookup's business, not this rule's.
// Sign-in boxes are different: they also take vendor sign-ins and other IDs, so they are not covered.
// Pure, no framework: each app puts it behind its own box (IMS: components/ui/TicketNoInput.tsx).
export const TICKET_NO_LENGTH = 6;
export const TICKET_NO_PATTERN = /^\d{6}$/;
export const TICKET_NO_MESSAGE = "Enter a valid 6-digit ticket number.";

/** True for exactly six digits (spaces around them are ignored). */
export function isTicketNo(value: unknown): boolean {
  return TICKET_NO_PATTERN.test(String(value ?? "").trim());
}

/** The red sentence for what has been typed: "" when it is empty or a proper ticket number. */
export function ticketNoProblem(typed: string): string {
  const t = typed.trim();
  return t === "" || isTicketNo(t) ? "" : TICKET_NO_MESSAGE;
}
