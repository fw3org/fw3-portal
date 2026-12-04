// FW3 members portal
// Settings: the Supabase project and the links shown to people who aren't members yet.
const SUPABASE_URL = "https://khbreulldnrdciecquow.supabase.co";
const SUPABASE_KEY = "sb_publishable_pzQKlrr7CXj2olJC8H7cEQ_qJKCtGUf"; // publishable key: safe in the browser
const GOOGLE_ENABLED = false;   // turn on once Google sign-in is set up in Supabase
const LUMA_URL = "";            // FW3's Luma calendar link, for the "come to an event" button

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const VOCAB = ["Funding","Founders raising","Design partners","Beta users","Smart contract devs","AI engineers","Distribution","Legal & compliance","Intros","Speakers","GTM advice","Cofounder","Hiring"];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = n => (n||"?").split(/\s+/).map(w => w[0]).slice(0,2).join("").toUpperCase();
const first = n => (n||"").split(" ")[0];
const safeUrl = u => /^https?:\/\//i.test(u||"") ? u : (u ? "https://" + u : "");

let S = { user: null, member: null, rulesOk: false, profiles: null, mine: null, gate: { step: "email" }, q: "" };

// ---------- sign in ----------
function gateView() {
  const g = S.gate;
  const box = inner => `<div class="panel" style="max-width:420px;margin:40px auto 0">${inner}</div>`;
  const field = (id, ph, extra="") => `<input type="text" id="${id}" placeholder="${ph}" ${extra} style="padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper)">`;
  const err = g.error ? `<p class="note" style="color:#B3261E;margin:0">${esc(g.error)}</p>` : "";
  if (g.step === "email") return box(`<h1 style="font-size:30px">Sign in to FW3</h1>
    <p style="margin:0;color:var(--muted);font-size:14px">Members only. Use the email you RSVP with on Luma.</p>
    ${GOOGLE_ENABLED ? `<button class="btn ghost" id="g-google" type="button">Continue with Google</button><div class="note" style="justify-content:center">or</div>` : ""}
    <label class="lbl" for="g-email" style="margin:0">Email</label>
    ${field("g-email","you@company.com",'inputmode="email" autocomplete="email"')}
    ${err}
    <button class="btn accent" id="g-send" type="button" ${g.busy?"disabled":""}>${g.busy?"Sending…":"Email me a code"}</button>`);
  if (g.step === "code") return box(`<h1 style="font-size:30px">Check your email</h1>
    <p style="margin:0;color:var(--muted);font-size:14px">We sent a 6-digit code to ${esc(g.email)}. It expires in an hour.</p>
    <label class="lbl" for="g-code" style="margin:0">Code</label>
    ${field("g-code","123456",'inputmode="numeric" autocomplete="one-time-code" maxlength="6"')}
    ${err}
    <button class="btn accent" id="g-verify" type="button" ${g.busy?"disabled":""}>${g.busy?"Checking…":"Sign in"}</button>
    <button class="btn ghost" id="g-back" type="button" style="font-size:13px">Use a different email</button>`);
  return "";
}
function bindGate() {
  const on = (id, f) => { const el = $("#"+id); if (el) el.addEventListener("click", f); };
  on("g-send", async () => {
    const email = $("#g-email").value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) { S.gate = { step:"email", error:"Enter a full email address, like you@company.com." }; return render(); }
    S.gate = { step:"email", busy:true }; render();
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    S.gate = error ? { step:"email", error:"We couldn't send the code. Wait a minute and try again." } : { step:"code", email };
    render();
  });
  on("g-verify", async () => {
    const token = $("#g-code").value.trim();
    S.gate = { ...S.gate, busy:true, error:null }; render();
    const { error } = await sb.auth.verifyOtp({ email: S.gate.email, token, type: "email" });
    if (error) { S.gate = { step:"code", email:S.gate.email, error:"That code didn't work. Check it, or go back and send a new one." }; render(); }
  });
  on("g-back", () => { S.gate = { step:"email" }; render(); });
  on("g-google", () => sb.auth.signInWithOAuth({ provider:"google", options:{ redirectTo: location.origin } }));
  const em = $("#g-email"); if (em) em.addEventListener("keydown", e => { if (e.key === "Enter") $("#g-send").click(); });
  const cd = $("#g-code"); if (cd) cd.addEventListener("keydown", e => { if (e.key === "Enter") $("#g-verify").click(); });
}

