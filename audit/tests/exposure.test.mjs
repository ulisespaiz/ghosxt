// Tests for the exposure check (src/exposure.js) and its two routes in
// src/worker.js. No network: fetch is replaced with a small DNS table.
//
// Run:  node --test "audit/tests/*.test.mjs"

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";

import worker from "../../src/worker.js";
import { cleanDomain, joinTxt, mailHost, namesAbove, readAnswer, readDkim, readDmarc, readMx, readSpf, redirectName } from "../../src/exposure.js";

const SITE = "https://ghosxt.com";
const KEY = `v=DKIM1; k=rsa; p=${"MIGfMA0GCSqGSIb3DQEB".repeat(8)}`;
const TYPE = { CNAME: 5, SOA: 6, MX: 15, TXT: 16 };

const txt = (...records) => ({ state: "ok", records, signed: false });
const spf = (record) => readSpf(txt(record));
const dmarc = (record) => readDmarc(txt(record));

// A DNS table: "acme.com MX": ["10 mx.acme.com."]. TXT values are quoted here
// the way the real service does it. A value of "FAIL", "THROW" or "NXDOMAIN"
// plays that answer. A name that is not listed has no records.
let table;
let asked;
let logged;
const realFetch = globalThis.fetch;
const realConsole = { ...console };

beforeEach(() => {
  table = {};
  asked = [];
  logged = [];
  globalThis.fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const name = url.searchParams.get("name");
    const type = url.searchParams.get("type");
    const entry = table[`${name} ${type}`];
    if (entry === "THROW") throw new Error(`timed out asking about ${name}`);
    if (entry === "FAIL") return Response.json({ Status: 2, AD: false });
    if (entry === "NXDOMAIN") return Response.json({ Status: 3, AD: false });
    if (entry === "HTTP500") return new Response("no", { status: 500 });
    const Answer = (entry || []).map((data) => (typeof data === "string" ? { name, type: TYPE[type], TTL: 300, data: type === "TXT" ? JSON.stringify(data) : data } : data));
    return Response.json({ Status: 0, AD: Boolean(table.signed), ...(Answer.length ? { Answer } : {}) });
  };
  for (const level of ["log", "info", "warn", "error", "debug"]) console[level] = (...args) => logged.push(args.join(" "));
});

afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(console, realConsole);
});

