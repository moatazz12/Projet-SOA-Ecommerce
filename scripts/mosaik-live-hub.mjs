import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const HUB_PORT = Number(process.env.HUB_PORT || 3099);
const MOSAIK_TARGET = (process.env.MOSAIK_TARGET || "http://127.0.0.1:3000").replace(/\/+$/, "");
const DATA_FILE = path.join(__dirname, "feedback-data.json");

const ASSET_MAP = {
  "/eval-assets/iit.jpg": {
    file: path.join(REPO_ROOT, "presentation", "assets", "iit.jpg"),
    type: "image/jpeg"
  },
  "/eval-assets/soa-cloud-3d.jpg": {
    file: path.join(REPO_ROOT, "presentation", "assets", "soa-cloud-3d.jpg"),
    type: "image/jpeg"
  }
};

const ALLOWED_ROLES = new Set([
  "Dr. Ing. Ghada Feki (Encadrante)",
  "Étudiant",
  "Étudiante"
]);

const targetUrl = new URL(MOSAIK_TARGET);

/** @type {Array<{id:string, voterId?:string, author:string, role:string, arch:number, ux:number, demo:number, average:number, comment:string, createdAt:string}>} */
let feedbackEntries = loadFeedback();

function loadFeedback() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    if (!raw.trim()) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.entries)) return parsed.entries;
    return [];
  } catch {
    return [];
  }
}

function saveFeedback() {
  try {
    const tmpFile = DATA_FILE + ".tmp";
    fs.writeFileSync(tmpFile, JSON.stringify({ entries: feedbackEntries }, null, 2), "utf8");
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error("[Hub] Erreur sauvegarde feedback-data.json:", err.message);
  }
}

function sanitizePublicEntry(entry) {
  if (!entry) return null;
  const { voterId: _hidden, ...pub } = entry;
  return pub;
}

function computeSummary() {
  const totalVotes = feedbackEntries.length;
  if (totalVotes === 0) {
    return {
      totalVotes: 0,
      averageScore: 0,
      criteria: { arch: 0, ux: 0, demo: 0 },
      entries: []
    };
  }
  let sumArch = 0;
  let sumUx = 0;
  let sumDemo = 0;
  for (const e of feedbackEntries) {
    sumArch += Number(e.arch) || 0;
    sumUx += Number(e.ux) || 0;
    sumDemo += Number(e.demo) || 0;
  }
  const arch = Number((sumArch / totalVotes).toFixed(2));
  const ux = Number((sumUx / totalVotes).toFixed(2));
  const demo = Number((sumDemo / totalVotes).toFixed(2));
  const averageScore = Number(((arch + ux + demo) / 3).toFixed(1));

  return {
    totalVotes,
    averageScore,
    criteria: { arch, ux, demo },
    entries: [...feedbackEntries].reverse().slice(0, 80).map(sanitizePublicEntry)
  };
}

function parseCookies(req) {
  const list = {};
  const raw = req.headers.cookie;
  if (!raw) return list;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key) {
        try {
          list[key] = decodeURIComponent(val);
        } catch {
          list[key] = val;
        }
      }
    }
  }
  return list;
}

function isLoopbackClient(req) {
  const remote = req.socket?.remoteAddress || "";
  const isLocalAddr = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  if (!isLocalAddr) return false;
  if (req.headers["cf-connecting-ip"] || req.headers["cf-ray"] || req.headers["x-forwarded-for"]) {
    return false;
  }
  return true;
}

function findEntryByVoter(voterId, fallbackToken) {
  const candidates = [voterId, fallbackToken].filter((v) => typeof v === "string" && v.trim().length >= 8);
  if (candidates.length === 0) return null;
  return feedbackEntries.find((e) => e.voterId && candidates.includes(e.voterId)) || null;
}

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, statusCode, payload, withCors = false, extraHeaders = {}) {
  if (withCors) setCorsHeaders(res);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(html);
}

function readJsonBody(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function clampRating(val) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1 || n > 5) return null;
  return n;
}

