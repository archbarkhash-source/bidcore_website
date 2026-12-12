// Hashing for invitations. Server only: kept out of invite-core.ts so the browser bundle of the invite page does not carry a crypto polyfill.
import { createHash, createHmac } from "node:crypto";

/** Only a hash of an invited address is kept (to stop repeats and to honour "no more invitations"), never the address. */
export const emailHash = (email: string, secret: string): string => createHmac("sha256", secret).update(`invite:${email.trim().toLowerCase()}`).digest("hex");
/** The token in the "no more invitations" link of an e-mail: it proves the link was made by this site for this address. */
export const optOutToken = (email: string, secret: string): string => createHash("sha256").update(`${emailHash(email, secret)}:stop:${secret}`).digest("hex").slice(0, 32);
export const optOutHashFromToken = (hash: string, token: string, secret: string): boolean => createHash("sha256").update(`${hash}:stop:${secret}`).digest("hex").slice(0, 32) === token;
