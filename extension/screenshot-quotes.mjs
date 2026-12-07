import library from './screenshot-quotes.json' with {type:'json'};
const fallback="This one's going in the cringe collection.";
export function selectScreenshotQuote(random=Math.random,data=library){
 const valid=pool=>Array.isArray(pool)?pool.filter(q=>typeof q==='string'&&q.trim()):[];
 const curated=valid(data?.curated),general=valid(data?.general);
 const probability=typeof data?.curatedProbability==='number'&&Number.isFinite(data.curatedProbability)?Math.max(0,Math.min(1,data.curatedProbability)):0.5;
 const preferred=random()<probability?curated:general;
 const pool=preferred.length?preferred:curated.length?curated:general;
 return pool[Math.floor(random()*pool.length)]??fallback;
}
