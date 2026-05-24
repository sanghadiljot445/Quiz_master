/* ============================================================
   QuizMaster — app.js
   Loads quizzes from quizzes.json, drives all UI logic.
   ============================================================ */

const DIFF_CLASS = { Beginner: "diff-b", Intermediate: "diff-i", Advanced: "diff-a" };
const DIFF_COLOR = { Beginner: "#3dffc0", Intermediate: "#f5c842", Advanced: "#ff5e5b" };
const LETTERS    = ["A", "B", "C", "D"];

/* ── STATE ── */
let QUIZZES    = [];
let activeQuiz = null;
let curQ       = 0;
let score      = 0;
let answered   = false;
let activeFilter = "all";

/* ── UTILS ── */
function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function show(name) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById("screen-" + name).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "leaderboard") renderLB();
}

/* ── NAVIGATION (data-screen delegation) ── */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-screen]");
  if (b) show(b.dataset.screen);
});
document.getElementById("nav-logo").addEventListener("click", () => show("home"));

/* ══════════════════════════════════════════
   INIT — fetch quiz data then build home
   ══════════════════════════════════════════ */
async function init() {
  try {
    const res  = await fetch("quizzes.json");
    QUIZZES    = await res.json();
  } catch (err) {
    console.error("Could not load quizzes.json:", err);
    document.getElementById("quiz-grid").innerHTML =
      '<p style="color:var(--accent2);padding:20px">Failed to load quiz data. Make sure quizzes.json is in the same folder.</p>';
    return;
  }

  renderHome();
  buildLBFilters();
}

/* ══ HOME ══ */
function renderHome() {
  const grid = document.getElementById("quiz-grid");
  grid.innerHTML = "";

  QUIZZES.forEach(quiz => {
    const card = document.createElement("div");
    card.className = "quiz-card";
    card.style.setProperty("--ca", DIFF_COLOR[quiz.difficulty] || "#f5c842");
    card.innerHTML = `
      <div class="card-head">
        <span class="card-sub">${esc(quiz.subject)}</span>
        <span class="diff ${DIFF_CLASS[quiz.difficulty] || ""}">${esc(quiz.difficulty)}</span>
      </div>
      <h3 class="card-title">${esc(quiz.title)}</h3>
      <p class="card-meta">${quiz.questions.length} questions</p>
      <span class="card-arrow">→</span>`;
    card.addEventListener("click", () => openDetails(quiz.id));
    grid.appendChild(card);
  });
}

/* ══ DETAILS ══ */
function openDetails(id) {
  const quiz = QUIZZES.find(q => q.id === id);
  if (!quiz) return;
  activeQuiz = quiz;

  const ac    = DIFF_COLOR[quiz.difficulty] || "#f5c842";
  const badge = document.getElementById("det-badge");
  badge.textContent = quiz.difficulty;
  badge.className   = `det-badge ${DIFF_CLASS[quiz.difficulty] || ""}`;

  document.getElementById("det-title").textContent   = quiz.title;
  document.getElementById("det-subject").textContent = quiz.subject;
  document.getElementById("det-desc").textContent    = quiz.description;
  document.getElementById("det-meta").innerHTML = `
    <div class="meta-chip">Questions: <strong>${quiz.questions.length}</strong></div>
    <div class="meta-chip">Subject: <strong>${esc(quiz.subject)}</strong></div>
    <div class="meta-chip">Difficulty: <strong style="color:${ac}">${esc(quiz.difficulty)}</strong></div>`;

  show("details");
}

document.getElementById("btn-start").addEventListener("click", () => {
  if (activeQuiz) startQuiz();
});

/* ══ QUIZ ENGINE ══ */
function startQuiz() {
  curQ     = 0;
  score    = 0;
  answered = false;
  show("question");
  renderQ();
}

function renderQ() {
  const quiz  = activeQuiz;
  const q     = quiz.questions[curQ];
  const total = quiz.questions.length;
  const pct   = (curQ / total) * 100;

  document.getElementById("prog-fill").style.width  = pct + "%";
  document.getElementById("prog-glow").style.width  = pct + "%";
  document.getElementById("prog-label").textContent = `Question ${curQ + 1} of ${total}`;
  document.getElementById("prog-score").textContent = `Score: ${score}`;
  document.getElementById("q-num").textContent      = String(curQ + 1).padStart(2, "0");
  document.getElementById("q-text").textContent     = q.q;

  /* re-trigger enter animation */
  const card = document.getElementById("q-card");
  card.style.animation = "none";
  void card.offsetWidth;
  card.style.animation = "";

  const opts = document.getElementById("opts");
  opts.innerHTML = "";
  q.opts.forEach((txt, i) => {
    const btn = document.createElement("button");
    btn.className = "opt";
    btn.innerHTML = `<span class="opt-letter">${LETTERS[i]}</span>${esc(txt)}`;
    btn.addEventListener("click", () => pick(btn, i));
    opts.appendChild(btn);
  });

  const nxt     = document.getElementById("btn-next");
  nxt.disabled  = true;
  nxt.textContent = curQ === total - 1 ? "See Results →" : "Next →";
  answered = false;
}

