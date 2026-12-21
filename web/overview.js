// The live example illustrates ambiguity. Only the server evaluates an audit.
function glyph(path){
 return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
}
const arrow=glyph('M4 12h16m-7-7 7 7-7 7');
const soundIcon=glyph('M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4');
function setupShell(){
 const labels={
   mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
   settings:'M3 5h12M9 3v2m3 0Q10 14 4 16m2-8 5 5m1 8 5-12 5 12m-8-4h6',
   contrast:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20v20',
   guide:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 9l5 3-5 3z'
 };
 for(const [id,path] of Object.entries(labels)){
   const btn=$(id);
   btn.innerHTML=glyph(path)+btn.textContent.replace(/^[◐ⓘ]\s*/,'');
 }
 $('contrast').setAttribute('aria-pressed','false');
 $('nav').setAttribute('aria-label','Main navigation');
 $('nav').insertAdjacentHTML('beforebegin','<div class="navLabel">Workspace</div>');
 const menu=$('menu');
 const toggleMenu=open=>{
   menu.setAttribute('aria-expanded',String(open));
   menu.textContent=open?'Close menu':'Menu';
 };
 menu.onclick=()=>toggleMenu(menu.getAttribute('aria-expanded')!=='true');
 $('nav').addEventListener('click',e=>{
   if(e.target.closest('a') && menu.offsetWidth){toggleMenu(false);$('main').focus()}
 });
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape' && menu.offsetWidth && menu.getAttribute('aria-expanded')==='true' && !document.querySelector('dialog[open]')){
     toggleMenu(false);menu.focus();
   }
 });
 window.addEventListener('hashchange',()=>toggleMenu(false));
 $('collapse').onclick=()=>{
   const closed=document.body.classList.toggle('compact');
   $('collapse').setAttribute('aria-expanded',String(!closed));
   $('collapse').setAttribute('aria-label',closed?'Expand navigation':'Collapse navigation');
 };
}
function overview(){
 const tasks=[
  ['audit','Check a question','Upload a chart or enter values to find missing information.'],
  ['reader','Listen to a chart','Explore data one point at a time with speech and sound.'],
  ['batch','Review a question set','Import a CSV and check up to 100 questions at once.']
 ];
 const cases=['Missing numbers','Answer revealed','Wrong value','Complete information'];
 page.innerHTML=`
 <div class="scene">
   <div class="intro">
    <div class="eyebrow">${soundIcon} Interactive example</div>
    <h1>One description.<br><em>Two possible answers.</em></h1>
    <p id="prompt"></p>
    <div class="actions"><button class="primary" id="demo" data-sample="0">See why ${arrow}</button>
    <button id="tryAudio">${soundIcon} Listen</button></div>
   </div>
   <section class="mini" aria-label="Explore percentage growth">
    <div class="line"><strong>Production</strong><span>Units</span></div>
    <div class="columns" aria-hidden="true">
     <div><i style="height:50%">40</i><small>2023</small></div>
     <div><i id="moveBar">60</i><small>2024</small></div>
    </div>
    <label for="growth">Change the 2024 value</label>
    <input type="range" id="growth" min="45" max="80" step="1" value="60" aria-describedby="baseline">
    <div class="line"><small id="baseline">2023 starts at 40</small><output id="growthResult" for="growth"></output></div>
   </section>
 </div>
 <div class="groupTitle"><h2>Choose a task</h2><button class="tourLink" id="tour">${glyph('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4Z')} Start walkthrough</button></div>
 <div class="cards">${tasks.map(([key,title,help])=>`<button class="task" data-task="${key}"><span class="badge">${icon(key)}</span>${arrow}<strong>${title}</strong><span>${help}</span></button>`).join('')}</div>
 <div class="groupTitle"><h2>Practice questions</h2></div>
 <section class="practice">${cases.map((name,i)=>`<button data-sample="${i}"><span class="case c${i}">${name}</span><span>${esc(samples[i][0])}</span>${arrow}</button>`).join('')}</section>`;
 homePrompt();
 const slider=$('growth');
 slider.oninput=()=>{
   const v=Number(slider.value);
   $('moveBar').textContent=v;
   $('moveBar').style.height=(v/80*100)+'%';
   $('growthResult').textContent=(v-40)*2.5+'% growth';
   slider.setAttribute('aria-valuetext',v+' units, '+$('growthResult').textContent);
 };
 slider.oninput();
 $('tryAudio').onclick=()=>say(copy().story);
 $('tour').onclick=()=>tour(0);
 page.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{load(+b.dataset.sample);location.hash='audit'});
 page.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{if(b.dataset.task==='audit')load(-1);location.hash=b.dataset.task});
}
