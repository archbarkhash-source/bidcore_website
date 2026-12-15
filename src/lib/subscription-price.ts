// The yearly subscription price, in ONE place. No server-only imports: the request form (a browser component) shows it and the server (api/software-requests/order) charges it.
export const YEARLY_PAISE = 899_900; // INR 8,999.00 per year. Shown and charged as one plain price: nothing is added and GST is not mentioned (the company is not GST-registered yet).

export const RAZORPAY_BUTTON_ID = "pl_UCAhRnSFdL3dSz"; // the "Buy Licence" payment button in the Razorpay dashboard (a public id, no secret)

export interface Price {
  totalPaise: number;
}

export function yearlyPrice(years = 1): Price {
  return { totalPaise: YEARLY_PAISE * years };
}

/** "9,438.82" style, Indian digit grouping, no symbol. */
export const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
