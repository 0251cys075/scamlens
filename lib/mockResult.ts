import type { AnalysisResult } from "./types";

export const mockResults: Record<string, AnalysisResult> = {
  "hi-mum-new-number": {
    isScamRelated: true,
    confidence: 0.94,
    scamKind: "impersonation",
    killChainStage: "5_payment",
    riskScore: 80,
    riskLabel: "Likely Scam",
    headline: "Do not send any money.",
    summary:
      "This message uses a classic 'new number' family impersonation script, combining urgent payment pressure with instructions not to call your saved contact.",
    tactics: [
      {
        type: "New number story",
        quote:
          "Hi Mum, it's me. I've dropped my phone and this is my new number.",
        reason:
          "A fresh number stops you from checking the sender against a contact you already trust.",
      },
      {
        type: "Money request",
        quote:
          "Can you send £850 to my friend's account today? I'll pay you back tomorrow.",
        reason:
          "The conversation moves from a family story to a payment, which is the goal of the scam.",
      },
      {
        type: "Urgency",
        quote: "I need it before 5pm or the payment won't go through.",
        reason:
          "A short deadline makes you act before you have time to verify the story.",
      },
      {
        type: "Blocking verification",
        quote: "Don't call the old number, it's off.",
        reason:
          "Stopping a phone call means you cannot hear your child's real voice.",
      },
      {
        type: "Isolation",
        quote: "Please don't tell Dad yet, I'll explain later.",
        reason:
          "Asking for secrecy keeps other people from spotting the warning signs.",
      },
    ],
    checks: [
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Asks for £850 to be sent to a friend's account today.",
        points: 30,
      },
      {
        name: "New payment details",
        source: "rule",
        result: "fail",
        evidence: "Says new account details will follow for the transfer.",
        points: 25,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Says the payment must go through before 5pm.",
        points: 10,
      },
      {
        name: "Avoids calling",
        source: "ai",
        result: "fail",
        evidence: "Tells you not to call the old number because it is off.",
        points: 15,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "pass",
        evidence: "No links in the message.",
        points: 0,
      },
      {
        name: "Lookalike website",
        source: "rule",
        result: "pass",
        evidence: "No website address in the message.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "If you reply, the sender will probably say the first transfer failed and send new account details. They may also ask you to keep the request quiet so nobody else can check it.",
    nextMessagePreview:
      "The transfer didn't go through. Can you try the new account details I just sent? I'll pay you back tomorrow, I promise.",
    verificationQuestion:
      "Before sending money, call your child on the number you already have saved and ask them to confirm the new number.",
    imageUrl: "",
  },

  "fake-dhl-customs-link-sms": {
    isScamRelated: true,
    confidence: 0.96,
    scamKind: "delivery_scam",
    killChainStage: "3_urgency",
    riskScore: 85,
    riskLabel: "Likely Scam",
    headline: "Do not click the customs link.",
    summary:
      "This SMS impersonates DHL and uses a short deadline to push you toward a lookalike payment site.",
    extractedUrls: ["https://dhl-customs-track-in.com/pay"],
    domainForensics: [
      {
        domain: "dhl-customs-track-in.com",
        rootDomain: "dhl-customs-track-in.com",
        status: "ok",
        ageDays: 3,
        isPunycode: false,
        isLookalike: true,
        matchedBrand: "dhl",
      },
    ],
    tactics: [
      {
        type: "Fake delivery notice",
        quote:
          "DHL: Your parcel GB-49201 is held at customs due to unpaid import duty.",
        reason:
          "Uses a real courier name to make a surprise fee feel routine and official.",
      },
      {
        type: "Lookalike link",
        quote: "Pay the £2.99 release fee now at dhl-customs-track-in.com/pay",
        reason:
          "The web address is not an official DHL domain and is designed to steal card details.",
      },
      {
        type: "Urgency",
        quote:
          "Failure to settle within 12 hours will result in your parcel being returned.",
        reason:
          "A tight countdown pressures you into clicking before checking your actual orders.",
      },
    ],
    checks: [
      {
        name: "Domain age",
        source: "rule",
        result: "fail",
        evidence: "Domain registered 3 days ago (dhl-customs-track-in.com)",
        points: 30,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "fail",
        evidence: "Links to dhl-customs-track-in.com instead of an official DHL domain.",
        points: 25,
      },
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Asks for a £2.99 customs release fee.",
        points: 20,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Threatens to return the parcel within 12 hours.",
        points: 10,
      },
    ],
    nextStepPrediction:
      "Opening the link will take you to a fake DHL checkout page that captures your card number, expiry, and CVV, followed by a fake bank OTP prompt.",
    nextMessagePreview:
      "Final reminder: Your parcel will be returned to sender at midnight unless the £2.99 customs fee is paid via the link.",
    imageUrl: "",
  },

  "remote-internship-equipment-fee": {
    isScamRelated: true,
    confidence: 0.91,
    scamKind: "fake_job",
    killChainStage: "5_payment",
    riskScore: 75,
    riskLabel: "Likely Scam",
    headline: "Do not pay for job equipment.",
    summary:
      "This remote internship offer asks for an upfront vendor deposit, which is a hallmark of fake job scams.",
    tactics: [
      {
        type: "Instant job offer",
        quote:
          "Congratulations! After reviewing your profile, you are selected for our remote Data Analyst internship ($35/hr).",
        reason:
          "Offering high pay with little or no interview is a classic hook in employment scams.",
      },
      {
        type: "Upfront equipment fee",
        quote:
          "Before onboarding, please send a $250 refundable deposit to our vendor for your company MacBook.",
        reason:
          "Legitimate employers never ask interns or new hires to pay out of pocket for work equipment.",
      },
      {
        type: "Urgency",
        quote:
          "Complete the vendor transfer today so we can ship your kit before Monday's orientation.",
        reason:
          "Pushes you to pay immediately before you can research the company or ask a career advisor.",
      },
    ],
    checks: [
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Asks for a $250 upfront equipment deposit.",
        points: 30,
      },
      {
        name: "Upfront job fee",
        source: "ai",
        result: "fail",
        evidence: "Requires payment to a third-party vendor before starting work.",
        points: 25,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Pressures you to pay today to meet Monday orientation.",
        points: 20,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "pass",
        evidence: "No external phishing link detected in the message.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "After you pay the deposit, the recruiter will invent extra shipping, software license, or insurance fees, or disappear completely.",
    nextMessagePreview:
      "Thanks for confirming! Our vendor also needs a $95 security software activation fee before dispatching the laptop—this will be added to your first paycheck.",
    imageUrl: "",
  },

  "upi-collect-request-trap": {
    isScamRelated: true,
    confidence: 0.97,
    scamKind: "payment_fraud",
    killChainStage: "5_payment",
    riskScore: 90,
    riskLabel: "Likely Scam",
    headline: "Do not enter your UPI PIN.",
    summary:
      "This is a UPI collect request trap disguised as an incoming payment—entering your PIN will debit money from your account.",
    tactics: [
      {
        type: "Reversed payment trick",
        quote:
          "I have sent ₹4,500 for the sofa. Tap 'Pay' on the UPI request and enter your PIN to receive the money.",
        reason:
          "You never enter a UPI PIN to receive money—approving a collect request sends money out of your account.",
      },
      {
        type: "Fake buyer urgency",
        quote:
          "The request expires in 3 minutes, please accept it fast or my bank will hold the funds.",
        reason:
          "A short countdown stops you from reading the UPI app's warning that money will be debited.",
      },
      {
        type: "Authority reassurance",
        quote:
          "It's a verified merchant refund link from my business account, completely safe.",
        reason:
          "False technical jargon is used to make a debit request sound like an incoming credit.",
      },
    ],
    checks: [
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Uses a UPI collect request while claiming to send ₹4,500.",
        points: 35,
      },
      {
        name: "PIN to receive money",
        source: "ai",
        result: "fail",
        evidence: "Instructs you to enter your UPI PIN to receive funds.",
        points: 35,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Claims the request expires in 3 minutes.",
        points: 20,
      },
      {
        name: "Lookalike website",
        source: "rule",
        result: "pass",
        evidence: "No website URL in the message.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "If you approve the collect request with your UPI PIN, ₹4,500 will be debited immediately, and the scammer may send another request claiming it was a 'system error'.",
    nextMessagePreview:
      "Oh, that one timed out—I just sent a fresh ₹4,500 request. Enter your PIN right away so it credits to your account.",
    imageUrl: "",
  },

  "paypal-business-upgrade-scam": {
    isScamRelated: true,
    confidence: 0.88,
    scamKind: "phishing",
    killChainStage: "4_isolation",
    riskScore: 65,
    riskLabel: "Suspicious",
    headline: "Check before you reply.",
    summary:
      "This notice claims you must pay or refund money to unlock a PayPal business upgrade and tells you to avoid official support.",
    tactics: [
      {
        type: "Fake account limit",
        quote:
          "Your PayPal account cannot receive the $400 payment until you upgrade to a Business Account.",
        reason:
          "PayPal never requires a seller to pay or upgrade to receive a standard payment.",
      },
      {
        type: "Advance fee demand",
        quote:
          "Ask the buyer to send an extra $150, then refund $150 back to them to unlock your funds.",
        reason:
          "The 'pending' email is fake; if you send $150, you lose your own money while no real payment exists.",
      },
      {
        type: "Off-platform pressure",
        quote:
          "Reply to this notice directly with the transaction screenshot—do not contact standard support.",
        reason:
          "Keeping you away from official PayPal support prevents you from seeing that no payment was ever made.",
      },
    ],
    checks: [
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Asks you to send or refund $150 to unlock a pending payment.",
        points: 30,
      },
      {
        name: "Spoofed brand notice",
        source: "ai",
        result: "fail",
        evidence: "Claims PayPal requires a paid business upgrade to release funds.",
        points: 20,
      },
      {
        name: "Isolation",
        source: "ai",
        result: "fail",
        evidence: "Tells you not to contact standard PayPal support.",
        points: 15,
      },
      {
        name: "Lookalike website",
        source: "rule",
        result: "pass",
        evidence: "No external login link included in the text.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "If you send the $150 'refund', the scammer will send another fake PayPal email demanding an additional verification fee before disappearing.",
    nextMessagePreview:
      "PayPal Security: Your $150 refund was received, but one final $100 clearance deposit is required to release the $550 total.",
    imageUrl: "",
  },

  "telegram-guaranteed-crypto-return": {
    isScamRelated: true,
    confidence: 0.95,
    scamKind: "investment",
    killChainStage: "1_hook",
    riskScore: 88,
    riskLabel: "Likely Scam",
    headline: "Do not deposit crypto here.",
    summary:
      "This Telegram message promises guaranteed high returns and pressures you to send USDT to a private wallet.",
    tactics: [
      {
        type: "Guaranteed returns",
        quote:
          "VIP Signal Group: Deposit $200 USDT today and receive a guaranteed $1,400 profit in 48 hours.",
        reason:
          "No legitimate investment can guarantee fixed high returns in crypto or any market.",
      },
      {
        type: "Artificial scarcity",
        quote:
          "Only 4 slots left for this week's automated arbitrage pool—message @AdminTradeNow.",
        reason:
          "Fake slot limits create FOMO so you deposit before thinking critically.",
      },
      {
        type: "Direct wallet transfer",
        quote:
          "Send USDT (TRC20) directly to our pool wallet to activate your mining tier.",
        reason:
          "Crypto transfers to an unknown wallet are irreversible and leave you with no recourse.",
      },
    ],
    checks: [
      {
        name: "Guaranteed profit claim",
        source: "ai",
        result: "fail",
        evidence: "Promises a guaranteed 7x return ($1,400 from $200) in 48 hours.",
        points: 35,
      },
      {
        name: "Irreversible crypto transfer",
        source: "rule",
        result: "fail",
        evidence: "Asks for direct USDT (TRC20) deposit to a private wallet.",
        points: 33,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Claims only 4 slots remain in the pool.",
        points: 20,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "pass",
        evidence: "No external web links detected; directs to a Telegram handle.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "After you deposit, they will show a fake dashboard with growing profits, then demand 'withdrawal taxes' or 'liquidity fees' when you try to cash out.",
    nextMessagePreview:
      "Congrats! Your $200 grew to $1,420. To withdraw to your bank, please pay the 15% network gas & tax fee ($213) to the same wallet.",
    imageUrl: "",
  },

  "video-call-scam": {
    isScamRelated: true,
    confidence: 0.97,
    scamKind: "video_call_scam",
    scamType: "Video Call / Digital Arrest Impersonation",
    killChainStage: "5_payment",
    riskScore: 90,
    riskLabel: "Likely Scam",
    headline:
      "Hang up immediately — police and courts never conduct 'digital arrests' over video calls.",
    summary:
      "This 'digital arrest' video call scam impersonates law enforcement (CBI) over WhatsApp, forbids you from hanging up, and coerces an immediate ₹1,50,000 transfer to a fake RBI account.",
    senderHandle: "CBI Cyber Cell (WhatsApp Video)",
    paymentDetails: ["RBI verification account (₹1,50,000)"],
    tactics: [
      {
        type: "Authority impersonation",
        quote:
          "CBI Cyber Cell — Stay on this WhatsApp video call. Your Aadhaar parcel has illegal items. Transfer ₹1,50,000 to RBI verification account immediately or local police will arrest you.",
        reason:
          "Scammers wear fake uniforms and claim to represent the CBI, police, or customs to terrify victims into obeying without questioning.",
      },
      {
        type: "Isolation & coercion",
        quote: "Stay on this WhatsApp video call... or local police will arrest you.",
        reason:
          "Keeping you locked on a live video call ('digital arrest') prevents you from calling family members or verifying with real local police.",
      },
      {
        type: "Money request",
        quote: "Transfer ₹1,50,000 to RBI verification account immediately",
        reason:
          "No law enforcement agency or central bank ever collects bail, clearance, or 'verification' deposits over WhatsApp.",
      },
    ],
    checks: [
      {
        name: "Authority impersonation",
        source: "rule",
        result: "fail",
        evidence:
          "Impersonates CBI Cyber Cell and threatens immediate arrest over an Aadhaar parcel claim.",
        points: 30,
      },
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Demands an immediate ₹1,50,000 transfer to a fake 'RBI verification account'.",
        points: 30,
      },
      {
        name: "Isolation & coercion",
        source: "rule",
        result: "fail",
        evidence: "Orders you to stay continuously on the WhatsApp video call under threat of arrest.",
        points: 20,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "fail",
        evidence: "Demands immediate transfer or local police will arrest you.",
        points: 10,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "pass",
        evidence: "No web link included; intimidation happens live on video call.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "While keeping you on camera, they will send bank or UPI details disguised as an 'RBI verification account' and demand more transfers until your accounts are drained.",
    nextMessagePreview:
      "Inspector Sharma is connecting your Aadhaar case to the Magistrate. Do not disconnect or tell anyone at home—send the ₹1,50,000 refundable clearance deposit now.",
    verificationQuestion:
      "If a real agency had a warrant, would they ever ask you to stay on a WhatsApp video call and transfer money to an 'RBI verification account'?",
    imageUrl: "",
  },

  "refund-qr-scam": {
    isScamRelated: true,
    confidence: 0.96,
    scamKind: "payment_fraud",
    scamType: "QR Code Refund Trap",
    killChainStage: "5_payment",
    riskScore: 90,
    riskLabel: "Likely Scam",
    headline: "Do not scan this QR code or enter your UPI PIN.",
    summary:
      "The message promises a ₹4,999 refund, but the attached UPI QR code is an outgoing payment request to refund-desk@fakebank.",
    senderHandle: "refund-desk@fakebank",
    paymentDetails: ["refund-desk@fakebank"],
    qr: {
      items: [
        {
          raw: "upi://pay?pa=refund-desk@fakebank&pn=Refund%20Desk&am=4999&cu=INR&tn=Refund",
          kind: "upi",
          fields: {
            pa: "refund-desk@fakebank",
            pn: "Refund Desk",
            am: "4999",
            cu: "INR",
            tn: "Refund",
          },
          warnings: [],
          isPaymentRequest: true,
        },
      ],
      intent: "receive",
    },
    tactics: [
      {
        type: "Reversed payment trick",
        quote:
          "Your ₹4,999 refund is ready! Scan this UPI QR code and enter your PIN to receive the amount directly.",
        reason:
          "Scanning a UPI payment QR and entering your PIN always sends money out of your account—you never scan a QR code to receive a refund.",
      },
      {
        type: "Urgency",
        quote:
          "Complete the scan within 10 minutes before the refund link expires.",
        reason:
          "A short deadline rushes you past the UPI app's debit confirmation screen.",
      },
    ],
    checks: [
      {
        name: "QR payment direction",
        source: "rule",
        result: "fail",
        evidence:
          "This is a payment-request QR that sends money out, even though you expect to receive money, a refund, or a prize.",
        points: 35,
      },
      {
        name: "Money request",
        source: "rule",
        result: "fail",
        evidence: "Uses a UPI payment QR while claiming to issue a ₹4,999 refund.",
        points: 30,
      },
      {
        name: "New payment details",
        source: "rule",
        result: "fail",
        evidence: "Includes payment/account details: refund-desk@fakebank",
        points: 25,
      },
      {
        name: "QR code checks",
        source: "rule",
        result: "pass",
        evidence: "QR structure and checksum checks passed.",
        points: 0,
      },
      {
        name: "QR destination",
        source: "rule",
        result: "pass",
        evidence: "No suspicious QR link destination detected.",
        points: 0,
      },
      {
        name: "QR merchant mismatch",
        source: "rule",
        result: "pass",
        evidence: "No mismatch between QR payee and claimed brand/sender.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "If you scan the QR and enter your UPI PIN, ₹4,999 will be debited from your account, and the scammer may send another QR claiming the first 'failed'.",
    nextMessagePreview:
      "The ₹4,999 refund test failed—scan this new QR code and enter your PIN so the refund settles immediately.",
    imageUrl: "",
  },

  "genuine-bank-alert": {
    isScamRelated: false,
    confidence: 0.95,
    scamKind: "other",
    killChainStage: "1_hook",
    riskScore: 0,
    riskLabel: "Safe",
    headline: "This message looks safe.",
    summary:
      "This appears to be a genuine bank notification with no payment request, no links, and no pressure to act.",
    tactics: [],
    checks: [
      {
        name: "Money request",
        source: "rule",
        result: "pass",
        evidence: "Does not ask you to send money or move funds.",
        points: 0,
      },
      {
        name: "Suspicious links",
        source: "rule",
        result: "pass",
        evidence: "Contains no clickable links or unknown domains.",
        points: 0,
      },
      {
        name: "Urgency",
        source: "ai",
        result: "pass",
        evidence: "No pressure, countdown, or threat to close your account.",
        points: 0,
      },
      {
        name: "Sensitive info request",
        source: "ai",
        result: "pass",
        evidence: "Does not ask for your PIN, OTP, or full card details.",
        points: 0,
      },
    ],
    nextStepPrediction:
      "No follow-up action is expected. This looks like a standard transaction notification from your bank.",
    nextMessagePreview:
      "No further message is needed — your bank will not ask you to reply with a PIN or transfer money to confirm a normal alert.",
    imageUrl: "",
  },
};

export function getExampleResult(id: string): AnalysisResult | null {
  return mockResults[id] ?? null;
}
