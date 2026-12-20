function network(ok){
 const node=document.getElementById('network');
 node.textContent=ok?'Server connected':'Browser mode';
 node.classList.toggle('off',!ok);
}
async function request(path,body,timeout=9000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
   const res=await fetch('/api/'+path,{method:body?'POST':'GET',body:body instanceof File?body:JSON.stringify(body),
    headers:body instanceof File?{}:{'Content-Type':'application/json'},signal:controller.signal});
   if(!res.ok && res.status>=500)throw Error('Server unavailable');
   const result=await res.json();network(true);
   if(!res.ok){
     const err=new Error(Array.isArray(result.detail)?result.detail.map(e=>e.loc.slice(1).join(' ')+' — '+e.msg).join(' · '):result.detail||'Check the input.');
     err.validation=true;throw err;
   }
   return result;
 }catch(err){
   if(err.validation)throw err;
   network(false);
   if(path==='audit')return localAudit(body);
   if(path==='batch')return body.map(localAudit);
   if(path==='read')throw Error('Image recognition requires the Python server. Restart it and retry, or enter the values manually.');
   return null;
 }finally{clearTimeout(timer)}
}
function localAudit(d){
 const m=window.EqualModel,words=new Set(d.question.toLowerCase().match(/[a-z]+/g)||[]);
 const scores=m.weights.map((row,i)=>[row.reduce((s,w,j)=>s+(words.has(m.vocab[j])?w:0),m.bias[i]),m.classes[i]]).sort((a,b)=>b[0]-a[0]);
 const model=scores[0][1],margin=scores[0][0]-scores[1][0];
 const op=d.operation==='auto'?(margin>=1.5?model:'review'):d.operation;
 const names=d.rows.map(r=>r.label),v=d.rows.map(r=>r.value);
 if(!/^[a-z][a-z /-]{0,24}$/i.test(d.unit)||d.question.length<3||v.length<2||v.length>12||new Set(names.map(n=>n.toLowerCase())).size!==v.length||names.some(n=>!/^[a-z0-9][a-z0-9 _-]{0,29}$/i.test(n))||v.some(x=>!Number.isFinite(x)||x<0||x>1e9))throw Error('Check question, labels, numeric values and unit.');
 const repair=d.rows.map(r=>r.label+': '+r.value+' '+d.unit).join('; ')+'.';
 const done=(status,message,examples=[])=>({status,message,model,margin,operation:op,repair,issues:[],examples,answer,offline:true});
 let answer=null;
 const review=()=>done('review','Browser mode checks exact pairs and simple two-point trends. Restart the server for the full analysis.');
 if(op==='review'||(['difference','percent'].includes(op)&&v.length!==2)||op==='percent'&&!v[0])return review();
 const solve=a=>{
   if(['min','max'].includes(op))return names.filter((_,i)=>a[i]===Math[op](...a)).join(', ');
   const total=a.reduce((s,x)=>s+x,0);
   const number={percent:100*(a[1]-a[0])/a[0],difference:Math.abs(a[0]-a[1]),mean:total/a.length,sum:total}[op];
   return Number(number.toPrecision(12))+(op==='percent'?'%':' '+d.unit);
 };
 answer=solve(v);
 const t=d.description.toLowerCase().trim();
 if(t===repair.toLowerCase())return done('pass','The structured description matches the source. Verify the calculation before sharing.');
 if(/\b(highest|lowest|greatest|most|least|fewest|double[ds]?|answer|solution)\b|\d%/.test(t))return done('leak','Check whether the wording reveals the answer.');
 const trend=['production increased','sales increased','production increased from '+names[0].toLowerCase()+' to '+names[1].toLowerCase()+'.'].includes(t);
 if(v.length===2&&trend&&v[1]>v[0]&&op==='percent'){
   const alt=[v[0],(v[0]+v[1])/2];
   if(solve(alt)!==answer)return done('missing','Both datasets fit this description.',[{values:v,answer},{values:alt,answer:solve(alt)}]);
 }
 const parts=t.replace(/\.$/,'').split(/;\s*/);
 if(parts.length===v.length&&parts.every((part,i)=>part.startsWith(names[i].toLowerCase()+': ')&&part.endsWith(' '+d.unit.toLowerCase()))&&parts.some((part,i)=>Number(part.split(': ')[1].split(' ')[0])!==v[i]))return done('conflict','Check the recorded values against the source.');
 return review();
}
