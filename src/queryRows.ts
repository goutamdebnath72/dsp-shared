// src/queryRows.ts   (dsp-shared)
//
// The rows of whatever TypeORM's DataSource.query() answers, in ONE shape. TypeORM hands back the rows of a SELECT or an INSERT ... RETURNING as they are, but for an UPDATE or a DELETE it returns [rows, affectedCount]
// (checked in the installed version: PostgresQueryRunner, `case "DELETE": case "UPDATE": result.raw = [raw.rows, raw.rowCount]`). Reading `res[0].ticket_no` of an UPDATE ... RETURNING therefore finds nothing: that is how the IMS
// one-time code could never be redeemed. Every app puts the answer through rowsOf() before reading it. PURE.
// Used by: profilePictureRoute (here), the gate code stores of ESS and IMS, ESS's delegate revoke, the intranet's admin store. Import: import { rowsOf } from "dsp-shared/queryRows";

type Row = Record<string, unknown>;

export function rowsOf<T = Row>(res: unknown): T[] {
  if (Array.isArray(res) && res.length === 2 && Array.isArray(res[0]) && typeof res[1] === "number") return res[0] as T[];
  return Array.isArray(res) ? (res as T[]) : [];
}
