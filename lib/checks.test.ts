import test from "node:test";
import assert from "node:assert/strict";
import { evaluateQrChecks } from "./checks";
import { computeEmvCrc16, parseQrPayload } from "./paymentParsers";
import { recomputeQrIntent, scoreAnalysis } from "./scoring";

test("evaluateQrChecks returns all 4 rows when a QR exists", () => {
  const items = [
    parseQrPayload(
      "upi://pay?pa=refund-desk@fakebank&pn=Refund%20Desk&am=4999&cu=INR&tn=Refund",
    ),
  ];
  const rows = evaluateQrChecks({ qrItems: items, intent: "unsure" });
  assert.equal(rows.length, 4);
  assert.deepEqual(
    rows.map((r) => r.name),
    [
      "QR code checks",
      "QR destination",
      "QR merchant mismatch",
      "QR payment direction",
    ],
  );
  // Default "unsure" adds 0 points
  assert.equal(
    rows.reduce((sum, r) => sum + r.points, 0),
    0,
  );
});

test("evaluateQrChecks scores mandate (+30), bad checksum (+15), risky URL (+25), mismatch (+20), and direction (+35)", () => {
  const mandate = parseQrPayload(
    "upi://mandate?pa=refund-desk@fakebank&pn=UnknownVendor&am=999&cu=INR",
  );
  const rowsMandate = evaluateQrChecks({
    qrItems: [mandate],
    intent: "receive",
    claimedBrand: "TrustedBank",
  });
  assert.equal(rowsMandate.find((r) => r.name === "QR code checks")?.points, 30);
  assert.equal(rowsMandate.find((r) => r.name === "QR merchant mismatch")?.points, 20);
  assert.equal(rowsMandate.find((r) => r.name === "QR payment direction")?.points, 35);

  const body = "0002015911Fake Market6304";
  const badCrc = computeEmvCrc16(body) === "0000" ? "0001" : "0000";
  const badEmv = parseQrPayload(`${body}${badCrc}`);
  const rowsEmv = evaluateQrChecks({ qrItems: [badEmv], intent: "unsure" });
  assert.equal(rowsEmv.find((r) => r.name === "QR code checks")?.points, 15);

  const shortUrl = parseQrPayload("https://bit.ly/3fakeLink");
  const rowsUrl = evaluateQrChecks({ qrItems: [shortUrl], intent: "unsure" });
  assert.equal(rowsUrl.find((r) => r.name === "QR destination")?.points, 25);
});

test("scoreAnalysis caps total score at 100 and recomputeQrIntent updates score", () => {
  const baseResult = scoreAnalysis({
    image_type: "qr_code",
    scam_kind: "payment_fraud",
    qrPayloads: [
      "upi://pay?pa=refund-desk@fakebank&pn=Refund%20Desk&am=4999&cu=INR&tn=Refund",
    ],
    entities: {
      payment_requested: false,
      payment_handles: ["refund-desk@fakebank"],
    },
    tactics: [],
  });

  assert.equal(baseResult.isQrOnly, true);
  assert.equal(baseResult.qr?.intent, "unsure");
  assert.equal(baseResult.headline, "This is a payment QR code");

  const receiveResult = recomputeQrIntent(baseResult, "receive");
  assert.equal(receiveResult.qr?.intent, "receive");
  assert.ok(receiveResult.riskScore <= 100);
  assert.ok(receiveResult.riskScore >= 35);
  assert.equal(
    receiveResult.checks.find((c) => c.name === "QR payment direction")?.points,
    35,
  );

  const payResult = recomputeQrIntent(receiveResult, "pay");
  assert.equal(payResult.qr?.intent, "pay");
  assert.equal(
    payResult.checks.find((c) => c.name === "QR payment direction")?.points,
    0,
  );
});