const post = (body, { origin = SITE, host = SITE, headers = {}, env = {}, method = "POST" } = {}) => worker.fetch(new Request(`${host}/api/exposure/domain`, {
  method,
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7", ...(origin ? { Origin: origin } : {}), ...headers },
  ...(method === "GET" ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
}), { ALLOWED_ORIGINS: "https://ghosxt.com,https://www.ghosxt.com", ...env });

const check = async (records, domain = "acme.com") => {
  table = records;
  const response = await post({ domain });
  assert.equal(response.status, 200);
  const report = await response.json();
  report.row = Object.fromEntries(report.rows.map((row) => [row.id, row]));
  return report;
};

const HEALTHY = {
  "acme.com MX": ["0 acme-com.mail.protection.outlook.com."],
  "acme.com TXT": ["v=spf1 include:spf.protection.outlook.com -all", "google-site-verification=abc"],
  "_dmarc.acme.com TXT": ["v=DMARC1; p=reject; rua=mailto:d@acme.com"],
  "selector1._domainkey.acme.com TXT": [KEY],
};
const without = (...names) => Object.fromEntries(Object.entries(HEALTHY).filter(([name]) => !names.includes(name)));

describe("cleaning the input", () => {
  test("web addresses, email addresses and odd spacing come down to the domain", () => {
    for (const input of ["acme.com", " ACME.com ", "https://www.acme.com/contact", "http://acme.com:8080/a?b=c@d.com#e", "pat@acme.com", "mailto:pat@acme.com", "acme.com.", "www.acme.com", "https://user:pass@acme.com/x", "acme.com?x=1"]) {
      assert.equal(cleanDomain(input), "acme.com", input);
    }
    assert.equal(cleanDomain("mail.acme.co.uk"), "mail.acme.co.uk");
    assert.equal(cleanDomain("xn--bcher-kva.example.com"), "xn--bcher-kva.example.com");
    assert.equal(cleanDomain("www.com"), "www.com");
  });
  test("everything else is refused", () => {
    const long = `${"a".repeat(60)}.`.repeat(5);
    for (const input of ["", " ", "acme", "localhost", "a.local", "x.internal", "x.localhost", "1.2.3.4", "http://192.168.0.1/", "[::1]", "::1", "2001:db8::1", "0x7f.1", "-a.com", "a-.com", "a..com", ".com", "a_b.com", "b\u00fccher.com", "acme.com&type=A", "acme.com\nx.com", "a b.com", "acme.c%6fm", `${"a".repeat(64)}.com`, `${long}com`, "a".repeat(5000), null, undefined, 5, {}, ["acme.com"]]) {
      assert.equal(cleanDomain(input), null, String(input).slice(0, 40));
    }
  });
  test("the names above a subdomain: nearest first, never one label, at most four", () => {
    assert.deepEqual(namesAbove("acme.com"), []);
    assert.deepEqual(namesAbove("a.b.acme.com"), ["b.acme.com", "acme.com"]);
    assert.deepEqual(namesAbove("mail.go.de"), ["go.de"]);
    assert.deepEqual(namesAbove("a.b.c.d.e.acme.com"), ["c.d.e.acme.com", "d.e.acme.com", "e.acme.com", "acme.com"]);
  });
});

describe("reading DNS answers", () => {
  test("split TXT strings are joined with nothing between them", () => {
    assert.equal(joinTxt('"v=spf1 include:a.com" " -all"'), "v=spf1 include:a.com -all");
    assert.equal(joinTxt('"say \\"hi\\" \\\\ \\065"'), 'say "hi" \\ A');
    assert.equal(joinTxt("v=spf1 -all"), "v=spf1 -all");
  });
  test("aliases in the answer are skipped, errors are never read as none", () => {
    const answer = readAnswer({ Status: 0, Answer: [{ type: 5, data: "x.example.net." }, { type: 16, data: '"hello"' }] }, "TXT");
    assert.deepEqual(answer.records, ["hello"]);
    assert.equal(readAnswer({ Status: 0 }, "TXT").state, "ok");
    assert.equal(readAnswer({ Status: 3 }, "TXT").state, "missing");
    for (const body of [{ Status: 2 }, { Status: 5 }, {}, null, "x"]) assert.equal(readAnswer(body, "TXT").state, "failed");
  });
  test("mail servers are sorted, and a null MX is recognised", () => {
    assert.deepEqual(readMx({ state: "ok", records: ["20 B.acme.com.", "5 a.acme.com."] }).hosts, ["a.acme.com", "b.acme.com"]);
    assert.equal(readMx({ state: "ok", records: ["0 ."] }).refuses, true);
    assert.equal(readMx({ state: "ok", records: [] }).refuses, false);
  });
  test("only Microsoft 365 and Google Workspace get a name", () => {
    for (const host of ["acme-com.mail.protection.outlook.com", "acme-com.a-v1.mx.microsoft"]) assert.equal(mailHost(host), "Microsoft 365");
    for (const host of ["aspmx.l.google.com", "alt1.aspmx.l.google.com", "aspmx2.googlemail.com", "smtp.google.com"]) assert.equal(mailHost(host), "Google Workspace");
    // The last one is Gmail itself, not a Workspace customer.
    for (const host of ["mx1.acme.com", "mail.protection.outlook.com.evil.net", "gmail-smtp-in.l.google.com"]) assert.equal(mailHost(host), null);
  });
});

describe("SPF", () => {
  test("endings", () => {
    assert.equal(spf("v=spf1 mx -all").ending, "-all");
    assert.equal(spf("V=SPF1  MX   ~ALL").ending, "~all");
    assert.equal(spf("v=spf1 mx ?all").ending, "?all");
    assert.equal(spf("v=spf1 mx").ending, null);
    assert.equal(spf("v=spf1 redirect=_spf.acme.com").redirect, "_spf.acme.com");
  });
  test("a record that approves everyone", () => {
    for (const record of ["v=spf1 +all", "v=spf1 mx all", "v=spf1 ip4:0.0.0.0/0 -all", "v=spf1 a/0 -all", "v=spf1 mx/0 -all", "v=spf1 a:x.com/0 ~all", "v=spf1 a//0 -all", "v=spf1 mx/24//0 -all", "v=spf1 ip6:::/0 -all", "v=spf1 ip6:2000::/3 -all", "v=spf1 ip4:0.0.0.0/1 ip4:128.0.0.0/1 -all", "v=spf1 ip4:0.0.0.0/2 ip4:64.0.0.0/2 -all"]) {
      assert.equal(spf(record).everyone, true, record);
      assert.equal(spf(record).valid, false, record);
    }
    assert.equal(spf("v=spf1 -all +all").everyone, false);
    for (const record of ["v=spf1 ip4:10.0.0.0/10 -all", "v=spf1 a/24//64 mx/8 -all", "v=spf1 ?a/0 -all", "v=spf1 -ip4:0.0.0.0/0 ip4:0.0.0.0/0 -all"]) assert.equal(spf(record).everyone, false, record);
  });
  test("refusing one address family does not hide the other", () => {
    for (const record of ["v=spf1 -ip6:::/0 ip4:0.0.0.0/0 -all", "v=spf1 -ip6:::/0 a/0 -all", "v=spf1 -ip4:0.0.0.0/0 ip6:::/0 -all"]) assert.equal(spf(record).everyone, true, record);
    for (const record of ["v=spf1 -ip6:::/0 ip4:203.0.113.0/24 -all", "v=spf1 -ip4:0.0.0.0/0 ip6:2001:db8::/32 -all", "v=spf1 -ip4:0.0.0.0/0 ip4:0.0.0.0/2 -all", "v=spf1 -ip6:::/0 ip6:2000::/8 -all"]) {
      assert.deepEqual([spf(record).everyone, spf(record).wide], [false, null], record);
    }
  });
  test("a range far wider than any sender is noticed", () => {
    for (const [terms, text] of [["ip4:0.0.0.0/2 ip4:64.0.0.0/3", "ip4:0.0.0.0/2"], ["ip4:203.0.113.5/4", "ip4:203.0.113.5/4"], ["mx ip4:20.0.0.0/8", "ip4:20.0.0.0/8"], ["a/8", "a/8"], ["mx:x.com/4", "mx:x.com/4"], ["ip6:2001:db8::/16", "ip6:2001:db8::/16"], ["a//12", "a//12"], ["ip4:10.0.0.0/7", "ip4:10.0.0.0/7"]]) {
      const read = spf(`v=spf1 ${terms} -all`);
      assert.deepEqual([read.everyone, read.wide && read.wide.text], [false, text], terms);
    }
    for (const terms of ["ip4:10.0.0.0/8", "ip4:127.0.0.0/8", "ip6:fd00::/8", "ip6:fe80::/10", "ip4:198.51.0.0/16 ip4:203.0.113.0/24 ip4:20.0.0.0/9", "ip6:2001:db8::/32 ip6:2001::/17", "?ip4:20.0.0.0/4"]) assert.equal(spf(`v=spf1 ${terms} -all`).wide, null, terms);
  });
  test("lookups are counted, and nothing after all counts", () => {
    assert.equal(spf("v=spf1 a mx a:x.com/24 ptr exists:%{i}.x.com include:b.com ip4:1.2.3.4 -all include:c.com").lookups, 6);
    assert.equal(spf("v=spf1 include:a.com redirect=b.com").lookups, 2);
    assert.equal(spf("v=spf1 include:a.com -all redirect=b.com").lookups, 1);
  });
  test("a redirect is read once, and only counts when it leads to SPF", () => {
    const to = (...records) => readSpf(txt("v=spf1 redirect=_spf.x.com"), txt(...records));
    assert.deepEqual([to("v=spf1 mx -all").valid, to("v=spf1 mx -all").ending, to("v=spf1 mx -all").lookups], [true, "-all", 2]);
    assert.equal(to("v=spf1 +all").everyone, true);
    assert.deepEqual([to().passedOn, to("v=spf1 -all", "v=spf1 -all").passedOn, to("v=spf1 redirect=b.com").passedOn], ["broken", "broken", "unread"]);
    assert.ok([to(), to("v=spf1 redirect=b.com"), spf("v=spf1 redirect=x.com")].every((read) => !read.valid));
    assert.equal(redirectName(spf("v=spf1 redirect=_spf.x.com.")), "_spf.x.com");
    for (const record of ["v=spf1 redirect=%{d}.x.com", "v=spf1 redirect=x", "v=spf1 -all redirect=x.com"]) assert.equal(redirectName(spf(record)), null, record);
  });
  test("two records or a typo break it, a near miss is not SPF", () => {
    assert.equal(readSpf(txt("v=spf1 -all", "v=spf1 mx -all")).valid, false);
    assert.equal(spf("v=spf1 ip4: 1.2.3.4 -all").unreadable, "ip4:");
    for (const term of ["ip4:999.1.1.1", "ip4:1.2.3.4/99", "ip4:1.2.3", "ip6:zz::1", "ip6:2001:db8::/129", "a/33", "mx//129", "ipv4:1.2.3.4"]) assert.equal(spf(`v=spf1 ${term} -all`).unreadable, term);
    assert.equal(spf("v=spf1 redirect=a.com redirect=b.com").unreadable, "redirect=b.com");
    assert.equal(spf("v=spf1 ip6:2001:db8::/32 a:mail.x.com/24 include:%{d}.x.com -all").unreadable, null);
    assert.equal(readSpf(txt("v=spf10 -all", "spf1 -all")).records.length, 0);
  });
});

describe("DMARC", () => {
  test("policy, pct and reports, in any case and spacing", () => {
    const read = dmarc("v=DMARC1 ;  P = Reject ; pct=50; rua = mailto:a@b.com,mailto:c@d.com");
    assert.deepEqual([read.policy, read.percent, read.reports], ["reject", 50, true]);
    assert.equal(dmarc("v=DMARC1; p=none; pct=abc").percent, 100);
    assert.equal(dmarc("v=DMARC1; p=quarantine; t=y").testing, true);
  });
  test("a bad p or sp counts as none with a report address, and as nothing without", () => {
    for (const [tags, tag] of [["p=block", "p"], ["pct=100", "p"], ["p=reject; sp=rejct", "sp"], ["p=reject; sp=", "sp"]]) {
      const [bare, reported] = [dmarc(`v=DMARC1; ${tags}`), dmarc(`v=DMARC1; ${tags}; rua=mailto:a@b.com`)];
      assert.deepEqual([bare.policy, bare.typo.tag, reported.policy, reported.typo.tag], [null, tag, "none", tag], tags);
    }
  });
  test("a misspelled version is not a record, only an explanation", () => {
    for (const record of ["v=dmarc1; p=reject", " v=DMARC1; p=reject", "v=DMARC1, p=reject"]) {
      const read = dmarc(record);
      assert.deepEqual([read.records.length, read.lookalikes.length], [0, 1], record);
    }
    assert.equal(readDmarc(txt("v=dmarc1; p=none", "v=DMARC1; p=reject")).policy, "reject");
  });
  test("a subdomain uses the organization's record and its subdomain rule", () => {
    const none = txt();
    const via = (...above) => readDmarc(none, above);
    const policy = (record) => via(["acme.com", txt(record)]).policy;
    assert.deepEqual([policy("v=DMARC1; p=reject"), policy("v=DMARC1; p=reject; sp=none")], ["reject", "none"]);
    // The name in between does not count: receivers go to the shortest one.
    assert.equal(via(["b.acme.com", txt("v=DMARC1; p=reject")], ["acme.com", txt("v=DMARC1; p=none")]).from, "acme.com");
    assert.equal(via(["b.acme.com", txt("v=DMARC1; p=reject")], ["acme.com", none]).from, "b.acme.com");
    assert.equal(via(["b.acme.com", txt("v=DMARC1; p=reject; psd=n")], ["acme.com", txt("v=DMARC1; p=none")]).from, "b.acme.com");
    assert.equal(via(["co.uk", txt("v=DMARC1; p=reject; psd=y")]).records.length, 0);
    assert.equal(readDmarc(txt("v=DMARC1; p=none"), [["acme.com", txt("v=DMARC1; p=reject")]]).policy, "none");
    assert.equal(via(["acme.com", { state: "failed", records: [] }]).failed, true);
  });
});

describe("DKIM", () => {
  test("a key counts, a withdrawn key or catch-all text does not", () => {
    const names = (record) => readDkim([["google", txt(record)]]).found.length;
    assert.equal(names(KEY), 1);
    assert.equal(names(`k=rsa; p=${"AB12".repeat(20)}`), 1);
    for (const record of ["v=DKIM1; p=", "v=spf1 -all", "v=DMARC1; p=reject"]) assert.equal(names(record), 0, record);
  });
});

describe("verdicts", () => {
  test("protected: reject with SPF and DKIM", async () => {
    const report = await check(HEALTHY);
    assert.equal(report.verdict, "protected");
    assert.match(report.row.mx.line, /Microsoft 365/);
    assert.deepEqual(report.rows.map((row) => row.status), ["good", "good", "good", "good"]);
  });
  test("protected: quarantine with SPF only says to confirm DKIM", async () => {
    const report = await check({ ...without("selector1._domainkey.acme.com TXT"), "_dmarc.acme.com TXT": ["v=DMARC1; p=quarantine"] });
    assert.equal(report.verdict, "protected");
    assert.equal(report.row.dkim.status, "unknown");
    assert.match(report.row.dkim.line, /does not prove signing is off/);
    assert.match(report.advice, /confirm that DKIM/);
  });
  test("partial: watching, part of the mail, test mode, a typo with a report address", async () => {
    for (const record of ["v=DMARC1; p=none", "v=DMARC1; p=reject; pct=25", "v=DMARC1; p=reject; t=y", "v=DMARC1; rua=mailto:a@b.com", "v=DMARC1; p=reject; sp=rejct; rua=mailto:a@b.com"]) {
      assert.equal((await check({ ...HEALTHY, "_dmarc.acme.com TXT": [record] })).verdict, "partial", record);
    }
  });
  test("partial: strict policy with nothing behind it", async () => {
    assert.equal((await check(without("acme.com TXT", "selector1._domainkey.acme.com TXT"))).verdict, "partial");
    assert.equal((await check(without("acme.com TXT"))).verdict, "protected");
  });
  test("open: no DMARC record, or more than one", async () => {
    assert.equal((await check(without("_dmarc.acme.com TXT"))).verdict, "open");
    const report = await check({ ...HEALTHY, "_dmarc.acme.com TXT": ["v=DMARC1; p=reject", "v=DMARC1; p=none"] });
    assert.equal(report.verdict, "open");
    assert.match(report.summary, /More than one DMARC record/);
  });
  test("open: a DMARC record that does not count, with the typo explained", async () => {
    const wrong = async (record) => check({ ...HEALTHY, "_dmarc.acme.com TXT": [record] });
    const [sp, p, version] = [await wrong("v=DMARC1; p=reject; sp=rejct"), await wrong("v=DMARC1; p=block"), await wrong("v=dmarc1; p=reject")];
    assert.deepEqual([sp.verdict, p.verdict, version.verdict], ["open", "open", "open"]);
    assert.match(sp.row.dmarc.line, /"sp=rejct" is not a valid policy/);
    assert.match(version.row.dmarc.line, /exactly v=DMARC1/);
  });
  test("a stray misspelled record changes nothing next to a good one", async () => {
    const report = await check({ ...HEALTHY, "_dmarc.acme.com TXT": ["v=DMARC1; p=reject", "v=dmarc1; p=none"] });
    assert.equal(report.verdict, "protected");
    assert.match(report.row.dmarc.more.join(" "), /capitals included/);
  });
  test("a misspelled record on a subdomain does not hide the good one above", async () => {
    const report = await check({ "m.acme.com MX": ["1 mx.acme.com."], "m.acme.com TXT": ["v=spf1 mx -all"], "_dmarc.m.acme.com TXT": ["v=dmarc1; p=none"], "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] }, "m.acme.com");
    assert.equal(report.verdict, "protected");
    assert.match(report.row.dmarc.line, /set on acme\.com/);
  });
  test("an SPF redirect is followed before it counts", async () => {
    const via = (records) => check({ ...without("selector1._domainkey.acme.com TXT"), "acme.com TXT": ["v=spf1 redirect=_spf.x.com"], "_spf.x.com TXT": records });
    assert.deepEqual([(await via(["v=spf1 mx -all"])).verdict, (await via(["v=spf1 +all"])).verdict, (await via([])).verdict, (await via("FAIL")).verdict, (await via(["v=spf1 redirect=b.com"])).verdict], ["protected", "open", "partial", "unknown", "unknown"]);
  });
  test("protected says when SPF includes were not opened", async () => {
    assert.match((await check(HEALTHY)).summary, /others that we did not open/);
    assert.doesNotMatch((await check({ ...HEALTHY, "acme.com TXT": ["v=spf1 mx -all"] })).summary, /did not open/);
  });
  test("open: no mail servers, but SPF approves everyone", async () => {
    const report = await check({ "acme.com TXT": ["v=spf1 +all"], "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] });
    assert.equal(report.verdict, "open");
    assert.match(report.advice, /v=spf1 -all/);
  });
  test("refusing one address family gives the same verdict as +all when the other is open", async () => {
    for (const record of ["v=spf1 -ip6:::/0 ip4:0.0.0.0/0 -all", "v=spf1 -ip6:::/0 a/0 -all", "v=spf1 -ip4:0.0.0.0/0 ip6:::/0 -all"]) {
      const report = await check({ ...HEALTHY, "acme.com TXT": [record] });
      assert.deepEqual([report.verdict, report.row.spf.label], ["open", "Open to all"], record);
    }
    const fine = await check({ ...HEALTHY, "acme.com TXT": ["v=spf1 -ip6:::/0 ip4:203.0.113.0/24 -all"] });
    assert.deepEqual([fine.verdict, fine.row.spf.label], ["protected", "Strict"]);
  });
  describe("every server is only said when it is every server", () => {
    const cases = [
      ["approving all", "v=spf1 +all", true],
      ["approving all through a redirect", "v=spf1 redirect=_spf.x.com", true],
      ["both families whole", "v=spf1 ip4:0.0.0.0/0 ip6:::/0 -all", true],
      ["IPv4 whole only", "v=spf1 ip4:0.0.0.0/0 -all", false],
      ["IPv6 whole only", "v=spf1 ip6:::/0 -all", false],
      ["half of IPv4", "v=spf1 ip4:0.0.0.0/1 -all", false],
      ["all, after refusing someone", "v=spf1 -ip4:203.0.113.0/24 +all", false],
      ["whole only next to a domain's own address", "v=spf1 a/0//0 -all", false],
    ];
    for (const [name, record, every] of cases) test(name, async () => {
      const spfRecords = { "acme.com TXT": [record], "_spf.x.com TXT": ["v=spf1 all"] };
      const mail = await check({ ...HEALTHY, ...spfRecords });
      const noMail = await check({ ...without("acme.com MX"), ...spfRecords });
      for (const [where, text] of [["row", mail.row.spf.line], ["with mail", mail.summary], ["without mail", noMail.summary]]) {
        assert.match(text, every ? /every server on the internet/ : /so much of the internet that a stranger can easily/, where);
        assert.doesNotMatch(text, every ? /so much of/ : /every server/, where);
      }
      assert.deepEqual([mail.verdict, noMail.verdict, mail.row.spf.label], ["open", "open", "Open to all"]);
      assert.match(noMail.summary, /no mail servers/);
    });
  });
  test("a range that is too wide caps the verdict and names itself", async () => {
    const say = async (terms, more = {}) => check({ ...HEALTHY, "acme.com TXT": [`v=spf1 ${terms} -all`], ...more });
    for (const [terms, count] of [["ip4:0.0.0.0/2 ip4:64.0.0.0/3", "1.1 billion"], ["ip4:203.0.113.5/4", "268 million"], ["ip4:20.0.0.0/8", "17 million"], ["ip6:2001:db8::/16", "1 in 65,536"]]) {
      const report = await say(terms);
      assert.deepEqual([report.verdict, report.row.spf.label], ["partial", "Too wide"], terms);
      assert.ok(report.row.spf.line.includes(count) && report.row.spf.line.includes(terms.split(" ")[0]), report.row.spf.line);
    }
    for (const terms of ["ip4:10.0.0.0/8", "ip4:198.51.0.0/16 ip4:203.0.113.0/24"]) assert.equal((await say(terms)).row.spf.label, "Strict", terms);
    const viaRedirect = await say("mx", { "acme.com TXT": ["v=spf1 redirect=_spf.x.com"], "_spf.x.com TXT": ["v=spf1 ip4:20.0.0.0/6 -all"] });
    assert.equal(viaRedirect.verdict, "partial");
    // Its own range is read before the redirect, so a dead redirect hides nothing.
    assert.equal((await say("mx", { "acme.com TXT": ["v=spf1 ip4:20.0.0.0/6 redirect=_spf.x.com"], "_spf.x.com TXT": "FAIL" })).row.spf.label, "Too wide");
    const closed = await say("ip4:20.0.0.0/6", { "acme.com MX": ["0 ."] });
    assert.equal(closed.title, "No mail here");
    assert.match(closed.advice, /lock it/);
  });
  describe("protected is never said over an SPF part that was not read, or a reach that is too big", () => {
    const INCLUDES = "The SPF record includes others that we did not open.";
    const OTHER = "We did not read every part of the SPF record.";
    // [SPF record, what the redirect target holds, verdict, caveat]. The domain
    // has a DKIM key and p=reject, so only SPF can hold it back.
    const table = [
      ["mx ip4:203.0.113.0/24 -all", null, "protected", null],
      ["-all", null, "protected", null],
      ["include:x.com -all", null, "protected", INCLUDES],
      ["include:x.com ~all", null, "protected", INCLUDES],
      ["exists:x.com -all", null, "protected", OTHER],
      ["exists:%{i}.x.com -all", null, "protected", OTHER],
      ["ptr -all", null, "protected", OTHER],
      ["ptr:x.com -all", null, "protected", OTHER],
      ["a:x.com -all", null, "protected", OTHER],
      ["mx:x.com/24 -all", null, "protected", OTHER],
      ["a:%{d} -all", null, "protected", OTHER],
      ["include:x.com ptr -all", null, "protected", OTHER],
      ["foo:bar -all", null, "protected", OTHER],
      ["redirect=_spf.x.com", ["v=spf1 mx -all"], "protected", null],
      ["redirect=_spf.x.com", ["v=spf1 include:y.com -all"], "protected", INCLUDES],
      ["redirect=_spf.x.com", ["v=spf1 exists:y.com -all"], "protected", OTHER],
      ["redirect=_spf.x.com", ["v=spf1 redirect=z.com"], "protected", OTHER],
      ["redirect=_spf.x.com", ["v=spf1 mx redirect=_spf.x.com"], "protected", OTHER],
      ["redirect=%{d}.x.com", null, "protected", OTHER],
      ["redirect=_spf.x.com", "FAIL", "unknown", null],
      ["ip4:20.0.0.0/8 redirect=_spf.x.com", "FAIL", "partial", null],
      ["redirect=_spf.x.com", ["v=spf1 ip4:0.0.0.0/2 redirect=z.com"], "partial", null],
      ["redirect=_spf.x.com", ["v=spf1 ip4:0.0.0.0/0 redirect=z.com"], "open", null],
      ["ip4:20.0.0.0/9 redirect=_spf.x.com", ["v=spf1 ip4:20.128.0.0/9 -all"], "partial", null],
      ["-a:gone.x.com/0 ip4:0.0.0.0/0 -all", null, "open", null],
      ["-mx/0 ip4:0.0.0.0/0 -all", null, "open", null],
      ["-a//0 ip6:::/0 -all", null, "open", null],
      ["ip4:20.0.0.0/9 ip4:20.128.0.0/9 -all", null, "partial", null],
      ["ip4:20.0.0.0/9 ip4:20.0.0.0/9 -all", null, "protected", null],
      ["ip4:20.0.0.0/9 ip4:20.0.0.0/10 ip4:20.64.0.0/10 -all", null, "protected", null],
      ["ip6:2600::/17 ip6:2600:8000::/17 -all", null, "partial", null],
      ["ip6:2600::/17 ip6:2600::1/17 -all", null, "protected", null],
      ["ip4:10.0.0.0/9 ip4:10.128.0.0/9 ip4:127.0.0.0/8 -all", null, "protected", null],
      ["foo:bar +all", null, "partial", null],
      ["foo:bar ip4:20.0.0.0/4 -all", null, "partial", null],
      ["redirect=_spf.x.com", ["v=spf1 foo:bar +all"], "partial", null],
      ["redirect=_spf.x.com", ["v=spf1 +all", "v=spf1 -all"], "partial", null],
    ];
    for (const [terms, target, verdict, caveat] of table) test(`${terms}${target ? ` then ${target}` : ""}`, async () => {
      const report = await check({ ...HEALTHY, "acme.com TXT": [`v=spf1 ${terms}`], ...(target ? { "_spf.x.com TXT": target } : {}) });
      assert.equal(report.verdict, verdict);
      if (verdict !== "protected") return;
      assert.equal(report.summary.includes(INCLUDES), caveat === INCLUDES);
      assert.equal(report.summary.includes(OTHER), caveat === OTHER);
      if (caveat) assert.notEqual(report.row.spf.label, "Strict");
    });
  });
  test("all is well is only said when no row reports a fault", async () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `include:s${i}.com`).join(" ");
    const fix = /^Fakes are covered, but fix the SPF record: your own mail can fail because of it\./;
    const cases = [
      [{}, /^Nothing urgent here\./],
      [{ "acme.com TXT": ["v=spf1 mx -all", "v=spf1 a -all"] }, fix],
      [{ "acme.com TXT": [`v=spf1 ${eleven} -all`], "selector1._domainkey.acme.com TXT": [] }, fix],
      [{ "acme.com TXT": ["v=spf1 foo:bar -all"] }, fix],
      [{ "acme.com TXT": ["v=spf1 redirect=_spf.x.com"] }, fix],
      [{ "acme.com TXT": [] }, /^Fakes are covered, but there is no SPF record/],
      [{ "acme.com TXT": ["v=spf1 mx ?all"] }, /^Fakes are covered, but the SPF record has no firm ending/],
      [{ "acme.com TXT": ["v=spf1 mx"] }, /^Fakes are covered, but the SPF record has no firm ending/],
      [{ "_dmarc.acme.com TXT": ["v=DMARC1; p=reject; sp=none"] }, /subdomains get a weaker rule/],
    ];
    for (const [records, advice] of cases) {
      const report = await check({ ...HEALTHY, ...records });
      assert.equal(report.verdict, "protected");
      assert.match(report.advice, advice);
      assert.equal(/^Nothing urgent/.test(report.advice), !report.rows.some(({ status }) => status === "problem" || status === "warning"));
    }
  });
  test("a closed domain is only told there is nothing to do when that is so", async () => {
    const closed = (spfRecords, dmarcRecord = "v=DMARC1; p=reject") => check({ "acme.com MX": ["0 ."], "acme.com TXT": spfRecords, "_dmarc.acme.com TXT": [dmarcRecord] });
    assert.match((await closed(["v=spf1 -all"])).advice, /^Nothing to do here\./);
    for (const spfRecords of [[], ["v=spf1 mx -all"], ["v=spf1 -all", "v=spf1 -all"]]) assert.match((await closed(spfRecords)).advice, /^One thing left: set SPF to exactly v=spf1 -all/);
    assert.match((await closed(["v=spf1 -all"], "v=DMARC1; p=reject; sp=none")).advice, /subdomains get a weaker rule/);
    const noMx = await check({ "acme.com TXT": ["v=spf1 -all"], "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] });
    assert.match(noMx.advice, /^Nothing to do here\./);
    assert.ok(noMx.rows.every(({ status }) => status === "good" || status === "unknown"));
  });
  test("an unused domain is only called locked when all of its SPF was read", async () => {
    const closed = async (spfRecord) => check({ "acme.com MX": ["0 ."], "acme.com TXT": spfRecord, "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] });
    assert.equal((await closed(["v=spf1 -all"])).title, "No mail here, on purpose");
    for (const spfRecord of [["v=spf1 include:x.com -all"], ["v=spf1 foo:bar +all"], "FAIL"]) assert.equal((await closed(spfRecord)).title, "No mail here", String(spfRecord));
  });
  test("ranges that only add up to too much are described as a total", async () => {
    const report = await check({ ...HEALTHY, "acme.com TXT": ["v=spf1 ip4:20.0.0.0/9 ip4:20.128.0.0/9 -all"] });
    assert.match(report.row.spf.line, /add up to about 17 million addresses/);
  });
  test("both halves of both families are every server", async () => {
    const report = await check({ ...HEALTHY, "acme.com TXT": ["v=spf1 ip4:0.0.0.0/1 ip4:128.0.0.0/1 ip6:::/1 ip6:8000::/1 -all"] });
    assert.match(report.summary, /every server on the internet/);
  });
  test("a cut name never ends in four dots", async () => {
    const long = "company-name.with-long-label.example.com";
    for (let extra = 0; extra < 24; extra += 1) {
      const name = `${"a".repeat(extra + 1)}.${long}`;
      const report = await check({ [`m.${name} MX`]: [`1 ${name}.${name}.`], [`m.${name} TXT`]: ["v=spf1 mx -all"], [`_dmarc.${name} TXT`]: ["v=DMARC1; p=reject"] }, `m.${name}`);
      assert.match(report.summary, /comes from .*[a-z0-9]\.\.\.$/);
      assert.doesNotMatch(report.row.mx.line + report.row.dmarc.line, /[.\-]\.\.\./);
    }
  });
  test("never more than 19 DNS questions", async () => {
    await check({ "a.b.c.d.e.f.acme.com MX": ["1 x."], "a.b.c.d.e.f.acme.com TXT": ["v=spf1 redirect=_spf.x.com"], "_spf.x.com TXT": ["v=spf1 redirect=z.com"] }, "a.b.c.d.e.f.acme.com");
    assert.equal(asked.length, 19);
  });
  test("a policy from a name above is named in the summary of every verdict it can reach", async () => {
    const sub = (dmarcRecord, spfRecord = "v=spf1 mx -all") => check({ "mail.acme.com MX": ["1 mx.acme.com."], "mail.acme.com TXT": [spfRecord], "_dmarc.acme.com TXT": dmarcRecord }, "mail.acme.com");
    const reject = ["v=DMARC1; p=reject"];
    for (const [records, spfRecord, verdict] of [
      [reject, undefined, "protected"], [["v=DMARC1; p=quarantine"], undefined, "protected"],
      [["v=DMARC1; p=none"], undefined, "partial"], [["v=DMARC1; p=reject; sp=none"], undefined, "partial"], [["v=DMARC1; p=reject; pct=5"], undefined, "partial"], [["v=DMARC1; p=reject; t=y"], undefined, "partial"],
      [reject, "v=spf1 ip4:20.0.0.0/4 -all", "partial"], [reject, "x", "partial"], [["v=DMARC1; p=x; rua=mailto:a@b.com"], undefined, "partial"],
      [reject, "v=spf1 +all", "open"], [["v=DMARC1; p=x"], undefined, "open"], [[...reject, ...reject], undefined, "open"],
    ]) {
      const report = await sub(records, spfRecord);
      assert.equal(report.verdict, verdict, records.join());
      assert.match(report.summary, /comes from acme\.com\.$/, records.join());
    }
    const locked = await check({ "x.acme.com MX": ["0 ."], "_dmarc.acme.com TXT": reject }, "x.acme.com");
    assert.match(locked.summary, /comes from acme\.com/);
    assert.doesNotMatch((await check(HEALTHY)).summary, /comes from/);
    assert.doesNotMatch((await sub([])).summary, /comes from/);
  });
  test("read the reports is only said when there are reports", async () => {
    for (const tags of ["p=none", "p=reject; pct=25", "p=reject; t=y"]) {
      assert.doesNotMatch((await check({ ...HEALTHY, "_dmarc.acme.com TXT": [`v=DMARC1; ${tags}`] })).advice, /read them|Read the reports/);
      assert.match((await check({ ...HEALTHY, "_dmarc.acme.com TXT": [`v=DMARC1; ${tags}; rua=mailto:a@b.com`] })).advice, /read them|Read the reports/);
    }
  });
  test("open: SPF approves everyone, whatever DMARC says", async () => {
    assert.equal((await check({ ...HEALTHY, "acme.com TXT": ["v=spf1 +all"] })).verdict, "open");
  });
  test("no mail here: plain, and locked on purpose", async () => {
    const plain = await check({ "acme.com TXT": ["hello"] });
    assert.equal(plain.verdict, "nomail");
    assert.match(plain.advice, /lock it/);
    for (const records of [{ "acme.com MX": ["0 ."] }, { "acme.com TXT": ["v=spf1 -all"] }]) {
      const locked = await check({ ...records, "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] });
      assert.equal(locked.title, "No mail here, on purpose");
    }
  });
  test("not found", async () => {
    const report = await check({ "acme.com MX": "NXDOMAIN", "acme.com TXT": "NXDOMAIN" });
    assert.equal(report.verdict, "notfound");
    assert.ok(report.rows.every((row) => row.status === "unknown"));
  });
  test("a subdomain falls back to the name above and says so", async () => {
    const report = await check({ "mail.acme.com MX": ["10 mx.acme.com."], "mail.acme.com TXT": ["v=spf1 mx -all"], "_dmarc.acme.com TXT": ["v=DMARC1; p=reject"] }, "mail.acme.com");
    assert.equal(report.verdict, "protected");
    assert.match(report.row.dmarc.more.join(" "), /read the one on acme\.com, which normally covers it/);
    assert.match(report.row.dmarc.raw[0], /^_dmarc\.acme\.com TXT/);
  });
  test("a weaker rule for subdomains is pointed out", async () => {
    const report = await check({ ...HEALTHY, "_dmarc.acme.com TXT": ["v=DMARC1; p=reject; sp=none"] });
    assert.equal(report.row.dmarc.status, "warning");
  });
  test("DNSSEC and MTA-STS are reported and never move the verdict", async () => {
    const report = await check({ ...without("_dmarc.acme.com TXT"), signed: true, "_mta-sts.acme.com TXT": ["v=STSv1; id=1;"] });
    assert.equal(report.verdict, "open");
    assert.match(report.extra.join(" "), /DNSSEC: signed.*MTA-STS: a record is published/);
  });
});

describe("failed lookups", () => {
  test("one failure marks one row and is never read as none", async () => {
    for (const failure of ["FAIL", "THROW", "HTTP500"]) {
      const report = await check({ ...HEALTHY, "acme.com MX": failure });
      assert.equal(report.row.mx.label, "Could not check", failure);
      assert.equal(report.verdict, "protected", failure);
    }
  });
  test("no verdict without the DMARC answer, or without SPF when it matters", async () => {
    const report = await check({ ...HEALTHY, "_dmarc.acme.com TXT": "FAIL" });
    assert.deepEqual([report.verdict, report.row.dmarc.label], ["unknown", "Could not check"]);
    assert.equal((await check({ ...HEALTHY, "acme.com TXT": "FAIL" })).verdict, "unknown");
    assert.equal((await check({ ...without("_dmarc.acme.com TXT"), "acme.com TXT": "FAIL" })).verdict, "open");
  });
  test("every lookup failing gives no verdict and no wrong none", async () => {
    globalThis.fetch = async () => { throw new DOMException("timed out", "TimeoutError"); };
    const report = await (await post({ domain: "acme.com" })).json();
    assert.equal(report.verdict, "unknown");
    assert.ok(report.rows.every((row) => row.label === "Could not check"));
  });
  test("some DKIM names failing is said plainly", async () => {
    const report = await check({ ...without("selector1._domainkey.acme.com TXT"), "k1._domainkey.acme.com TXT": "FAIL" });
    assert.match(report.row.dkim.line, /some lookups failed/);
  });
});

describe("the routes", () => {
  test("only POST, only JSON, only a small body", async () => {
    assert.equal((await post(null, { method: "GET" })).status, 405);
    assert.equal((await post("domain=acme.com", { headers: { "Content-Type": "text/plain" } })).status, 415);
    for (const body of ["{", "null", "[]", "5", '{"domain":5}', JSON.stringify({ domain: "acme.com", pad: "x".repeat(5000) })]) assert.equal((await post(body)).status, 400, body.slice(0, 20));
    assert.equal(asked.length, 0);
  });
  test("a bad domain gets a message the page can show", async () => {
    const response = await post({ domain: "not a domain" });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /part after the @/);
  });
  test("other sites are refused, previews are allowed on their own host", async () => {
    assert.equal((await post({ domain: "acme.com" }, { origin: "https://evil.example" })).status, 403);
    assert.equal((await post({ domain: "acme.com" }, { origin: null })).status, 403);
    assert.equal((await post({ domain: "acme.com" }, { origin: "null", env: { ALLOWED_ORIGINS: "" } })).status, 403);
    const preview = "https://branch-ghosxt.example.workers.dev";
    const response = await post({ domain: "acme.com" }, { origin: preview, host: preview });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  });
  test("rate limited by IP address", async () => {
    const keys = [];
    const env = { EXPOSURE_RATE_LIMIT: { limit: async ({ key }) => { keys.push(key); return { success: false }; } } };
    const response = await post({ domain: "acme.com" }, { env });
    assert.equal(response.status, 429);
    assert.match((await response.json()).error, /minute/);
    assert.deepEqual(keys, ["203.0.113.7"]);
    assert.equal(asked.length, 0);
  });
  test("a broken rate limiter does not break the check", async () => {
    for (const limit of [async () => { throw new Error("down"); }, () => { throw new Error("down"); }]) {
      assert.equal((await post({ domain: "acme.com" }, { env: { EXPOSURE_RATE_LIMIT: { limit } } })).status, 200);
    }
  });
  test("only DNS questions go out, and nothing about the domain is logged", async () => {
    table = { ...HEALTHY, "acme.com MX": "THROW" };
    await post({ domain: "acme.com" });
    await post({ domain: "acme.com oops" });
    await post('{"domain":"acme.com"');
    assert.ok(asked.length > 0 && asked.length <= 20);
    assert.ok(asked.every((url) => url.origin + url.pathname === "https://cloudflare-dns.com/dns-query"));
    assert.deepEqual(logged, []);
  });
  test("GET /me returns the connection, or nulls without one", async () => {
    const me = (init, cf) => {
      const request = new Request(`${SITE}/api/exposure/me`, init);
      if (cf) Object.defineProperty(request, "cf", { value: cf });
      return worker.fetch(request, {});
    };
    const full = await me({ headers: { "CF-Connecting-IP": "203.0.113.7" } }, { city: "Salinas", region: "California", country: "US", asOrganization: "Example ISP" });
    assert.deepEqual(await full.json(), { city: "Salinas", region: "California", country: "US", provider: "Example ISP", ip: "203.0.113.7" });
    assert.equal(full.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await (await me({})).json(), { city: null, region: null, country: null, provider: null, ip: null });
    assert.equal((await me({ method: "POST" })).status, 405);
  });
});
