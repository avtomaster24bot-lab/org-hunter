/* «Разведать»: запуск workflow «Ресёрч лидов и КП» через GitHub API прямо с сайта и показ результатов. */
(() => {
"use strict";
const OWNER = "avtomaster24bot-lab", REPO = "org-hunter", WF = "research.yml", API = "https://api.github.com";
const $ = s => document.querySelector(s);
const { esc, enc } = window.OH;
const TK = "oh:ghToken", PENDING = "oh:pendingRun";
const token = () => localStorage.getItem(TK) || "";
const PER_LEAD = 25, OVERHEAD = 50, MAX_LEADS = 30, MAX_CHARS = 60000;

async function gh(path, opt = {}) {
  const h = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opt.headers || {}) };
  if (token() && !opt.anon) h.Authorization = "Bearer " + token();
  const r = await fetch(API + path, { ...opt, headers: h, cache: "no-store" });
  if (!r.ok && r.status !== 204) {
    let m = ""; try { m = (await r.json()).message || ""; } catch (e) {}
    const err = new Error(`GitHub ${r.status}${m ? ": " + m : ""}`); err.status = r.status; throw err;
  }
  return r;
}
const raw = path => gh(`/repos/${OWNER}/${REPO}/contents/${path}?ref=main&t=${Date.now()}`, { headers: { Accept: "application/vnd.github.raw+json" } });
async function rawJson(path) {
  try { return await (await raw(path)).json(); }
  catch (e) { // без ключа / лимит API — через raw.githubusercontent
    if (e.status === 404) throw e;
    const r = await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/main/${path}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error("Не удалось загрузить " + path + " (" + r.status + ")"); return r.json();
  }
}

