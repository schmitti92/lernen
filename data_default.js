import { uid } from "./lib_ids.js";

export const DEFAULT_KLAUSUR = {
  klausur_id: "PSY-2026-01-07",
  klausur_name: "Psychiatrie Klausur (Beispiel)",
  fach: "Psychiatrie",
  klausur_datum: "2026-01-07",
  beschreibung: "Beispielklausur mit 5 Karten. Du kannst eigene Karten/Themen hinzufügen."
};

function baseCard(k, thema, isCommunity){
  return {
    card_id: uid("CARD"),
    klausur_id: k.klausur_id,
    klausur_name: k.klausur_name,
    fach: k.fach,
    klausur_datum: k.klausur_datum ?? "",
    thema,
    is_community: !!isCommunity,
    klausur_relevant: true,
    relevanz_stimmen: 1,
    created_by: "SYSTEM",
    type: "basic",
    frage: "",
    antwort: "",
    erklaerung: "",
    optionen: [],
    optionen_meta: {},
    tags: [],
    difficulty: 3,
    difficulty_votes: [{ user:"SYSTEM", value:3 }]
  };
}

export function makeDefaultKlausurEntry(){
  const k = { ...DEFAULT_KLAUSUR };

  const t1 = "Affektive Störungen";
  const t2 = "Psychopharmakologie";
  const t3 = "Notfallpsychiatrie";

  const c1 = baseCard(k, t1, false);
  c1.type = "basic";
  c1.frage = "Nennen Sie drei Kernsymptome einer depressiven Episode nach ICD-10.";
  c1.antwort = "Gedrückte Stimmung, Interessen-/Freudverlust, Antriebsminderung/Ermüdbarkeit.";
  c1.erklaerung = "Bei der ICD-10-Depression werden drei Leitsymptome beschrieben: depressive Stimmung, Interessen-/Freudverlust und verminderter Antrieb bzw. erhöhte Ermüdbarkeit. Je nach Anzahl und Dauer sowie Zusatzsymptomen wird der Schweregrad eingeteilt.";
  c1.tags = ["icd-10","depression","symptome"];
  c1.difficulty = 2;

  const c2 = baseCard(k, t2, false);
  c2.type = "mc";
  c2.frage = "Welches Symptom spricht am ehesten für ein Malignes Neuroleptisches Syndrom (MNS)?";
  c2.antwort = "Hohes Fieber mit Muskelrigidität.";
  c2.optionen = [
    { text: "Tremor und Schwitzen ohne Fieber", correct: false },
    { text: "Hohes Fieber mit Muskelrigidität", correct: true },
    { text: "Mundtrockenheit und Obstipation", correct: false },
    { text: "Schlaflosigkeit ohne vegetative Symptome", correct: false }
  ];
  c2.erklaerung = "Das MNS ist ein potenziell lebensbedrohlicher Notfall unter Antipsychotika. Typisch sind Hyperthermie, ausgeprägte Rigidität, Bewusstseinsveränderung und autonome Dysregulation. Differenzialdiagnosen sind u. a. Serotoninsyndrom oder Infektionen.";
  c2.tags = ["antipsychotika","mns","notfall"];
  c2.difficulty = 4;

  const c3 = baseCard(k, t2, false);
  c3.type = "cloze";
  c3.frage = "Vervollständigen Sie die Lücken: SSRI erhöhen die Verfügbarkeit von [1] im synaptischen Spalt durch Hemmung der [2]. Häufige Nebenwirkungen sind [3], [4] und [5]. Bei Kombination mit anderen serotonergen Substanzen droht das [6] mit Symptomen wie [7] und [8].";
  c3.antwort = "Siehe Lückentext-Lösungen.";
  c3.optionen = [
    { slot: 1, solution: "Serotonin" },
    { slot: 2, solution: "Wiederaufnahme" },
    { slot: 3, solution: "Übelkeit" },
    { slot: 4, solution: "Kopfschmerzen" },
    { slot: 5, solution: "sexuelle Dysfunktion" },
    { slot: 6, solution: "Serotoninsyndrom" },
    { slot: 7, solution: "Hyperreflexie" },
    { slot: 8, solution: "Agitation" }
  ];
  c3.erklaerung = "SSRI blockieren die Serotonin-Wiederaufnahme und erhöhen so die serotonerge Transmission. Typische Nebenwirkungen sind v. a. gastrointestinale Beschwerden, Kopfschmerzen und sexuelle Funktionsstörungen. Das Serotoninsyndrom ist ein toxisches Syndrom mit neuromuskulären, vegetativen und psychischen Symptomen.";
  c3.tags = ["ssri","pharmakologie","nebenwirkungen"];
  c3.difficulty = 3;

  const c4 = baseCard(k, t3, false);
  c4.type = "tf";
  c4.frage = "Wahr/Falsch: Bei akuter Suizidalität ist eine engmaschige Risikoabschätzung und Sicherung (z. B. Entfernen von Mitteln) indiziert.";
  c4.antwort = "wahr";
  c4.erklaerung = "Akute Suizidalität erfordert strukturierte Risikoabschätzung (Suizidgedanken, Plan, Mittel, Vorgeschichte, Schutzfaktoren) und Maßnahmen zur Sicherung. Je nach Risiko sind Krisenintervention, Einbindung von Bezugspersonen und ggf. stationäre Aufnahme notwendig.";
  c4.tags = ["suizid","krise","sicherheit"];
  c4.difficulty = 2;

  const c5 = baseCard(k, t1, false);
  c5.type = "case";
  c5.frage = "Fallvignette: Eine 24-jährige Patientin berichtet seit 3 Wochen über anhaltende Niedergeschlagenheit, Interessenverlust und starke Erschöpfung. Sie schläft früh ein, wacht aber morgens sehr früh auf. Zusätzlich bestehen Konzentrationsstörungen und Schuldgefühle. Sie verneint Substanzkonsum.";
  c5.antwort = "";
  c5.erklaerung = "Die Beschreibung passt zu einer depressiven Symptomatik mit typischen Zusatzsymptomen (Schlafstörung, Konzentrationsstörung, Schuldgefühle). In der Prüfung wäre zu prüfen: Dauer, Anzahl Leitsymptome, Zusatzsymptome, Ausschluss somatischer Ursachen, Suizidalität, Funktionsniveau und Differenzialdiagnosen (z. B. Anpassungsstörung).";
  c5.tags = ["fall","depression","diagnostik"];
  c5.difficulty = 3;

  return {
    klausur: k,
    themen: [
      { thema: t1, cards: [c1, c5] },
      { thema: t2, cards: [c2, c3] },
      { thema: t3, cards: [c4] },
      { thema: "Sonstiges", cards: [] }
    ],
    community: [
      { thema: "Sonstiges", cards: [] }
    ]
  };
}
