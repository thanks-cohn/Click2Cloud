import library from './screenshot-quotes.json' with {type:'json'};
const fallback="This one's going in the cringe collection.";
export function selectScreenshotQuote(random=Math.random,data=library,previous){
 const pool=[...new Set(Array.isArray(data?.quotes)?data.quotes.filter(q=>typeof q==='string'&&q.trim()).map(q=>q.trim()):[])];
 const eligible=pool.filter(q=>q!==previous);
 const choices=eligible.length?eligible:pool;
 return choices[Math.floor(random()*choices.length)]??fallback;
}
