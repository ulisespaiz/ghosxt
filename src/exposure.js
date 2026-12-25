// The server side of /exposure-check.
//
//   GET  /api/exposure/me      what the connection itself gives away
//   POST /api/exposure/domain  can a stranger send email as this domain?
//
// The page promises that the domain is not saved. This file keeps that promise:
// the domain arrives in the POST body, never in a URL, and neither it nor the
// result is ever logged, cached or stored. Do not add a console call here that
// carries either one: Workers logging is on for this project.
//
// The only outside requests are DNS questions about the domain. Nothing else is
// fetched, not even where a record points somewhere.

const DNS_URL = "https://cloudflare-dns.com/dns-query";
const DNS_TIMEOUT_MS = 3000;
const MAX_BODY_BYTES = 2048;
const TYPES = { SOA: 6, MX: 15, TXT: 16 };

export const DKIM_NAMES = ["selector1", "selector2", "google", "default", "k1", "s1", "s2", "dkim", "mail"];

const BAD_DOMAIN = "That does not look like a domain. Try the part after the @ in your email address, like yourcompany.com.";

function reply(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

/* ------ INPUT ------ */

// Names set aside for private networks, testing and Tor. Public DNS has no answer for them.
const PRIVATE_ENDINGS = new Set(["local", "internal", "localhost", "test", "invalid", "example", "onion", "arpa"]);

// People paste web addresses and email addresses. Returns the domain, or null.
export function cleanDomain(input) {
  if (typeof input !== "string" || input.length > 1024) return null;
  const name = input
    .trim()
    .toLowerCase()
    .replace(/^mailto:/, "")
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/[/?#\\].*$/s, "")
    .replace(/^.*@/s, "")
    .replace(/:\d{1,5}$/, "")
    .replace(/\.$/, "")
    // Mail lives at acme.com, so www.acme.com would always come back empty.
    .replace(/^www\.(?=[^.]+\.)/, "");
  if (name.length < 1 || name.length > 253) return null;
  const labels = name.split(".");
  if (labels.length < 2) return null;
  if (!labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  const last = labels[labels.length - 1];
  // Every real ending is letters or xn--, which also rules out IP addresses.
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(last) || PRIVATE_ENDINGS.has(last)) return null;
  return name;
}

// The names above a subdomain that could hold its DMARC record, nearest first:
// a.b.acme.com gives b.acme.com and acme.com. Never a single label. Past four,
// the nearest are the ones left out, as the shortest are the likely owners.
export function namesAbove(domain) {
  const labels = domain.split(".");
  return labels.slice(1, -1).map((_, i) => labels.slice(i + 1).join(".")).slice(-4);
}

/* ------ DNS ANSWERS ------ */

// TXT data arrives as one or more quoted strings that belong together:
// "v=spf1 include:a" " -all" means v=spf1 include:a -all.
export function joinTxt(data) {
  const text = String(data);
  const parts = text.match(/"(?:[^"\\]|\\[^])*"/g);
  if (!parts) return text;
  return parts
    .map((part) => part.slice(1, -1).replace(/\\(\d{3}|[^])/g, (_, code) => (code.length === 3 ? String.fromCharCode(Number(code)) : code)))
    .join("");
}

// One DNS answer as { state, records, signed }. state is "ok", "missing" (the
// name does not exist) or "failed". A failure is never reported as "none".
export function readAnswer(body, type) {
  const failed = { state: "failed", records: [], signed: false };
  if (!body || typeof body !== "object") return failed;
  if (body.Status !== 0 && body.Status !== 3) return failed;
  // An alias (CNAME) is listed next to the records it leads to, so go by type.
  const records = (Array.isArray(body.Answer) ? body.Answer : [])
    .filter((answer) => answer && answer.type === TYPES[type] && answer.data !== undefined)
    .slice(0, 50)
    .map((answer) => (type === "TXT" ? joinTxt(answer.data) : String(answer.data).trim()).slice(0, 4096));
  return { state: body.Status === 3 ? "missing" : "ok", records, signed: body.AD === true };
}

async function ask(name, type) {
  try {
    const query = new URLSearchParams({ name, type });
    if (type === "SOA") query.set("do", "1");
    const response = await fetch(`${DNS_URL}?${query}`, {
      headers: { accept: "application/dns-json" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(DNS_TIMEOUT_MS),
    });
    if (!response.ok) return readAnswer(null, type);
    return readAnswer(await response.json(), type);
  } catch {
    return readAnswer(null, type);
  }
}

async function lookUp(domain) {
  const above = namesAbove(domain);
  const [mx, txt, dmarc, soa, mtaSts, ...rest] = await Promise.all([
    ask(domain, "MX"),
    ask(domain, "TXT"),
    ask(`_dmarc.${domain}`, "TXT"),
    ask(domain, "SOA"),
    ask(`_mta-sts.${domain}`, "TXT"),
    ...above.map((name) => ask(`_dmarc.${name}`, "TXT")),
    ...DKIM_NAMES.map((name) => ask(`${name}._domainkey.${domain}`, "TXT")),
  ]);
  // An SPF record can hand over to another one. That is followed once.
  const next = redirectName(readSpf(txt));
  return {
    mx, txt, dmarc, soa, mtaSts,
    above: above.map((name, i) => [name, rest[i]]),
    dkim: DKIM_NAMES.map((name, i) => [name, rest[above.length + i]]),
    redirect: next ? await ask(next, "TXT") : null,
  };
}

/* ------ READING THE RECORDS ------ */

export function readMx(answer) {
  if (answer.state === "failed") return { failed: true, hosts: [], refuses: false };
  const all = answer.records
    .map((record) => /^(\d+)\s+(\S+)$/.exec(record))
    .filter(Boolean)
    .map(([, order, host]) => ({ order: Number(order), host: host.toLowerCase().replace(/(?<=.)\.$/, "") }))
    .sort((a, b) => a.order - b.order);
  const hosts = all.filter(({ host }) => host !== ".").map(({ host }) => host);
  // A lone "0 ." says the domain takes no mail at all (RFC 7505).
  return { failed: false, hosts, refuses: all.length > 0 && hosts.length === 0 };
}

export function mailHost(host) {
  if (/\.(?:mail\.protection\.(?:outlook\.com|office365\.us)|mx\.microsoft)$/.test(host)) return "Microsoft 365";
  if (/^(?:smtp\.google\.com|(?:[a-z0-9]+\.)?aspmx\.l\.google\.com|aspmx\d*\.googlemail\.com)$/.test(host)) return "Google Workspace";
  return null;
}

const SPF_SETTING = /^[a-z][a-z0-9_.-]*=\S*$/;

// One SPF term, or null when it is not valid SPF.
//   v4, v6  size of the range it covers, where 32 and 128 are one address
//   start   where an ip4 or ip6 range begins, as a share of all addresses
//   inside  a range of private addresses, which cannot send mail across the internet
//   unread  what it approves depends on something this check does not look up
function readTerm(term) {
  const [, sign, body] = /^([+\-~?]?)(.*)$/.exec(term);
  const made = (name, more = {}) => {
    const made = { text: body, pass: sign === "" || sign === "+", name, v4: null, v6: null, start: null, inside: false, unread: body.includes("%"), ...more };
    return (made.v4 !== null && made.v4 > 32) || (made.v6 !== null && made.v6 > 128) ? null : made;
  };
  if (body === "all") return made("all");
  let match = /^(include|exists):\S+$/.exec(body) || /^(ptr)(?::\S+)?$/.exec(body);
  if (match) return made(match[1], { unread: true });
  match = /^(a|mx)(:[^\s/]\S*?)?(?:\/(\d+))?(?:\/\/(\d+))?$/.exec(body);
  if (match) return made(match[1], { v4: Number(match[3] ?? 32), v6: Number(match[4] ?? 128), unread: Boolean(match[2]) });
  match = /^ip4:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d+))?$/.exec(body);
  if (match) {
    const parts = match.slice(1, 5).map(Number);
    if (parts.some((part) => part > 255)) return null;
    const v4 = Number(match[5] ?? 32);
    return made("ip4", { v4, start: parts.reduce((sum, part) => sum * 256 + part, 0) / 2 ** 32, inside: (parts[0] === 10 || parts[0] === 127) && v4 >= 8 });
  }
  match = /^ip6:([0-9a-f:.]+)(?:\/(\d+))?$/.exec(body);
  const groups = match && ip6Groups(match[1]);
  if (!groups) return null;
  const v6 = Number(match[2] ?? 128);
  const inside = (groups[0] >= 0xfc00 && groups[0] <= 0xfdff && v6 >= 7) || (groups[0] >= 0xfe80 && groups[0] <= 0xfebf && v6 >= 10);
  // Three groups are plenty: only the widest ranges matter to the total.
  return made("ip6", { v6, start: groups.slice(0, 3).reduce((sum, group) => sum * 65536 + group, 0) / 2 ** 48, inside });
}

