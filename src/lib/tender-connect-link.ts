// The address that opens the Tender Connect desktop program from a page of this website (no database, no React).
//
// The contract the desktop program must honour (it has to register the "tenderconnect" scheme with the operating system once, at install):
//   tenderconnect://company?slug=<directory slug>&name=<company name>   -> open Tender Connect on that company (Add to invite list / Send invitation)
//   tenderconnect://tender?slug=<tender slug>                           -> open Tender Connect on that tender
// A program that has not registered the scheme does not answer, which the button treats as "not installed" and shows the sign-up and download choices instead.
export const TENDER_CONNECT_SCHEME = "tenderconnect";

export type TenderConnectTarget = { kind: "company"; slug: string; name?: string } | { kind: "tender"; slug: string };

export function tenderConnectUrl(t: TenderConnectTarget): string {
  const qs = new URLSearchParams({ slug: t.slug });
  if (t.kind === "company" && t.name) qs.set("name", t.name.slice(0, 120));
  return `${TENDER_CONNECT_SCHEME}://${t.kind}?${qs}`;
}