/* ---------- подключение GitHub ---------- */
const dlg = $("#ghDlg");
function refreshGhBtn() { $("#ghBtn").textContent = token() ? "✅ GitHub подключён" : "🔑 Подключить GitHub"; }
document.querySelectorAll(".ghConnect").forEach(b => b.addEventListener("click", () => {
  $("#ghToken").value = ""; $("#ghState").innerHTML = token() ? '<span class="ok">Ключ сохранён в этом браузере.</span>' : "Ключ не подключён.";
  dlg.showModal();
}));
$("#ghSave").addEventListener("click", async () => {
  const v = $("#ghToken").value.trim();
  if (!/^(github_pat_|ghp_|gho_)[A-Za-z0-9_]{20,}$/.test(v)) { $("#ghState").innerHTML = '<span class="bad">Это не похоже на ключ GitHub (должен начинаться с github_pat_).</span>'; return; }
  $("#ghState").textContent = "Проверяю…";
  const old = token(); localStorage.setItem(TK, v);
  try {
    await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${WF}`);
    $("#ghState").innerHTML = '<span class="ok">✅ Подключено. Теперь можно нажимать «🔎 Разведать».</span>'; $("#ghToken").value = ""; refreshGhBtn();
  } catch (e) {
    old ? localStorage.setItem(TK, old) : localStorage.removeItem(TK);
    $("#ghState").innerHTML = `<span class="bad">Ключ не подошёл (${esc(e.message)}). Проверьте, что выбран репозиторий org-hunter и Actions: Read and write.</span>`;
  }
});
$("#ghDel").addEventListener("click", () => { localStorage.removeItem(TK); $("#ghState").innerHTML = "Ключ удалён из этого браузера."; refreshGhBtn(); });
refreshGhBtn();

/* ---------- запуск ---------- */
function trimLead(l) {
  const cut = (s, n) => (s || "").slice(0, n), soc = {};
  for (const [k, v] of Object.entries(l.socials || {})) soc[k] = v.slice(0, 2);
  return { name: cut(l.name, 120), category: l.category, city: l.city, address: cut(l.address, 160), phones: l.phones.slice(0, 3), websites: l.websites.slice(0, 2),
    emails: l.emails.slice(0, 2), hours: cut(l.hours, 120), socials: soc, description: cut(l.description, 200), lat: l.lat, lon: l.lon, osm_url: l.osm_url };
}
function status(html) { const b = $("#reconStatus"); b.classList.remove("hidden"); b.innerHTML = html; }
$("#recon").addEventListener("click", async () => {
  const S = window.OH.STATE;
  if (!S.selected.size) { alert("Отметьте организации галочкой «в лиды» (или «☑ Выбрать все показанные»)."); return; }
  if (!token()) { $("#ghBtn").click(); return; }
  let leads = window.OH.selectedLeads().map(trimLead), note = "";
  if (leads.length > MAX_LEADS) { note = `Взяты первые ${MAX_LEADS} из ${leads.length} (лимит одного запуска). `; leads = leads.slice(0, MAX_LEADS); }
  const m = window.OH.me();
  const sender = { name: $("#myName").value.trim(), offer: $("#myOffer").value.trim(), contact: m.contact };
  const mk = () => JSON.stringify({ source: "org-hunter", exported_at: new Date().toISOString(), city: S.ctx.cityName, query: S.ctx.what, sender, leads });
  let payload = mk();
  while (payload.length > MAX_CHARS && leads.length > 1) { leads.pop(); payload = mk(); note = `Взяты первые ${leads.length} — больше не помещается в один запуск GitHub (лимит 65 000 символов). `; }
  if (!sender.name || !sender.offer) note += "Совет: заполните «Ваше имя» и «Чем вы занимаетесь» в доп. параметрах — они попадут в сообщения. ";
  const tag = "oh-" + Date.now().toString(36);
  const go = $("#recon"); go.disabled = true;
  $("#reconBox").scrollIntoView({ behavior: "smooth" });
  status(`<div class="prog"><b>Запускаю разведку ${leads.length} ${window.OH.plural(leads.length, "организации", "организаций", "организаций")}…</b><span class="muted small">${esc(note)}</span></div>`);
  try {
    const t0 = Date.now();
    const r = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${WF}/dispatches`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { leads_content: payload, client_tag: tag, limit: String(leads.length), use_maps: true, commit_results: true }, return_run_details: true }) });
    let runId = null;
    if (r.status === 200) { try { runId = (await r.json()).workflow_run_id; } catch (e) {} }
    const job = { tag, runId, n: leads.length, t0, city: S.ctx.cityName, query: S.ctx.what, note };
    localStorage.setItem(PENDING, JSON.stringify(job));
    await track(job);
  } catch (e) {
    status(`<div class="prog bad">Не удалось запустить: ${esc(e.message)}${e.status === 403 || e.status === 404 ? "<br>Проверьте ключ: нужен доступ к репозиторию org-hunter и Actions: Read and write." : ""}</div>`);
  } finally { go.disabled = false; }
});

