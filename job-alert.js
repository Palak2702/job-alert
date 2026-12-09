import fs from "fs";
import nodemailer from "nodemailer";
import { COMPANIES, TITLE_KEYWORDS, EXCLUDE_KEYWORDS, LOCATIONS } from "./config.js";

const SEEN_FILE = "seen.json";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text, list) =>
  list.some((k) => new RegExp(`\\b${escapeRe(k.toLowerCase())}\\b`).test(text.toLowerCase()));

// ---------- fetchers ----------
async function fetchGreenhouse(c) {
  const r = await fetch(`https://boards-api.greenhouse.io/v1/boards/${c.token}/jobs`);
  const { jobs } = await r.json();
  return jobs.map((j) => ({ title: j.title, url: j.absolute_url, location: j.location?.name ?? "" }));
}

async function fetchLever(c) {
  const r = await fetch(`https://api.lever.co/v0/postings/${c.token}?mode=json`);
  const jobs = await r.json();
  return jobs.map((j) => ({ title: j.text, url: j.hostedUrl, location: j.categories?.location ?? "" }));
}

async function fetchWorkday(c) {
  // c.host e.g. "company.wd3.myworkdayjobs.com", c.tenant e.g. "company", c.site e.g. "External"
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
      out.push({ title: j.title, url: `https://${c.host}/${c.site}${j.externalPath}`, location: j.locationsText ?? "" });
    }
  }
  return out;
}

async function fetchBrowser(c) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(c.url, { waitUntil: "networkidle", timeout: 60000 });
    const links = await page.$$eval("a[href]", (as) =>
      as.map((a) => ({ title: a.innerText.trim(), url: a.href }))
    );
    return links
      .filter((l) => l.title && l.title.length < 200)
      .map((l) => ({ title: l.title.replace(/\s+/g, " "), url: l.url, location: "" }));
  } finally {
    await browser.close();
  }
}

const FETCHERS = { greenhouse: fetchGreenhouse, lever: fetchLever, workday: fetchWorkday, browser: fetchBrowser };

// ---------- filter ----------
function passes(job) {
  if (!hasWord(job.title, TITLE_KEYWORDS)) return false;
  if (hasWord(job.title, EXCLUDE_KEYWORDS)) return false;
  if (job.location && !hasWord(job.location, LOCATIONS)) return false;
  return true;
}

// ---------- main ----------
async function main() {
  const seen = fs.existsSync(SEEN_FILE) ? JSON.parse(fs.readFileSync(SEEN_FILE, "utf8")) : {};
  const fresh = [];
  const errors = [];

  for (const c of COMPANIES) {
    let jobs;
    try {
      jobs = (await FETCHERS[c.type](c)).filter(passes);
    } catch (e) {
      errors.push(`${c.name}: ${e.message}`);
      continue;
    }
    // First time we see a company, record its listings silently so you don't get a flood
    const baseline = !(c.name in seen);
    const known = new Set(seen[c.name] ?? []);
    if (!baseline) {
      for (const j of jobs) if (!known.has(j.url)) fresh.push({ company: c.name, ...j });
    }
    seen[c.name] = [...new Set([...known, ...jobs.map((j) => j.url)])];
  }

  if (fresh.length) {
    const body =
      fresh.map((j) => `${j.company} | ${j.title}${j.location ? " | " + j.location : ""}\n${j.url}`).join("\n\n") +
      (errors.length ? `\n\n--- Sites that failed this run ---\n${errors.join("\n")}` : "");

    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
    await transport.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.ALERT_TO,
      subject: `${fresh.length} new job(s) for you`,
      text: body,
    });
    console.log(`Emailed ${fresh.length} new job(s).`);
  } else {
    console.log("No new matching jobs.");
  }

  // Save only after a successful send, so a failed email is retried next run
  fs.writeFileSync(SEEN_FILE, JSON.stringify(seen, null, 2));
  if (errors.length) console.log("Failed sites:\n" + errors.join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});