function notMemberView() {
  return `<div class="panel" style="max-width:460px;margin:40px auto 0">
    <h1 style="font-size:30px">Want to join FW3?</h1>
    <p style="margin:0;font-size:15px">The directory is for people who've come through our events. If you'd like to join our network, come to one of our events.</p>
    <p style="margin:0;color:var(--muted);font-size:14px">You're signed in as ${esc(S.user.email)}. Been to an event already? Sign out and try the email you used on Luma.</p>
    ${LUMA_URL ? `<a class="btn accent" href="${esc(LUMA_URL)}" target="_blank" rel="noopener">See upcoming FW3 events</a>` : ""}
    <button class="btn ghost" id="signout2" type="button">Sign out</button></div>`;
}

function rulesView() {
  return `<div class="panel" style="max-width:460px;margin:40px auto 0">
    <h1 style="font-size:30px">Before you go in</h1>
    <p style="margin:0;font-size:14px">FW3's directory only works if members trust it. By entering, you agree to:</p>
    <ul class="reasons" style="font-size:14px"><li>No scraping, copying or exporting member profiles</li><li>No cold sales pitches. Introduce yourself and say why you're reaching out</li><li>Job seekers apply through careers pages first</li><li>Nothing from the directory gets shared outside FW3</li></ul>
    <p class="note" style="margin:0">Breaking these gets your access removed. You can hide or remove your own profile anytime from My profile.</p>
    <button class="btn accent" id="agree" type="button">I agree, enter FW3</button></div>`;
}

