import { loadState, saveState, resetState } from "./lib_store.js";
import { uid } from "./lib_ids.js";
import { validateKlausurFile } from "./lib_validate.js";
import { makeDefaultKlausurEntry } from "./data_default.js";
import { defaultCardProgress, review } from "./lib_srs.js";

const $ = (s)=>document.querySelector(s);
const app = $("#app");
const dlg = $("#dlg");

function esc(s){ return String(s??"").replace(/[&<>"']/g,c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c])); }
function fmtDate(iso){ if(!iso) return "—"; try{ return new Date(iso+"T00:00:00").toLocaleDateString("de-DE"); }catch{ return String(iso); } }
function download(name, obj){
  const blob = new Blob([JSON.stringify(obj,null,2)],{type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 500);
}
function showDialog(title, html, actions=`<button value="ok" class="primary">OK</button>`){
  dlg.innerHTML = `<form method="dialog" class="dlg"><h3>${esc(title)}</h3><div>${html}</div><div class="dlgActions">${actions}</div></form>`;
  dlg.showModal();
  return new Promise(res=>dlg.addEventListener("close", ()=>res(dlg.returnValue), {once:true}));
}

let state = loadState();
if(state.klausuren.length===0){
  state.klausuren.push(makeDefaultKlausurEntry());
  state.activeKlausurId = null;
  saveState(state);
}

async function ensureLogin(){
  state.meta ||= {};
  if(!state.meta.mainUserName){
    await showDialog("Ersteinrichtung", `
      <p class="small">Name des Hauptnutzers festlegen (darf importieren/löschen).</p>
      <input id="mainName" placeholder="Name" autocomplete="off">
    `, `<button value="ok" class="primary">Speichern</button>`);
    const n = (dlg.querySelector("#mainName")?.value||"").trim();
    if(!n) return ensureLogin();
    state.meta.mainUserName = n;
    state.meta.currentUserName = n;
    saveState(state);
  }
  await showDialog("Login", `
    <p class="small">Gib deinen Namen ein.</p>
    <input id="userName" placeholder="Name" value="${esc(state.meta.currentUserName||state.meta.mainUserName||"")}" autocomplete="off">
  `, `<button value="ok" class="primary">Weiter</button>`);
  const u = (dlg.querySelector("#userName")?.value||"").trim();
  if(!u) return ensureLogin();
  state.meta.currentUserName = u;
  saveState(state);
}
await ensureLogin();

function isMain(){ return (state.meta.currentUserName||"") === (state.meta.mainUserName||""); }
function user(){ return state.meta.currentUserName||""; }

function updateTopbar(){
  $("#userPill").innerHTML = `${esc(user())} <span class="badge">${isMain()?"Hauptnutzer":"Nutzer"}</span>`;
  $("#lblImport").hidden = !isMain();
  $("#btnExportKlausurHeader").hidden = !state.activeKlausurId;
}
updateTopbar();

$("#btnHome").addEventListener("click", ()=>{ state.activeKlausurId=null; saveState(state); render(); });
$("#btnResetApp").addEventListener("click", async ()=>{
  const v = await showDialog("Reset", `<p class="small">Alle lokalen App-Daten löschen?</p>`, `
    <button value="cancel" class="btn">Abbrechen</button>
    <button value="ok" class="danger">Löschen</button>`);
  if(v!=="ok") return;
  resetState(); location.reload();
});

$("#btnExportKlausurHeader").addEventListener("click", ()=>{
  const entry = getActive();
  if(!entry) return;
  download(`${entry.klausur.klausur_id}.json`, {klausur:entry.klausur, themen:entry.themen, community:entry.community});
});

$("#fileImport").addEventListener("change", async (e)=>{
  if(!isMain()){
    await showDialog("Keine Berechtigung", `<p class="small">Import ist nur für den Hauptnutzer erlaubt.</p>`);
    e.target.value=""; return;
  }
  const f = e.target.files?.[0];
  if(!f) return;
  try{
    const obj = JSON.parse(await f.text());
    const res = validateKlausurFile(obj);
    if(!res.ok){
      await showDialog("Import abgelehnt", `<pre class="small" style="white-space:pre-wrap">${esc(res.errs.join("\n"))}</pre>`);
      return;
    }
    state.klausuren.push({ klausur:obj.klausur, themen:obj.themen, community:obj.community||[{thema:"Sonstiges",cards:[]}] });
    state.activeKlausurId = obj.klausur.klausur_id;
    saveState(state);
    render();
  }catch(err){
    await showDialog("Import Fehler", `<p class="small">${esc(err?.message||String(err))}</p>`);
  }finally{
    e.target.value="";
  }
});

function getActive(){
  return state.klausuren.find(k=>k.klausur.klausur_id===state.activeKlausurId) || null;
}
function sortKeyDate(iso){ return iso? iso : "9999-12-31"; }

function render(){
  updateTopbar();
  if(!state.activeKlausurId) return renderList();
  const entry = getActive();
  if(!entry){ state.activeKlausurId=null; saveState(state); return renderList(); }
  renderDetail(entry);
}

function renderList(){
  const list = [...state.klausuren].sort((a,b)=>sortKeyDate(a.klausur.klausur_datum).localeCompare(sortKeyDate(b.klausur.klausur_datum)));
  app.innerHTML = `
    <section class="card">
      <div class="rowBetween">
        <div>
          <div class="kLabel">Start</div>
          <div class="kTitle">Klausuren</div>
          <div class="small">Nur Klausuren werden angezeigt. Lernen ist erst nach Auswahl möglich.</div>
        </div>
        <button class="primary" id="btnNew" ${isMain()?"":"disabled"}>Neue Klausur</button>
      </div>
    </section>
    <section class="grid" id="grid"></section>
  `;
  $("#btnNew").addEventListener("click", async ()=>{
    if(!isMain()) return;
    const id = uid("KLAUSUR");
    state.klausuren.push({
      klausur:{klausur_id:id,klausur_name:"Neue Klausur",fach:"Fach",klausur_datum:"",beschreibung:""},
      themen:[{thema:"Sonstiges",cards:[]}],
      community:[{thema:"Sonstiges",cards:[]}]
    });
    state.activeKlausurId=id; saveState(state); render();
  });

  const grid = $("#grid");
  list.forEach(entry=>{
    const k = entry.klausur;
    const div = document.createElement("div");
    div.className="card";
    div.innerHTML = `
      <div class="kLabel">${esc(k.fach)}</div>
      <div class="kTitle">${esc(k.klausur_name)}</div>
      <div class="small">Datum: ${esc(fmtDate(k.klausur_datum))}</div>
      <hr/>
      <div class="rowBetween">
        <span class="pill">Themen: ${(entry.themen||[]).length}</span>
        <button class="primary">Öffnen</button>
      </div>
      ${isMain()? `<div class="row" style="margin-top:10px"><button class="btn danger" data-del="${esc(k.klausur_id)}">Klausur löschen</button></div>`:""}
    `;
    div.querySelector("button.primary").addEventListener("click", ()=>{ state.activeKlausurId=k.klausur_id; saveState(state); render(); });
    div.querySelector("[data-del]")?.addEventListener("click", async (ev)=>{
      ev.stopPropagation();
      const v = await showDialog("Klausur löschen", `<p class="small">Wirklich löschen?</p>`, `
        <button value="cancel" class="btn">Abbrechen</button>
        <button value="ok" class="danger">Löschen</button>`);
      if(v!=="ok") return;
      state.klausuren = state.klausuren.filter(x=>x.klausur.klausur_id!==k.klausur_id);
      state.activeKlausurId=null; saveState(state); render();
    });
    grid.appendChild(div);
  });
}

function syncCardMeta(entry){
  const k = entry.klausur;
  const all = [];
  for(const t of entry.themen||[]) all.push(...(t.cards||[]));
  for(const t of entry.community||[]) all.push(...(t.cards||[]));
  for(const c of all){
    c.klausur_id=k.klausur_id; c.klausur_name=k.klausur_name; c.fach=k.fach; c.klausur_datum=k.klausur_datum??"";
  }
}

function renderDetail(entry){
  const k = entry.klausur;
  state._tab ||= "official";
  state._relevantOnly = state._relevantOnly !== false;

  app.innerHTML = `
    <section class="card">
      <div class="rowBetween">
        <div>
          <div class="kLabel">${esc(k.fach)}</div>
          <div class="kTitle">${esc(k.klausur_name)}</div>
          <div class="small">Klausurdatum: ${esc(fmtDate(k.klausur_datum))} (darf leer sein)</div>
        </div>
        <div class="row">
          <button class="btn" id="btnExport">Export Klausur</button>
        </div>
      </div>

      <hr/>

      <div class="row">
        <div style="flex:1;min-width:220px">
          <label class="kLabel">Klausurdatum</label>
          <input id="inpDate" type="date" value="${esc(k.klausur_datum||"")}">
        </div>
        <div style="flex:1;min-width:220px">
          <label class="kLabel">Fach</label>
          <input id="inpFach" value="${esc(k.fach||"")}" ${isMain()?"":"disabled"}>
        </div>
        <div style="flex:2;min-width:260px">
          <label class="kLabel">Klausurname</label>
          <input id="inpName" value="${esc(k.klausur_name||"")}" ${isMain()?"":"disabled"}>
        </div>
      </div>

      <div style="margin-top:10px">
        <label class="kLabel">Beschreibung (optional)</label>
        <textarea id="inpDesc" ${isMain()?"":"disabled"}>${esc(k.beschreibung||"")}</textarea>
      </div>

      <hr/>

      <div class="rowBetween">
        <div class="tabbar">
          <button class="tab ${state._tab==="official"?"active":""}" data-tab="official">Offiziell</button>
          <button class="tab ${state._tab==="community"?"active":""}" data-tab="community">Community-Lernkarten</button>
          <button class="tab ${state._tab==="learn"?"active":""}" data-tab="learn">Lernen</button>
          <button class="tab ${state._tab==="exam"?"active":""}" data-tab="exam">Prüfung</button>
        </div>
        <label class="pill">
          <input type="checkbox" id="chkRel" ${state._relevantOnly?"checked":""}>
          Prüfungsrelevant
        </label>
      </div>
    </section>

    <section id="view"></section>
  `;

  $("#btnExport").addEventListener("click", ()=>download(`${k.klausur_id}.json`, {klausur:k, themen:entry.themen, community:entry.community}));

  $("#inpDate").addEventListener("change", (e)=>{ k.klausur_datum=e.target.value; syncCardMeta(entry); saveState(state); render(); });
  $("#inpFach").addEventListener("input", (e)=>{ if(!isMain()) return; k.fach=e.target.value; syncCardMeta(entry); saveState(state); });
  $("#inpName").addEventListener("input", (e)=>{ if(!isMain()) return; k.klausur_name=e.target.value; syncCardMeta(entry); saveState(state); });
  $("#inpDesc").addEventListener("input", (e)=>{ if(!isMain()) return; k.beschreibung=e.target.value; saveState(state); });

  app.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click", ()=>{ state._tab=b.dataset.tab; saveState(state); render(); }));
  $("#chkRel").addEventListener("change", (e)=>{ state._relevantOnly=e.target.checked; saveState(state); render(); });

  const view = $("#view");
  if(state._tab==="learn") return renderLearn(view, entry);
  if(state._tab==="exam") return renderExam(view, entry);
  return renderAdmin(view, entry, state._tab==="community");
}

function filteredCards(arr){
  if(!state._relevantOnly) return arr;
  return arr.filter(c=>!!c.klausur_relevant);
}

function renderAdmin(host, entry, isCommunity){
  const themenArr = isCommunity ? entry.community : entry.themen;
  host.innerHTML = `
    <section class="card">
      <div class="rowBetween">
        <div>
          <div class="kLabel">${isCommunity?"Community (klausurgebunden)":"Offiziell"}</div>
          <div class="kTitle">Themen & Karten</div>
        </div>
        <div class="row">
          <button class="btn" id="btnTheme" ${isMain()?"":"disabled"}>Thema hinzufügen</button>
          <button class="primary" id="btnCard">Karte hinzufügen</button>
        </div>
      </div>
      <hr/>
      <table class="table" id="tbl"></table>
      <div class="small" style="margin-top:10px">Löschen/Import/Klausur löschen: nur Hauptnutzer. Community-Karten anderer Nutzer: nicht bearbeitbar.</div>
    </section>
  `;

  $("#btnTheme").addEventListener("click", async ()=>{
    if(!isMain()) return;
    await showDialog("Neues Thema", `<input id="tName" placeholder="Thema">`, `<button value="ok" class="primary">Erstellen</button>`);
    const name = (dlg.querySelector("#tName")?.value||"").trim();
    if(!name) return;
    themenArr.push({thema:name,cards:[]});
    saveState(state); render();
  });

  $("#btnCard").addEventListener("click", ()=>openCardEditor(entry, isMain()?isCommunity:true, null));

  const rows = [];
  for(const t of themenArr){
    rows.push({kind:"theme", t});
    for(const c of filteredCards(t.cards||[])) rows.push({kind:"card", c, theme:t.thema});
  }

  const tbl = $("#tbl");
  tbl.innerHTML = rows.map(r=>{
    if(r.kind==="theme"){
      return `<tr>
        <td style="width:46%"><strong>${esc(r.t.thema)}</strong><div class="small">Karten: ${(r.t.cards||[]).length}</div></td>
        <td style="width:24%"><span class="pill">Hauptthema</span></td>
        <td style="width:30%">
          <button class="btn" data-act="renameTheme" data-thema="${esc(r.t.thema)}" ${isMain()?"":"disabled"}>Umbenennen</button>
          <button class="btn danger" data-act="deleteTheme" data-thema="${esc(r.t.thema)}" ${isMain()?"":"disabled"}>Löschen</button>
        </td>
      </tr>`;
    }
    const c=r.c;
    const canEdit = !c.is_community || isMain() || (c.created_by||"")===(user());
    return `<tr>
      <td style="width:46%"><strong>${esc((c.frage||"(ohne Frage)").slice(0,90))}</strong><div class="small">${esc(c.thema)} · ${esc(c.type)} · Autor: ${esc(c.created_by||"—")}</div></td>
      <td style="width:24%"><span class="pill">${c.klausur_relevant?"Prüfungsrelevant":"Nicht relevant"}</span><span class="pill">${c.is_community?"Community":"Offiziell"}</span></td>
      <td style="width:30%">
        <button class="btn" data-act="edit" data-id="${esc(c.card_id)}" ${canEdit?"":"disabled"}>Bearbeiten</button>
        <button class="btn danger" data-act="del" data-id="${esc(c.card_id)}" ${isMain()?"":"disabled"}>Löschen</button>
      </td>
    </tr>`;
  }).join("") || `<tr><td>Keine Daten.</td></tr>`;

  tbl.addEventListener("click", async (e)=>{
    const b = e.target.closest("button"); if(!b) return;
    const act=b.dataset.act;

    if(act==="renameTheme"){
      if(!isMain()) return;
      const old=b.dataset.thema;
      await showDialog("Thema umbenennen", `<input id="tNew" value="${esc(old)}">`, `<button value="ok" class="primary">Speichern</button>`);
      const nn=(dlg.querySelector("#tNew")?.value||"").trim(); if(!nn) return;
      const t=themenArr.find(x=>x.thema===old); if(!t) return;
      t.thema=nn; for(const c of (t.cards||[])) c.thema=nn;
      saveState(state); render();
    }

    if(act==="deleteTheme"){
      if(!isMain()) return;
      const name=b.dataset.thema;
      const idx=themenArr.findIndex(x=>x.thema===name);
      if(idx>=0) themenArr.splice(idx,1);
      if(themenArr.length===0) themenArr.push({thema:"Sonstiges",cards:[]});
      saveState(state); render();
    }

    if(act==="edit"){
      const id=b.dataset.id;
      const card=findCard(entry,id);
      if(!card) return;
      const canEdit = !card.is_community || isMain() || (card.created_by||"")===(user());
      if(!canEdit){
        await showDialog("Keine Berechtigung", `<p class="small">Diese Community-Karte gehört einem anderen Nutzer.</p>`);
        return;
      }
      openCardEditor(entry, card.is_community, card);
    }

    if(act==="del"){
      if(!isMain()) return;
      const id=b.dataset.id;
      const v=await showDialog("Karte löschen", `<p class="small">Wirklich löschen?</p>`, `<button value="cancel" class="btn">Abbrechen</button><button value="ok" class="danger">Löschen</button>`);
      if(v!=="ok") return;
      removeCard(entry,id);
      saveState(state); render();
    }
  });
}

function findCard(entry,id){
  for(const t of entry.themen||[]){ const c=(t.cards||[]).find(x=>x.card_id===id); if(c) return c; }
  for(const t of entry.community||[]){ const c=(t.cards||[]).find(x=>x.card_id===id); if(c) return c; }
  return null;
}
function removeCard(entry,id){
  for(const t of entry.themen||[]){
    const i=(t.cards||[]).findIndex(x=>x.card_id===id);
    if(i>=0){ t.cards.splice(i,1); return true; }
  }
  for(const t of entry.community||[]){
    const i=(t.cards||[]).findIndex(x=>x.card_id===id);
    if(i>=0){ t.cards.splice(i,1); return true; }
  }
  return false;
}

function openCardEditor(entry, isCommunity, existing){
  const k=entry.klausur;
  const arr=isCommunity?entry.community:entry.themen;
  const themes=arr.map(t=>t.thema);
  const card = existing ? structuredClone(existing) : {
    card_id: uid("CARD"),
    klausur_id:k.klausur_id, klausur_name:k.klausur_name, fach:k.fach, klausur_datum:k.klausur_datum??"",
    thema: themes[0] || "Sonstiges",
    is_community: !!isCommunity,
    klausur_relevant: true,
    created_by: existing?.created_by || user(),
    type:"basic", frage:"", antwort:"", erklaerung:"", optionen:[], tags:[], difficulty:null
  };

  const typeOpts = ["basic","cloze","mc","tf","oddoneout","match","case"].map(t=>`<option value="${t}" ${t===card.type?"selected":""}>${t}</option>`).join("");
  const themeOpts = themes.map(t=>`<option value="${esc(t)}" ${t===card.thema?"selected":""}>${esc(t)}</option>`).join("");

  dlg.innerHTML = `
    <form method="dialog" class="dlg">
      <h3>${existing?"Karte bearbeiten":"Karte hinzufügen"}</h3>
      <div class="row">
        <div style="flex:1;min-width:220px"><label class="kLabel">Thema</label><select id="eTheme">${themeOpts}</select></div>
        <div style="flex:1;min-width:220px"><label class="kLabel">Typ</label><select id="eType">${typeOpts}</select></div>
        <div style="flex:1;min-width:200px"><label class="kLabel">Schwierigkeit (optional)</label>
          <select id="eDiff">
            <option value="" ${card.difficulty==null?"selected":""}>—</option>
            ${[1,2,3,4,5].map(d=>`<option value="${d}" ${Number(card.difficulty)===d?"selected":""}>${d}</option>`).join("")}
          </select>
        </div>
      </div>
      <div style="margin-top:10px"><label class="kLabel">Frage</label><textarea id="eQ">${esc(card.frage)}</textarea></div>
      <div style="margin-top:10px"><label class="kLabel">Antwort</label><textarea id="eA">${esc(card.antwort)}</textarea></div>
      <div style="margin-top:10px"><label class="kLabel">Erklärung (Pflicht)</label><textarea id="eE">${esc(card.erklaerung)}</textarea></div>
      <div style="margin-top:10px" id="typeBox"></div>
      <div style="margin-top:10px"><label class="kLabel">Tags (kommagetrennt)</label><input id="eTags" value="${esc((card.tags||[]).join(", "))}"></div>
      <div style="margin-top:10px" class="rowBetween">
        <label class="pill"><input type="checkbox" id="eRel" ${card.klausur_relevant?"checked":""}>Prüfungsrelevant</label>
        <span class="small">„Die Klasse hält diese Karte für prüfungsrelevant“</span>
      </div>
      <div class="dlgActions">
        <button value="cancel" class="btn">Abbrechen</button>
        <button value="ok" class="primary">Speichern</button>
      </div>
    </form>
  `;
  dlg.showModal();

  const typeBox = dlg.querySelector("#typeBox");
  const renderType = ()=>{
    const t = dlg.querySelector("#eType").value;
    if(t==="mc"){
      card.optionen ||= Array.from({length:4},(_,i)=>({text:"",correct:i===0}));
      // enforce 4 and 1 correct
      card.optionen = Array.from({length:4},(_,i)=>card.optionen[i]||{text:"",correct:false});
      const first = Math.max(0, card.optionen.findIndex(o=>o.correct));
      card.optionen = card.optionen.map((o,i)=>({text:o.text||"", correct:i===first}));
      typeBox.innerHTML = `
        <div class="kLabel">MC (4 Optionen, 1 korrekt)</div>
        ${card.optionen.map((o,i)=>`
          <div class="row" style="margin-top:8px">
            <div style="flex:1"><input data-mc="${i}" value="${esc(o.text)}" placeholder="Option ${i+1}"></div>
            <label class="pill"><input type="radio" name="mcC" data-mcc="${i}" ${o.correct?"checked":""}>korrekt</label>
          </div>`).join("")}
      `;
      typeBox.querySelectorAll("[data-mc]").forEach(inp=>inp.addEventListener("input", ()=>{ card.optionen[Number(inp.dataset.mc)].text = inp.value; }));
      typeBox.querySelectorAll("[data-mcc]").forEach(r=>r.addEventListener("change", ()=>{
        const i=Number(r.dataset.mcc);
        card.optionen = card.optionen.map((o,idx)=>({text:o.text, correct: idx===i}));
      }));
      return;
    }
    if(t==="cloze"){
      card.optionen ||= Array.from({length:8},(_,i)=>({slot:i+1,solution:""}));
      card.optionen = Array.from({length:8},(_,i)=>card.optionen[i]||{slot:i+1,solution:""}).map((o,i)=>({slot:i+1,solution:o.solution||""}));
      typeBox.innerHTML = `
        <div class="kLabel">Cloze (8 Antwortfelder)</div>
        ${card.optionen.map((o,i)=>`
          <div class="row" style="margin-top:8px">
            <div class="pill" style="width:90px">Slot ${i+1}</div>
            <input data-cl="${i}" value="${esc(o.solution)}" placeholder="Lösung Slot ${i+1}">
          </div>`).join("")}
      `;
      typeBox.querySelectorAll("[data-cl]").forEach(inp=>inp.addEventListener("input", ()=>{ card.optionen[Number(inp.dataset.cl)].solution = inp.value; }));
      return;
    }
    typeBox.innerHTML = `<div class="small">Keine Zusatzfelder für diesen Typ.</div>`;
  };
  renderType();
  dlg.querySelector("#eType").addEventListener("change", renderType);

  dlg.addEventListener("close", async ()=>{
    if(dlg.returnValue!=="ok") return;

    const expl = dlg.querySelector("#eE").value.trim();
    if(!expl){
      await showDialog("Pflichtfeld fehlt", `<p class="small">Erklärung ist Pflicht.</p>`);
      return;
    }

    card.thema = dlg.querySelector("#eTheme").value;
    card.type = dlg.querySelector("#eType").value;
    const d = dlg.querySelector("#eDiff").value;
    card.difficulty = d==="" ? null : Number(d);
    card.frage = dlg.querySelector("#eQ").value;
    card.antwort = dlg.querySelector("#eA").value;
    card.erklaerung = expl;
    card.klausur_relevant = dlg.querySelector("#eRel").checked;
    card.tags = (dlg.querySelector("#eTags").value||"").split(",").map(x=>x.trim()).filter(Boolean).map(x=>x.toLowerCase());

    // sync required meta
    card.klausur_id=k.klausur_id; card.klausur_name=k.klausur_name; card.fach=k.fach; card.klausur_datum=k.klausur_datum??"";
    card.is_community=!!isCommunity;
    if(!existing) card.created_by=user();

    // move into correct bucket
    removeCard(entry, card.card_id);
    let target = arr.find(t=>t.thema===card.thema);
    if(!target){ target={thema:card.thema,cards:[]}; arr.push(target); }
    target.cards.push(card);

    // ensure at least one theme exists
    if(!entry.themen?.length) entry.themen=[{thema:"Sonstiges",cards:[]}];
    if(!entry.community?.length) entry.community=[{thema:"Sonstiges",cards:[]}];
    saveState(state); render();
  }, {once:true});
}

function renderLearn(host, entry){
  const includeCommunity = state._inclComLearn === true;
  const all = [];
  for(const t of entry.themen||[]) all.push(...(t.cards||[]));
  if(includeCommunity) for(const t of entry.community||[]) all.push(...(t.cards||[]));
  const cards = filteredCards(all);

  const prog = state.progress[entry.klausur.klausur_id] ||= {};
  const now = Date.now();
  const list = cards.map(c=>({c,p: prog[c.card_id] || defaultCardProgress()})).sort((a,b)=>(a.p.due||0)-(b.p.due||0));
  const next = list.find(x=>(x.p.due||0)<=now) || list[0] || null;
  const xp = prog._xp || 0;

  host.innerHTML = `
    <section class="card">
      <div class="rowBetween">
        <div>
          <div class="kLabel">Lernen</div>
          <div class="kTitle">Spaced Repetition</div>
          <div class="small">XP: ${xp} (1 XP pro beantworteter Karte).</div>
        </div>
        <label class="pill"><input type="checkbox" id="chkCom" ${includeCommunity?"checked":""}>Community einbeziehen</label>
      </div>
      <hr/>
      ${next ? learnCardHtml(next.c) : `<div class="small">Keine Karten (oder Filter zu streng).</div>`}
    </section>
  `;
  $("#chkCom").addEventListener("change",(e)=>{ state._inclComLearn=e.target.checked; saveState(state); render(); });
  if(!next) return;

  $("#btnAns")?.addEventListener("click", ()=>{ $("#ansBox").hidden=false; });
  $("#btnExp")?.addEventListener("click", ()=>{ const b=$("#expBox"); b.hidden=!b.hidden; });

  $("#btnSkip")?.addEventListener("click", ()=>{
    const p = prog[next.c.card_id] || defaultCardProgress();
    p.due = Date.now() + 10*60*1000;
    prog[next.c.card_id]=p;
    saveState(state); render();
  });

  $("#btnIDK")?.addEventListener("click", ()=>commit(entry, next.c, 0));
  host.querySelectorAll("[data-g]").forEach(b=>b.addEventListener("click", ()=>commit(entry,next.c,Number(b.dataset.g))));
}

function learnCardHtml(c){
  const hasA = (c.antwort??"")!=="";
  const typeExtra = (c.type==="mc" && Array.isArray(c.optionen)) ? `<div class="small" style="margin-top:8px">Optionen: ${c.optionen.map(o=>esc(o.text)).join(" | ")}</div>` : "";
  return `
    <div class="rowBetween">
      <span class="pill">Thema: ${esc(c.thema)}</span>
      <span class="pill">${c.is_community?"Community":"Offiziell"}</span>
    </div>
    <div style="margin-top:10px">
      <div class="kLabel">Frage</div>
      <div style="font-weight:700;margin-top:6px;white-space:pre-wrap">${esc(c.frage||"(ohne Frage)")}</div>
      ${typeExtra}
    </div>
    <div class="row" style="margin-top:12px">
      <button class="primary" id="btnAns" ${hasA?"":"disabled"}>Antwort anzeigen</button>
      <button class="btn" id="btnExp">Erklärung</button>
      <button class="btn" id="btnSkip">Überspringen</button>
      <button class="btn danger" id="btnIDK">Ich weiß es nicht</button>
    </div>
    <div id="ansBox" hidden style="margin-top:12px">
      <div class="kLabel">Antwort</div>
      <div style="white-space:pre-wrap">${esc(c.antwort||"")}</div>
    </div>
    <div id="expBox" hidden style="margin-top:12px">
      <div class="kLabel">Erklärung</div>
      <div style="white-space:pre-wrap">${esc(c.erklaerung||"")}</div>
    </div>
    <hr/>
    <div class="rowBetween">
      <div class="small">Bewerte deinen Abruf (3–5):</div>
      <div class="row">
        <button class="btn" data-g="3">3</button>
        <button class="btn" data-g="4">4</button>
        <button class="btn" data-g="5">5</button>
      </div>
    </div>
  `;
}

function commit(entry, card, grade){
  const kId = entry.klausur.klausur_id;
  const prog = state.progress[kId] ||= {};
  const prev = prog[card.card_id] || defaultCardProgress();
  prog[card.card_id] = review(prev, grade);
  prog._xp = (prog._xp||0) + 1;
  saveState(state); render();
}

function renderExam(host, entry){
  const includeCommunity = state._inclComExam === true;
  const all = [];
  for(const t of entry.themen||[]) all.push(...(t.cards||[]));
  if(includeCommunity) for(const t of entry.community||[]) all.push(...(t.cards||[]));
  const cards = filteredCards(all);

  host.innerHTML = `
    <section class="card">
      <div class="rowBetween">
        <div>
          <div class="kLabel">Prüfung</div>
          <div class="kTitle">Prüfungsmodus</div>
          <div class="small">Auswertung am Ende, standardmäßig ohne Zeitlimit.</div>
        </div>
        <label class="pill"><input type="checkbox" id="chkComEx" ${includeCommunity?"checked":""}>Community einbeziehen</label>
      </div>
      <hr/>
      <div class="rowBetween">
        <div class="small">Fragen: ${cards.length}</div>
        <button class="primary" id="btnStart" ${cards.length?"":"disabled"}>Start</button>
      </div>
      <div id="exArea" style="margin-top:12px"></div>
    </section>
  `;
  $("#chkComEx").addEventListener("change",(e)=>{ state._inclComExam=e.target.checked; saveState(state); render(); });
  $("#btnStart")?.addEventListener("click", ()=>startExam($("#exArea"), cards));
}

function startExam(host, cards){
  const list=[...cards].sort(()=>Math.random()-0.5);
  let i=0; const res=[];
  const renderOne=()=>{
    const c=list[i];
    const body = c.type==="mc" ? c.optionen.map((o,idx)=>`
      <label class="pill" style="display:flex;gap:8px;align-items:center;margin-top:8px">
        <input type="radio" name="mc" value="${idx}">${esc(o.text||"")}
      </label>`).join("") : c.type==="cloze" ? Array.from({length:8},(_,k)=>`
      <div class="row" style="margin-top:8px"><div class="pill" style="width:90px">Slot ${k+1}</div><input id="cl${k+1}" placeholder="Antwort Slot ${k+1}"></div>`).join("") : c.type==="tf" ? `
      <label class="pill" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="radio" name="tf" value="wahr">wahr</label>
      <label class="pill" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="radio" name="tf" value="falsch">falsch</label>` : `
      <label class="kLabel">Antwort</label><textarea id="txt" placeholder="Antwort eingeben..."></textarea>`;

    host.innerHTML = `
      <div class="card">
        <div class="rowBetween"><span class="pill">Frage ${i+1}/${list.length}</span><span class="pill">Typ: ${esc(c.type)}</span></div>
        <div style="margin-top:10px">
          <div class="kLabel">Frage</div>
          <div style="font-weight:700;margin-top:6px;white-space:pre-wrap">${esc(c.frage||"(ohne Frage)")}</div>
        </div>
        <div style="margin-top:12px">${body}</div>
        <div class="dlgActions" style="margin-top:12px">
          <button class="primary" id="btnSubmit">Antwort abgeben</button>
        </div>
      </div>
    `;
    host.querySelector("#btnSubmit").addEventListener("click", ()=>{
      const ok = gradeExam(c, host);
      res.push(ok);
      i++;
      if(i>=list.length){
        const right=res.filter(Boolean).length;
        const wrong=res.length-right;
        const pct=res.length?Math.round(right/res.length*100):0;
        host.innerHTML = `<div class="card"><div class="kTitle">Auswertung</div>
          <div class="row"><span class="pill">Richtig: ${right}</span><span class="pill">Falsch: ${wrong}</span><span class="pill">Quote: ${pct}%</span></div>
          <hr/><div class="small">Prüfungsmodus beeinflusst nicht den Lernalgorithmus.</div></div>`;
      }else renderOne();
    });
  };
  renderOne();
}
function norm(s){ return String(s||"").trim().toLowerCase(); }
function gradeExam(c, host){
  if(c.type==="mc"){
    const sel=host.querySelector('input[name="mc"]:checked'); if(!sel) return false;
    const idx=Number(sel.value);
    const cor=(c.optionen||[]).findIndex(o=>o.correct);
    return idx===cor;
  }
  if(c.type==="tf"){
    const sel=host.querySelector('input[name="tf"]:checked'); if(!sel) return false;
    return norm(sel.value)===norm(c.antwort);
  }
  if(c.type==="cloze"){
    const sols=(c.optionen||[]).map(o=>norm(o.solution));
    const vals=Array.from({length:8},(_,i)=>norm(host.querySelector(`#cl${i+1}`)?.value));
    return sols.length===8 && vals.every((v,i)=>v && v===sols[i]);
  }
  if((c.antwort??"")==="") return true;
  return norm(host.querySelector("#txt")?.value)===norm(c.antwort);
}

render();
