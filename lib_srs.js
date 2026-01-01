export function defaultCardProgress(){
  return { ef: 2.5, interval: 0, reps: 0, due: 0, last: 0, lapses: 0 };
}
export function review(progress, grade, now=Date.now()){
  let p = { ...progress };
  const q = Math.max(0, Math.min(5, grade));
  p.last = now;
  if(q < 3){
    p.reps = 0;
    p.interval = 1;
    p.lapses = (p.lapses||0) + 1;
  }else{
    p.reps = (p.reps||0) + 1;
    if(p.reps === 1) p.interval = 1;
    else if(p.reps === 2) p.interval = 6;
    else p.interval = Math.round((p.interval||6) * (p.ef||2.5));
  }
  p.ef = (p.ef||2.5) + (0.1 - (5-q) * (0.08 + (5-q)*0.02));
  if(p.ef < 1.3) p.ef = 1.3;
  p.due = now + p.interval * 24*60*60*1000;
  return p;
}
