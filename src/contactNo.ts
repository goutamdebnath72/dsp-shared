// src/contactNo.ts
//
// THE CONTACT NUMBER RULES, ONE FOR ALL THREE APPS: who is an executive, what an executive's CUG mobile number looks like, and what a department PAX looks like.
//   - Executives are the people whose ticket number starts with 4.
//   - An executive's CUG mobile number is ten digits beginning 943479 (plus two executive exceptions).
//   - A department PAX is five digits and starts with 4 (there is no list of every location's PAX numbers, so this shape is the whole check).
//   - Executives must give a CUG; everybody else gives a department PAX or an executive's CUG.
// IMS's Raise form and server use it; ESS's "view as" search uses the CUG prefix. Pure, no framework.
export const CUG_PREFIX = "943479";
/** Executive CUG numbers start with 943479 (ten digits), plus two executive exceptions. */
export const EXECUTIVE_CUG_REGEX = /^(?:943479\d{4}|9434778966|9434776105)$/;
/** A department PAX is five digits and starts with 4. */
export const DEPT_PAX_REGEX = /^4\d{4}$/;

/** Executives are the people whose ticket number starts with 4. */
export const isExecutiveTicket = (ticketNo: unknown): boolean => String(ticketNo ?? "").startsWith("4");

/** Executives must give a CUG number; everybody else a department PAX or an executive CUG. */
export function isValidContactNumber(value: string, isExecutive: boolean): boolean {
  return isExecutive ? EXECUTIVE_CUG_REGEX.test(value) : DEPT_PAX_REGEX.test(value) || EXECUTIVE_CUG_REGEX.test(value);
}
