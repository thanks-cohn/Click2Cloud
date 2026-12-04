// JSON objects saved through Chrome Storage may be returned in key order.
export function canonicalJSON(value){
 if(Array.isArray(value))return value.map(canonicalJSON);
 if(value&&typeof value==='object')
  return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonicalJSON(value[key])]));
 return value;
}
export const sameJSON=(left,right)=>JSON.stringify(canonicalJSON(left))===JSON.stringify(canonicalJSON(right));
