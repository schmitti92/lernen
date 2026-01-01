export function uid(prefix="ID"){
  const r = Math.random().toString(16).slice(2);
  return `${prefix}-${Date.now().toString(16)}-${r}`.toUpperCase();
}
