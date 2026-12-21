function network(ok){
 const node=document.getElementById('network');
 node.textContent=ok?'Server connected':'Server offline';
 node.classList.toggle('off',!ok);
}
async function request(path,body,timeout=90000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
   const res=await fetch('/api/'+path,{method:body?'POST':'GET',body:body instanceof File?body:JSON.stringify(body),
    headers:body instanceof File?{}:{'Content-Type':'application/json'},signal:controller.signal});
   if(!res.ok && res.status>=500 && path!=='read')throw Error('Server unavailable');
   const result=await res.json();network(true);
   if(!res.ok){
     const err=new Error(Array.isArray(result.detail)?result.detail.map(e=>e.loc.slice(1).join(' ')+' — '+e.msg).join(' · '):result.detail||'Check the input.');
     err.validation=true;throw err;
   }
   return result;
 }catch(err){
   if(err.validation)throw err;
   network(false);
   if(path==='audit'||path==='batch')throw Error('No verdict available. The server may be waking up. Wait a minute and retry. Your entries are still here.');

   if(path==='read')throw Error('Image recognition requires the Python server. Wait a minute and retry, or enter the values manually.');
   return null;
 }finally{clearTimeout(timer)}
}
