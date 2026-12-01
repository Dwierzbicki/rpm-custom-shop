import '../../styles/product-description-format.css';
type Source={url:string;title:string};
export default function AiResearchReport({report,sources}:{report:string;sources:Source[]}){
 const approved=new Map<string,number>();
 const safe=sources.filter(s=>{try{const u=new URL(s.url);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}).filter(s=>{if(approved.has(s.url))return false;approved.set(s.url,approved.size+1);return true});
 function inline(value:string){
  const parts=value.split(/(\[[^\]\n]+\]\(https?:\/\/[^)\n]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return parts.map((part,i)=>{
   const link=/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(part);
   if(link){const n=approved.get(link[2]);return n?<a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">[{n}]</a>:<span key={i}>{link[1]}</span>}
   if(part.startsWith('**')&&part.endsWith('**'))return <strong key={i}>{part.slice(2,-2)}</strong>;
   return <span key={i}>{part.replace(/^`|`$/g,'')}</span>;
  });
 }
 const lines=report.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 return <div className="rpm-ai-report">{lines.map((line,i)=>{
  const heading=/^(?:#{1,6}\s+|\d+\.\s+\*\*)(.+?)(?:\*\*)?$/.exec(line);
  if(heading)return <h4 key={i}>{inline(heading[1])}</h4>;
  if(/^[-*•]\s+/.test(line))return <p key={i} className="rpm-ai-report-bullet">• {inline(line.replace(/^[-*•]\s+/,''))}</p>;
  return <p key={i}>{inline(line)}</p>;
 })}{safe.length>0&&<div className="rpm-ai-report-sources"><h4>Źródła ({safe.length})</h4>{safe.map((s,i)=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">[{i+1}] {s.title||new URL(s.url).hostname}</a>)}</div>}</div>
}