// The eight groups of an IPv6 address as numbers, or null.
function ip6Groups(address) {
  let host;
  try {
    host = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  const [head, tail] = host.split("::").map((side) => side.split(":").filter(Boolean));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head;
  return groups.map((group) => parseInt(group, 16));
}

// How much of the internet a list of terms approves.
//   everyone  half of all addresses or more. Every IPv6 address in public use
//             sits in one /3, so that is the mark there.
//   wide      more than any one company needs: a /8's worth of IPv4 (about 17
//             million addresses) or a /16's worth of IPv6, where a whole internet
//             provider normally gets a /32. Names the one term that is that
//             big, or has text null when several add up to it.
//   whole     every address of both families, going only by ip4 and ip6 ranges
const MARKS = { v4: { everyone: 1 / 2, wide: 2 ** -8 }, v6: { everyone: 1 / 8, wide: 2 ** -16 } };

function reach(terms) {
  const total = (family) => {
    const ranges = [];
    const byName = new Map();
    for (const term of terms) {
      const size = term[family];
      if (size === null || term.inside) continue;
      if (!term.pass) {
        // Refusing a whole family settles it for that family only. A refusing
        // a or mx settles nothing: it matches only if that name resolves.
        if (size === 0 && term.start !== null) break;
      } else if (term.start === null) {
        byName.set(term.text, 2 ** -size);
      } else {
        const start = Math.floor(term.start * 2 ** size) / 2 ** size;
        ranges.push([start, start + 2 ** -size, term, size]);
      }
    }
    // Ranges that overlap or repeat are counted once.
    let known = 0;
    let end = 0;
    for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
      known += Math.max(0, to - Math.max(from, end));
      end = Math.max(end, to);
    }
    const share = known + [...byName.values()].reduce((sum, part) => sum + part, 0);
    return { family, known, share };
  };
  const totals = [total("v4"), total("v6")];
  const over = totals.find(({ family, share }) => share >= MARKS[family].wide);
  const one = over && terms.find((term) => term.pass && !term.inside && term[over.family] !== null && 2 ** -term[over.family] >= MARKS[over.family].wide);
  return {
    everyone: totals.some(({ family, share }) => share >= MARKS[family].everyone),
    wide: over ? { family: over.family, text: one ? one.text : null, share: one ? 2 ** -one[over.family] : over.share } : null,
    whole: totals.every(({ known }) => known >= 1),
  };
}

