import type { DemoExample } from "./types";

export const demoExamples: DemoExample[] = [
  {
    id: "hi-mum-new-number",
    title: "Hi Mum New Number",
    category: "Impersonation",
    description:
      'A "new number" message from someone pretending to be your child, ending in a request for money.',
  },
  {
    id: "fake-dhl-customs-link-sms",
    title: "Fake DHL Customs Link SMS",
    category: "Delivery scam",
    description:
      "A text says your parcel is held at customs and asks you to pay a small fee through a link.",
  },
  {
    id: "remote-internship-equipment-fee",
    title: "Remote Internship Equipment Fee",
    category: "Fake job",
    description:
      "A remote internship asks you to pay for equipment before your first day.",
  },
  {
    id: "upi-collect-request-trap",
    title: "UPI Collect Request Trap",
    category: "Payment fraud",
    description:
      "A UPI collect request looks like a refund but actually pulls money from your account.",
  },
  {
    id: "paypal-business-upgrade-scam",
    title: "PayPal Business Upgrade Scam",
    category: "Phishing",
    description:
      "An email says your PayPal account needs a business upgrade and points to a lookalike login page.",
  },
  {
    id: "telegram-guaranteed-crypto-return",
    title: "Telegram Guaranteed Crypto Return",
    category: "Investment",
    description:
      "A Telegram group promises guaranteed crypto returns and pushes you to deposit quickly.",
  },
  {
    id: "video-call-scam",
    title: "Fake Police / Digital Arrest Video Call",
    category: "Video call scam",
    description:
      "Fake CBI or police officers keep you on a WhatsApp video call and demand money to clear an urgent legal threat.",
  },
  {
    id: "refund-qr-scam",
    title: "Scan to Receive Your Refund",
    category: "QR payment trap",
    description:
      "A seller sends a UPI QR code claiming you will receive a refund, but scanning it debits money from your account.",
  },
  // Safe control example: it should score low because there is no payment
  // request, no link and no urgency.
  {
    id: "genuine-bank-alert",
    title: "Genuine Bank Alert",
    category: "Safe",
    description:
      "A real bank alert about a card payment, with no links and no request to move money.",
  },
];
