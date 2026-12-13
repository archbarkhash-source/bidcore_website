// Pure parts of src/lib/tc-received.ts (no database), shared with the tests.
export const RECEIVED_PAGE = 50;
export const UUID = /^[0-9a-f-]{36}$/;
export interface ReceivedCursor {
  at: string;
  id: string;
}
const CURSOR_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,6}Z$/;

export const encodeReceivedCursor = (c: ReceivedCursor) => Buffer.from(`${c.at}|${c.id}`).toString("base64url");
export function decodeReceivedCursor(s: string | null): ReceivedCursor | null | "bad" {
  if (!s) return null;
  const [at, id] = Buffer.from(s, "base64url").toString("utf8").split("|");
  return at && id && CURSOR_AT.test(at) && UUID.test(id) ? { at, id } : "bad";
}

