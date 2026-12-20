// The one product sold here. Price and currency are fixed SERVER-SIDE: the browser
// never sends an amount, so a buyer can't change what they pay.
export const PRODUCT = {
  sku: "TW-BLUEPRINT",
  name: "TokenWise Blueprint",
  description: "Max for Live arrangement builder for Ableton Live 11 & 12",
  price: "15.00",
  currency: "USD",
  brand: "TokenWise",                 // shown to the buyer in PayPal
  file: "TokenWise_Blueprint.zip",    // object key in the private R2 bucket
  downloadName: "TokenWise_Blueprint.zip",
  linkHours: 72                       // how long a download link works after payment
};