function pick(selBtn, selIdx) {
  if (answered) return;
  answered = true;

  const correct = activeQuiz.questions[curQ].a;

  document.querySelectorAll(".opt").forEach((b, i) => {
    b.disabled = true;
    const ltr  = b.querySelector(".opt-letter");
    if (i === correct) {
      b.classList.add("ok");
      ltr.textContent = "✓";
    } else if (i === selIdx) {
      b.classList.add("no");
      ltr.textContent = "✕";
    }
  });

  if (selIdx === correct) {
    score++;
    document.getElementById("prog-score").textContent = `Score: ${score}`;
  }

  document.getElementById("btn-next").disabled = false;
}

document.getElementById("btn-next").addEventListener("click", () => {
  if (!answered) return;
  curQ++;
  if (curQ < activeQuiz.questions.length) {
    renderQ();
  } else {
    document.getElementById("prog-fill").style.width = "100%";
    document.getElementById("prog-glow").style.width = "100%";
    setTimeout(showResults, 300);
  }
});

/* ══ RESULTS ══ */
function showResults() {
  const total = activeQuiz.questions.length;
  const pct   = Math.round((score / total) * 100);
  const icon  = pct >= 80 ? "🏆" : pct >= 50 ? "👍" : "📚";

  document.getElementById("res-icon").textContent    = icon;
  document.getElementById("res-qtitle").textContent  = activeQuiz.title;
  document.getElementById("score-n").textContent     = score;
  document.getElementById("score-n").style.color     = pct >= 80 ? "var(--accent3)" : pct >= 50 ? "var(--accent)" : "var(--accent2)";
  document.getElementById("score-d").textContent     = `/ ${total}`;
  document.getElementById("score-pct").textContent   = `${pct}% correct`;

  document.getElementById("player-name").value       = "";
  document.getElementById("save-msg").textContent    = "";
  document.getElementById("btn-save").disabled       = false;
  document.getElementById("player-name").disabled   = false;

  show("results");
}

document.getElementById("btn-save").addEventListener("click", () => {
  const name = document.getElementById("player-name").value.trim();
  const msg  = document.getElementById("save-msg");

  if (!name) {
    msg.textContent  = "Please enter your name.";
    msg.style.color  = "var(--accent2)";
    return;
  }

  const total = activeQuiz.questions.length;
  const entry = {
    name,
    quizId:    activeQuiz.id,
    quizTitle: activeQuiz.title,
    score,
    total,
    pct:  Math.round((score / total) * 100),
    date: new Date().toLocaleDateString(),
    ts:   Date.now()
  };

  const scores = getScores();
  scores.push(entry);
  localStorage.setItem("qm_scores", JSON.stringify(scores));

  msg.textContent = "✓ Score saved!";
  msg.style.color = "var(--accent3)";
  document.getElementById("btn-save").disabled    = true;
  document.getElementById("player-name").disabled = true;
});

document.getElementById("btn-lb").addEventListener("click", () => show("leaderboard"));

/* ══ LEADERBOARD ══ */
function buildLBFilters() {
  const c = document.getElementById("lb-filters");
  /* clear any old dynamic buttons (keep the static "All" button) */
  c.querySelectorAll(".filt:not([data-filter='all'])").forEach(b => b.remove());

  QUIZZES.forEach(quiz => {
    const b = document.createElement("button");
    b.className      = "filt";
    b.dataset.filter = quiz.id;
    b.textContent    = quiz.title;
    c.appendChild(b);
  });

  c.addEventListener("click", e => {
    const b = e.target.closest(".filt");
    if (!b) return;
    c.querySelectorAll(".filt").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    activeFilter = b.dataset.filter;
    renderLB();
  });
}

function getScores() {
  try { return JSON.parse(localStorage.getItem("qm_scores")) || []; }
  catch { return []; }
}

function renderLB() {
  const all  = getScores();
  const list = activeFilter === "all"
    ? all
    : all.filter(s => s.quizId === activeFilter);

  list.sort((a, b) => b.pct - a.pct || b.score - a.score);

  const tbody = document.getElementById("lb-body");
  const empty = document.getElementById("lb-empty");
  tbody.innerHTML = "";

  if (!list.length) { empty.style.display = "block"; return; }
  empty.style.display = "none";

  list.forEach((e, i) => {
    const rank = i + 1;
    const rl   = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : rank;
    const pc   = e.pct >= 80 ? "var(--accent3)" : e.pct >= 50 ? "var(--accent)" : "var(--accent2)";
    const tr   = document.createElement("tr");
    tr.innerHTML = `
      <td class="lb-rank ${rank <= 3 ? "r" + rank : ""}">${rl}</td>
      <td><strong>${esc(e.name)}</strong></td>
      <td style="color:var(--muted);font-size:13px">${esc(e.quizTitle)}</td>
      <td><strong>${e.score}</strong> <span style="color:var(--muted)">/ ${e.total}</span></td>
      <td><span class="pct-badge" style="background:${pc}22;color:${pc}">${e.pct}%</span></td>
      <td style="color:var(--muted);font-size:13px">${e.date}</td>`;
    tbody.appendChild(tr);
  });
}

document.getElementById("btn-clear").addEventListener("click", () => {
  if (confirm("Clear ALL saved scores? This cannot be undone.")) {
    localStorage.removeItem("qm_scores");
    renderLB();
  }
});

/* ── BOOT ── */
init();