// ---------- directory ----------
function card(p) {
  return `<a class="card" href="#member-${encodeURIComponent(p.email)}">
    <div class="who"><div class="av">${esc(initials(p.name))}</div>
      <div><h3>${esc(p.name)}</h3><p class="role">${p.role ? esc(p.role) + " · " : ""}${esc(p.company || "")}</p></div></div>
    <p class="sum">${esc(p.summary || "")}</p>
    ${p.looking_for?.length ? `<div><span class="lbl">Looking for</span><div class="chips">${p.looking_for.map(x => `<span class="chip">${esc(x)}</span>`).join("")}</div></div>` : ""}
    <div class="foot">${p.hiring ? '<span class="pill hire">Hiring</span>' : ""}${!p.published ? '<span class="pill muted">Draft: only you can see this</span>' : ""}</div></a>`;
}
function directory() {
  const q = S.q.trim().toLowerCase();
  const list = (S.profiles || []).filter(p => !q || [p.name,p.role,p.company,p.summary,(p.looking_for||[]).join(" "),(p.can_offer||[]).join(" ")].join(" ").toLowerCase().includes(q));
  return `<h1>Who's in FW3.</h1>
    <p class="lede">Members who've shared their profile, what they're building and what they're looking for.</p>
    <div class="filters"><input type="search" id="q" placeholder="Search names, companies, skills" value="${esc(S.q)}" aria-label="Search members"></div>
    ${S.profiles === null ? '<div class="empty">Loading members…</div>' :
      list.length ? `<div class="grid">${list.map(card).join("")}</div>` :
      `<div class="empty">${S.q ? "No members match that search." : "Member profiles go live soon. Meanwhile, set up yours in My profile."}</div>`}`;
}
function memberView(email) {
  const p = (S.profiles || []).find(x => x.email === email);
  if (!p) return `<a class="back" href="#directory">← Directory</a><div class="empty">That profile isn't available.</div>`;
  const src = Array.isArray(p.sources) && p.sources.length ? `<div><span class="lbl">Where this came from</span><ul class="reasons">${p.sources.map(s => `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join("")}</ul></div>` : "";
  const chips = arr => arr?.length ? `<div class="chips">${arr.map(x => `<span class="chip">${esc(x)}</span>`).join("")}</div>` : `<p class="note">Not added yet.</p>`;
  return `<a class="back" href="#directory">← Directory</a>
  <div class="prof"><div class="panel">
    <div class="who"><div class="av lg">${esc(initials(p.name))}</div>
      <div><h1 style="font-size:32px">${esc(p.name)}</h1><p class="role" style="font-size:15px">${p.role ? esc(p.role) + " · " : ""}${esc(p.company || "")}</p></div></div>
    <div class="meta">${p.x_handle ? `<a href="https://x.com/${esc(p.x_handle)}" target="_blank" rel="noopener">X: @${esc(p.x_handle)}</a>` : ""}${p.linkedin_url ? `<a href="${esc(safeUrl(p.linkedin_url))}" target="_blank" rel="noopener">LinkedIn</a>` : ""}</div>
    <p style="margin:0;font-size:16px;max-width:62ch">${esc(p.summary || "")}</p>
    <div class="two"><div><span class="lbl">Looking for</span>${chips(p.looking_for)}</div><div><span class="lbl">Can offer</span>${chips(p.can_offer)}</div></div>
    ${p.hiring && p.careers_url ? `<div class="hirebox"><span class="lbl" style="color:var(--good)">Looking for a job at ${esc(p.company || "their company")}?</span>
      <ol><li>Apply through the careers page: <a class="url" href="${esc(safeUrl(p.careers_url))}" target="_blank" rel="noopener">${esc(p.careers_url)}</a></li><li>Once you've applied, send ${esc(first(p.name))} one short note saying which role.</li></ol></div>` : ""}
    ${src}
  </div>
  <div class="panel"><h2>Get in touch</h2>
    <p style="margin:0;font-size:14px;color:var(--muted)">${p.contact === "email" ? `${esc(first(p.name))} is open to email after an introduction at an event or through another member.` : `${esc(first(p.name))} prefers to be introduced at an FW3 event. Ask an organizer for an intro.`}</p>
    <p class="note">Member messaging is coming soon.</p></div></div>`;
}

// ---------- my profile ----------
function myProfile() {
  const p = S.mine || { name: S.member?.name || "", role:"", company:"", summary:"", looking_for:[], can_offer:[], hiring:false, careers_url:"", contact:"portal", published:false, removed:false };
  const pick = key => `<div class="pick">${VOCAB.map(v => `<button type="button" data-pick="${key}" data-v="${esc(v)}" aria-pressed="${(p[key]||[]).includes(v)}">${esc(v)}</button>`).join("")}</div>`;
  const inp = (id, label, val, ph="") => `<div class="field"><label class="t" for="${id}">${label}</label><input type="text" id="${id}" value="${esc(val)}" placeholder="${esc(ph)}"></div>`;
  return `<span class="status ${p.published && !p.removed ? "live" : "draft"}">${p.removed ? "○ Removed from the directory" : p.published ? "● Visible to members" : "○ Draft: only you can see this"}</span>
  <h1 style="margin-top:10px">${S.mine ? "Your profile." : "Create your profile."}</h1>
  <p class="lede">${S.mine && S.mine.summary && !S.mine.published ? "Claude drafted this from public sources. Fix anything that's off, add what you're looking for, then choose to show it." : "Keep it short. Members see this when they browse the directory."}</p>
  <div style="height:16px"></div>
  <form class="edit panel" id="edit">
    ${inp("f-name","Name",p.name)}
    ${inp("f-role","Role",p.role,"Founder, Partner, Engineer…")}
    ${inp("f-company","Company",p.company)}
    <div class="field"><label class="t" for="f-summary">Summary <span class="note" style="display:inline">· under 2 sentences</span></label><textarea id="f-summary">${esc(p.summary)}</textarea></div>
    <div class="field"><span class="t" style="font-weight:600;display:block;margin-bottom:6px">I'm looking for</span>${pick("looking_for")}</div>
    <div class="field"><span class="t" style="font-weight:600;display:block;margin-bottom:6px">I can offer</span>${pick("can_offer")}</div>
    <div class="field"><label class="toggle"><input type="checkbox" id="f-hiring" ${p.hiring?"checked":""}> My company is hiring</label></div>
    ${inp("f-careers","Careers page (if hiring)",p.careers_url,"yourcompany.com/careers")}
    <div class="field"><span class="t" style="font-weight:600;display:block;margin-bottom:6px">How members can reach me</span>
      <div class="radios"><label><input type="radio" name="contact" value="portal" ${p.contact!=="email"?"checked":""}> Introductions only</label><label><input type="radio" name="contact" value="email" ${p.contact==="email"?"checked":""}> Email is fine after an intro</label></div></div>
    <div class="field"><label class="toggle"><input type="checkbox" id="f-published" ${p.published && !p.removed ? "checked" : ""}> Show my profile to other FW3 members</label></div>
    <p class="note" id="save-msg" style="margin:0"></p>
    <div class="row-end">${S.mine ? '<button class="btn ghost" id="remove-me" type="button">Remove me from the directory</button>' : ""}<button class="btn accent" type="submit">Save</button></div>
  </form>`;
}
function bindMyProfile() {
  const picks = { looking_for: [...(S.mine?.looking_for || [])], can_offer: [...(S.mine?.can_offer || [])] };
  document.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.pick, v = b.dataset.v, on = picks[k].includes(v);
    picks[k] = on ? picks[k].filter(x => x !== v) : [...picks[k], v];
    b.setAttribute("aria-pressed", String(!on));
  }));
  $("#edit").addEventListener("submit", async e => {
    e.preventDefault();
    const row = {
      email: S.user.email.toLowerCase(),
      name: $("#f-name").value.trim() || S.member?.name || S.user.email,
      role: $("#f-role").value.trim(), company: $("#f-company").value.trim(),
      summary: $("#f-summary").value.trim(),
      looking_for: picks.looking_for, can_offer: picks.can_offer,
      hiring: $("#f-hiring").checked, careers_url: $("#f-careers").value.trim(),
      contact: document.querySelector('input[name=contact]:checked')?.value || "portal",
      published: $("#f-published").checked, removed: false, updated_at: new Date().toISOString()
    };
    const { error } = await sb.from("profiles").upsert(row);
    $("#save-msg").textContent = error ? "Couldn't save. Check your connection and try again." : "Saved.";
    if (!error) { await loadData(); render(); }
  });
  const rm = $("#remove-me");
  if (rm) rm.addEventListener("click", () => modal(`<h2>Remove your profile?</h2><p style="margin:0">Your profile is hidden from all members right away. You can still sign in and RSVP to events.</p>
    <div class="row-end"><button class="btn ghost" data-close type="button">Cancel</button><button class="btn" id="confirm-remove" type="button">Remove</button></div>`, async () => {
      await sb.from("profiles").update({ removed: true, published: false }).eq("email", S.user.email.toLowerCase());
      closeModal(); await loadData(); render();
    }));
}

// ---------- past events ----------
function pastList() {
  return `<h1>Past events.</h1><p class="lede">Every FW3 talk, with who spoke and what we explored.</p><div style="height:20px"></div>
  <div class="mlist">${PAST.map(e => `<a class="mrow" href="#past-${e.id}" style="grid-template-columns:1fr auto">
    <div><span class="date">${esc(e.theme)}${e.date ? " · " + esc(e.date) : ""}</span><h3 style="margin-top:6px">${esc(e.title)}</h3>
    <p class="role">${e.panel.map(p => esc(p[0])).join(" · ")}</p></div><span class="pill match">Recap</span></a>`).join("")}</div>`;
}
function pastEvent(id) {
  const e = PAST.find(x => x.id === id);
  if (!e) return `<a class="back" href="#past">← Past events</a><div class="empty">That event isn't here.</div>`;
  return `<a class="back" href="#past">← Past events</a>
  <span class="date">${esc(e.theme)}${e.date ? " · " + esc(e.date) : ""}</span>
  <h1 style="margin-top:8px">${esc(e.title)}</h1><p class="lede">${esc(e.blurb)}</p><div style="height:20px"></div>
  <div class="prof"><div class="panel"><h2>What we explored</h2>
    ${e.sections.map(([h, qs]) => `<div><span class="lbl">${esc(h)}</span><ul class="reasons">${qs.map(q => `<li>${esc(q)}</li>`).join("")}</ul></div>`).join("")}</div>
  <div class="panel"><h2>The panel</h2>
    ${e.panel.map(([n, r, b]) => `<div><h3>${esc(n)}</h3><p class="role" style="margin:2px 0 6px">${esc(r)}</p><p style="margin:0;font-size:14px">${esc(b)}</p></div>`).join("")}
    ${e.luma ? `<a href="${esc(e.luma)}" target="_blank" rel="noopener" class="note">Original event page on Luma</a>` : ""}</div></div>`;
}

