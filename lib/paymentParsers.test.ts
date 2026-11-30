import test from "node:test";
import assert from "node:assert/strict";
import { computeEmvCrc16, parseQrPayload } from "./paymentParsers";

test("parses UPI payment QR with fake payee", () => {
  const parsed = parseQrPayload(
    "upi://pay?pa=refund-desk@fakebank&pn=Refund%20Desk&am=4999&cu=INR&tn=Refund",
  );
  assert.equal(parsed.kind, "upi");
  assert.equal(parsed.isPaymentRequest, true);
  assert.equal(parsed.fields.pa, "refund-desk@fakebank");
  assert.equal(parsed.fields.pn, "Refund Desk");
  assert.equal(parsed.fields.am, "4999");
  assert.equal(parsed.fields.cu, "INR");
  assert.equal(parsed.fields.tn, "Refund");
  assert.equal(parsed.warnings.length, 0);
});

test("parses UPI mandate QR with recurring debit warning", () => {
  const parsed = parseQrPayload(
    "upi://mandate?pa=refund-desk@fakebank&pn=AutoPay&am=999&cu=INR",
  );
  assert.equal(parsed.kind, "upi_mandate");
  assert.equal(parsed.isPaymentRequest, true);
  assert.ok(parsed.warnings.includes("This sets up a recurring debit."));
});

test("parses EMVCo merchant QR and verifies valid and broken CRC-16/CCITT-FALSE", () => {
  const body =
    "000201" +
    "52045411" +
    "5303356" +
    "5406150.00" +
    "5802IN" +
    "5911Fake Market" +
    "6006Mumbai" +
    "62070503ABC" +
    "6304";
  const validCrc = computeEmvCrc16(body);
  const validPayload = `${body}${validCrc}`;

  const validParsed = parseQrPayload(validPayload);
  assert.equal(validParsed.kind, "emv_merchant");
  assert.equal(validParsed.isPaymentRequest, true);
  assert.equal(validParsed.fields.merchant_name, "Fake Market");
  assert.equal(validParsed.fields.city, "Mumbai");
  assert.equal(validParsed.fields.country, "IN");
  assert.equal(validParsed.fields.currency, "356");
  assert.equal(validParsed.fields.amount, "150.00");
  assert.equal(validParsed.fields.category, "5411");
  assert.equal(validParsed.fields.additional_data, "0503ABC");
  assert.equal(validParsed.warnings.length, 0);

  // Break the CRC by flipping the last hex digit
  const badCrc = validCrc.endsWith("0") ? `${validCrc.slice(0, 3)}1` : `${validCrc.slice(0, 3)}0`;
  const brokenParsed = parseQrPayload(`${body}${badCrc}`);
  assert.equal(brokenParsed.kind, "emv_merchant");
  assert.ok(brokenParsed.warnings.some((w) => /checksum mismatch/i.test(w)));
});

test("flags bit.ly shortened URL", () => {
  const parsed = parseQrPayload("https://bit.ly/3fakeLink");
  assert.equal(parsed.kind, "url");
  assert.equal(parsed.isPaymentRequest, false);
  assert.ok(parsed.warnings.some((w) => /Shortened URL/i.test(w)));
});

test("flags punycode URL", () => {
  const parsed = parseQrPayload("https://xn--pple-43d.com/verify");
  assert.equal(parsed.kind, "url");
  assert.equal(parsed.isPaymentRequest, false);
  assert.ok(parsed.warnings.some((w) => /Punycode/i.test(w)));
});

test("parses crypto URI with irreversibility warning", () => {
  const parsed = parseQrPayload("bitcoin:1FakeAddressForTestingOnly12345?amount=0.05");
  assert.equal(parsed.kind, "crypto");
  assert.equal(parsed.isPaymentRequest, true);
  assert.equal(parsed.fields.address, "1FakeAddressForTestingOnly12345");
  assert.equal(parsed.fields.amount, "0.05");
  assert.ok(parsed.warnings.includes("Crypto payments cannot be reversed."));
});

test("handles garbage and oversized strings safely", () => {
  const garbage = parseQrPayload("not a valid qr payload at all");
  assert.equal(garbage.kind, "other");
  assert.equal(garbage.isPaymentRequest, false);

  const oversized = parseQrPayload("A".repeat(5000));
  assert.equal(oversized.kind, "other");
  assert.equal(oversized.raw.length, 2048);
});
