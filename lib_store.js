export const STORE_KEY = "lern_tool_state_v3";
export function loadState(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return { meta:{}, klausuren: [], activeKlausurId: null, progress: {} };
    const obj = JSON.parse(raw);
    if(!obj || typeof obj !== "object") throw new Error("bad");
    obj.meta ||= {};
    obj.klausuren ||= [];
    obj.activeKlausurId ||= null;
    obj.progress ||= {};
    return obj;
  }catch(_e){
    return { meta:{}, klausuren: [], activeKlausurId: null, progress: {} };
  }
}
export function saveState(state){ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
export function resetState(){ localStorage.removeItem(STORE_KEY); }
