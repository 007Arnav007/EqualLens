const $=id=>document.getElementById(id);
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const samples=[
 ['What is the percentage increase in production from 2023 to 2024?','units',[['2023',40],['2024',80]],'Production increased from 2023 to 2024.'],
 ['Which month had the highest rainfall?','mm',[['July',120],['August',82],['September',70]],'July had the highest rainfall.'],
 ['Calculate the average temperature.','degrees',[['Mon',18],['Tue',21],['Wed',24]],'Mon: 18 degrees; Tue: 12 degrees; Wed: 24 degrees.'],
 ['Find the total number of books read.','books',[['Asha',8],['Noor',12],['Leo',5]],'Asha: 8 books; Noor: 12 books; Leo: 5 books.']
];
let active=null,version=0, scanId=0, pending=false;
function add([name='',value=''] = []){
 if($('rows').children.length>=12)return;
 const row=document.createElement('div');row.className='row';
 row.innerHTML='<input aria-label="Category" maxlength="30" placeholder="Category"><input aria-label="Value" type="number" min="0" step="any" placeholder="Value"><button aria-label="Remove row">×</button>';
 row.children[0].value=name;row.children[1].value=value;
 row.lastChild.onclick=()=>{if($('rows').children.length>2){row.remove();dirty()}else alert('Keep at least two rows.')};
 $('rows').append(row);
}
function data(){
 return {objective:$('objective').value,question:$('q').value.trim(),description:$('desc').value,unit:$('unit').value.trim(),operation:$('op').value,
 rows:Array.from($('rows').children,r=>({label:r.children[0].value.trim(),value:r.children[1].value===''?null:Number(r.children[1].value)}))};
}
function bars(rows,scale){
 const max=scale||Math.max(1,...rows.map(r=>r.value));
 return rows.map(r=>'<div class="bar"><div>'+esc(r.label)+'</div><span style="--size:'+Math.max(0,100*r.value/max)+'%">'+esc(r.value??'—')+'</span></div>').join('');
}
function dirty(){
 $('runTop').hidden=false;active=null;version++;$('report').disabled=true;
 $('visual').innerHTML=data().rows.every(r=>r.value===null)?'':'<div class="chart"><small>Source values · '+esc($('unit').value)+'</small>'+bars(data().rows)+'</div>';
 $('result').textContent='Enter the chart values, then choose Run audit. You’ll see any missing facts and a suggested correction here.';
}
function load(i){
 $('sample').selectedIndex=i<0?4:i;scanId++;$('scan').removeAttribute('aria-busy');pending=false;$('scan').replaceChildren();$('file').value='';$('editor').open=i<0;
 const [q,u,rows,d]=samples[i]||['','units',[[],[]],''];
 $('objective').value='compute';$('q').value=q;$('unit').value=u;$('desc').value=d;$('op').value='auto';
 $('rows').replaceChildren();rows.forEach(add);dirty();$('runTop').hidden=i>=0;if(i>=0)run(false);
}
function speak(words){say(words,"en-IN")}
function download(name,body){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([body],{type:'text/html;charset=utf-8'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
function exportPage(d,r,teacher){
 if(!teacher)return localizedDownload(d);
 const table='<table><caption>Source values</caption><thead><tr><th scope="col">Category</th><th scope="col">'+esc(d.unit)+'</th></tr></thead><tbody>'+d.rows.map(p=>'<tr><th scope="row">'+esc(p.label)+'</th><td>'+p.value+'</td></tr>').join('')+'</tbody></table>';
 const details=teacher?'<h2>'+esc(r.status)+' · '+esc(r.operation)+'</h2><p>'+esc(d.description)+'</p><p>'+esc(r.message+' '+r.issues.join(' '))+'</p><p>Reference answer '+esc(r.answer??'unavailable')+'</p><pre>'+esc(JSON.stringify(r.examples,null,2))+'</pre><h2>Proposed description</h2><p>'+esc(r.repair)+'</p>':'';
 download(teacher?'teacher-report.html':'student-question.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>EqualLens question</title><style>body{font:18px/1.6 system-ui;margin:5% auto;width:90%;max-width:760px;color:#16233b}th,td{padding:10px 20px;border:1px solid}table{border-collapse:collapse}</style><h1>'+esc(d.question)+'</h1>'+table+details+(teacher?'':studentControls())+'</html>');
}
const titles={pass:'Supported checks passed',missing:'Missing information',leak:'Possible answer disclosure',review:'Teacher review needed',conflict:'Source mismatch'};
async function run(focus=true){
 const d=data(), token=++version, out=$('result');
 $('report').disabled=true;active=null;out.replaceChildren();
 if(pending){out.textContent='Confirm or correct the image transcription first.';$('scan').scrollIntoView();return}
 if(d.rows.some(p=>p.value===null)){out.textContent='Fill in all values under Edit source data.';$('editor').open=true;out.focus();return}
 out.textContent='Checking the question…';
 try{
 const r=await request('audit',d);if(token!==version)return;
 if(!r.repair){
    active=null;
    out.innerHTML='<div class="notice"><b>Keep the original skill</b><p>'+esc(r.message)+'</p></div><p>Automatic table replacement and student export are paused for this task.</p>';
    if(focus)out.focus();return;
 }
 active={d,r};$('runTop').hidden=true;
  const scale=Math.max(1,...r.examples.flatMap(a=>a.values));
 const compare=r.examples.length?'<h3>Same description, different answers</h3><div class="twins">'+r.examples.map((a,i)=>'<div class="chart"><small>'+(i?'Alternative':'Source')+'</small>'+bars(d.rows.map((p,k)=>({...p,value:a.values[k]})),scale)+'<strong>'+esc(a.answer)+'</strong></div>').join('')+'</div>':'';
 const objective=Array.from($('op').options).find(o=>o.value===r.operation)?.textContent||'Unrecognized';
 out.innerHTML='<small>'+ (d.operation==='auto'?'Suggested':'Selected')+' calculation · '+esc(objective)+'</small><div class="notice '+r.status+'"><b>'+titles[r.status]+'</b><p>'+esc(r.message+' '+r.issues.join(' '))+'</p></div>'+(r.examples.length?'<p>Both charts match the words the student heard. Different answers are possible.</p>':'')+compare+
 '<h3>What the student should hear</h3><div class="repair">'+esc(r.repair)+'</div><div class="actions"><button id="hear">▷ Listen</button><button id="repair">Use this text &amp; check again</button></div>'+
 (r.status==='pass'?'<h3>Student handout</h3><p>Confirm that the table preserves the intended task before sharing.</p><button id="student">↓ Download student audio handout</button>':'');
 out.insertAdjacentHTML('beforeend','<div class="actions"><button id="save">Save audit</button><button id="preview">Student preview →</button></div><details><summary>How this was checked</summary><p>Model suggestion · '+esc(r.model)+' · '+(d.operation==='auto'?'Language checks can override or defer the suggestion.':'Your selected calculation takes priority.')+'</p><p>Teacher answer · '+esc(r.answer??'Needs review')+'</p></details>');
 addExperiment(d,r,out);
 $('preview').onclick=()=>{location.hash='reader'};
 $('save').onclick=()=>saveAudit(d,r);
 $('hear').onclick=()=>speak(r.repair);
 $('repair').onclick=()=>{$('desc').value=r.repair;dirty();run()};
 if($('student'))setupExport(d,r);
 $('report').disabled=false;$('report').onclick=()=>exportPage(d,r,true);
 if(focus){out.focus({preventScroll:true});if(innerWidth<=900)out.scrollIntoView({block:"start"})}
 }catch(e){if(token===version){out.textContent=e.message;out.focus()}}
}
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;$('file').value='';
 const id=++scanId;pending=true;$('scan').setAttribute('aria-busy','true');dirty();$('scan').textContent='Reading image on the server…';
 $('editor').open=true;
 try{
 if(f.size>5000000)throw Error('Choose an image below 5 MB.');
 const r=await request('read',f,120000);
 if(id!==scanId)return;$('scan').removeAttribute('aria-busy');

 const img=document.createElement('img');img.alt='Uploaded source for visual review';img.src=URL.createObjectURL(f);img.onload=()=>URL.revokeObjectURL(img.src);
 $('scan').textContent='Check the question, units and rows below. OCR text — '+r.tokens.map(t=>t.text).join(' · ');
 $('rows').replaceChildren();if(r.rows.length>=2){r.rows.forEach(add)}else{add();add();$('scan').append(' No reliable pairs detected. Enter values below. ')}
 $('scan').prepend(img);
 const confirm=document.createElement('button');confirm.textContent='I verified the source rows';
 confirm.onclick=()=>{pending=false;confirm.remove();dirty()};$('scan').append(confirm);dirty();
 }catch(e){if(id===scanId){$('scan').removeAttribute('aria-busy');pending=false;$('scan').textContent=e.message+' Check or replace the previous rows before running.';dirty()}}
};
$('sample').onchange=e=>load(e.target.selectedIndex===4?-1:e.target.selectedIndex);
$('reset').onclick=()=>{location.hash='audit';load(-1);$('q').focus()};


$('upload').onclick=()=>$('file').click();
$('listen').onclick=()=>speak($('desc').value||'No description');
$('runTop').onclick=$('run').onclick=()=>run();
$('add').onclick=()=>{add();dirty()};
for(const id of ['objective','q','desc','op','unit','rows'])$(id).addEventListener('input',dirty);
// An original labelled fixture for trying neural OCR without an exam upload.
$('chartfile').onclick=()=>{
 const c=document.createElement('canvas'); c.width=720;c.height=330;
 const pen=c.getContext('2d');pen.fillStyle='white';pen.fillRect(0,0,720,330);
 pen.font='42px Arial';pen.textAlign='center';
 for(const [x,y,value,label] of [[165,160,'40','2023'],[485,70,'80','2024']]){
   pen.fillStyle='#5443b0';pen.fillRect(x-60,y,120,250-y);
   pen.fillStyle='black';pen.fillText(value,x,y-14);pen.fillText(label,x,305);
 }
 const a=document.createElement('a');a.download='production-practice.png';a.href=c.toDataURL();a.click();
};
