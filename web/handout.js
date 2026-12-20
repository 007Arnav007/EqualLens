// This function travels with the student's HTML. It reads only the exported table.
function studentPlayer(){
 const get=id=>document.getElementById(id);
 const rows=Array.from(document.querySelectorAll('tbody tr'));
 const values=rows.map(r=>Number(r.cells[1].textContent));
 const unit=document.querySelector('thead th:last-child').textContent;
 const spoken=i=>rows[i].cells[0].textContent+', '+values[i]+' '+unit;
 const slider=get('slider'),hint=get('hint');
 let audio, timer;
 function stop(){window.speechSynthesis?.cancel();clearTimeout(timer);if(audio){audio.close();audio=null}}
 function talk(text){
   stop();
   if(!window.speechSynthesis){hint.textContent='Speech is unavailable. Use your screen reader to read the table.';return}
   const msg=new SpeechSynthesisUtterance(text);msg.lang='en-IN';
   msg.rate=Number(get('speed').value);
   msg.voice=speechSynthesis.getVoices().find(v=>v.voiceURI===get('voices').value)||null;
   msg.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))hint.textContent='Voice unavailable. Select another voice.'};
   speechSynthesis.speak(msg)
 }
 function fill(){
   const select=get('voices'),selected=select.value;
   select.replaceChildren(new Option('English default',''));
   for(const v of window.speechSynthesis?.getVoices()||[])if(v.lang.startsWith('en'))select.add(new Option(v.name,v.voiceURI));
   select.value=selected
 }
 fill();window.speechSynthesis?.addEventListener?.('voiceschanged',fill);
 function point(i,play){
  slider.value=i;slider.setAttribute('aria-valuetext',spoken(i));get('current').textContent=spoken(i);
  rows.forEach((row,j)=>row.classList.toggle('current',i===j));
  if(!play)return;
  if(!window.AudioContext){hint.textContent='Audio unavailable. Use the table below.';return}
  audio??=new AudioContext();audio.resume();
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  osc.frequency.value=220+550*values[i]/Math.max(...values,1);
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.1,now+.02);gain.gain.linearRampToValueAtTime(0,now+.45);
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+.5)
 }
 slider.max=rows.length-1;slider.oninput=()=>{clearTimeout(timer);point(+slider.value,true)};
 get('read').onclick=()=>talk(document.querySelector('h1').textContent);
 get('speakPoint').onclick=()=>talk(spoken(+slider.value));
 get('tones').onclick=()=>{stop();let i=0;function tick(){point(i++,true);if(i<rows.length)timer=setTimeout(tick,850)}tick()};
 get('endAudio').onclick=stop;document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
 point(0,false);get('player').hidden=false
}
function studentControls(){
 return '<style>button,select{font:inherit;padding:.5em;margin:4px;border:1px solid #5742bd;border-radius:8px;background:white;color:#33218e}label{display:block}input{width:95%}.current{background:#eee9ff}output{display:block;font-weight:bold}section{margin:1em 0}th,td{overflow-wrap:anywhere}table,select{max-width:98%}@media print{section{display:none}}</style>'+
 '<section id="player" hidden><h2>Explore by sound</h2><p>Use the arrow keys to move between values. A higher tone means a larger value. Escape stops playback.</p><button id="read">Read question</button><button id="tones">Play chart</button><button id="endAudio">Stop</button><label>Explore values<input type="range" id="slider" min="0" value="0"></label><output id="current" aria-live="polite"></output><button id="speakPoint">Read this value</button><details><summary>Voice settings</summary><label>Voice<select id="voices"></select></label><label>Speed<select id="speed"><option value="1">Normal</option><option value=".75">Slow</option><option value="1.25">Fast</option></select></label><p>Some voices use network services.</p></details><p id="hint" role="status"></p></section><script>('+studentPlayer.toString()+')()<\/script>'
}