// One SPF record taken apart, with nothing judged yet.
function parseSpf(record) {
  const words = record.toLowerCase().split(/\s+/).slice(1).filter(Boolean);
  const redirects = words.filter((word) => word.startsWith("redirect="));
  const terms = words.filter((word) => !SPF_SETTING.test(word)).map((word) => [word, readTerm(word)]);
  const bad = terms.find(([, term]) => !term);
  const good = terms.filter(([, term]) => term);
  const last = good.findIndex(([, term]) => term.name === "all");
  const ending = last < 0 ? null : good[last][1].pass ? "+all" : good[last][0];
  return {
    unreadable: bad ? bad[0] : redirects[1] || null,
    // Nothing after "all" is ever read, and a redirect only counts without one.
    live: (last < 0 ? good : good.slice(0, last)).map(([, term]) => term),
    ending,
    redirect: last < 0 && redirects.length ? redirects[0].slice(9) : null,
  };
}

// The rule for this function and for the verdict built on it: "Strict" and
// "Protected" may only be said when every part of the SPF record that decides
// who is approved was read. A part that was not read
//   (a) never erases what was read: ranges seen on the way still count, and
//   (b) goes in unread, which puts a plain sentence about it in the summary.
// Not read means: include, exists, ptr, a or mx for another name, anything with
// a macro in it, a term that is not valid SPF, and a redirect that was not
// followed to its end (a second hop, a loop, a macro or a failed lookup).
//
// redirected is the answer for the record a redirect= points to, when asked.
export function readSpf(answer, redirected = null) {
  const spf = { failed: answer.state === "failed", records: [], valid: false, everyone: false, noLimit: false, wide: null, ending: null, redirect: null, passedOn: null, lookups: 0, includes: 0, unreadable: null, sendsNothing: false, further: [], unread: [], hidden: false };
  const isSpf = (record) => /^v=spf1(?: |$)/i.test(record);
  // hidden: a record that is an error today, but would approve far too much if
  // someone fixed only the error, or if a mail server reads past it.
  const tooMuch = ({ live, ending }) => ending === "+all" || Boolean(reach(live).wide);
  spf.records = answer.records.filter(isSpf);
  if (!spf.records.length) return spf;
  const own = parseSpf(spf.records[0]);
  if (spf.records.length > 1 || own.unreadable) {
    spf.hidden = spf.records.map(parseSpf).some(tooMuch);
    if (spf.records.length === 1) {
      spf.unreadable = own.unreadable;
      spf.unread = [own.unreadable];
    }
    return spf;
  }
  let { live, ending } = own;
  spf.redirect = own.redirect;
  spf.lookups = own.redirect ? 1 : 0;

  // passedOn: "read", "broken", "failed" (no answer) or "unread" (a second
  // redirect, or a name with a macro in it). Only "read" counts as SPF.
  if (own.redirect !== null) {
    if (!redirected) {
      spf.passedOn = "unread";
    } else if (redirected.state === "failed") {
      spf.passedOn = "failed";
    } else {
      spf.further = redirected.records.filter(isSpf);
      const next = spf.further.length ? parseSpf(spf.further[0]) : null;
      if (spf.further.length !== 1 || next.unreadable) {
        spf.passedOn = "broken";
        spf.hidden = spf.further.map(parseSpf).some(tooMuch);
        if (next && next.unreadable) spf.unread.push(next.unreadable);
      } else {
        spf.passedOn = next.redirect === null ? "read" : "unread";
        live = [...live, ...next.live];
        ending = next.ending;
        if (next.redirect !== null) spf.unread.push(`redirect=${next.redirect}`);
      }
    }
    if (spf.passedOn === "failed" || (spf.passedOn === "unread" && !spf.unread.length)) spf.unread.push(`redirect=${own.redirect}`);
  }

  const { everyone, wide, whole } = reach(live);
  spf.ending = ending;
  spf.everyone = ending === "+all" || everyone;
  spf.wide = spf.everyone ? null : wide;
  // everyone can also mean half of the internet, or one address family out of
  // two. noLimit is literally every server: nobody refused, and then an
  // approving "all" or the whole of both families.
  spf.noLimit = live.every((term) => term.pass) && (ending === "+all" || whole);
  spf.unread.push(...live.filter((term) => term.unread).map((term) => term.text));
  spf.includes = live.filter((term) => term.name === "include").length;
  spf.lookups += live.filter((term) => !term.name.startsWith("ip")).length;
  spf.sendsNothing = ending === "-all" && live.length === 0;
  spf.valid = !spf.everyone && (spf.passedOn === null || spf.passedOn === "read");
  return spf;
}

// The name to ask for a redirect, or null. Only a plain DNS name is looked up.
export function redirectName(spf) {
  const name = (spf.redirect || "").replace(/\.$/, "");
  return name.length <= 253 && /^(?:[a-z0-9_](?:[a-z0-9_-]{0,62})\.)+[a-z][a-z0-9-]{1,62}$/.test(name) ? name : null;
}

