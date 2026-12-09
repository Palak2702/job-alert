import fs from "fs";
import nodemailer from "nodemailer";
import { COMPANIES, TITLE_KEYWORDS, EXCLUDE_KEYWORDS, LOCATIONS, MAX_AGE_DAYS } from "./config.js";

const SEEN_FILE = "seen.json";
const DAY = 86400000;
const NOW = Date.now();
const KEEP_SEEN_DAYS = 30;
const MAX_PER_EMAIL = 30;
const FIRST_RUN =
  !fs.existsSync(SEEN_FILE) || Object.keys(JSON.parse(fs.readFileSync(SEEN_FILE, "utf8"))).length === 0;

const withTimeout = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text, list) =>
  list.some((k) => new RegExp(`\\b${escapeRe(k.toLowerCase())}\\b`).test(text.toLowerCase()));

// "Posted 3 Days Ago", "Posted Today", "Posted 30+ Days Ago"
function parsePosted(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  if (t.includes("today")) return NOW;
  if (t.includes("yesterday")) return NOW - DAY;
  const m = t.match(/(\d+)\+?\s*day/);
  return m ? NOW - Number(m[1]) * DAY : null;
}

// ---------- shared browser ----------
let browserPromise = null;
async function getBrowser() {
  if (!browserPromise) {
    const { chromium } = await import("playwright");
    browserPromise = chromium.launch();
  }
  return browserPromise;
}

// ---------- fetchers ----------
async function fetchGreenhouse(c) {
  const r = await fetch(`https://boards-api.greenhouse.io/v1/boards/${c.token}/jobs`);
  const { jobs } = await r.json();
  return jobs.map((j) => ({
    title: j.title,
    url: j.absolute_url,
    location: j.location?.name ?? "",
    postedAt: j.updated_at ? Date.parse(j.updated_at) : null,
  }));
}

async function fetchLever(c) {
  const r = await fetch(`https://api.lever.co/v0/postings/${c.token}?mode=json`);
  const jobs = await r.json();
  return jobs.map((j) => ({
    title: j.text,
    url: j.hostedUrl,
    location: j.categories?.location ?? "",
    postedAt: j.createdAt ?? null,
  }));
}

async function fetchWorkday(c) {
  const out = [];
  for (let offset = 0; offset < 200; offset += 20) {
    const r = await fetch(`https://${c.host}/wday/cxs/${c.tenant}/${c.site}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset, searchText: "software engineer" }),
    });
    const { jobPostings = [] } = await r.json();
    if (!jobPostings.length) break;
    for (const j of jobPostings) {
      out.push({
        title: j.title,
        url: `https://${c.host}/${c.site}${j.externalPath}`,
        location: j.locationsText ?? "",
        postedAt: parsePosted(j.postedOn),
      });
    }
  }
  return out;
}

async function fetchBrowser(c) {
  const browser = await getBrowser();
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0" });
  const page = await ctx.newPage();
  try {
    await page.goto(c.url, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(1500);
    const links = await page.$$eval("a[href]", (as) =>
      as.map((a) => ({ title: a.innerText.trim(), url: a.href }))
    );
    return links
      .filter((l) => l.title && l.title.length < 200)
      .map((l) => ({ title: l.title.replace(/\s+/g, " "), url: l.url, location: "", postedAt: null }));
  } finally {
    await ctx.close();
  }
}

const FETCHERS = { greenhouse: fetchGreenhouse, lever: fetchLever, workday: fetchWorkday, browser: fetchBrowser };

// ---------- filters ----------
function passes(job) {
  if (!hasWord(job.title, TITLE_KEYWORDS)) return false;
  if (hasWord(job.title, EXCLUDE_KEYWORDS)) return false;
  if (job.location && !hasWord(job.location, LOCATIONS)) return false;
  return true;
}

// ---------- run a few companies at a time ----------
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    })
  );
  return out;
}

// ---------- main ----------
async function main() {
  const seen = FIRST_RUN ? {} : JSON.parse(fs.readFileSync(SEEN_FILE, "utf8"));
  const fresh = [];
  const errors = [];

  const results = await pool(COMPANIES, 8, async (c) => {
    try {
      return { c, jobs: (await withTimeout(FETCHERS[c.type](c), 90000)).filter(passes) };
    } catch (e) {
      errors.push(`${c.name}: ${e.message}`);
      return null;
    }
  });

  for (const r of results) {
    if (!r) continue;
    const { c, jobs } = r;
    seen[c.name] ??= {};

    for (const j of jobs) {
      if (seen[c.name][j.url]) continue;
      seen[c.name][j.url] = NOW;

      // First run: just record what's live, send nothing
      if (FIRST_RUN) continue;

      const dated = j.postedAt != null;
      if (!dated) continue; // undated career-page links are recorded but not emailed
      if (NOW - j.postedAt > MAX_AGE_DAYS * DAY) continue;

      fresh.push({ company: c.name, ...j, sortAt: j.postedAt });
    }
  }

  for (const co of Object.keys(seen)) {
    for (const url of Object.keys(seen[co])) {
      if (NOW - seen[co][url] > KEEP_SEEN_DAYS * DAY) delete seen[co][url];
    }
  }

  if (FIRST_RUN) {
    const total = Object.values(seen).reduce((n, o) => n + Object.keys(o).length, 0);
    console.log(`First run complete: recorded ${total} current listings. No email sent.`);
  } else if (fresh.length) {
    fresh.sort((a, b) => b.sortAt - a.sortAt);
    const shown = fresh.slice(0, MAX_PER_EMAIL);
    const lines = shown.map((j) => {
      const age = Math.max(0, Math.round((NOW - j.postedAt) / DAY));
      return `${j.company} | ${j.title} | ${j.location || "location not listed"} | ${age}d ago\n${j.url}`;
    });
    const more = fresh.length > shown.length ? `\n\n...and ${fresh.length - shown.length} more not shown.` : "";
    const body =
      lines.join("\n\n") +
      more +
      (errors.length ? `\n\n--- Sites that failed this run ---\n${errors.join("\n")}` : "");

    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
    await transport.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.ALERT_TO,
      subject: `${fresh.length} new job(s), newest first`,
      text: body,
    });
    console.log(`Emailed ${fresh.length} new job(s).`);
  } else {
    console.log("No new matching jobs.");
  }

  fs.writeFileSync(SEEN_FILE, JSON.stringify(seen, null, 2));
  if (errors.length) console.log("Failed sites:\n" + errors.join("\n"));
  if (browserPromise) (await browserPromise).close();
}

main().catch(async (e) => {
  console.error(e);
  if (browserPromise) (await browserPromise).close().catch(() => {});
  process.exit(1);
});