// ---------- shell ----------
function route() {
  const h = decodeURIComponent((location.hash || "#directory").slice(1));
  if (h.startsWith("member-")) return { view: "member", id: h.slice(7) };
  if (h.startsWith("past-")) return { view: "pastevent", id: h.slice(5) };
  return { view: ["directory","past","my-profile"].includes(h) ? h : "directory" };
}
function render() {
  const nav = $("#nav"), view = $("#view"), out = $("#signout");
  out.hidden = !S.user;
  if (!S.user) { nav.innerHTML = ""; view.innerHTML = gateView(); return bindGate(); }
  if (S.member === null) { nav.innerHTML = ""; view.innerHTML = '<div class="empty">Loading…</div>'; return; }
  if (!S.member) { nav.innerHTML = ""; view.innerHTML = notMemberView(); $("#signout2").addEventListener("click", signOut); return; }
  if (!S.rulesOk) { nav.innerHTML = ""; view.innerHTML = rulesView(); $("#agree").addEventListener("click", acceptRules); return; }
  const r = route(), cur = r.view === "member" ? "directory" : r.view === "pastevent" ? "past" : r.view;
  nav.innerHTML = [["directory","Directory"],["past","Past events"],["my-profile","My profile"]].map(([k, l]) => `<a href="#${k}" class="${cur === k ? "on" : ""}">${l}</a>`).join("");
  view.innerHTML = r.view === "member" ? memberView(r.id) : r.view === "past" ? pastList() : r.view === "pastevent" ? pastEvent(r.id) : r.view === "my-profile" ? myProfile() : directory();
  if (r.view === "directory") $("#q").addEventListener("input", e => { S.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $("#q"); q.focus(); q.setSelectionRange(pos, pos); });
  if (r.view === "my-profile") bindMyProfile();
}
function modal(html, onConfirm) {
  $("#modal-root").innerHTML = `<div class="scrim" id="scrim"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  $("#scrim").addEventListener("click", e => { if (e.target.id === "scrim" || e.target.dataset.close !== undefined) closeModal(); });
  const c = $("#confirm-remove"); if (c && onConfirm) c.addEventListener("click", onConfirm);
}
function closeModal() { $("#modal-root").innerHTML = ""; }

async function loadData() {
  const email = S.user.email.toLowerCase();
  const [m, r, p] = await Promise.all([
    sb.from("allowed_members").select("email,name").eq("email", email).maybeSingle(),
    sb.from("rules_accepted").select("email").eq("email", email).maybeSingle(),
    sb.from("profiles").select("*").order("name")
  ]);
  S.member = m.data || false;
  S.rulesOk = !!r.data;
  S.profiles = (p.data || []).filter(x => x.email !== email ? x.published && !x.removed : true);
  S.mine = (p.data || []).find(x => x.email === email) || null;
}
async function acceptRules() {
  await sb.from("rules_accepted").upsert({ email: S.user.email.toLowerCase() });
  S.rulesOk = true; render();
}
async function signOut() { await sb.auth.signOut(); }

sb.auth.onAuthStateChange(async (_event, session) => {
  const u = session?.user || null;
  if (u?.id === S.user?.id && S.member !== null) return;
  S.user = u; S.member = null; S.gate = { step: "email" };
  render();
  if (u) { await loadData(); render(); }
});
$("#signout").addEventListener("click", signOut);
window.addEventListener("hashchange", () => { closeModal(); render(); window.scrollTo(0, 0); });
render();
