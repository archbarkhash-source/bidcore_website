// How complete a member's company profile is, from what the Add company form saves. Optional identifiers (CIN, GSTIN) and the show / hide choice are not counted.
export interface ProfileItem {
  label: string;
  done: boolean;
  bySwitch?: boolean; // turned on with the switch on My Company, not on the Add company form
}

export function profileStatus(
  company: { companyType: string | null; city: string | null; trades: string[]; website: string | null; about: string | null; listed: boolean },
  contact: { contactName: string | null; designation: string | null } | null,
  inDirectory: boolean,
): { items: ProfileItem[]; percent: number } {
  const items: ProfileItem[] = [
    { label: "Company type", done: Boolean(company.companyType) },
    { label: "Location", done: Boolean(company.city) },
    { label: "Contact person", done: Boolean(contact?.contactName && contact.designation) },
    { label: "Trades", done: company.trades.length > 0 },
    { label: "Website", done: Boolean(company.website) },
    { label: "About your company", done: Boolean(company.about) },
    // a member who chose not to be listed is not marked down for it
    ...(company.listed ? [{ label: "Listed in Find Contractors", done: inDirectory, bySwitch: true }] : []),
  ];
  return { items, percent: Math.round((items.filter((i) => i.done).length / items.length) * 100) };
}
