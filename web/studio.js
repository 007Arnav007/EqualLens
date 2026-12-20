const pages={
 home:['Overview','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
 audit:['Check question','M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5 M8 12l3 3 5-6'],
 batch:['Batch review','M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4'],
 reader:['Listen to chart','M3 10v4 M7 6v12 M12 3v18 M17 6v12 M21 10v4'],
 library:['Saved work','M5 3h14v18l-7-5-7 5z'],
 model:['Model report','M4 3v17h17 M9 15v-5 M14 15V5 M19 15V8']
};
const icon=k=>'<svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="'+pages[k][1]+'"/></svg>';
const page=$('page');
$('nav').innerHTML=Object.keys(pages).map(k=>'<a href="#'+k+'">'+icon(k)+pages[k][0]+'</a>').join('');
const heading=(title,desc)=>'<div class="top"><div><h1>'+title+'</h1><p>'+desc+'</p></div></div>';
const item=i=>{const [question,unit,rows,description]=samples[i];return {question,unit,rows:rows.map(([label,value])=>({label,value})),description,operation:'auto'}};
function storage(){return sessionStorage.getItem("saveMode")==="persistent"?localStorage:sessionStorage}
const saved=()=>{try{return JSON.parse(storage().getItem('equal2')||'[]')}catch{return []}};
function saveAudit(d,r){
 try{
 const entries=saved().filter(x=>JSON.stringify(x.data)!==JSON.stringify(d));
 entries.unshift({data:d,status:r.status,time:Date.now()});
 storage().setItem('equal2',JSON.stringify(entries));$('save').textContent='✓ Saved';
 }catch{alert('Storage unavailable. Download your teacher report instead.')}
}
function openItem(d){
 load(-1);$('q').value=d.question;$('unit').value=d.unit;$('op').value=d.operation;
 $('desc').value=d.description;$('rows').replaceChildren();d.rows.forEach(p=>add([p.label,p.value]));
 dirty();$('editor').open=false;location.hash='audit';run(false);
}
function library(){
 page.innerHTML=heading('Saved audits','New saves default to this tab. Choose longer storage only on a trusted device.')+'<section id="entries"></section>';
 page.insertAdjacentHTML('afterbegin','<div class="actions"><label>Save future audits in<select id="storage"><option value="session">This tab only</option><option value="persistent">This browser across visits</option></select></label><button id="wipe">Clear all saved audits</button></div>');
 $('storage').value=storage()===localStorage?'persistent':'session';
 $('storage').onchange=()=>{sessionStorage.setItem('saveMode',$('storage').value);library()};
 $('wipe').onclick=()=>{if(confirm('Delete all audits saved in this tab and this browser profile?')){sessionStorage.removeItem('equal2');localStorage.removeItem('equal2');library()}};
 const entries=saved();
 $('entries').innerHTML=entries.map((x,i)=>'<div class="entry"><b>'+esc(x.data.question)+'<br><small>'+esc(titles[x.status])+' · '+new Date(x.time).toLocaleDateString()+'</small></b><button data-open="'+i+'">Open</button><button data-remove="'+i+'">Delete</button></div>').join('')||'<h2>No saved questions yet</h2><p>Run a question audit and select Save audit to keep a copy here.</p><a href="#audit">Open question audit →</a>';
 $('entries').onclick=e=>{
 const {open,remove}=e.target.dataset;
 if(open!=null)openItem(entries[open].data);
 if(remove!=null&&confirm('Delete this saved question from this browser?')){
 entries.splice(remove,1);storage().setItem('equal2',JSON.stringify(entries));library()
 }
 };
}
function home(){
 page.innerHTML=heading("Can every student solve the question?","Check a chart description for missing numbers or clues that reveal the answer.")+
 '<div class="hero"><div><h2>Try it by ear</h2><p id="prompt"></p><div class="actions"><button id="tryAudio">Listen to the question</button><button id="tour">Start walkthrough</button></div></div><div class="sound" aria-hidden="true"></div></div>'+
 '<h2 class="sectionTitle">What would you like to do?</h2><div class="cards">'+
 [['audit','Check my question','Upload a chart or enter its values.'],['reader','Explore by sound','Read a table or play values as notes.'],['batch','Check a whole set','Import questions from a CSV file.']].map(([k,title,desc])=>'<button class="tile" data-task="'+k+'"><div class="icon">'+icon(k)+'</div>'+title+'<span>'+desc+'</span></button>').join('')+
 '</div><h2 class="sectionTitle">See an example</h2><section>'+['Missing numbers','Answer revealed','Wrong value','Complete information'].map((type,i)=>'<div class="entry"><b>'+type+'</b><span>'+esc(samples[i][0])+'</span><button '+(!i?'id="demo" ':'')+'data-sample="'+i+'" aria-label="Try example '+(i+1)+'">Try example</button></div>').join('')+'</section>';
 page.querySelector('.sound').innerHTML=Array.from({length:47},(_,i)=>'<i style="height:'+Math.round(12+Math.sin(i/46*Math.PI)*(30+105*Math.cos(i*.31)**2+33*Math.sin(i*1.83)))+'px"></i>').join('');
 homePrompt();
 $('tryAudio').onclick=()=>say(copy().story);
 $('tour').onclick=()=>tour(0);
 page.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{load(+b.dataset.sample);location.hash='audit'});
 page.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{if(b.dataset.task==='audit')load(-1);location.hash=b.dataset.task});
}
let audio,playing;
function stopAudio(){
 clearTimeout(playing);window.speechSynthesis?.cancel();if(audio){audio.close();audio=null}
}
function reader(){
 const d=active?.d||item(0);
 page.innerHTML=heading('Student preview',active?'Preview the last checked question. The source table below shows the proposed accessible version.':'Showing the production example. Run an audit to preview your own data.')+
 '<div class="grid"><section><h2>'+esc(d.question)+'</h2><h3>Original description</h3><p>'+esc(d.description||'No description provided.')+'</p><div class="actions"><button id="original">▷ Read original</button><button id="readAll">▷ Read table</button></div><table><caption>Source data</caption><thead><tr><th scope="col">Category</th><th scope="col">'+esc(d.unit)+'</th></tr></thead><tbody>'+d.rows.map(p=>'<tr><th scope="row">'+esc(p.label)+'</th><td>'+p.value+'</td></tr>').join('')+
 '</tbody></table></section><section><h2>Audio chart</h2><p>Higher pitches mean larger values. Move the slider with the arrow keys to explore each point.</p><div class="chart">'+bars(d.rows)+'</div><label>Explore values<input type="range" id="seek" min="0" max="'+(d.rows.length-1)+'" value="0"></label><output id="point" aria-live="polite"></output><div class="actions"><button class="primary" id="play">▷ Play chart</button><button id="stop">Stop</button><a href="#audit">Return to audit</a></div></section></div>';
 const phrase=p=>p.label+', '+p.value+' '+d.unit;
 const focusPoint=(i,sound)=>{
 $('seek').value=i;$('point').textContent=phrase(d.rows[i]);$('seek').setAttribute('aria-valuetext',phrase(d.rows[i]));
 page.querySelectorAll('tbody tr').forEach((row,j)=>row.classList.toggle('active',i===j));
 if(!sound)return;
 if(!window.AudioContext){$('point').textContent+=' · Audio unavailable';return}
 audio??=new AudioContext();audio.resume();
 const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
 osc.frequency.value=200+570*d.rows[i].value/Math.max(1,...d.rows.map(p=>p.value));
 gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.11,now+.025);gain.gain.linearRampToValueAtTime(0,now+.45);
 osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+.47)
 };
 $('original').onclick=()=>{stopAudio();speak(d.description||'No description provided')};
 $('readAll').onclick=()=>{stopAudio();speak(d.rows.map(phrase).join('. '))};
 $('seek').oninput=()=>{clearTimeout(playing);focusPoint(+$('seek').value,true)};
 $('play').onclick=()=>{stopAudio();let i=0;function next(){focusPoint(i++,true);if(i<d.rows.length)playing=setTimeout(next,800)}next()};
 $('stop').onclick=stopAudio;focusPoint(0,false)
}