const readTags = (record) => {
  const tags = new Map();
  record.split(";").forEach((part) => {
    const at = part.indexOf("=");
    const name = part.slice(0, at).trim().toLowerCase();
    if (at > 0 && !tags.has(name)) tags.set(name, part.slice(at + 1).trim());
  });
  return tags;
};

const POLICIES = ["none", "quarantine", "reject"];

// The standard wants exactly v=DMARC1 at the very start. Anything else is not a
// DMARC record, and is only kept to explain a typo.
const IS_DMARC = /^v[ \t]*=[ \t]*DMARC1[ \t]*(?:;|$)/;
const LOOKS_LIKE_DMARC = /^\s*v\s*=\s*dmarc1\s*(?:[;,\s]|$)/i;

// above is [name, answer] for each name over this one, nearest first. The record
// that applies is the one on the exact name, else the one on the organization's
// own name. That is the shortest name with a record, unless a record says
// psd=n ("this is it") or psd=y ("shared ending, not an organization").
export function readDmarc(own, above = []) {
  const dmarc = { failed: false, records: [], lookalikes: [], from: null, policy: null, typo: null, percent: 100, reports: false, testing: false, weakerBelow: null };
  if (own.state === "failed") return { ...dmarc, failed: true };
  const real = (answer) => answer.records.filter((record) => IS_DMARC.test(record));
  const says = (answer, value) => real(answer).some((record) => (readTags(record).get("psd") || "").toLowerCase() === value);
  dmarc.lookalikes = own.records.filter((record) => !IS_DMARC.test(record) && LOOKS_LIKE_DMARC.test(record));
  dmarc.records = real(own);
  if (!dmarc.records.length) {
    const marked = above.find(([, answer]) => says(answer, "n"));
    for (const [name, answer] of marked ? [marked] : [...above].reverse()) {
      if (answer.state === "failed") return { ...dmarc, failed: true };
      if (!real(answer).length || says(answer, "y")) continue;
      dmarc.records = real(answer);
      dmarc.from = name;
      break;
    }
  }
  if (dmarc.records.length !== 1) return dmarc;
  const tags = readTags(dmarc.records[0]);
  dmarc.reports = /mailto:[^\s@,]+@[^\s@,]+/i.test(tags.get("rua") || "");
  const policy = (tags.get("p") || "").toLowerCase();
  const below = (tags.get("sp") || "").toLowerCase();
  if (!POLICIES.includes(policy)) dmarc.typo = { tag: "p", value: tags.get("p") || "" };
  else if (tags.has("sp") && !POLICIES.includes(below)) dmarc.typo = { tag: "sp", value: tags.get("sp") };
  if (dmarc.typo) {
    // RFC 7489, 6.6.3 step 6: with an address for reports the record counts as
    // p=none. Without one it does not count at all, and policy stays null.
    if (dmarc.reports) dmarc.policy = "none";
    return dmarc;
  }
  // sp is the rule for subdomains, so it is the one that counts when the
  // record belongs to a name above.
  dmarc.policy = (dmarc.from && below) || policy;
  if (!dmarc.from && below && POLICIES.indexOf(below) < POLICIES.indexOf(policy)) dmarc.weakerBelow = below;
  const percent = tags.get("pct") || "";
  if (/^\d{1,3}$/.test(percent) && Number(percent) <= 100) dmarc.percent = Number(percent);
  dmarc.testing = /^y$/i.test(tags.get("t") || "");
  return dmarc;
}

export function readDkim(pairs) {
  const found = pairs.filter(([, answer]) => answer.records.some((record) => {
    const tags = readTags(record);
    // An empty p= means the key was withdrawn. The other tests keep out
    // unrelated text that a catch-all (wildcard) record would return.
    return /^[a-z0-9+/=]{40,}$/i.test((tags.get("p") || "").replace(/\s+/g, "")) && /^(?:dkim1)?$/i.test(tags.get("v") || "");
  }));
  return { found, failed: pairs.filter(([, answer]) => answer.state === "failed").length, tried: pairs.length };
}

/* ------ THE VERDICT ------ */

// Every line a visitor reads is written here, so there is one place to check
// the wording. Keep them short: the page holds a fixed space for each so that
// nothing moves when an answer arrives.
const shorten = (text, limit = 40) => (text.length > limit ? `${text.slice(0, limit - 3).replace(/[^a-z0-9]+$/i, "")}...` : text);
// Ends a sentence, unless a shortened name already ended it with its dots.
const stop = (text) => (text.endsWith("...") ? text : `${text}.`);
const row = (id, status, label, line, more = [], raw = []) => ({ id, status, label, line, more, raw });
const COULD_NOT = "This lookup did not get an answer. Try again in a minute.";
const failedRow = (id) => row(id, "unknown", "Could not check", COULD_NOT);

function mxRow(mx, raw) {
  if (mx.failed) return failedRow("mx");
  if (mx.refuses) return row("mx", "good", "Closed", "The domain says it takes no mail at all (a null MX record).", [], raw);
  if (!mx.hosts.length) return row("mx", "unknown", "None", "No mail servers (MX records) are published for this domain.");
  const known = mailHost(mx.hosts[0]);
  const others = mx.hosts.length - 1;
  const line = known
    ? `${known} receives the mail for this domain.`
    : stop(`Mail for this domain goes to ${shorten(mx.hosts[0])}${others ? `, with ${others} more listed` : ""}`);
  return row("mx", "good", "Found", line, known ? ["Anyone can look this up, and it tells a stranger which sign-in page to copy."] : [], raw);
}