function fmt(sec) { sec = Math.max(0, Math.round(sec)); return sec >= 60 ? `${Math.floor(sec / 60)} мин ${sec % 60} с` : `${sec} с`; }
async function track(job) {
  const est = OVERHEAD + PER_LEAD * job.n;
  const RU = { queued: "в очереди", in_progress: "идёт разведка", waiting: "ожидает", pending: "ожидает", requested: "запрошен", completed: "завершён" };
  let run = null, tries = 0;
  for (;;) {
    tries++;
    try {
      if (!job.runId) {
        const since = new Date(job.t0 - 60000).toISOString();
        const list = await (await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${WF}/runs?event=workflow_dispatch&per_page=20&created=>=${since}`)).json();
        const f = (list.workflow_runs || []).find(x => (x.display_title || x.name || "").includes(job.tag));
        if (f) { job.runId = f.id; localStorage.setItem(PENDING, JSON.stringify(job)); }
      }
      if (job.runId) run = await (await gh(`/repos/${OWNER}/${REPO}/actions/runs/${job.runId}`)).json();
    } catch (e) { console.warn(e); }
    const el = (Date.now() - job.t0) / 1000, pct = Math.min(97, el / est * 100);
    const st = run ? (RU[run.status] || run.status) : "запускается";
    status(`<div class="prog"><b>🕵️ Разведка ${job.n} ${window.OH.plural(job.n, "организации", "организаций", "организаций")}${job.city ? " · " + esc(job.city) : ""}${job.query ? " · " + esc(job.query) : ""}</b>
      <div class="bar"><i style="width:${run && run.status === "completed" ? 100 : pct}%"></i></div>
      <span class="small">Статус: <b>${esc(st)}</b> · прошло ${fmt(el)} · ожидаемо ≈ ${fmt(est)} (≈25 с на организацию)${el > est ? " · чуть дольше обычного, жду…" : ""}</span>
      ${job.note ? `<span class="muted small">${esc(job.note)}</span>` : ""}
      <span class="muted small">Можно закрыть страницу — разведка продолжится, а результат появится в «📂 Мои разведки».</span></div>`);
    if (run && run.status === "completed") break;
    if (!job.runId && tries > 18) { status('<div class="prog bad">Запуск не найден в GitHub за 3 минуты. Откройте «📂 Мои разведки» позже.</div>'); localStorage.removeItem(PENDING); return; }
    await new Promise(r => setTimeout(r, 10000));
  }
  localStorage.removeItem(PENDING);
  if (run.conclusion !== "success") {
    status(`<div class="prog bad">Разведка завершилась с ошибкой (${esc(run.conclusion)}). <a href="${esc(run.html_url)}" target="_blank" rel="noopener">Подробности в GitHub</a></div>`); return;
  }
  status(`<div class="prog ok">✅ Разведка готова за ${fmt((Date.now() - job.t0) / 1000)}.</div>`);
  await showRun("run_" + run.id);
}

/* ---------- результаты ---------- */
const isUrl = s => /^https?:\/\//.test(s || "");
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60))}</a>`;
function rcard(R, i) {
  const g = R.gis || {}, y = R.ya || {};
  const soc = Object.entries(R.socials || {}).flatMap(([k, v]) => v.map(u => `<a class="soc ${esc(k)}" href="${esc(u)}" target="_blank" rel="noopener">${esc(k)}</a>`)).join("");
  const hooks = (R.hooks || []).map(h => `<li><b>${esc(h.title)}</b>${h.offer ? " → " + esc(h.offer) : ""}${h.evidence ? ` <span class="muted">(${isUrl(h.evidence) ? link(h.evidence, "источник") : esc(h.evidence)})</span>` : ""}</li>`).join("");
  const wa = (R.wa_link || "").match(/wa\.me\/(\d+)/), mail = (R.mailto || "").match(/^mailto:([^?]+)/);
  return `<article class="rcard">
    <h3>${esc(R.name)}</h3><div class="muted small">${esc([R.category, R.city, R.address].filter(Boolean).join(" · "))}</div>
    <div class="pre">${esc(R.summary || "")}</div>
    <div class="small">${(R.phones || []).map(p => `📞 <a href="tel:${esc(p.replace(/[^\d+]/g, ""))}">${esc(p)}</a>`).join(" &nbsp; ")}
      ${(R.emails || []).map(e => ` ✉️ ${link("mailto:" + e, e)}`).join("")} ${(R.websites || []).map(u => ` 🌐 ${link(u)}`).join("")}
      ${g.url ? ` · ${link(g.url, "2ГИС")}` : ""}${y.url ? ` · ${link(y.url, "Яндекс Карты")}` : ""}</div>
    ${soc ? `<div class="socials">${soc}</div>` : ""}
    ${hooks ? `<div><b>Зацепки</b> <span class="muted small">(гипотезы — проверьте)</span><ol class="hooks">${hooks}</ol></div>` : ""}
    <div class="msg"><b>Первое сообщение</b> <small>(${esc(R.draft_by || "шаблон")})</small>
      <textarea data-rtxt="${i}">${esc(R.message || "")}</textarea>
      <div class="acts">
        <a data-rwa="${wa ? wa[1] : ""}" target="_blank" rel="noopener" href="https://wa.me/${wa ? wa[1] : ""}?text=${enc(R.message || "")}">WhatsApp${wa ? " +" + wa[1] : " (выбрать чат)"}</a>
        <a class="mail" data-rmail="${mail ? esc(mail[1]) : ""}" data-subj="${esc("Вопрос для " + R.name)}" href="mailto:${mail ? esc(mail[1]) : ""}?subject=${enc("Вопрос для " + R.name)}&body=${enc(R.message || "")}">Email${mail ? " " + esc(decodeURIComponent(mail[1])) : ""}</a>
        <button type="button" class="cp" data-rcp="${i}">📋 Копировать</button>
      </div><small>Отправляете вы сами. Проверьте текст перед отправкой.</small></div>
    ${R.kp ? `<details class="kp"><summary>План КП на страницу</summary><div class="pre">${esc(R.kp)}</div></details>` : ""}
    ${(R.sources || []).length ? `<details class="src"><summary>Источники (${R.sources.length})</summary><ul>${R.sources.map(s => `<li>${isUrl(s) ? link(s, s) : esc(s)}</li>`).join("")}</ul></details>` : ""}
  </article>`;
}
async function showRun(dir) {
  const box = $("#reconResults");
  box.innerHTML = '<p class="muted"><span class="spin"></span>Загружаю результаты…</p>';
  let data, meta = {};
  for (let i = 0; i < 6; i++) { // коммит мог ещё не доехать
    try { data = await rawJson(`research/results/${dir}/research.json`); break; } catch (e) { if (i === 5) { box.innerHTML = `<p class="bad">Результаты не найдены: ${esc(e.message)}</p>`; return; } await new Promise(r => setTimeout(r, 5000)); }
  }
  try { meta = await rawJson(`research/results/${dir}/meta.json`); } catch (e) {}
  const xlsx = `https://github.com/${OWNER}/${REPO}/raw/main/research/results/${dir}/research.xlsx`;
  const csv = `https://github.com/${OWNER}/${REPO}/raw/main/research/results/${dir}/research.csv`;
  box.innerHTML = `<div class="rtop"><b>Разведка: ${esc([meta.city, meta.query].filter(Boolean).join(" · ") || dir)} — ${data.length} ${window.OH.plural(data.length, "организация", "организации", "организаций")}</b>
    <span class="chips"><a class="chip" href="${xlsx}">⬇️ Скачать Excel</a><a class="chip" href="${csv}">⬇️ CSV</a></span></div>
    <div class="rcards">${data.map(rcard).join("")}</div>`;
  box.querySelectorAll("[data-rtxt]").forEach(ta => ta.addEventListener("input", () => {
    const c = ta.closest(".msg"), a = c.querySelector("[data-rwa]"), m = c.querySelector("[data-rmail]");
    a.href = `https://wa.me/${a.dataset.rwa}?text=${enc(ta.value)}`; m.href = `mailto:${m.dataset.rmail}?subject=${enc(m.dataset.subj)}&body=${enc(ta.value)}`;
  }));
  box.querySelectorAll("[data-rcp]").forEach(b => b.addEventListener("click", async () => {
    const ta = b.closest(".msg").querySelector("textarea"); try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand("copy"); }
    b.textContent = "✅ Скопировано"; setTimeout(() => b.textContent = "📋 Копировать", 1500);
  }));
  box.scrollIntoView({ behavior: "smooth" });
}

/* ---------- мои разведки ---------- */
$("#myRunsBtn").addEventListener("click", async () => {
  const box = $("#myRuns");
  if (!box.classList.contains("hidden")) { box.classList.add("hidden"); return; }
  box.classList.remove("hidden"); box.innerHTML = '<p class="muted"><span class="spin"></span>Загружаю список…</p>';
  try {
    const idx = (await rawJson("research/results/index.json")).slice().reverse();
    if (!idx.length) { box.innerHTML = '<p class="muted">Разведок пока нет.</p>'; return; }
    box.innerHTML = `<div class="runs">${idx.map(m => `<button type="button" class="runrow" data-dir="${esc(m.dir)}">
      <span><b>${esc([m.city, m.query].filter(Boolean).join(" · ") || m.dir)}</b> — ${m.count} орг.<br><small>${esc((m.names || []).slice(0, 4).join(", "))}${(m.names || []).length > 4 ? "…" : ""}</small></span>
      <small>${esc(m.finished_at ? new Date(m.finished_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "")}</small></button>`).join("")}</div>`;
    box.querySelectorAll("[data-dir]").forEach(b => b.addEventListener("click", () => showRun(b.dataset.dir)));
  } catch (e) { box.innerHTML = `<p class="bad">Не удалось загрузить список: ${esc(e.message)}</p>`; }
});

/* ---------- «Глубокий поиск»: Google Карты + 2ГИС + Яндекс через GitHub Actions ---------- */
const DWF = "deep.yml", DEEP_EST = 300;
const dkey = (ctx, terms) => "oh:deep:" + (ctx.cityName + "|" + terms).toLowerCase();
let deepCur = null; // ключ текущего поиска
function dpanel(html) { $("#deepPanel").innerHTML = html; }
function deepHead(extra) {
  const auto = localStorage.getItem("oh:deepAuto") !== "0";
  return `<div class="row1"><b>🌐 Глубокий поиск</b><span class="muted small">Google Карты + 2ГИС + Яндекс Карты, ≈3–6 мин, результаты добавятся в список ниже</span></div>
    <div class="row1"><button type="button" class="btn primary small" id="deepGo">🌐 ${extra === "again" ? "Обновить глубокий поиск" : "Запустить глубокий поиск"}</button>
    <label class="small"><input type="checkbox" id="deepAuto" ${auto ? "checked" : ""} style="width:auto;min-height:0"> запускать сразу после обычного поиска</label></div>`;
}
window.OH_deepAuto = (ctx, exp) => {
  const terms = exp.syn.slice(0, 3).join(", "), k = dkey(ctx, terms); deepCur = k;
  const c = JSON.parse(localStorage.getItem(k) || "null");
  const bind = () => {
    const b = $("#deepGo"); if (b) b.onclick = () => startDeep(ctx, terms, k);
    const a = $("#deepAuto"); if (a) a.onchange = () => localStorage.setItem("oh:deepAuto", a.checked ? "1" : "0");
  };
  if (c && c.dir && Date.now() - c.t < 7 * 864e5) { dpanel(deepHead("again") + '<span class="small"><span class="spin"></span>Загружаю сохранённые результаты…</span>'); bind(); loadDeep(c.dir, k, c.t); return; }
  if (c && c.pending && Date.now() - c.t0 < 3600e3) { trackDeep(c.pending, k); return; }
  if (!token()) { dpanel(deepHead() + `<span class="small">Чтобы глубокий поиск работал, один раз <button type="button" class="linkish ghConnect2">подключите GitHub</button>.</span>`); bind();
    document.querySelector(".ghConnect2").onclick = () => $("#ghBtn").click(); return; }
  dpanel(deepHead()); bind();
  if (localStorage.getItem("oh:deepAuto") !== "0") startDeep(ctx, terms, k);
};
async function startDeep(ctx, terms, k) {
  if (!token()) { $("#ghBtn").click(); return; }
  const tag = "oh-" + Date.now().toString(36);
  dpanel(deepHead() + '<div class="prog"><b><span class="spin"></span>Запускаю глубокий поиск…</b></div>');
  try {
    const r = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${DWF}/dispatches`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { city: ctx.cityName, terms, lat: String(ctx.lat), lon: String(ctx.lon), limit: "40", sources: "google,2gis,yandex", client_tag: tag }, return_run_details: true }) });
    let runId = null; if (r.status === 200) { try { runId = (await r.json()).workflow_run_id; } catch (e) {} }
    const pending = { tag, runId, t0: Date.now(), terms };
    localStorage.setItem(k, JSON.stringify({ pending, t0: pending.t0 }));
    trackDeep(pending, k);
  } catch (e) { dpanel(deepHead() + `<div class="prog bad">Не удалось запустить: ${esc(e.message)}</div>`); $("#deepGo").onclick = () => startDeep(ctx, terms, k); }
}
async function trackDeep(job, k) {
  for (let tries = 0; ; tries++) {
    if (deepCur !== k) return; // пользователь начал другой поиск
    let run = null, steps = "";
    try {
      if (!job.runId) {
        const list = await (await gh(`/repos/${OWNER}/${REPO}/actions/workflows/${DWF}/runs?event=workflow_dispatch&per_page=20`)).json();
        const f = (list.workflow_runs || []).find(x => (x.display_title || "").includes(job.tag)); if (f) job.runId = f.id;
      }
      if (job.runId) {
        run = await (await gh(`/repos/${OWNER}/${REPO}/actions/runs/${job.runId}`)).json();
        const jobs = await (await gh(`/repos/${OWNER}/${REPO}/actions/runs/${job.runId}/jobs`)).json();
        const st = ((jobs.jobs || [])[0] || {}).steps || [];
        const cur = st.find(x => x.status === "in_progress");
        steps = cur ? cur.name.replace(/^Run /, "") : "";
      }
    } catch (e) { console.warn(e); }
    const el = (Date.now() - job.t0) / 1000;
    if (run && run.status === "completed") {
      if (run.conclusion !== "success") { dpanel(deepHead("again") + `<div class="prog bad">Глубокий поиск завершился с ошибкой. <a href="${esc(run.html_url)}" target="_blank" rel="noopener">Подробности</a></div>`); localStorage.removeItem(k); return; }
      const dir = "run_" + run.id; localStorage.setItem(k, JSON.stringify({ dir, t: Date.now() }));
      return loadDeep(dir, k, Date.now());
    }
    const label = { "Google Карты (gosom/google-maps-scraper)": "Google Карты", "2ГИС + Яндекс Карты, сборка результата": "2ГИС и Яндекс Карты", "Set up job": "подготовка", "Initialize containers": "подготовка" }[steps] || steps || (run ? (run.status === "queued" ? "в очереди" : "идёт") : "запускается");
    dpanel(deepHead() + `<div class="prog"><b>🌐 Глубокий поиск «${esc(job.terms)}»</b><div class="bar"><i style="width:${Math.min(96, el / DEEP_EST * 100)}%"></i></div>
      <span class="small">Сейчас: <b>${esc(label)}</b> · прошло ${fmt(el)} · обычно ≈ ${fmt(DEEP_EST)}. Результаты OpenStreetMap уже ниже — новые добавятся автоматически.</span></div>`);
    $("#deepGo").disabled = true;
    if (!job.runId && tries > 18) { dpanel(deepHead() + '<div class="prog bad">Запуск не найден в GitHub.</div>'); localStorage.removeItem(k); return; }
    await new Promise(r => setTimeout(r, 10000));
  }
}
async function loadDeep(dir, k, t) {
  let d;
  for (let i = 0; i < 6; i++) { try { d = await rawJson(`deep/results/${dir}/results.json`); break; } catch (e) { if (i === 5) { dpanel(deepHead("again") + `<div class="prog bad">Результаты не найдены: ${esc(e.message)}</div>`); return; } await new Promise(r => setTimeout(r, 5000)); } }
  if (deepCur !== k) return;
  const added = window.OH_merge(d.items || [], "deep");
  const m = d.meta || {}, c = m.counts || {};
  const errs = (m.errors || []).length ? `<br><span class="bad small">Не всё получилось: ${(m.errors || []).map(esc).join("; ")}</span>` : "";
  dpanel(deepHead("again") + `<div class="prog ok"><span>✅ Глубокий поиск${t ? " от " + new Date(t).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : ""}: Google Карты — ${c.google || 0}, 2ГИС — ${c["2gis"] || 0}, Яндекс — ${c.yandex || 0}. Новых в списке: <b>+${added}</b> (дубли объединены).</span>${errs}</div>`);
  const ctx = window.OH.STATE.ctx;
  $("#deepGo").onclick = () => startDeep(ctx, m.terms ? m.terms.join(", ") : ctx.exp.syn.slice(0, 3).join(", "), k);
  const a = $("#deepAuto"); if (a) a.onchange = () => localStorage.setItem("oh:deepAuto", a.checked ? "1" : "0");
}

/* незавершённая разведка после перезагрузки страницы */
try { const p = JSON.parse(localStorage.getItem(PENDING) || "null"); if (p && Date.now() - p.t0 < 3 * 3600e3) track(p); } catch (e) {}
})();