function cleanText(val, maxLen, fallback = "") {
  if (typeof val !== "string") return fallback;
  const trimmed = val.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function renderEvaluerPage(existingEntry = null) {
  const preloadedJson = JSON.stringify(sanitizePublicEntry(existingEntry)).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Évaluation Officielle — MOSAIK Market SOA 2026</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --ink: #0F172A;
      --ink-2: #334155;
      --muted: #64748B;
      --indigo: #4F46E5;
      --indigo-dark: #312E81;
      --sky: #0284C7;
      --emerald: #059669;
      --amber: #D97706;
      --rose: #E11D48;
      --border: rgba(99, 102, 241, 0.16);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { max-width: 100%; overflow-x: hidden; }
    body {
      min-height: 100vh;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(62% 52% at 10% 10%, rgba(129, 140, 248, 0.28), transparent 65%),
        radial-gradient(56% 52% at 92% 14%, rgba(56, 189, 248, 0.25), transparent 65%),
        radial-gradient(54% 48% at 75% 92%, rgba(167, 139, 250, 0.22), transparent 62%),
        linear-gradient(145deg, #DCE7FF 0%, #EAF2FF 42%, #E2F3FE 76%, #EDE9FE 100%);
      padding: 16px 12px 30px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(to right, rgba(79, 70, 229, 0.045) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(79, 70, 229, 0.045) 1px, transparent 1px);
      background-size: 36px 36px;
      pointer-events: none;
      z-index: 0;
    }
    .page-shell {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 1080px;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      align-items: stretch;
    }
    @media (min-width: 920px) {
      body { padding: 28px 24px; }
      .page-shell {
        grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
        gap: 24px;
      }
    }
    .glass-panel {
      min-width: 0;
      background: rgba(255, 255, 255, 0.90);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1.5px solid rgba(255, 255, 255, 0.96);
      border-radius: 24px;
      box-shadow: 0 22px 48px -14px rgba(30, 27, 75, 0.16);
    }

    /* Left Showcase Column */
    .showcase {
      padding: 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }
    @media (min-width: 920px) {
      .showcase { padding: 26px; gap: 16px; }
    }
    .top-brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .iit-chip {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      padding: 6px 11px 6px 7px;
      box-shadow: 0 4px 12px -4px rgba(15, 23, 42, 0.08);
    }
    .iit-chip img {
      height: 30px;
      width: auto;
      border-radius: 6px;
      object-fit: contain;
    }
    .iit-meta {
      font-size: 11.5px;
      line-height: 1.25;
      color: var(--ink-2);
    }
    .iit-meta strong {
      display: block;
      font-size: 12px;
      color: var(--ink);
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(5, 150, 105, 0.11);
      color: #065F46;
      border: 1px solid rgba(5, 150, 105, 0.25);
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .live-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--emerald);
      animation: pulseRing 1.9s infinite;
    }
    @keyframes pulseRing {
      0% { box-shadow: 0 0 0 0 rgba(5, 150, 105, 0.55); }
      70% { box-shadow: 0 0 0 7px rgba(5, 150, 105, 0); }
      100% { box-shadow: 0 0 0 0 rgba(5, 150, 105, 0); }
    }
    h1 {
      font-family: 'Space Grotesk', 'Plus Jakarta Sans', sans-serif;
      font-size: clamp(24px, 3vw, 34px);
      font-weight: 700;
      line-height: 1.12;
      letter-spacing: -0.025em;
      color: var(--ink);
      margin-top: 12px;
    }
    .brand-grad {
      background: linear-gradient(120deg, #312E81 0%, #4F46E5 48%, #0284C7 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .lead {
      margin-top: 8px;
      font-size: 13.8px;
      color: var(--ink-2);
      line-height: 1.5;
    }
    .art-frame {
      position: relative;
      border-radius: 18px;
      overflow: hidden;
      border: 1px solid #DBEAFE;
      background: linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%);
      box-shadow: 0 10px 26px -10px rgba(30, 58, 138, 0.16);
    }
    .art-frame img {
      display: block;
      width: 100%;
      height: 175px;
      object-fit: cover;
      animation: floatSoft 6s ease-in-out infinite;
    }
    @media (max-width: 919px) {
      .art-frame img { height: 145px; }
    }
    @keyframes floatSoft {
      0%, 100% { transform: scale(1.01) translateY(0); }
      50% { transform: scale(1.03) translateY(-3px); }
    }
    .art-caption {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      padding: 9px 13px;
      background: rgba(255, 255, 255, 0.94);
      border-top: 1px solid #E2E8F0;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--ink-2);
    }
    .art-badge {
      color: var(--indigo-dark);
      background: #EEF2FF;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
    }
    .highlights {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 9px;
    }
    .hl-item {
      min-width: 0;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      padding: 10px 9px;
      text-align: center;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    @media (max-width: 560px) {
      body { display: block; padding: 12px 10px 26px; }
      .page-shell { display: flex; flex-direction: column; gap: 14px; }
      .showcase, .form-card { width: 100%; max-width: 100%; padding: 15px !important; border-radius: 20px; }
      .showcase > *, .form-card > * { min-width: 0; max-width: 100%; }
      h1 { font-size: 21px !important; }
      .lead { font-size: 12.8px; }
      .art-frame img { height: 128px; }
      .highlights { grid-template-columns: minmax(0, 1fr); gap: 7px; }
      .hl-item { display: flex; align-items: center; text-align: left; gap: 10px; padding: 8px 11px; }
      .hl-ico { margin: 0 !important; flex-shrink: 0; }
      .crit-head { flex-wrap: wrap; gap: 6px; }
      .crit-title { font-size: 12.4px; }
      .stars { gap: 5px; }
      .star-btn { height: 40px; }
      .submit-btn { font-size: 14px; padding: 13px 14px; }
    }
    .hl-item:hover { transform: translateY(-2px); border-color: #A5B4FC; }
    .hl-ico {
      width: 30px; height: 30px; margin: 0 auto 6px;
      border-radius: 9px;
      display: flex; align-items: center; justify-content: center;
      background: #EEF2FF; color: var(--indigo);
    }
    .hl-item strong { display: block; font-size: 12px; color: var(--ink); }
    .hl-item span { display: block; font-size: 10.5px; color: var(--muted); margin-top: 1px; }

    .progress-box {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      padding: 11px 14px;
    }
    .prog-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 700;
      color: var(--ink-2);
      margin-bottom: 7px;
    }
    .prog-track {
      height: 8px;
      border-radius: 999px;
      background: #E2E8F0;
      overflow: hidden;
    }
    .prog-fill {
      height: 100%;
      width: 0%;
      border-radius: 999px;
      background: linear-gradient(90deg, #4F46E5, #0284C7, #059669);
      transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    }

    /* Right Form Column */
    .form-card {
      padding: 22px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    @media (min-width: 920px) {
      .form-card { padding: 26px 28px; }
    }
    .section-lbl {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12.8px;
      font-weight: 800;
      color: var(--ink);
      margin-bottom: 8px;
    }
    .req-star { color: var(--rose); margin-left: 2px; }
    .opt-tag {
      font-size: 10.8px;
      font-weight: 700;
      color: var(--muted);
      background: #F1F5F9;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .req-tag {
      font-size: 10.8px;
      font-weight: 700;
      color: var(--indigo-dark);
      background: #EEF2FF;
      padding: 2px 8px;
      border-radius: 999px;
    }

    /* 3 Profile Cards */
    .role-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
      margin-bottom: 14px;
    }
    @media (min-width: 520px) {
      .role-grid { grid-template-columns: 1.35fr 0.82fr 0.82fr; }
    }
    .role-card {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 10px 11px;
      border-radius: 14px;
      border: 1.5px solid #CBD5E1;
      background: #FFFFFF;
      color: var(--ink-2);
      font-family: inherit;
      text-align: left;
      cursor: pointer;
      transition: all 0.2s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .role-card:hover { border-color: #818CF8; transform: translateY(-1px); }
    .role-card.active {
      border-color: var(--indigo);
      background: linear-gradient(135deg, #EEF2FF 0%, #E0F2FE 100%);
      color: var(--indigo-dark);
      box-shadow: 0 8px 18px -6px rgba(79, 70, 229, 0.28);
    }
    .role-ico {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: #F1F5F9;
      color: var(--indigo);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.2s ease;
    }
    .role-card.active .role-ico {
      background: var(--indigo);
      color: #FFFFFF;
    }
    .role-txt strong { display: block; font-size: 12.6px; font-weight: 800; line-height: 1.2; }
    .role-txt span { display: block; font-size: 10.6px; color: var(--muted); margin-top: 1px; }
    .role-card.active .role-txt span { color: #3730A3; }

    .input-wrap {
      position: relative;
      margin-bottom: 14px;
    }
    .input-ico {
      position: absolute;
      left: 13px;
      top: 50%;
      transform: translateY(-50%);
      color: #64748B;
      pointer-events: none;
    }
    input[type="text"], textarea {
      width: 100%;
      border: 1.5px solid #CBD5E1;
      border-radius: 13px;
      padding: 11px 13px;
      font-family: inherit;
      font-size: 14px;
      color: var(--ink);
      background: #FFFFFF;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    input[type="text"] { padding-left: 38px; }
    input[type="text"]:focus, textarea:focus {
      border-color: var(--indigo);
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
    }
    input[type="text"].invalid {
      border-color: var(--rose);
      background: #FFF1F2;
    }
    textarea { resize: vertical; min-height: 76px; }

    /* Star Criteria */
    .criteria-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 14px;
    }
    .criterion {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 15px;
      padding: 11px 13px;
      transition: border-color 0.2s ease;
    }
    .criterion.done { border-color: #A5B4FC; background: rgba(238, 242, 255, 0.45); }
    .crit-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .crit-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .crit-ico {
      width: 26px; height: 26px; border-radius: 8px;
      background: #E0E7FF; color: var(--indigo-dark);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .crit-title { font-size: 13.3px; font-weight: 800; color: var(--ink); }
    .crit-val {
      font-size: 11.4px;
      font-weight: 800;
      color: var(--muted);
      background: #E2E8F0;
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
      transition: all 0.2s ease;
    }
    .crit-val.rated {
      background: #FEF3C7;
      color: #92400E;
    }
    .stars {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 7px;
    }
    .star-btn {
      height: 44px;
      border-radius: 11px;
      border: 1.5px solid #E2E8F0;
      background: #FFFFFF;
      color: #CBD5E1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.16s ease, background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .star-btn svg { width: 21px; height: 21px; fill: currentColor; }
    .star-btn:hover { transform: translateY(-2px); border-color: #FCD34D; color: #F59E0B; }
    .star-btn.active {
      border-color: #F59E0B;
      background: linear-gradient(180deg, #FFFBEB 0%, #FEF3C7 100%);
      color: #D97706;
      box-shadow: 0 6px 14px -5px rgba(217, 119, 6, 0.35);
    }

    .submit-btn {
      margin-top: 12px;
      width: 100%;
      padding: 14px 18px;
      border: none;
      border-radius: 15px;
      background: linear-gradient(135deg, #3730A3 0%, #4F46E5 50%, #0284C7 100%);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      box-shadow: 0 14px 28px -8px rgba(79, 70, 229, 0.48);
      transition: transform 0.18s ease, filter 0.18s ease, opacity 0.18s ease;
    }
    .submit-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .submit-btn:active { transform: scale(0.985); }
    .submit-btn:disabled { opacity: 0.65; cursor: wait; transform: none; }

    .err-msg {
      margin-top: 10px;
      padding: 10px 13px;
      border-radius: 12px;
      background: #FFF1F2;
      border: 1.5px solid #FDA4AF;
      color: #9F1239;
      font-size: 13px;
      font-weight: 700;
      display: none;
    }

    /* Locked Post-Vote Confirmation View */
    .success-box {
      display: none;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 14px;
      padding: 10px 4px;
      animation: fadeScale 0.4s ease;
    }
    .success-box.show { display: flex; }
    @keyframes fadeScale {
      from { opacity: 0; transform: translateY(8px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .ok-badge {
      width: 68px;
      height: 68px;
      border-radius: 22px;
      background: linear-gradient(135deg, #047857, #10B981);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 16px 32px -8px rgba(5, 150, 105, 0.45);
    }
    .lock-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 13px;
      border-radius: 999px;
      background: #ECFDF5;
      border: 1px solid #A7F3D0;
      color: #065F46;
      font-size: 11.8px;
      font-weight: 800;
    }
    .recap-card {
      width: 100%;
      background: #F8FAFC;
      border: 1.5px solid #E2E8F0;
      border-radius: 16px;
      padding: 14px 16px;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .recap-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      border-bottom: 1px dashed #E2E8F0;
      padding-bottom: 6px;
    }
    .recap-row:last-child { border-bottom: none; padding-bottom: 0; }
    .recap-row span { color: var(--muted); font-weight: 600; }
    .recap-row strong { color: var(--ink); font-weight: 800; text-align: right; }
    .foot-note {
      position: relative;
      z-index: 1;
      margin-top: 16px;
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      font-weight: 600;
    }
  </style>
</head>
<body>
  <main class="page-shell">
    <!-- Left Showcase (Visible cleanly on PC and compact on Mobile) -->
    <section class="glass-panel showcase">
      <div>
        <div class="top-brand">
          <div class="iit-chip">
            <img src="/eval-assets/iit.jpg" alt="IIT" />
            <div class="iit-meta">
              <strong>Institut International de Technologie</strong>
              Génie Informatique • SOA 2025–2026
            </div>
          </div>
          <span class="eyebrow"><span class="live-dot"></span>Vote Unique Vérifié</span>
        </div>

        <h1>Évaluez <span class="brand-grad">MOSAIK Market</span> en Direct</h1>
        <p class="lead">
          Votre avis compte ! Attribuez une note sur 5 étoiles pour chaque axe de notre soutenance devant <strong>Dr. Ing. Ghada Feki</strong>. Une seule soumission par personne est autorisée.
        </p>
      </div>

      <div class="art-frame">
        <img src="/eval-assets/soa-cloud-3d.jpg" alt="Architecture SOA MOSAIK Market" />
        <div class="art-caption">
          <span>Plateforme E-Commerce Multi-Vendeurs</span>
          <span class="art-badge">5 Protocoles • 16 Pods K8s</span>
        </div>
      </div>

      <div class="highlights">
        <div class="hl-item">
          <div class="hl-ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
          </div>
          <strong>Polyglotte</strong>
          <span>REST, GraphQL, gRPC, SOAP, AMQP</span>
        </div>
        <div class="hl-item">
          <div class="hl-ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
          </div>
          <strong>SAGA &amp; Résilience</strong>
          <span>Compensation &amp; Resilience4j</span>
        </div>
        <div class="hl-item">
          <div class="hl-ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
          </div>
          <strong>Web &amp; PWA</strong>
          <span>React, Vite &amp; Mobile First</span>
        </div>
      </div>

      <div class="progress-box">
        <div class="prog-head">
          <span id="progLabel">Complétez votre évaluation (0 / 4 champs requis)</span>
          <span id="progPct" style="color:var(--indigo-dark);">0 %</span>
        </div>
        <div class="prog-track">
          <div class="prog-fill" id="progFill"></div>
        </div>
      </div>
    </section>

    <!-- Right Interactive Card -->
    <section class="glass-panel form-card">
      <form id="evalForm" novalidate>
        <div class="section-lbl">
          <span>Votre profil <span class="req-star">*</span></span>
          <span class="req-tag">Obligatoire</span>
        </div>
        <div class="role-grid" id="rolePills" role="radiogroup" aria-label="Profil">
          <button type="button" class="role-card" data-role="Dr. Ing. Ghada Feki (Encadrante)">
            <span class="role-ico">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
            </span>
            <span class="role-txt">
              <strong>Dr. Ing. Ghada Feki</strong>
              <span>Encadrante / Jury</span>
            </span>
          </button>

          <button type="button" class="role-card active" data-role="Étudiant">
            <span class="role-ico">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </span>
            <span class="role-txt">
              <strong>Étudiant</strong>
              <span>Promotion IIT</span>
            </span>
          </button>

          <button type="button" class="role-card" data-role="Étudiante">
            <span class="role-ico">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </span>
            <span class="role-txt">
              <strong>Étudiante</strong>
              <span>Promotion IIT</span>
            </span>
          </button>
        </div>

        <label class="section-lbl" for="authorInput">
          <span>Nom &amp; Prénom <span class="req-star">*</span></span>
          <span class="req-tag">Obligatoire</span>
        </label>
        <div class="input-wrap">
          <span class="input-ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </span>
          <input id="authorInput" type="text" maxlength="60" required placeholder="Saisissez votre nom et prénom" autocomplete="name" />
        </div>

        <div class="section-lbl">
          <span>Critères d'évaluation <span class="req-star">*</span></span>
          <span class="req-tag">3 notes obligatoires</span>
        </div>

        <div class="criteria-list">
          <div class="criterion" data-key="arch">
            <div class="crit-head">
              <div class="crit-left">
                <span class="crit-ico">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>
                </span>
                <span class="crit-title">1. Architecture SOA &amp; Protocoles</span>
              </div>
              <span class="crit-val" id="val-arch">Choisir ★</span>
            </div>
            <div class="stars" role="radiogroup" aria-label="Architecture SOA et Protocoles"></div>
          </div>

          <div class="criterion" data-key="ux">
            <div class="crit-head">
              <div class="crit-left">
                <span class="crit-ico">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg>
                </span>
                <span class="crit-title">2. Design UX &amp; Mobile PWA</span>
              </div>
              <span class="crit-val" id="val-ux">Choisir ★</span>
            </div>
            <div class="stars" role="radiogroup" aria-label="Design UX et Mobile PWA"></div>
          </div>

          <div class="criterion" data-key="demo">
            <div class="crit-head">
              <div class="crit-left">
                <span class="crit-ico">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                </span>
                <span class="crit-title">3. Démo &amp; Maîtrise Technique</span>
              </div>
              <span class="crit-val" id="val-demo">Choisir ★</span>
            </div>
            <div class="stars" role="radiogroup" aria-label="Démo et Maîtrise Technique"></div>
          </div>
        </div>

        <label class="section-lbl" for="commentInput">
          <span>Commentaire ou question au jury</span>
          <span class="opt-tag">Optionnel</span>
        </label>
        <textarea id="commentInput" maxlength="500" placeholder="Un point fort apprécié, une suggestion ou une question (facultatif)..."></textarea>

        <div class="err-msg" id="errBox" role="alert"></div>

        <button type="submit" class="submit-btn" id="submitBtn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          <span>Valider mon évaluation unique</span>
        </button>
      </form>

      <!-- Locked Confirmation State (Strictly isolated from internal results & app routes) -->
      <div class="success-box" id="successBox">
        <div class="ok-badge">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <span class="lock-pill">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          Évaluation enregistrée (vote unique verrouillé)
        </span>
        <h2 style="font-family:'Space Grotesk',sans-serif; font-size:22px; font-weight:700; color:var(--indigo-dark);">
          Merci pour votre participation !
        </h2>
        <p style="font-size:13.6px; color:var(--ink-2); line-height:1.5; max-width:390px;">
          Votre note a bien été prise en compte pour la soutenance de l'équipe <strong>MOSAIK Market</strong>. Une seule évaluation par participant est acceptée.
        </p>

        <div class="recap-card" id="recapCard"></div>

        <p style="font-size:12px; color:var(--muted); font-weight:600; margin-top:2px;">
          Vous pouvez fermer cet onglet en toute sécurité.
        </p>
      </div>
    </section>
  </main>

  <div class="foot-note">Institut International de Technologie (IIT) • Soutenance Projet SOA 2025–2026</div>

  <script>
    window.__EXISTING_VOTE__ = ${preloadedJson};
    const STORAGE_VOTE_KEY = 'mosaik_eval_voted_v2';
    const STORAGE_TOKEN_KEY = 'mosaik_voter_token_v2';
    const MOOD_LABELS = { 1: '1/5 · À revoir', 2: '2/5 · Passable', 3: '3/5 · Bien', 4: '4/5 · Très bien', 5: '5/5 · Excellent' };
    const ENC_ROLE = 'Dr. Ing. Ghada Feki (Encadrante)';
    const ENC_DEFAULT_NAME = 'Dr. Ing. Ghada Feki';

    function getOrCreateClientToken() {
      try {
        let tok = localStorage.getItem(STORAGE_TOKEN_KEY);
        if (!tok || tok.length < 8) {
          tok = (crypto && crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)));
          localStorage.setItem(STORAGE_TOKEN_KEY, tok);
        }
        return tok;
      } catch {
        return 'anon-' + Date.now().toString(36);
      }
    }

    const ratings = { arch: 0, ux: 0, demo: 0 };
    let selectedRole = 'Étudiant';
    const starSvg = '<svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

    const authorInput = document.getElementById('authorInput');
    const commentInput = document.getElementById('commentInput');
    const errBox = document.getElementById('errBox');
    const evalForm = document.getElementById('evalForm');
    const successBox = document.getElementById('successBox');
    const recapCard = document.getElementById('recapCard');

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }

    function updateProgress() {
      let completed = 0;
      if (authorInput.value.trim().length >= 2) completed++;
      if (ratings.arch >= 1) completed++;
      if (ratings.ux >= 1) completed++;
      if (ratings.demo >= 1) completed++;
      const pct = Math.round((completed / 4) * 100);
      document.getElementById('progFill').style.width = pct + '%';
      document.getElementById('progPct').textContent = pct + ' %';
      document.getElementById('progLabel').textContent =
        completed === 4
          ? 'Prêt ! Cliquez sur Valider mon évaluation'
          : 'Complétez votre évaluation (' + completed + ' / 4 champs requis)';
    }

    function lockIntoSuccess(entry) {
      evalForm.style.display = 'none';
      document.getElementById('progFill').style.width = '100%';
      document.getElementById('progPct').textContent = '100 %';
      document.getElementById('progLabel').textContent = 'Évaluation terminée';
      if (entry) {
        const rows = [
          ['Participant(e)', esc(entry.author)],
          ['Profil', esc(entry.role)],
          ['Architecture SOA & Protocoles', entry.arch + ' / 5 ★'],
          ['Design UX & Mobile PWA', entry.ux + ' / 5 ★'],
          ['Démo & Maîtrise Technique', entry.demo + ' / 5 ★']
        ];
        if (entry.comment && entry.comment.trim()) {
          rows.push(['Commentaire', esc(entry.comment)]);
        }
        recapCard.innerHTML = rows.map(([k, v]) => '<div class="recap-row"><span>' + k + '</span><strong>' + v + '</strong></div>').join('');
      }
      successBox.classList.add('show');
    }

    // Check existing lock before allowing input
    let localSaved = null;
    try {
      const raw = localStorage.getItem(STORAGE_VOTE_KEY);
      if (raw) localSaved = JSON.parse(raw);
    } catch {}
    if (window.__EXISTING_VOTE__) {
      try { localStorage.setItem(STORAGE_VOTE_KEY, JSON.stringify(window.__EXISTING_VOTE__)); } catch {}
      lockIntoSuccess(window.__EXISTING_VOTE__);
    } else if (localSaved) {
      lockIntoSuccess(localSaved);
    }

    function renderStars(key) {
      const crit = document.querySelector('.criterion[data-key="' + key + '"]');
      const container = crit.querySelector('.stars');
      const badge = document.getElementById('val-' + key);
      container.innerHTML = '';
      for (let i = 1; i <= 5; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'star-btn' + (i <= ratings[key] ? ' active' : '');
        btn.setAttribute('aria-label', i + ' sur 5');
        btn.innerHTML = starSvg;
        btn.onclick = () => {
          ratings[key] = i;
          badge.textContent = MOOD_LABELS[i];
          badge.classList.add('rated');
          crit.classList.add('done');
          renderStars(key);
          updateProgress();
        };
        container.appendChild(btn);
      }
    }
    ['arch', 'ux', 'demo'].forEach(renderStars);

    document.querySelectorAll('.role-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.role-card').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const nextRole = btn.dataset.role;
        if (nextRole === ENC_ROLE) {
          if (!authorInput.value.trim()) authorInput.value = ENC_DEFAULT_NAME;
        } else if (authorInput.value.trim() === ENC_DEFAULT_NAME) {
          authorInput.value = '';
        }
        selectedRole = nextRole;
        updateProgress();
      });
    });

    authorInput.addEventListener('input', () => {
      authorInput.classList.remove('invalid');
      updateProgress();
    });

    evalForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.style.display = 'none';
      const author = authorInput.value.trim();
      if (author.length < 2) {
        authorInput.classList.add('invalid');
        authorInput.focus();
        errBox.textContent = 'Veuillez saisir votre nom et prénom (obligatoire).';
        errBox.style.display = 'block';
        return;
      }
      if (ratings.arch < 1 || ratings.ux < 1 || ratings.demo < 1) {
        errBox.textContent = 'Veuillez attribuer une note en étoiles pour chacun des 3 critères obligatoires.';
        errBox.style.display = 'block';
        return;
      }

      const btn = document.getElementById('submitBtn');
      btn.disabled = true;
      btn.querySelector('span').textContent = 'Enregistrement...';

      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            arch: ratings.arch,
            ux: ratings.ux,
            demo: ratings.demo,
            role: selectedRole,
            author,
            comment: commentInput.value.trim(),
            voterToken: getOrCreateClientToken()
          })
        });
        const data = await res.json();
        if (res.status === 409 && data.alreadyVoted) {
          const entry = data.existingEntry || { author, role: selectedRole, arch: ratings.arch, ux: ratings.ux, demo: ratings.demo };
          try { localStorage.setItem(STORAGE_VOTE_KEY, JSON.stringify(entry)); } catch {}
          lockIntoSuccess(entry);
          return;
        }
        if (!res.ok || !data.ok) throw new Error(data.error || 'Erreur serveur');
        try { localStorage.setItem(STORAGE_VOTE_KEY, JSON.stringify(data.entry)); } catch {}
        lockIntoSuccess(data.entry);
      } catch (err) {
        errBox.textContent = "Impossible d'enregistrer votre vote : " + err.message;
        errBox.style.display = 'block';
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Valider mon évaluation unique';
      }
    });

    updateProgress();
  </script>
</body>
</html>`;
}

function renderResultatsPage() {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mur des Résultats Live — MOSAIK Market SOA 2026</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --ink: #0F172A;
      --ink-2: #334155;
      --muted: #64748B;
      --indigo: #4F46E5;
      --indigo-dark: #312E81;
      --sky: #0284C7;
      --emerald: #059669;
      --amber: #D97706;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(65% 50% at 8% 8%, rgba(129, 140, 248, 0.28), transparent 65%),
        radial-gradient(55% 50% at 92% 14%, rgba(56, 189, 248, 0.25), transparent 65%),
        linear-gradient(135deg, #DCE7FF 0%, #EAF1FF 38%, #E2F3FE 72%, #EDE9FE 100%);
      padding: 24px 28px 36px;
      position: relative;
      overflow-x: hidden;
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      background-image:
        linear-gradient(to right, rgba(79, 70, 229, 0.04) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(79, 70, 229, 0.04) 1px, transparent 1px);
      background-size: 36px 36px;
      pointer-events: none;
      z-index: 0;
    }
    #confettiCanvas {
      position: fixed; inset: 0; pointer-events: none; z-index: 90;
      width: 100%; height: 100%;
    }
    .live-toast {
      position: fixed; top: 18px; left: 50%; transform: translate(-50%, -130%);
      z-index: 95;
      display: inline-flex; align-items: center; gap: 10px;
      padding: 12px 22px; border-radius: 999px;
      background: linear-gradient(135deg, #047857, #059669, #0284C7);
      color: #FFFFFF; font-weight: 800; font-size: 14.5px;
      box-shadow: 0 18px 38px -8px rgba(5, 150, 105, 0.55);
      transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;
      opacity: 0; pointer-events: none; white-space: nowrap;
    }
    .live-toast.show { transform: translate(-50%, 0); opacity: 1; }
    .wrap {
      position: relative; z-index: 1;
      max-width: 1220px; margin: 0 auto;
      display: flex; flex-direction: column; gap: 18px;
    }
    .top-bar {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 14px;
    }
    .eyebrow {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 5px 14px; border-radius: 999px;
      background: rgba(5, 150, 105, 0.12); color: #065F46;
      border: 1px solid rgba(5, 150, 105, 0.3);
      font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
    }
    .live-dot {
      width: 8px; height: 8px; border-radius: 50%; background: var(--emerald);
      animation: pulse 1.8s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(5, 150, 105, 0.6); }
      70% { box-shadow: 0 0 0 8px rgba(5, 150, 105, 0); }
      100% { box-shadow: 0 0 0 0 rgba(5, 150, 105, 0); }
    }
    h1 {
      font-family: 'Space Grotesk', 'Plus Jakarta Sans', sans-serif;
      font-size: clamp(24px, 2.7vw, 36px); font-weight: 700; letter-spacing: -0.025em;
      margin-top: 6px;
    }
    .brand {
      background: linear-gradient(120deg, #312E81 0%, #4F46E5 45%, #0284C7 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
    }
    .top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .ctrl-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px; border-radius: 12px; border: 1.5px solid #C7D2FE;
      background: rgba(255,255,255,0.92); color: var(--indigo-dark);
      font-family: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer;
      box-shadow: 0 6px 14px -6px rgba(30,27,75,0.14); transition: all 0.2s ease;
    }
    .ctrl-btn:hover { transform: translateY(-1px); border-color: var(--indigo); background: #FFFFFF; }
    .ctrl-btn.on { background: #4F46E5; color: #FFFFFF; border-color: #4F46E5; }

    .grid-top {
      display: grid; grid-template-columns: 0.92fr 1.08fr; gap: 18px;
    }
    @media (max-width: 860px) { .grid-top { grid-template-columns: 1fr; } }
    .glass {
      background: rgba(255, 255, 255, 0.90);
      backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      border: 1.5px solid rgba(255, 255, 255, 0.96);
      border-radius: 22px; padding: 20px 24px;
      box-shadow: 0 16px 36px -12px rgba(30, 27, 75, 0.14);
    }
    .score-hero { display: flex; align-items: center; justify-content: space-between; gap: 18px; }
    .score-num {
      font-family: 'Space Grotesk', sans-serif;
      font-size: clamp(46px, 5vw, 64px); font-weight: 700; line-height: 1;
      color: var(--indigo-dark); letter-spacing: -0.03em;
      transition: transform 0.3s ease;
    }
    .score-num.bump { transform: scale(1.08); color: var(--emerald); }
    .score-stars { display: inline-flex; gap: 4px; margin-top: 8px; color: #F59E0B; }
    .score-sub { font-size: 13.5px; font-weight: 700; color: var(--muted); margin-top: 4px; }
    .votes-badge {
      padding: 14px 20px; border-radius: 18px;
      background: linear-gradient(135deg, #EEF2FF, #E0F2FE);
      border: 1.5px solid #C7D2FE; text-align: center; min-width: 118px;
    }
    .votes-badge strong { display: block; font-family: 'Space Grotesk', sans-serif; font-size: 32px; font-weight: 700; color: var(--indigo); line-height: 1; }
    .votes-badge span { font-size: 12px; font-weight: 800; color: var(--indigo-dark); }

    .bar-row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-lbl { display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 700; color: var(--ink-2); }
    .bar-track { height: 12px; border-radius: 999px; background: #E2E8F0; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; transition: width 0.65s cubic-bezier(0.22, 1, 0.36, 1); }
    .fill-arch { background: linear-gradient(90deg, #4F46E5, #818CF8); }
    .fill-ux   { background: linear-gradient(90deg, #0284C7, #38BDF8); }
    .fill-demo { background: linear-gradient(90deg, #059669, #34D399); }

    .feed-head {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 10px; margin-bottom: 14px;
    }
    .feed-title { font-size: 16.5px; font-weight: 800; color: var(--ink); }
    .filter-pills { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
    .f-pill {
      padding: 6px 12px; border-radius: 999px; border: 1.5px solid #CBD5E1;
      background: #FFFFFF; color: var(--ink-2); font-size: 12px; font-weight: 700;
      cursor: pointer; transition: all 0.18s ease;
    }
    .f-pill.active { background: #312E81; color: #FFFFFF; border-color: #312E81; }

    .feed-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px;
    }
    .comment-card {
      background: rgba(255, 255, 255, 0.96);
      border: 1.5px solid #E2E8F0;
      border-radius: 18px; padding: 15px 17px;
      display: flex; flex-direction: column; gap: 8px;
      box-shadow: 0 10px 24px -10px rgba(15, 23, 42, 0.1);
      transition: transform 0.25s ease, box-shadow 0.25s ease;
    }
    .comment-card:hover { transform: translateY(-2px); box-shadow: 0 16px 32px -10px rgba(30, 27, 75, 0.16); }
    .comment-card.vip-jury {
      background: linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 55%, #EEF2FF 100%);
      border: 2px solid #F59E0B;
      box-shadow: 0 14px 30px -8px rgba(217, 119, 6, 0.22);
    }
    .comment-card.is-new {
      animation: popNewCard 0.55s cubic-bezier(0.22, 1, 0.36, 1), newGlow 3.2s ease-out;
    }
    @keyframes popNewCard {
      from { opacity: 0; transform: translateY(-14px) scale(0.94); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes newGlow {
      0%   { box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.45), 0 14px 30px -8px rgba(5, 150, 105, 0.3); border-color: #10B981; }
      100% { box-shadow: 0 10px 24px -10px rgba(15, 23, 42, 0.1); }
    }
    .c-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .c-author { font-weight: 800; font-size: 14.5px; color: var(--ink); }
    .c-score {
      font-size: 12.2px; font-weight: 800; padding: 3px 10px; border-radius: 999px;
      background: #FEF3C7; color: #92400E;
    }
    .c-role {
      font-size: 11px; font-weight: 800; color: var(--indigo-dark);
      background: #EEF2FF; padding: 3px 9px; border-radius: 999px; display: inline-block; width: fit-content;
    }
    .vip-jury .c-role { background: #FEF3C7; color: #92400E; }
    .c-body { font-size: 13.5px; color: var(--ink-2); line-height: 1.48; }
    .c-time { font-size: 11px; color: var(--muted); font-weight: 600; margin-top: auto; }
    .empty-state {
      grid-column: 1 / -1; text-align: center; padding: 40px 18px;
      color: var(--muted); font-weight: 600; font-size: 14.5px;
      background: rgba(255, 255, 255, 0.72); border-radius: 16px;
      border: 1.5px dashed #CBD5E1;
    }
  </style>
</head>
<body>
  <canvas id="confettiCanvas"></canvas>
  <div class="live-toast" id="liveToast">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
    <span id="liveToastMsg">Nouvelle évaluation reçue !</span>
  </div>

  <div class="wrap">
    <header class="top-bar">
      <div>
        <div class="eyebrow"><span class="live-dot"></span>Mur d'Évaluation Temps Réel • Soutenance SOA 2026</div>
        <h1><span class="brand">MOSAIK Market</span> — Retours de la Classe &amp; Jury</h1>
      </div>
      <div class="top-actions">
        <button type="button" class="ctrl-btn" id="soundBtn" onclick="toggleSound()">Son : OFF</button>
        <button type="button" class="ctrl-btn" onclick="toggleFullscreen()">Plein écran</button>
        <span class="eyebrow" style="background:rgba(79,70,229,0.1); color:#312E81; border-color:rgba(79,70,229,0.22);">Vue Présentateur</span>
      </div>
    </header>

    <div class="grid-top">
      <div class="glass score-hero">
        <div>
          <div class="score-num" id="avgNum">— / 5</div>
          <div class="score-stars" id="avgStars"></div>
          <div class="score-sub">Note globale pondérée en direct</div>
        </div>
        <div class="votes-badge">
          <strong id="votesCount">0</strong>
          <span>Évaluations</span>
        </div>
      </div>

      <div class="glass">
        <div class="bar-row">
          <div class="bar-lbl"><span>1. Architecture SOA &amp; Protocoles</span><span id="cArchTxt">0.0 / 5</span></div>
          <div class="bar-track"><div class="bar-fill fill-arch" id="cArchBar" style="width:0%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-lbl"><span>2. Design UX &amp; Mobile PWA</span><span id="cUxTxt">0.0 / 5</span></div>
          <div class="bar-track"><div class="bar-fill fill-ux" id="cUxBar" style="width:0%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-lbl"><span>3. Démo &amp; Maîtrise Technique</span><span id="cDemoTxt">0.0 / 5</span></div>
          <div class="bar-track"><div class="bar-fill fill-demo" id="cDemoBar" style="width:0%"></div></div>
        </div>
      </div>
    </div>

    <section class="glass">
      <div class="feed-head">
        <div>
          <span class="feed-title">Avis &amp; Commentaires en Direct</span>
          <span style="font-size:12px; font-weight:600; color:var(--muted); margin-left:10px;" id="lastSync">Synchronisation auto (2 s)</span>
        </div>
        <div class="filter-pills" id="filterPills">
          <button type="button" class="f-pill active" data-filter="ALL">Tous</button>
          <button type="button" class="f-pill" data-filter="JURY">Encadrante / Jury</button>
          <button type="button" class="f-pill" data-filter="Étudiant">Étudiants</button>
          <button type="button" class="f-pill" data-filter="Étudiante">Étudiantes</button>
        </div>
      </div>
      <div class="feed-grid" id="feedGrid">
        <div class="empty-state">En attente des premières évaluations via le QR Code 2...</div>
      </div>
    </section>
  </div>

  <script>
    let initialLoaded = false;
    const seenIds = new Set();
    let activeFilter = 'ALL';
    let lastData = { totalVotes: 0, averageScore: 0, criteria: { arch: 0, ux: 0, demo: 0 }, entries: [] };
    let soundEnabled = false;
    let audioCtx = null;

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }

    function toggleFullscreen() {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    }

    function toggleSound() {
      soundEnabled = !soundEnabled;
      const btn = document.getElementById('soundBtn');
      btn.textContent = soundEnabled ? 'Son : ON' : 'Son : OFF';
      btn.classList.toggle('on', soundEnabled);
      if (soundEnabled && !audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
    }

    function playChime() {
      if (!soundEnabled || !audioCtx) return;
      try {
        const now = audioCtx.currentTime;
        [587.33, 880].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          gain.gain.setValueAtTime(0.08, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.35);
          osc.connect(gain); gain.connect(audioCtx.destination);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.36);
        });
      } catch {}
    }

    /* Pure-JS Confetti Burst on New Vote */
    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    let confettiParticles = [];
    let animRunning = false;
    function launchConfetti() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const colors = ['#4F46E5', '#0284C7', '#10B981', '#F59E0B', '#8B5CF6'];
      for (let i = 0; i < 65; i++) {
        confettiParticles.push({
          x: canvas.width * (0.25 + Math.random() * 0.5),
          y: 20 + Math.random() * 40,
          vx: (Math.random() - 0.5) * 9,
          vy: Math.random() * 4 + 2,
          size: 5 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.2,
          color: colors[i % colors.length],
          life: 1
        });
      }
      if (!animRunning) {
        animRunning = true;
        requestAnimationFrame(stepConfetti);
      }
    }
    function stepConfetti() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiParticles = confettiParticles.filter(p => p.life > 0.02);
      for (const p of confettiParticles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16;
        p.rot += p.vr;
        p.life -= 0.014;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (confettiParticles.length > 0) requestAnimationFrame(stepConfetti);
      else animRunning = false;
    }

    let toastTimer = null;
    function showLiveToast(entry) {
      const el = document.getElementById('liveToast');
      const msg = document.getElementById('liveToastMsg');
      msg.textContent = 'Nouvel avis : ' + entry.author + ' (' + entry.role + ') — ★ ' + Number(entry.average).toFixed(1) + '/5';
      el.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
    }

    function renderStarRow(score) {
      const full = Math.round(score);
      let out = '';
      for (let i = 1; i <= 5; i++) {
        out += '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (i <= full ? '#F59E0B' : '#CBD5E1') + '"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
      }
      return out;
    }

    function renderFeed(newIdsSet) {
      const grid = document.getElementById('feedGrid');
      const rawEntries = lastData.entries || [];
      const filtered = rawEntries.filter((e) => {
        if (activeFilter === 'ALL') return true;
        if (activeFilter === 'JURY') return String(e.role).includes('Ghada');
        return e.role === activeFilter;
      });
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-state">' + (rawEntries.length === 0 ? 'En attente des premières évaluations via le QR Code 2...' : 'Aucun avis pour ce filtre pour le moment.') + '</div>';
        return;
      }
      grid.innerHTML = filtered.map((e) => {
        const isJury = String(e.role).includes('Ghada');
        const isNew = newIdsSet.has(e.id);
        const timeStr = new Date(e.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const commentHtml = e.comment
          ? '<p class="c-body">' + esc(e.comment) + '</p>'
          : '<p class="c-body" style="color:var(--muted); font-style:italic;">Évaluation par étoiles uniquement</p>';
        return '<article class="comment-card' + (isJury ? ' vip-jury' : '') + (isNew ? ' is-new' : '') + '">'
          + '<div class="c-head"><span class="c-author">' + esc(e.author) + '</span><span class="c-score">★ ' + Number(e.average).toFixed(1) + ' / 5</span></div>'
          + '<div><span class="c-role">' + esc(e.role || 'Étudiant') + '</span></div>'
          + commentHtml
          + '<div class="c-time">Arch ' + e.arch + '/5 · UX ' + e.ux + '/5 · Démo ' + e.demo + '/5 · ' + timeStr + '</div>'
          + '</article>';
      }).join('');
    }

    document.querySelectorAll('.f-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.f-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.filter;
        renderFeed(new Set());
      });
    });

    async function refresh() {
      try {
        const res = await fetch('/api/feedback', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        lastData = data;

        const newEntries = [];
        const newIds = new Set();
        for (const e of (data.entries || [])) {
          if (!seenIds.has(e.id)) {
            seenIds.add(e.id);
            if (initialLoaded) {
              newEntries.push(e);
              newIds.add(e.id);
            }
          }
        }
        initialLoaded = true;

        document.getElementById('votesCount').textContent = String(data.totalVotes || 0);
        const avgEl = document.getElementById('avgNum');
        avgEl.textContent = data.totalVotes > 0 ? Number(data.averageScore).toFixed(1) + ' / 5' : '— / 5';
        document.getElementById('avgStars').innerHTML = data.totalVotes > 0 ? renderStarRow(data.averageScore) : '';

        const arch = Number(data.criteria?.arch || 0);
        const ux   = Number(data.criteria?.ux || 0);
        const demo = Number(data.criteria?.demo || 0);

        document.getElementById('cArchTxt').textContent = arch.toFixed(1) + ' / 5';
        document.getElementById('cUxTxt').textContent   = ux.toFixed(1) + ' / 5';
        document.getElementById('cDemoTxt').textContent = demo.toFixed(1) + ' / 5';

        document.getElementById('cArchBar').style.width = ((arch / 5) * 100) + '%';
        document.getElementById('cUxBar').style.width   = ((ux / 5) * 100) + '%';
        document.getElementById('cDemoBar').style.width = ((demo / 5) * 100) + '%';

        if (newEntries.length > 0) {
          avgEl.classList.add('bump');
          setTimeout(() => avgEl.classList.remove('bump'), 650);
          showLiveToast(newEntries[0]);
          launchConfetti();
          playChime();
        }

        renderFeed(newIds);
        document.getElementById('lastSync').textContent = 'Mis à jour à ' + new Date().toLocaleTimeString('fr-FR');
      } catch {}
    }
    refresh();
    setInterval(refresh, 2000);
  </script>
</body>
</html>`;
}

function readLiveUrlsFromFile() {
  const filePath = path.join(REPO_ROOT, "presentation", "live-urls.js");
  const defaults = {
    ok: true,
    liveUrl: "https://github.com/moatazz12/Projet-SOA-Ecommerce",
    evalUrl: "http://localhost:3099/evaluer",
    resultsUrl: "http://localhost:3099/resultats",
    mode: "standby"
  };
  try {
    if (!fs.existsSync(filePath)) return defaults;
    const raw = fs.readFileSync(filePath, "utf8");
    const pick = (key, fb) => {
      const m = raw.match(new RegExp(`window\\.${key}\\s*=\\s*"([^"]*)"`));
      return m ? m[1] : fb;
    };
    return {
      ok: true,
      liveUrl: pick("MOSAIK_LIVE_URL", defaults.liveUrl),
      evalUrl: pick("MOSAIK_EVAL_URL", defaults.evalUrl),
      resultsUrl: pick("MOSAIK_RESULTS_URL", defaults.resultsUrl),
      mode: pick("MOSAIK_LIVE_MODE", defaults.mode)
    };
  } catch {
    return defaults;
  }
}

function proxyRequest(req, res) {
  const headers = { ...req.headers };
  headers.host = targetUrl.host;
  headers["x-forwarded-host"] = targetUrl.host;
  headers["x-forwarded-proto"] = "http";
  // Strip browser Origin / Referer from Cloudflare/ngrok tunnels so Spring Cloud Gateway CORS does not reject with 403
  delete headers.origin;
  delete headers.referer;
  delete headers["x-forwarded-for"];
  delete headers["cf-connecting-ip"];
  delete headers["cf-ray"];
  delete headers["cf-visitor"];

  const proxyReq = http.request(
    {
      hostname: targetUrl.hostname,
      port: targetUrl.port || (targetUrl.protocol === "https:" ? 443 : 80),
      path: req.url,
      method: req.method,
      headers
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on("error", (err) => {
    if (res.headersSent) {
      res.end();
      return;
    }
    const wantsJson = (req.url || "").startsWith("/api/") || (req.headers.accept || "").includes("application/json");
    if (wantsJson) {
      sendJson(res, 502, {
        error: "MOSAIK_TARGET_UNREACHABLE",
        target: MOSAIK_TARGET,
        detail: err.message
      });
    } else {
      sendHtml(
        res,
        502,
        `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"/><title>MOSAIK Hub — Cible hors ligne</title>
        <style>body{font-family:system-ui,sans-serif;background:#EEF2FF;color:#0F172A;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;}
        .box{max-width:480px;background:#fff;border-radius:18px;padding:24px;box-shadow:0 12px 30px rgba(30,27,75,.12);border:1px solid #C7D2FE;}
        h1{font-size:20px;color:#312E81;margin-bottom:8px;}p{font-size:14px;color:#334155;line-height:1.5;}
        </style>
        </head><body><div class="box"><h1>MOSAIK Market en attente</h1>
        <p>Le serveur cible <code>${MOSAIK_TARGET}</code> ne répond pas encore. Démarrez Kubernetes ou Docker Compose sur le port :3000.</p>
        </div></body></html>`
      );
    }
  });

  req.pipe(proxyReq, { end: true });
}

const server = http.createServer(async (req, res) => {
  const reqPath = (req.url || "/").split("?")[0];

  if (req.method === "GET" && ASSET_MAP[reqPath]) {
    const asset = ASSET_MAP[reqPath];
    try {
      const buf = fs.readFileSync(asset.file);
      res.writeHead(200, {
        "Content-Type": asset.type,
        "Cache-Control": "public, max-age=86400"
      });
      res.end(buf);
    } catch {
      res.writeHead(404);
      res.end();
    }
    return;
  }

  if (reqPath === "/api/live-urls") {
    if (req.method === "OPTIONS") {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }
    if (!isLoopbackClient(req)) {
      sendJson(res, 403, { error: "ACCESS_RESTRICTED_TO_PRESENTER" }, true);
      return;
    }
    sendJson(res, 200, readLiveUrlsFromFile(), true);
    return;
  }

  if (reqPath === "/api/feedback") {
    if (req.method === "OPTIONS") {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === "GET") {
      if (!isLoopbackClient(req)) {
        sendJson(res, 403, { error: "ACCESS_RESTRICTED_TO_PRESENTER" }, true);
        return;
      }
      sendJson(res, 200, computeSummary(), true);
      return;
    }
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const cookies = parseCookies(req);
        let voterId = cleanText(cookies.mosaik_voter_id, 64, "");
        const fallbackToken = cleanText(body.voterToken, 64, "");
        let extraHeaders = {};

        if (!voterId) {
          voterId = fallbackToken || crypto.randomUUID();
          extraHeaders["Set-Cookie"] = `mosaik_voter_id=${encodeURIComponent(voterId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=259200`;
        }

        const existing = findEntryByVoter(voterId, fallbackToken);
        if (existing) {
          sendJson(
            res,
            409,
            {
              ok: false,
              alreadyVoted: true,
              error: "Vous avez déjà soumis votre évaluation.",
              existingEntry: sanitizePublicEntry(existing)
            },
            true,
            extraHeaders
          );
          return;
        }

        const role = cleanText(body.role, 60, "");
        if (!ALLOWED_ROLES.has(role)) {
          sendJson(
            res,
            400,
            { ok: false, error: "Profil invalide. Choisissez Dr. Ing. Ghada Feki, Étudiant ou Étudiante." },
            true,
            extraHeaders
          );
          return;
        }

        const author = cleanText(body.author, 60, "");
        if (author.length < 2) {
          sendJson(
            res,
            400,
            { ok: false, error: "Le nom et prénom sont obligatoires (2 caractères minimum)." },
            true,
            extraHeaders
          );
          return;
        }

        const arch = clampRating(body.arch);
        const ux = clampRating(body.ux);
        const demo = clampRating(body.demo);
        if (arch === null || ux === null || demo === null) {
          sendJson(
            res,
            400,
            { ok: false, error: "Veuillez attribuer les 3 notes en étoiles (de 1 à 5)." },
            true,
            extraHeaders
          );
          return;
        }

        const entry = {
          id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
          voterId,
          author,
          role,
          arch,
          ux,
          demo,
          average: Number(((arch + ux + demo) / 3).toFixed(2)),
          comment: cleanText(body.comment, 500, ""),
          createdAt: new Date().toISOString()
        };
        feedbackEntries.push(entry);
        saveFeedback();
        sendJson(
          res,
          201,
          { ok: true, entry: sanitizePublicEntry(entry) },
          true,
          extraHeaders
        );
      } catch (err) {
        const code = err.message === "PAYLOAD_TOO_LARGE" ? 413 : 400;
        sendJson(res, code, { ok: false, error: err.message }, true);
      }
      return;
    }
    sendJson(res, 405, { ok: false, error: "Method Not Allowed" }, true);
    return;
  }

  if (req.method === "GET" && reqPath === "/evaluer") {
    const cookies = parseCookies(req);
    let voterId = cleanText(cookies.mosaik_voter_id, 64, "");
    let extraHeaders = {};
    if (!voterId) {
      voterId = crypto.randomUUID();
      extraHeaders["Set-Cookie"] = `mosaik_voter_id=${encodeURIComponent(voterId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=259200`;
    }
    const existing = findEntryByVoter(voterId, "");
    sendHtml(res, 200, renderEvaluerPage(existing), extraHeaders);
    return;
  }

  if (req.method === "GET" && reqPath === "/resultats") {
    if (!isLoopbackClient(req)) {
      res.writeHead(302, { Location: "/evaluer" });
      res.end();
      return;
    }
    sendHtml(res, 200, renderResultatsPage());
    return;
  }

  proxyRequest(req, res);
});

server.listen(HUB_PORT, "0.0.0.0", () => {
  console.log(`[MOSAIK Live Hub] Ecoute sur http://127.0.0.1:${HUB_PORT}`);
  console.log(`[MOSAIK Live Hub] Cible proxy : ${MOSAIK_TARGET}`);
  console.log(`[MOSAIK Live Hub] Evaluation  : http://127.0.0.1:${HUB_PORT}/evaluer`);
  console.log(`[MOSAIK Live Hub] Resultats   : http://127.0.0.1:${HUB_PORT}/resultats (local uniquement)`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