// "268 million", "1.1 billion", or a share for IPv6, where the count means nothing.
function addressCount({ family, share }) {
  if (family === "v6") return `about 1 in ${Math.round(1 / share).toLocaleString("en-US")} of all IPv6 addresses`;
  const millions = share * 2 ** 32 / 1e6;
  return `about ${millions >= 1000 ? `${(millions / 1000).toFixed(1)} billion` : `${Math.round(millions)} million`} addresses`;
}

function spfRow(spf, raw) {
  if (spf.failed) return failedRow("spf");
  const why = "SPF checks the return address behind a message, not the From line people read. DMARC is what ties the two together.";
  if (!spf.records.length) return row("spf", "problem", "Missing", "No SPF record. Nothing lists which servers may send as this domain.", [why]);
  if (spf.records.length > 1) return row("spf", "problem", "Broken", `${spf.records.length} SPF records. Only one is allowed, so mail servers treat this as an error.`, ["Merge them into a single record.", why], raw);
  const more = [
    `${spf.passedOn === "read" ? `This record hands over to ${shorten(spf.redirect)}, so we read that one too. Together they need` : "On its own this record needs"} ${spf.lookups} DNS ${spf.lookups === 1 ? "lookup" : "lookups"}. The limit is 10.${spf.includes ? " Records they include add more, and we did not open those." : ""}`,
    ...(spf.unread.length ? [stop(`Parts we did not read: ${spf.unread.slice(0, 12).map((part) => shorten(part, 60)).join(", ")}`)] : []),
    why,
  ];
  const say = (status, label, line) => row("spf", status, label, line, more, raw);
  if (spf.unreadable) return say("problem", "Broken", `"${shorten(spf.unreadable, 32)}" is not valid SPF. Mail servers can treat the whole record as an error.`);
  if (spf.everyone) return say("problem", "Open to all", spf.noLimit
    ? "This record approves every server on the internet to send as this domain."
    : "Approves so much of the internet that a stranger can easily send from an approved address.");
  if (spf.wide) return say("warning", "Too wide", spf.wide.text
    ? `"${shorten(spf.wide.text, 28)}" approves ${addressCount(spf.wide)}. Check the number after the slash.`
    : `Its ranges add up to ${addressCount(spf.wide)}. Check the number after each slash.`);
  if (spf.lookups > 10) return say("warning", "Over the limit", `Needs ${spf.lookups} DNS lookups and the limit is 10. SPF can fail, even for real mail.`);
  if (spf.passedOn === "broken") return say("problem", "Broken", `Points to ${shorten(spf.redirect, 32)}, which has no single valid SPF record. Mail servers treat that as an error.`);
  if (spf.passedOn === "failed") return say("unknown", "Could not check", `Points to ${shorten(spf.redirect, 32)}, and that lookup did not get an answer.`);
  if (spf.passedOn === "unread") return say("unknown", "Not followed", `Points to ${shorten(spf.redirect, 32)}, and we could not follow that to the end.`);
  if (spf.sendsNothing) return say("good", "Strict", "Says no server may send mail as this domain (-all and nothing else).");
  if (spf.unread.length && spf.ending === "-all") return say("good", "Ends in -all", "Lists the approved senders and says everyone else is not allowed (-all). We did not read every part of it.");
  if (spf.unread.length && spf.ending === "~all") return say("good", "Soft fail", "Lists the approved senders and marks everyone else as suspect (~all). We did not read every part of it.");
  if (spf.ending === "-all") return say("good", "Strict", "Lists the approved senders and says everyone else is not allowed (-all).");
  if (spf.ending === "~all") return say("good", "Soft fail", "Lists the approved senders and marks everyone else as suspect (~all).");
  if (spf.ending === "?all") return say("warning", "Neutral", "Lists senders but takes no position on everyone else (?all).");
  return say("warning", "Neutral", "Has no closing rule, so it takes no position on senders it does not list.");
}

function dkimRow(dkim, raw) {
  const names = [`Names tried: ${DKIM_NAMES.join(", ")}.`];
  if (dkim.found.length) {
    const list = dkim.found.map(([name]) => name).slice(0, 2).join(" and ");
    return row("dkim", "good", "Found", `Signing key found under ${list}. That does not prove every message is signed.`, names, raw);
  }
  if (dkim.failed === dkim.tried) return failedRow("dkim");
  const line = dkim.failed
    ? "No key under the names that answered, and some lookups failed. This proves nothing either way."
    : `No key under the ${dkim.tried} common names we tried. Keys can use any name, so this does not prove signing is off.`;
  return row("dkim", "unknown", "Not proven", line, [...names, "Your mail provider's admin page, or the headers of a message you sent, will settle it."]);
}

const typoText = ({ tag, value }) => (value ? `"${tag}=${shorten(value, 16)}" is not a valid policy` : "The policy (p=) is missing");

