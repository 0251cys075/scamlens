import type { RegionCode } from "./types";

export interface RegionContact {
  label: string;
  phone?: string;
  url?: string;
  urlLabel?: string;
}

export interface Region {
  code: RegionCode;
  name: string;
  contacts: RegionContact[];
  steps: string[];
}

export const REGIONS: Record<RegionCode, Region> = {
  // Last verified: 2026-11-30
  global: {
    code: "global",
    name: "Global",
    contacts: [{ label: "Find your bank's fraud number" }],
    steps: [
      "Open your bank's official app or look at the back of your card to find its fraud number.",
      "Call that number and tell the bank what happened. Ask them to stop any payment you made.",
      "Keep the message, the sender's details and any payment reference for your report.",
    ],
  },

  // Last verified: 2026-11-30
  india: {
    code: "india",
    name: "India",
    contacts: [
      { label: "National cyber fraud helpline", phone: "1930" },
      {
        label: "Cyber Crime portal",
        url: "https://cybercrime.gov.in",
        urlLabel: "cybercrime.gov.in",
      },
    ],
    steps: [
      "Call 1930 and report the message as soon as you can.",
      "File a complaint on cybercrime.gov.in with screenshots and any payment details.",
      "Tell your bank and ask them to freeze or reverse the transfer.",
    ],
  },

  // Last verified: 2026-11-30
  us: {
    code: "us",
    name: "United States",
    contacts: [
      {
        label: "FTC fraud reporting",
        url: "https://reportfraud.ftc.gov",
        urlLabel: "ReportFraud.ftc.gov",
      },
      {
        label: "FBI Internet Crime Complaint Center",
        url: "https://www.ic3.gov",
        urlLabel: "ic3.gov",
      },
    ],
    steps: [
      "Report the message at ReportFraud.ftc.gov.",
      "File a complaint at ic3.gov if you lost money.",
      "Call your bank using the number on your card and ask them to stop the payment.",
    ],
  },

  // Last verified: 2026-11-30
  uk: {
    code: "uk",
    name: "United Kingdom",
    contacts: [
      { label: "Bank scam helpline", phone: "159" },
      {
        label: "Action Fraud",
        url: "https://www.actionfraud.police.uk",
        urlLabel: "Action Fraud",
      },
    ],
    steps: [
      "Call 159 to reach your bank's scam-prevention team.",
      "Report the message to Action Fraud online or by phone.",
      "Tell your bank and keep any reference numbers they give you.",
    ],
  },
};
