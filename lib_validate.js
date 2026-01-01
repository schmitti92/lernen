const ALLOWED_TYPES = new Set(["basic","cloze","mc","tf","oddoneout","match","case"]);
export function validateKlausurFile(file){
  const errs = [];
  if(!file || typeof file !== "object") return { ok:false, errs:["JSON ist kein Objekt."] };

  const k = file.klausur;
  if(!k) errs.push("klausur fehlt.");
  else{
    if(!k.klausur_id) errs.push("klausur.klausur_id fehlt.");
    if(!k.klausur_name) errs.push("klausur.klausur_name fehlt.");
    if(!k.fach) errs.push("klausur.fach fehlt.");
    if(k.klausur_datum === undefined) errs.push("klausur.klausur_datum fehlt (darf leer sein).");
  }

  if(!Array.isArray(file.themen) || file.themen.length === 0){
    errs.push("themen muss ein Array mit mindestens 1 Thema sein.");
  }else{
    for(const t of file.themen){
      if(!t || typeof t !== "object") { errs.push("thema ist kein Objekt."); continue; }
      if(!t.thema) errs.push("themen[].thema fehlt.");
      if(!Array.isArray(t.cards)) errs.push(`themen[${t.thema||"?"}].cards muss ein Array sein.`);
      else{
        for(const c of t.cards){
          if(!c || typeof c !== "object") { errs.push("card ist kein Objekt."); continue; }
          if(!ALLOWED_TYPES.has(c.type)) errs.push(`card.type ungültig: ${c.type}`);
          for(const f of ["card_id","klausur_id","klausur_name","fach","klausur_datum","thema","is_community","klausur_relevant","erklaerung"]){
            if(c[f] === undefined) errs.push(`card.${f} fehlt.`);
          }
        }
      }
    }
  }

  if(file.community !== undefined){
    if(!Array.isArray(file.community)) errs.push("community muss ein Array sein.");
    else{
      for(const t of file.community){
        if(!t || typeof t !== "object") { errs.push("community-thema ist kein Objekt."); continue; }
        if(!t.thema) errs.push("community[].thema fehlt.");
        if(!Array.isArray(t.cards)) errs.push(`community[${t.thema||"?"}].cards muss ein Array sein.`);
      }
    }
  }

  return { ok: errs.length===0, errs };
}