function dmarcRow(dmarc, above, raw) {
  if (dmarc.failed) return failedRow("dmarc");
  const misspelled = "A DMARC record has to start with exactly v=DMARC1, capitals included. The one here does not, so mail servers skip it.";
  if (!dmarc.records.length) {
    const more = above.length ? [`We also looked on ${above.map(([name]) => name).join(", ")}.`] : [];
    return dmarc.lookalikes.length
      ? row("dmarc", "problem", "Misspelled", "There is a record, but it does not start with exactly v=DMARC1, so it does not count.", more, raw)
      : row("dmarc", "problem", "Missing", "No DMARC record, so there is no rule for mail that fakes your From address.", more);
  }
  const where = dmarc.from ? [`This name has no valid DMARC record of its own, so we read the one on ${dmarc.from}, which normally covers it. If ${dmarc.from} is not your company's own name, do not count on it.`] : [];
  if (dmarc.lookalikes.length) where.push(misspelled);
  if (dmarc.records.length > 1) return row("dmarc", "problem", "Broken", `${dmarc.records.length} DMARC records. Only one is allowed, so mail servers ignore them all.`, where, raw);
  if (dmarc.typo && !dmarc.policy) return row("dmarc", "problem", "Broken", `${typoText(dmarc.typo)}. By the standard, mail servers ignore the whole record.`, where, raw);
  const more = [...where, dmarc.reports ? "Reports are requested, so someone can see who sends as this domain." : "No summary reports are requested, so nobody gets the regular list of who sends as this domain."];
  const say = (status, label, line) => row("dmarc", status, label, line, more, raw);
  const policy = `The policy is ${dmarc.policy}${dmarc.from ? ` (set on ${shorten(dmarc.from, 24)})` : ""}`;
  if (dmarc.typo) return say("problem", "Typo", `${typoText(dmarc.typo)}. By the standard, mail servers only watch.`);
  if (dmarc.policy === "none") return say("warning", "Only watching", `${policy}: mail servers are not asked to stop anything.`);
  if (dmarc.testing) return say("warning", "Test mode", `${policy}, but t=y marks it as a test, so servers may go easier.`);
  if (dmarc.percent < 100) return say("warning", `${dmarc.percent} percent`, `${policy}, but it covers only ${dmarc.percent} percent of failing mail.`);
  if (dmarc.weakerBelow) return say("warning", "Gap below", `${policy}, but subdomains get a weaker one (sp=${dmarc.weakerBelow}).`);
  return dmarc.policy === "reject"
    ? say("good", "Reject", `${policy}: mail servers are asked to refuse fakes.`)
    : say("good", "Quarantine", `${policy}: mail servers are asked to treat fakes as suspect.`);
}

const SPELLING = "Check the spelling, or use the part after the @ in your email address.";

const FIX_POLICY = "Fix the record. Each policy (p, and sp if you use it) has to be none, quarantine or reject. Start at none if you are not sure what sends as you, and add an address for reports.";

const GAP_BELOW = "This exact name is covered, but its subdomains get a weaker rule. Unless that is on purpose, take the sp tag out of the DMARC record.";

// What to fix behind a Protected verdict, or "" when every row is in order. The
// verdict is about fakes. A fault here is about the owner's own mail.
function faultAdvice(spf, dmarc) {
  const fix = "Fakes are covered, but fix the SPF record: your own mail can fail because of it.";
  if (spf.records.length > 1) return `${fix} Merge the SPF records into one.`;
  if (spf.unreadable || spf.passedOn === "broken") return `${fix} The SPF row above names the part that is wrong.`;
  if (spf.lookups > 10) return `${fix} Remove senders you no longer use until it needs 10 lookups or fewer.`;
  if (!spf.records.length) return "Fakes are covered, but there is no SPF record, so any mail of yours that is not signed with DKIM can be refused. Publish one that lists your senders.";
  if (spf.passedOn !== "unread" && !/^[-~]all$/.test(spf.ending || "")) return "Fakes are covered, but the SPF record has no firm ending. List everything that sends as you, then end it with ~all or -all.";
  return dmarc.weakerBelow ? GAP_BELOW : "";
}

