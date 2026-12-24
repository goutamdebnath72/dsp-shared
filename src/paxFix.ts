// src/paxFix.ts
//
// THE LINK FROM IMS TO THE INTRANET'S PAX EDITOR, written once. IMS reports where the PAX numbers people type disagree with the master directory (public.pax_directory); the directory itself is corrected only in the
// intranet, by the HOD of C&IT or the person the HOD authorised. So IMS opens the intranet in a new tab with a QUESTION in the address, and the intranet's search bar asks it by itself:
//   https://<intranet>/?ask=add%20pax%2042046%20for%20Stores%20at%20Main%20Gate
// The question is an ordinary one the search bar already understands ("add pax ...", "change pax ..."), so the editor opens on the right tab with the department, the location and the number filled in, and the person
// need not type anything. A visitor who is not signed in gets the sign-in window at once; after the sign-in the same question is answered by itself. A person who may not change the directory is told so.
// The link may also say WHO is asking (the ticket number of the person signed in to IMS): a visitor who is not signed in to the intranet then finds the sign-in window already holding that number, and is asked for the password only. It is a convenience: nothing is signed in by it.
// Pure: no browser, no server. Exports: PAX_LINK_PARAM, PAX_LINK_TICKET_PARAM, PAX_LINK_NONCE_PARAM, INTRANET_WINDOW_NAME, withClickMark, readAskedClick, paxFixQuestion, MANAGE_PAX_QUESTION, intranetAskLink, readAskedQuestion, readAskedTicket. Written here, read by IMS (builds the link) and the intranet (reads it, and its self-test keeps its own parser honest against these sentences).

/** The address parameter that carries the question. */
export const PAX_LINK_PARAM = "ask";

/** The address parameter that carries the ticket number of the person asking. */
export const PAX_LINK_TICKET_PARAM = "who";

/** The address parameter that tells one click of the link from the next (the intranet asks a question once per click, not once per address). */
export const PAX_LINK_NONCE_PARAM = "n";

/**
 * The NAME of the intranet's browser tab. IMS opens the link with window.open(link, INTRANET_WINDOW_NAME), and the intranet gives itself this name (window.name): when a tab of that name is already open and belongs to the same group of tabs as IMS
 * (IMS was opened from it, or IMS opened it before), the browser reuses it and brings it to the front, instead of opening another copy.
 */
export const INTRANET_WINDOW_NAME = "dsp-intranet";

/** The question that opens the editor on its first tab, when no single line is meant. */
export const MANAGE_PAX_QUESTION = "manage pax directory";

/** What IMS saw, as much as the question needs. `kind` is the anomaly's own name (lib/pax-anomalies.ts in IMS). */
export interface PaxFixSubject {
  kind: "new-place" | "different-number" | "number-elsewhere";
  departmentName: string;
  location: string;
  paxNo: string;
  /** different-number: the numbers the directory does hold for this place. */
  directoryNumbers?: readonly string[];
}

const clean = (s: string) => String(s ?? "").replace(/\s+/g, " ").trim();

/**
 * The question that opens the editor for one difference:
 *   new-place         the directory has no line for this place        -> "add pax 42046 for Stores at Main Gate" (the Add tab, all three boxes filled)
 *   different-number  the directory has other numbers for this place -> "change pax 40926"                       (the Change tab, searched for a number the directory holds for the place: the person sees that line. The typed place is NOT searched for: it may be longer than the directory's words, and the search needs every word)
 *   number-elsewhere  the number is listed for another place          -> "change pax 42046"                       (the Change tab, searched for the number: the line that holds it)
 */
export function paxFixQuestion(s: PaxFixSubject): string {
  const dept = clean(s.departmentName), place = clean(s.location), no = clean(s.paxNo);
  if (s.kind === "new-place") return `add pax ${no}${dept ? ` for ${dept}${place ? ` at ${place}` : ""}` : ""}`;
  if (s.kind === "different-number") {
    const held = clean(s.directoryNumbers?.[0] ?? "");
    return held ? `change pax ${held}` : dept ? `change pax for ${dept}` : MANAGE_PAX_QUESTION;
  }
  return `change pax ${no}`;
}

/** The address that opens the intranet and asks the question. `origin` is the intranet's origin (dsp-shared/gateConfig); `ticketNo` is the person who is asking, when known (the sign-in window of the intranet then asks for the password only). */
export function intranetAskLink(origin: string, question: string, ticketNo?: string | null): string {
  const who = clean(ticketNo ?? "");
  return `${String(origin).replace(/\/+$/, "")}/?${PAX_LINK_PARAM}=${encodeURIComponent(clean(question))}${isTicketLike(who) ? `&${PAX_LINK_TICKET_PARAM}=${encodeURIComponent(who)}` : ""}`;
}

/** The question an address carries (`search` is location.search), or null when there is none; a very long one is refused, because no honest link carries it. */
export function readAskedQuestion(search: string): string | null {
  const q = clean(new URLSearchParams(search).get(PAX_LINK_PARAM) ?? "");
  return q.length >= 3 && q.length <= 200 ? q : null;
}

/** Letters and digits only, 1 to 20 of them: a ticket number, or the other IDs the sign-in box takes. Anything else is not carried and not read. */
const isTicketLike = (v: string): boolean => /^[A-Za-z0-9]{1,20}$/.test(v);

/** The ticket number an address says is asking (`search` is location.search), or null when there is none or it is not a plain ID. */
export function readAskedTicket(search: string): string | null {
  const t = clean(new URLSearchParams(search).get(PAX_LINK_TICKET_PARAM) ?? "");
  return isTicketLike(t) ? t : null;
}

/** The same link, marked as ONE click (`mark` is anything unique to the click: letters and digits). The intranet asks the question once per mark, so a second click in a tab that is already open (reused by name) asks again, and an address restored by the page's own router does not. */
export function withClickMark(link: string, mark: string): string {
  const m = clean(mark);
  return isTicketLike(m) ? `${link}${link.includes("?") ? "&" : "?"}${PAX_LINK_NONCE_PARAM}=${encodeURIComponent(m)}` : link;
}

/** The mark of the click an address carries (`search` is location.search), or "" when there is none. */
export function readAskedClick(search: string): string {
  const m = clean(new URLSearchParams(search).get(PAX_LINK_NONCE_PARAM) ?? "");
  return isTicketLike(m) ? m : "";
}