function csv(s){
 let rows=[],row=[],field='',quoted=false;
 for(let i=0;i<s.length;i++){
 const ch=s[i];
 if(ch==='"'){if(quoted&&s[i+1]==='"'){field+='"';i++}else quoted=!quoted}
 else if(!quoted&&(ch===','||ch==='\n')){
 row.push(field.trim());field='';
 if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
 }else field+=ch;
 }
 if(quoted)throw Error('Unclosed quote in CSV.');
 row.push(field.trim());if(row.some(Boolean))rows.push(row);
 return rows;
}
const quote=s=>'"'+String(s).replaceAll('"','""')+'"';
const asCSV=items=>['question,unit,values,description,operation',...items.map(d=>[d.question,d.unit,d.rows.map(r=>r.label+'='+r.value).join('|'),d.description,d.operation].map(quote).join(','))].join('\n');
let batchDraft=asCSV(samples.map((_,i)=>item(i)));
function batch(){
 page.innerHTML=heading('Batch review','For calculation and comparison questions only. Check the learning objective of each item before sharing.')+
 '<section><div class="line"><h2>Question set</h2><button id="restore">Use examples</button></div><details><summary>Try a chart with two series</summary><table><caption>Books borrowed by school</caption><thead><tr><th scope="col">Month</th><th scope="col">East</th><th scope="col">West</th></tr></thead><tbody><tr><th scope="row">May</th><td>20</td><td>30</td></tr><tr><th scope="row">June</th><td>35</td><td>25</td></tr></tbody></table><p>Check each school separately. Can students calculate the change for both schools from the descriptions?</p><button id="compareSchools">Replace set with school example</button></details><label>Import CSV (up to 1 MB)<input type="file" id="csv" accept=".csv,text/csv"></label><label>Question, unit, values, description, operation<textarea id="set" rows="6"></textarea></label><p>Separate values with a vertical bar, as in Jan=40|Feb=80. Use auto, mean, sum, min, max, percent or difference.</p><div class="actions"><button class="primary" id="checkset">Review set →</button><button id="template">Download template</button></div></section><div id="checks" role="status"></div>';
 const out=$('checks'),input=$('set');input.value=batchDraft;
 input.oninput=()=>{batchDraft=input.value;out.replaceChildren()};
 $('restore').onclick=()=>{input.value=asCSV(samples.map((_,i)=>item(i)));input.oninput()};
 $('compareSchools').onclick=()=>{
   input.value=asCSV([['East',20,35,'May: 20 books; June: 35 books.'],['West',30,25,'May: 30 books.']].map(([school,a,b,description])=>({
    question:'What is the absolute difference in books borrowed by '+school+' School between May and June?',unit:'books',
    rows:[{label:'May',value:a},{label:'June',value:b}],description,operation:'difference'
   })));input.oninput();$('checkset').click()
 };
 $('template').onclick=()=>{const link=document.createElement('a');link.href='data:text/csv;charset=utf-8,'+encodeURIComponent(asCSV(samples.map((_,i)=>item(i))));link.download='questions.csv';link.click()};
 $('csv').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>1e6){out.textContent='Choose a CSV below 1 MB';return}input.value=await f.text();input.oninput()};
 $('checkset').onclick=async()=>{
 try{
 const source=input.value;
 const [header,...rows]=csv(source);
 if(header?.join(',')!=='question,unit,values,description,operation'||rows.length<1||rows.length>100)throw Error('Use the template header and 1–100 items.');
 const items=rows.map((r,i)=>{
 const [question,unit,values,description,operation]=r;
 if(r.length!==5||!['auto','percent','difference','max','min','sum','mean'].includes(operation))throw Error('Check columns and operation on item '+(i+1));
 const points=values.split('|').map(pair=>{const [label,v,...extra]=pair.split('=');if(!v||extra.length||!Number.isFinite(+v))throw Error('Invalid value in item '+(i+1));return {label:label.trim(),value:+v}});
 return {question,unit,rows:points,description,operation}
 });
 out.textContent='Checking…';const results=await request('batch',items);
 if(source!==input.value)return;
 out.innerHTML='<h2 class="sectionTitle">'+results.filter(x=>x.status!=='pass').length+' of '+results.length+' need review</h2><section>'+results.map((r,i)=>'<div class="entry"><b>'+esc(items[i].question)+'</b><small>'+esc(titles[r.status])+'</small><button data-i="'+i+'">Inspect →</button></div>').join('')+'</section>';
 out.querySelectorAll('button').forEach(b=>b.onclick=()=>openItem(items[b.dataset.i]));
 }catch(e){out.textContent=e.message}
 }
}
function modelPage(){
 const m=window.EqualModel;
 page.innerHTML=heading('Model report','The classifier suggests a calculation. The audit uses separate numerical and language checks.')+
 '<div class="stats">'+[['Training prompts',(m.synthetic+m.external).toLocaleString('en-US')],['Synthetic holdout',m.holdout.toLocaleString('en-US')],['Synthetic macro F1',m.metrics['macro avg']['f1-score'].toFixed(3)]].map(([label,v])=>'<div class="stat"><small>'+label+'</small><b>'+v+'</b></div>').join('')+'</div><div class="grid"><section><h2>Try the classifier</h2><label>Question<textarea rows="3" id="probe">Which month recorded the highest rainfall?</textarea></label><button id="probeRun">Predict operation</button><div id="prediction" role="status"></div><h3>What was measured?</h3><p>105,000 generated questions and 2,984 weakly labelled TabMWP examples trained a linear text classifier. The synthetic evaluation uses different templates but similar vocabulary. It cannot measure fairness, OCR quality or student outcomes.</p><h3>Small external check</h3><p>On 55 manually categorised TabMWP test questions the model matched 50 labels. Rules plus the model matched 52, including 42 of 44 review cases. This sample is too small for a general accuracy claim.</p></section><section><h2>By operation</h2><div class="scroll"><table><caption>Generated test prompts only</caption><thead><tr><th>Class</th><th>F1</th><th>Cases</th></tr></thead><tbody>'+m.classes.map(k=>'<tr><th scope="row">'+k+'</th><td>'+m.metrics[k]['f1-score'].toFixed(3)+'</td><td>'+m.metrics[k].support+'</td></tr>').join('')+'</tbody></table></div><p><a href="https://github.com/007Arnav007/EqualLens/blob/main/MODEL.md">Data, methods and limitations ↗</a></p></section></div>';
 $('probeRun').onclick=()=>{
 const words=new Set($('probe').value.toLowerCase().match(/[a-z]+/g)||[]);
 const scores=m.weights.map((row,i)=>[row.reduce((s,w,j)=>s+(words.has(m.vocab[j])?w:0),m.bias[i]),i]).sort((a,b)=>b[0]-a[0]);
 const i=scores[0][1],features=m.vocab.filter((t,j)=>words.has(t)&&m.weights[i][j]>0);
 $('prediction').innerHTML='<div class="repair">Raw model · <b>'+m.classes[i]+'</b><br>Supporting words · '+(features.join(', ')||'None. Check manually.')+'</div>'
 };$('probeRun').click()
}
function route(){
 if($("walk").open)$("walk").close();
 stopAudio();const k=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';
 document.title=pages[k][0]+' · EqualLens';$('location').textContent=pages[k][0];
 for(const a of $('nav').children){const here=a.hash==='#'+k;a.classList.toggle('selected',here);if(here)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 page.hidden=k==='audit';$('audit').hidden=k!=='audit';page.replaceChildren();
 if(k!=='audit')({home,reader,library,batch,model:modelPage})[k]();
 if(k==='reader')readerTools(active?.d||item(0));$('main').focus({preventScroll:true});window.scrollTo(0,0)
}
$('contrast').onclick=()=>{$('contrast').setAttribute('aria-pressed',document.body.classList.toggle('hc'))};
document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus()};window.addEventListener('hashchange',route);
setupAccess();request('health');load(0);route();