function decide({ exists, mx, spf, dkim, dmarc }) {
  // When the DMARC record sits on a name above, a verdict that rests on it says so.
  const source = dmarc.from ? stop(` DMARC here comes from ${shorten(dmarc.from, 24)}`) : "";
  const verdict = (id, title, summary, advice, usesDmarc = id !== "nomail" && id !== "notfound") => ({ verdict: id, title, summary: summary + (usesDmarc ? source : ""), advice });
  // Nothing in SPF stands in the way of a good verdict.
  const spfRead = !spf.failed && !spf.everyone && !spf.wide && !spf.hidden && !spf.unread.length;
  const enforced = POLICIES.indexOf(dmarc.policy) > 0 && dmarc.percent === 100 && !dmarc.testing;

  if (!exists) return verdict("notfound", "Not found", "DNS has no domain by this name.", SPELLING);

  if (!mx.failed && !mx.hosts.length) {
    if (spf.everyone) return verdict("open", "Open", spf.noLimit
      ? "This domain has no mail servers, but its SPF record approves every server on the internet. Fake mail sent in its name can pass the checks, even with a strict DMARC policy."
      : "This domain has no mail servers, but its SPF record approves so much of the internet that a stranger can easily pass the checks, even with a strict DMARC policy.", `If you own this name and never send mail from it, change SPF to v=spf1 -all and set DMARC to reject. ${SPELLING}`);
    if (enforced && dmarc.policy === "reject" && spfRead && (mx.refuses || spf.sendsNothing)) {
      return verdict("nomail", "No mail here, on purpose", "This domain takes no mail, and mail servers are told to refuse anything sent in its name. That is how an unused domain should look.", `${!spf.sendsNothing ? "One thing left: set SPF to exactly v=spf1 -all, which says no server sends mail as this name." : dmarc.weakerBelow ? GAP_BELOW : "Nothing to do here."} If you meant to check the domain you send email from, use the part after the @ in your address.`, true);
    }
    return verdict("nomail", "No mail here", mx.refuses ? "This domain says it takes no mail, so it is probably not the one you use for email." : "This domain publishes no mail servers, so it is probably not the one you use for email.",
      `${SPELLING}${(enforced && spfRead) || dmarc.failed ? "" : " If you own this name and never send mail from it, lock it: an SPF record of v=spf1 -all and a DMARC policy of reject. A stranger can still fake a domain that has no mailboxes."}`);
  }

  if (dmarc.failed) return verdict("unknown", "We could not finish", "The DMARC lookup did not get an answer, and that is the record that decides this. It says nothing about your domain, good or bad.", "Wait a minute and run the check again. If it keeps failing, the domain's own DNS may be the reason, and that is worth a look.");

  const open = (summary, advice) => verdict("open", "Open", summary, advice);
  const stranger = "A stranger can put your address on an email";
  if (dmarc.records.length > 1) return open(`${stranger}. More than one DMARC record is published, so mail servers ignore them all and nothing reliably tells them to turn a fake away.`, "Delete the extra DMARC records and keep one. Check that everything that sends as you passes SPF or DKIM before you set that one to quarantine or reject.");
  if (!dmarc.records.length && dmarc.lookalikes.length) return open(`${stranger}. There is a DMARC record, but it is misspelled at the start, so mail servers skip it as if it were not there.`, "Fix the first word. It has to be exactly v=DMARC1, capitals included, with nothing before it. Before you set quarantine or reject, check that your real mail passes SPF or DKIM.");
  if (dmarc.typo && !dmarc.policy) return open(`${stranger}. There is a DMARC record, but its policy has a mistake in it, so by the standard mail servers ignore the whole record.`, FIX_POLICY);
  if (!dmarc.records.length) return open(`${stranger}, and nothing reliably tells mail servers to turn it away. Some will catch it anyway. That is their judgement, not your protection.`, "Start with a DMARC record set to p=none with reports turned on. It blocks nothing, and the reports show who sends as you. Once your real senders pass SPF or DKIM, move it to quarantine, then reject.");

  if (spf.everyone) return verdict("open", "Open", spf.noLimit
    ? "The SPF record approves every server on the internet. A stranger's mail can pass your own checks, so a DMARC policy will not stop it."
    : "The SPF record approves so much of the internet that a stranger can easily send from an approved address. A DMARC policy will not stop that mail.", "Fix SPF first. List only the services that send as you and end the record with ~all or -all. Until then the DMARC record cannot do its job.");

  if (!enforced) {
    const reports = dmarc.reports ? "Read the reports." : "Turn on reports first, so you can see who sends as you.";
    const partly = (summary, advice) => verdict("partial", "Partly protected", summary, advice);
    if (dmarc.typo) return partly("There is a DMARC record, but its policy has a mistake in it. By the standard, mail servers fall back to watching and are not asked to stop a fake.", FIX_POLICY);
    if (dmarc.policy === "none") return partly("There is a DMARC record, but it only watches. A stranger can put your address on an email, and mail servers are not asked to stop it.", dmarc.reports
      ? "Someone asked for the reports, so read them. Once every service that sends as you passes SPF or DKIM, move the policy to quarantine, then reject. Going straight to reject can block your own mail."
      : "Turn on reports first, so you can see who sends as you. Once your real senders pass SPF or DKIM, move the policy to quarantine, then reject. Going straight to reject can block your own mail.");
    if (dmarc.testing) return partly("The DMARC policy is marked as a test, so mail servers may go easier on a fake than the policy says.", `${reports} If your real mail is passing, remove t=y from the DMARC record.`);
    return partly(`The DMARC policy asks mail servers to act on only ${dmarc.percent} percent of the mail that fails. The rest can get an easier ride.`, `${reports} If your real mail is passing, remove the pct tag so the policy covers everything.`);
  }

  if (spf.wide) return verdict("partial", "Partly protected", "Mail servers are told to act on fakes, but the SPF record approves far more addresses than one company needs. A stranger at one of them can pass as you.", `Check the number after ${spf.wide.text ? `the slash in "${shorten(spf.wide.text, 28)}"` : "each slash in the SPF record"}. The smaller it is, the more addresses it lets in, so one missing digit matters. List only the servers that send as you.`);

  if (spf.hidden) return verdict("partial", "Partly protected", "Mail servers are told to act on fakes. The SPF record is broken, and that may be all that stops it from approving far more addresses than one company needs.", "Do not fix only the mistake. Publish one SPF record that lists just the servers that send as you and ends with ~all or -all.");

  if (spf.failed || spf.passedOn === "failed") return verdict("unknown", "We could not finish", "The DMARC policy is strict, which is the hard part. The SPF lookup did not get an answer, so we cannot vouch for the rest.", "Wait a minute and run the check again.");

  if (spf.valid || dkim.found.length) {
    const fault = faultAdvice(spf, dmarc);
    const caveat = !spf.unread.length ? ""
      : spf.unread.every((part) => /^include:[^%]+$/.test(part)) ? " The SPF record includes others that we did not open."
        : " We did not read every part of the SPF record.";
    return verdict("protected", "Protected", `Mail servers are told to ${dmarc.policy === "reject" ? "refuse" : "treat as suspect any"} mail that fakes this exact domain, with ${spf.valid && dkim.found.length ? "SPF and DKIM" : spf.valid ? "SPF" : "DKIM"} published behind it.${caveat}`,
      [
        fault || "Nothing urgent here.",
        dkim.found.length ? "" : "Do confirm that DKIM signing is on, because SPF alone often breaks when a message is forwarded.",
        fault ? "" : "This does not cover look-alike names one letter off, or a real mailbox with a stolen password.",
      ].filter(Boolean).join(" "));
  }

  if (spf.passedOn === "unread") return verdict("unknown", "We could not finish", "The DMARC policy is strict. SPF hands over to a record we could not follow to the end, and we found no DKIM key under the names we tried.", "Ask whoever runs your email whether DKIM signing is on for every service that sends as you. That settles it.");

  if (dkim.failed) return verdict("unknown", "We could not finish", "The DMARC policy is strict, but there is no valid SPF record and some DKIM lookups did not get an answer.", "Wait a minute and run the check again.");

  return verdict("partial", "Partly protected", "Mail servers are told to act on fakes, but we found no valid SPF record and no DKIM key under the names we tried. With neither one, your own mail fails the same test.", "Check that DKIM signing is on for every service that sends as you, and publish one valid SPF record. With neither one, real messages can land in spam or bounce.");
}

