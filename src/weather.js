// GET /api/weather: what the sky is doing in Salinas, for assets/js/weather.js.
// The reading comes from the National Weather Service station at Salinas
// airport. A GET is always answered 200 and small. Anything unexpected is a bare
// "none", which shows nothing on the site. A good reading that is neither rain
// nor fog is "none" with the temperature and the time of the reading, so a
// working feed can be told from a broken one. No visitor data is used or logged.

const FEED = "https://api.weather.gov/stations/KSNS/observations/latest";
// The feed's rules: say who is asking. sales@ is the address on the contact page.
const AGENT = "ghosxt.com weather line (sales@ghosxt.com)";
const HOLD = 600; // seconds between questions to the feed
const RETRY = 300; // how long a browser keeps a "none" that came from a failure
const STALE = 90 * 60 * 1000;
const SKEW = 10 * 60 * 1000; // how far ahead of our clock a reading may be
const TIMEOUT = 3000;

const NONE = { kind: "none" };

// One line of weather as { kind, intensity }, or null when it is neither rain
// nor fog. "inVicinity" means near the airport, not over it.
function fromCodes(list) {
  const here = list.filter((w) => w && !w.inVicinity && !/^[-+]?VC/.test(w.rawString || ""));
  const is = (w, name) => w.weather === name || w.modifier === name;
  // Snow and ice are not something Salinas gets, so they stay "none". Thunder
  // with nothing falling is a dry day: rain takes rain, drizzle or showers.
  const wet = here.filter(
    (w) => w.weather === "rain" || w.weather === "drizzle" || /RA|DZ/.test(w.rawString || "") ||
      (w.modifier === "showers" && !/snow|ice|hail/.test(w.weather || "")),
  );
  if (wet.length) {
    const storm = here.some((w) => is(w, "thunderstorms") || /TS/.test(w.rawString || ""));
    if (storm || wet.some((w) => w.intensity === "heavy")) return { kind: "rain", intensity: "heavy" };
    const light = wet.every((w) => w.intensity === "light" || w.weather === "drizzle");
    return { kind: "rain", intensity: light ? "light" : "moderate" };
  }
  const fog = here.filter((w) => w.weather === "fog" || w.weather === "fog_mist");
  if (fog.length) {
    // BR is mist, which the feed also files as "fog_mist". Patchy and shallow
    // fog are still fog, just thin.
    const mist = fog.every((w) => /BR/.test(w.rawString || "") || (w.weather === "fog_mist" && !/FG/.test(w.rawString || "")));
    const thin = mist || fog.every((w) => /patches|shallow|partial/.test(w.modifier || ""));
    return { kind: "fog", intensity: thin ? "light" : "moderate", mist };
  }
  return null;
}

// Some readings carry words and no codes.
function fromWords(text) {
  const words = String(text || "")
    .toLowerCase()
    .split(/\band\b|,/)
    .filter((part) => !/vicinity|snow|ice|freezing/.test(part))
    .join(" ");
  if (/rain|drizzle|shower/.test(words)) {
    const intensity = /heavy|thunder/.test(words) ? "heavy" : /light|drizzle/.test(words) ? "light" : "moderate";
    return { kind: "rain", intensity };
  }
  if (/fog|mist/.test(words)) {
    // "Fog/Mist" is how the feed words plain mist.
    const mist = /mist/.test(words);
    return { kind: "fog", intensity: mist || /patch|shallow|partial/.test(words) ? "light" : "moderate", mist };
  }
  return null;
}

// Pure: an observation and the time in milliseconds in, the answer out.
export function readWeather(observation, now) {
  const p = observation && observation.properties;
  if (!p) return NONE;
  const seen = Date.parse(p.timestamp);
  if (!Number.isFinite(seen) || now - seen > STALE || seen - now > SKEW) return NONE;
  const codes = Array.isArray(p.presentWeather) ? p.presentWeather : [];
  // Codes decide when there are any: words are only the fallback.
  const sky = codes.length ? fromCodes(codes) : fromWords(p.textDescription);
  const t = p.temperature;
  const celsius = t && typeof t.value === "number" && /degC$/.test(t.unitCode || "") ? t.value : null;
  const tempF = celsius === null ? null : Math.round((celsius * 9) / 5 + 32);
  if (!sky) return { kind: "none", tempF, observedAt: p.timestamp };
  const what = sky.mist ? "Mist" : sky.kind === "fog" ? "Fog" : sky.intensity === "light" ? "Light rain" : "Raining";
  return {
    kind: sky.kind,
    intensity: sky.intensity,
    tempF,
    label: what + " in Salinas" + (tempF === null ? "" : ", " + tempF + "\u00b0"),
    observedAt: p.timestamp,
  };
}

async function askFeed() {
  try {
    const res = await fetch(FEED, {
      headers: { "User-Agent": AGENT, Accept: "application/geo+json" },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) return { body: NONE, failed: true };
    const body = readWeather(await res.json(), Date.now());
    // A bare "none" means the reading was stale or not one at all.
    return { body, failed: body === NONE };
  } catch {
    return { body: NONE, failed: true };
  }
}

function reply({ body, failed }) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=" + (failed ? RETRY : HOLD),
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Two holds, both ten minutes: this copy of the Worker, and the edge cache that
// copies in the same data center share. Failures are held too, so a feed that
// is down is not asked again and again.
let held = null;
// The question being asked right now. Everyone who arrives meanwhile waits for
// its answer instead of asking the feed again.
let asking = null;

export function forget() {
  held = null;
  asking = null;
}

async function refresh(key) {
  const cache = typeof caches === "undefined" ? null : caches.default;
  try {
    const hit = cache && (await cache.match(key));
    if (hit) {
      const saved = await hit.json();
      if (saved.until > Date.now()) {
        held = saved;
        return held;
      }
    }
  } catch {}
  held = { ...(await askFeed()), until: Date.now() + HOLD * 1000 };
  try {
    if (cache) {
      await cache.put(key, new Response(JSON.stringify(held), { headers: { "Cache-Control": "max-age=" + HOLD } }));
    }
  } catch {}
  return held;
}

export async function handleWeather(request, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  let answer = held && held.until > Date.now() ? held : null;
  if (!answer) {
    if (!asking) {
      // A fixed key: a query string must not get a fresh question to the feed.
      const mine = refresh(new URL("/api/weather", request.url).href).finally(() => {
        if (asking === mine) asking = null;
      });
      asking = mine;
      // Others wait on this, so it must finish even if the first caller leaves.
      if (ctx && ctx.waitUntil) ctx.waitUntil(mine);
    }
    answer = await asking;
  }
  const res = reply(answer);
  return request.method === "HEAD" ? new Response(null, res) : res;
}
