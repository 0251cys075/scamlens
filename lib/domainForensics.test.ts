import test from "node:test";
import assert from "node:assert/strict";
import {
  clearDomainForensicsCache,
  getRegistrableRootDomain,
  inspectDomains,
  isBlockedHostname,
} from "./domainForensics";

test("valid old domain returns ageDays and registrar from RDAP", async () => {
  clearDomainForensicsCache();
  const nowMs = Date.parse("2026-11-30T00:00:00Z");
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        events: [{ eventAction: "registration", eventDate: "1997-09-15T04:00:00Z" }],
        entities: [
          {
            roles: ["registrar"],
            vcardArray: ["vcard", [["fn", {}, "text", "MarkMonitor Inc."]]],
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/rdap+json" } },
    )) as unknown as typeof fetch;

  const res = await inspectDomains(["https://www.google.com/search?q=test"], {
    fetchImpl: mockFetch,
    nowMs,
  });

  assert.equal(res.length, 1);
  assert.equal(res[0].status, "ok");
  assert.equal(res[0].rootDomain, "google.com");
  assert.equal(res[0].registrar, "MarkMonitor Inc.");
  assert.ok((res[0].ageDays ?? 0) > 10000);
  assert.equal(res[0].isPunycode, false);
  assert.equal(res[0].isLookalike, false);
});

test("newly registered domain (< 30 days) and lookalike brand detection", async () => {
  clearDomainForensicsCache();
  const nowMs = Date.parse("2026-11-30T00:00:00Z");
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        events: [{ eventAction: "registration", eventDate: "2026-11-27T00:00:00Z" }],
      }),
      { status: 200 },
    )) as unknown as typeof fetch;

  const res = await inspectDomains(["https://dhl-customs-track-in.com/pay"], {
    fetchImpl: mockFetch,
    nowMs,
  });

  assert.equal(res.length, 1);
  assert.equal(res[0].status, "ok");
  assert.equal(res[0].ageDays, 3);
  assert.equal(res[0].isLookalike, true);
  assert.equal(res[0].matchedBrand, "dhl");
});

test("punycode xn-- domain is flagged as isPunycode", async () => {
  clearDomainForensicsCache();
  const mockFetch = (async () => new Response(null, { status: 404 })) as unknown as typeof fetch;

  const res = await inspectDomains(["https://xn--pple-43d.com/login"], {
    fetchImpl: mockFetch,
  });

  assert.equal(res.length, 1);
  assert.equal(res[0].isPunycode, true);
  assert.equal(res[0].status, "unavailable");
  assert.equal(res[0].note, "Registry age couldn't be checked");
});

test("private IPs and localhost are rejected without calling RDAP", async () => {
  clearDomainForensicsCache();
  let fetchCalled = false;
  const mockFetch = (async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  }) as unknown as typeof fetch;

  assert.equal(isBlockedHostname("127.0.0.1"), true);
  assert.equal(isBlockedHostname("192.168.1.1"), true);
  assert.equal(isBlockedHostname("localhost"), true);

  const res = await inspectDomains(
    ["http://127.0.0.1:8080/admin", "http://192.168.1.1/login", "http://localhost/test"],
    { fetchImpl: mockFetch },
  );

  assert.equal(fetchCalled, false);
  assert.equal(res.length, 0);
});

test("RDAP timeout fails soft with unavailable status", async () => {
  clearDomainForensicsCache();
  const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("Aborted", "AbortError"));
      });
      // Immediately simulate abort/network failure
      reject(new Error("Network timeout"));
    });
  }) as unknown as typeof fetch;

  const res = await inspectDomains(["https://example.co.in/path"], {
    fetchImpl: mockFetch,
  });

  assert.equal(getRegistrableRootDomain("sub.example.co.in"), "example.co.in");
  assert.equal(res.length, 1);
  assert.equal(res[0].status, "unavailable");
  assert.equal(res[0].note, "Registry age couldn't be checked");
});