// Records in, report out. No network, so it can be tested on its own.
export function grade(domain, answers) {
  const mx = readMx(answers.mx);
  const spf = readSpf(answers.txt, answers.redirect);
  const dmarc = readDmarc(answers.dmarc, answers.above);
  const dkim = readDkim(answers.dkim);
  const both = [answers.mx.state, answers.txt.state];
  const exists = !(both.includes("missing") && !both.includes("ok"));

  const list = (name, type, records) => records.slice(0, 10).map((record) => `${name} ${type} ${record}`);
  const result = decide({ exists, mx, spf, dkim, dmarc });
  const rows = exists
    ? [
      mxRow(mx, list(domain, "MX", answers.mx.records)),
      spfRow(spf, [...list(domain, "TXT", spf.records), ...list(spf.redirect, "TXT", spf.further)]),
      dkimRow(dkim, dkim.found.flatMap(([name, answer]) => list(`${name}._domainkey.${domain}`, "TXT", answer.records))),
      dmarcRow(dmarc, answers.above, [...list(`_dmarc.${domain}`, "TXT", dmarc.lookalikes), ...list(`_dmarc.${dmarc.from || domain}`, "TXT", dmarc.records)]),
    ]
    : ["mx", "spf", "dkim", "dmarc"].map((id) => row(id, "unknown", "Nothing to check", "The name does not exist, so it has no records."));

  const { soa, mtaSts } = answers;
  const policyFiles = mtaSts.records.filter((record) => /^v=STSv1\s*(?:;|$)/.test(record));
  const extra = exists
    ? [
      soa.state === "failed" ? "DNSSEC: could not check." : soa.signed ? "DNSSEC: signed. The DNS service we asked could verify the answer." : "DNSSEC: not signed, as far as the DNS service we asked could tell.",
      mtaSts.state === "failed" ? "MTA-STS: could not check." : policyFiles.length === 1 ? "MTA-STS: a record is published. We did not open the policy file that goes with it." : "MTA-STS: no valid record found.",
      "Neither one changes the verdict above.",
    ]
    : ["Nothing to check: the name does not exist."];
  return { domain, ...result, rows, extra };
}

/* ------ ROUTES ------ */

// True for this site's own pages, on whatever hostname they are being served:
// branch previews have their own. isAllowedOrigin is the fixed list the
// contact form uses.
function fromThisSite(request, env, isAllowedOrigin) {
  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host === new URL(request.url).host) return true;
    } catch {}
  }
  return isAllowedOrigin(request, env, { failClosed: true });
}

async function readSmallBody(request) {
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export function handleExposureMe(request) {
  if (request.method !== "GET") return reply(405, { error: "Method Not Allowed" }, { Allow: "GET" });
  // A browser leaves Origin off a same-origin GET but says where it came from here.
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin" && site !== "none") return reply(403, { error: "Forbidden" });
  const cf = request.cf || {};
  return reply(200, {
    city: cf.city || null,
    region: cf.region || null,
    country: cf.country || null,
    provider: cf.asOrganization || null,
    ip: request.headers.get("CF-Connecting-IP") || null,
  });
}

export async function handleExposureDomain(request, env, isAllowedOrigin) {
  if (request.method !== "POST") return reply(405, { error: "Method Not Allowed" }, { Allow: "POST" });
  if (!fromThisSite(request, env, isAllowedOrigin)) return reply(403, { error: "This check only runs from the Ghosxt website." });
  if (env.EXPOSURE_RATE_LIMIT) {
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip) return reply(403, { error: "Forbidden" });
    // If the counter itself is down, let the visitor through.
    let within = true;
    try {
      within = (await env.EXPOSURE_RATE_LIMIT.limit({ key: ip })).success;
    } catch {}
    if (!within) return reply(429, { error: "That is a lot of checks in one minute. Give it a minute and try again." });
  }
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) return reply(415, { error: "Unsupported Media Type" });

  // Caught and dropped on purpose: the parser's message can quote the input.
  let domain = null;
  try {
    const data = JSON.parse(await readSmallBody(request));
    domain = cleanDomain(data && data.domain);
  } catch {}
  if (!domain) return reply(400, { error: BAD_DOMAIN });

  try {
    return reply(200, grade(domain, await lookUp(domain)));
  } catch {
    return reply(500, { error: "Something went wrong on our side. Try again in a minute." });
  }
}
