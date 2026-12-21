const languages={
'en-IN':{
 story:'Production increased from 2023 to 2024. By what percentage did it increase?',
 steps:[['Listen first','Can you calculate the answer from the description alone?'],['Change one number','Start with 40 units. Move the slider. Every option still describes an increase.'],['Give the facts','2023 had 40 units. 2024 had 80 units. Now the student can work out the change.'],['Check your own question','Enter the question, confirm the chart values and paste the description. Run the audit and review the suggested wording.']],
 commands:['Home','Check question','Listen to chart','Batch review','Saved work','Model report','Start walkthrough','Next','Back','Read question','Read table','Play chart','Stop','Run audit','Help','Repeat','Read results','Close'],
 nav:['Listen','Back','Next','Open example','Close'],line:'From 40 to # units. Increase: @%.'},
'hi-IN':{
 story:'2023 से 2024 तक उत्पादन बढ़ा। उत्पादन में कितने प्रतिशत की वृद्धि हुई?',
 steps:[['पहले सुनें','क्या सिर्फ इस विवरण से आप उत्तर निकाल सकते हैं?'],['एक संख्या बदलें','शुरुआत 40 इकाइयों से करें। स्लाइडर बदलें। हर विकल्प में उत्पादन बढ़ता है।'],['ज़रूरी जानकारी दें','2023 में 40 इकाइयाँ थीं। 2024 में 80 इकाइयाँ थीं। अब विद्यार्थी खुद अंतर निकाल सकता है।'],['अपना प्रश्न जाँचें','प्रश्न लिखें, आँकड़े जाँचें और विवरण डालें। जाँच चलाकर सुझाव पढ़ें।']],
 commands:['मुख्य पृष्ठ','प्रश्न जाँचें','चार्ट सुनें','समूह जाँच','सहेजे गए प्रश्न','मॉडल रिपोर्ट','मार्गदर्शन','आगे','पीछे','प्रश्न पढ़ें','तालिका पढ़ें','चार्ट बजाएँ','रुकें','जाँच करें','मदद','दोहराएँ','परिणाम पढ़ें','बंद करें'],
 nav:['सुनें','पीछे','आगे','उदाहरण खोलें','बंद करें'],line:'40 से # इकाइयाँ। वृद्धि @ प्रतिशत।'},
'mr-IN':{
 story:'2023 ते 2024 या काळात उत्पादन वाढले. उत्पादनात किती टक्के वाढ झाली?',
 steps:[['आधी ऐका','फक्त या वर्णनावरून उत्तर काढता येईल का?'],['एक संख्या बदला','40 एककांपासून सुरुवात करा. स्लायडर हलवा. प्रत्येक पर्यायात उत्पादन वाढते.'],['आवश्यक माहिती द्या','2023 मध्ये 40 एकके होती. 2024 मध्ये 80 एकके होती. आता विद्यार्थी स्वतः वाढ मोजू शकतो.'],['तुमचा प्रश्न तपासा','प्रश्न लिहा, आकडे तपासा आणि वर्णन द्या. तपासणी करून सुचवलेला बदल वाचा.']],
 commands:['मुख्य पान','प्रश्न तपासा','आलेख ऐका','संच तपासा','जतन केलेले प्रश्न','मॉडेल अहवाल','मार्गदर्शन','पुढे','मागे','प्रश्न वाचा','तक्ता वाचा','आलेख वाजवा','थांबा','तपासणी करा','मदत','पुन्हा सांगा','निकाल वाचा','बंद करा'],
 nav:['ऐका','मागे','पुढे','उदाहरण उघडा','बंद करा'],line:'40 वरून # एकके. वाढ @ टक्के.'}
};
let recognition=null,step=0,lastWords=null;
const lang=()=>$('lang').value;
const copy=()=>languages[lang()];
const voices=()=>window.speechSynthesis?.getVoices()||[];
const where=()=>$('options').open?$('warning'):$('walk').open?$('tourStatus'):$('feedback');
function tell(msg){where().textContent=msg}
function homePrompt(){
 if($('prompt')){$('prompt').lang=lang();$('prompt').textContent=copy().story}
}
function remember(){try{localStorage.setItem('equalVoice',JSON.stringify([lang(),$('voice').value,$('speed').value]))}catch{}}
function refreshVoices(preferred){
 const list=voices().filter(v=>v.lang.toLowerCase().startsWith(lang().slice(0,2)));
 $('voice').replaceChildren(new Option('Automatic',''));
 list.forEach(v=>$('voice').add(new Option(v.name+' · '+v.lang,v.voiceURI)));
 if(list.some(v=>v.voiceURI===preferred))$('voice').value=preferred;
 $('voiceInfo').textContent=list.length?'Available voices depend on your device. Source text stays in English until translated.':'No matching voice detected. Install a system voice for this language or use the on-screen text.';
 $('commands').innerHTML='<h3>Commands</h3><p lang="'+lang()+'">'+copy().commands.join(' · ')+'</p>';
 homePrompt();
}
function say(words,locale=lang()){
 stopAudio();lastWords=[words,locale];
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){tell('Speech is unavailable. Use the text or a screen reader.');return}
 const msg=new SpeechSynthesisUtterance(words);
 msg.lang=locale;msg.rate=Number($('speed').value);
 const available=voices().filter(v=>v.lang.toLowerCase().startsWith(locale.slice(0,2)));
 const voice=available.find(v=>v.voiceURI===$('voice').value)||available.find(v=>v.lang===locale)||available[0];
 if(voice)msg.voice=voice;
 else if(voices().length&&locale.slice(0,2)!=='en'){tell('Install a matching device voice for this language.');return}
 msg.onstart=()=>document.body.classList.add('sounding');
 msg.onend=()=>document.body.classList.remove('sounding');
 msg.onerror=e=>{document.body.classList.remove('sounding');if(!['interrupted','canceled'].includes(e.error))tell('Unable to read aloud. Try a different voice.')};
 speechSynthesis.speak(msg)
}
function tour(i){
 stopAudio();step=i;const w=$('walk'),t=copy(),[title,help]=t.steps[i];
 w.lang=lang();
 w.innerHTML='<small>'+ (i+1)+' / 4</small><h2 tabindex="-1" id="stepTitle">'+title+'</h2><p>'+help+'</p>'+
 (i===0?'<div class="repair">'+t.story+'</div>':i===1?'<label>2024<input id="experiment" type="range" min="42" max="100" value="60" step="2"></label><div id="demoBars"></div><output aria-live="polite" id="liveAnswer"></output>':i===2?'<div class="chart">'+bars(item(0).rows)+'</div>':'')+
 '<div class="actions"><button id="stepListen">'+t.nav[0]+'</button>'+(i?'<button id="prev">'+t.nav[1]+'</button>':'')+'<button id="forward" class="primary">'+t.nav[i===3?3:2]+'</button><button id="end">'+t.nav[4]+'</button><button id="tourMic" lang="en">Voice command</button></div><div role="status" id="tourStatus"></div>';
 if(!w.open)w.showModal();
 if(i===1){
 const slider=$('experiment');slider.oninput=()=>{
 const v=Number(slider.value);$('demoBars').innerHTML=bars([{label:'2023',value:40},{label:'2024',value:v}],100);
 $('liveAnswer').textContent=t.line.replace('#',v).replace('@',(v-40)*2.5);
 slider.setAttribute('aria-valuetext',$('liveAnswer').textContent)
 };slider.oninput()
 }
 $('stepListen').onclick=()=>say((i===0?t.story+' ':'')+help+' '+($('liveAnswer')?.textContent||''));
 $('tourMic').onclick=startMic;
 $('end').onclick=()=>w.close();
 if(i)$('prev').onclick=()=>tour(i-1);
 $('forward').onclick=()=>{if(i<3)return tour(i+1);w.close();load(0);location.hash='audit'};
 $('stepTitle').focus();
}
function command(text){
 const norm=x=>x.normalize('NFC').toLowerCase().replace(/[.,?!।]/g,'').trim();
 const t=norm(text);
 let index=copy().commands.map(norm).indexOf(t);
 if(index<0)index=({'overview':0,'question audit':1,'student preview':2,'saved audits':4,'guide':6,'language and voice':14,'listen to the question':9,'read original':9,'listen':9,'go back':8,'आगे बढ़ें':7,'पुढे जा':7,'रुको':12,'बंद करा':17})[t]??-1;
 if(index<0)index=languages['en-IN'].commands.map(norm).indexOf(t);
 if(index<0){tell('Unknown command. Try “Help” or “'+copy().commands[14]+'”.');return}
 if($('options').open)$('options').close();
 if(index===12){stopAudio();return}
 if(index===17){$('walk').close();return}
 if(index===15){if(lastWords)say(...lastWords);return}
 if(index===14){$('walk').close();$('settings').click();return}
 if(index===6){tour(0);return}
 if($('walk').open){
 const id=({7:'forward',8:'prev',9:'stepListen'})[index];
 if(id){$(id)?.click();return}
 $('walk').close()
 }
 if(index<6){
 const target=['home','audit','reader','batch','library','model'][index];
 location.hash=target;setTimeout(()=>say(copy().commands[index]),150);return
 }
 if(index===9){if($('prompt'))say(copy().story);else if($('translated')?.textContent)say($('translated').textContent,$('translated').lang);else speak(($('seek')?(active?.d||item(0)).question:$('q').value)||'Enter a question first.');return}
 if(index===13&&location.hash==='#audit'){$('run').click();return}
 if(index===16&&location.hash==='#audit'){speak($('result').innerText);return}
 if($('seek')){
 if(index===10||index===11){$(index===10?'readAll':'play').click();return}
 if(index===7||index===8){const r=$('seek');r.value=Number(r.value)+(index===7?1:-1);r.oninput();speak($('point').textContent);return}
 }
 tell('Open the walkthrough or student preview for this command.')
}
function startMic(){
 if(recognition){$('mic').removeAttribute('aria-pressed');recognition.abort();recognition=null;return}
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){tell('Voice recognition unavailable. Open Language & voice and type a command.');return}
 stopAudio();const mic=new Speech();recognition=mic;mic.lang=lang();mic.continuous=false;mic.interimResults=false;
 let done=false;
 mic.onresult=e=>{done=true;tell('');command(e.results[0][0].transcript)};
 mic.onerror=()=>{done=true;tell('Could not hear a command. Check microphone permission or type a command in Language & voice.')};
 mic.onend=()=>{if(recognition===mic){recognition=null;$('mic').removeAttribute('aria-pressed')}if(!done)tell('Listening stopped.')};
 try{mic.start();tell('Listening for one command…')}catch{recognition=null;tell('Microphone unavailable. Use the command box.')}
}
function setupAccess(){
 let pref=[];try{pref=JSON.parse(localStorage.getItem('equalVoice')||'[]')}catch{}
 if(Object.hasOwn(languages,pref[0]))$('lang').value=pref[0];
 $('speed').value=pref[2]||'1';refreshVoices(pref[1]);
 window.speechSynthesis?.addEventListener?.('voiceschanged',()=>refreshVoices($('voice').value||pref[1]));
 $('settings').onclick=()=>{$('options').showModal();$('lang').focus()};
 $('done').onclick=()=>$('options').close();
 $('walk').onclose=stopAudio;
 $('lang').onchange=()=>{refreshVoices('');remember();if($('readerLang')){$('readerLang').value=lang();$('readerLang').onchange()}};
 $('speed').onchange=$('voice').onchange=remember;
 $('silence').onclick=stopAudio;$('testVoice').onclick=()=>say(copy().story);
 $('typed').onsubmit=e=>{e.preventDefault();command($('command').value)};
 $('mic').onclick=startMic;$('guide').onclick=()=>tour(0);
 document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){stopAudio();recognition?.abort()}
 if(e.altKey&&e.key.toLowerCase()==='m'&&!e.repeat){e.preventDefault();startMic()}
 })
}

function addExperiment(d,r,out){
 if(r.operation!=='percent'||r.examples.length!==2||d.rows.length!==2||!d.rows[0].value||!/^((production|sales|values?) )?(increased|rose)( from .+)?[.]?$/i.test(d.description.trim()))return;
 const a=d.rows[0].value,b=d.rows[1].value;
 if(b<=a||!Number.isInteger(a)||!Number.isInteger(b)||b>1e7)return;
 const section=document.createElement('details');
 section.innerHTML='<summary>Try a different final value</summary><p>The words still describe an increase. Move the slider to see how much the answer can vary.</p><label>'+esc(d.rows[1].label)+'<input type="range" min="'+(a+1)+'" max="'+Math.max(b*2,a+10)+'" value="'+b+'"></label><output aria-live="polite"></output>';
 const slider=section.querySelector('input');
 slider.oninput=()=>{
 const text=a+' to '+slider.value+' '+d.unit+' gives '+Number(((slider.value-a)/a*100).toFixed(3))+'% growth.';
 section.querySelector('output').textContent=text;slider.setAttribute('aria-valuetext',text)
 };
 slider.oninput();out.querySelector('.twins')?.after(section)
}
function readerTools(d){
 const panel=document.createElement('section');
 panel.className='translate';
 panel.innerHTML='<h2>Listen in another language</h2><p>Translate the question and description only. Numbers in the source table stay unchanged. Check the translation before use.</p><label>Language<select id="readerLang"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="mr-IN">मराठी</option><option value="es-ES">Español</option><option value="fr-FR">Français</option><option value="bn-IN">বাংলা</option><option value="ta-IN">தமிழ்</option><option value="te-IN">తెలుగు</option></select></label><div class="actions"><button id="privateTranslate">Translate on device</button><button id="google">Open Google Translate ↗</button></div><p id="translateHint" role="status"></p><div id="translated" dir="auto"></div><button id="sayTranslation" hidden>Read translation</button>';
 page.append(panel);
 const select=$('readerLang'),message=$('translateHint'),content=$('translated'),listen=$('sayTranslation');
 const raw=d.question+'\n'+d.description;
 select.value=lang();let serial=0;
 function showText(text){
 content.lang=select.value;content.textContent=text;listen.hidden=false;message.textContent='Check the meaning and values against the original.'
 }
 select.onchange=()=>{serial++;content.textContent='';listen.hidden=true;message.textContent=''};
 listen.onclick=()=>say(content.textContent,content.lang);
 $('privateTranslate').onclick=async()=>{
 const id=++serial,targetLanguage=select.value.split('-')[0];
 if(targetLanguage==='en')return showText(raw);
 if(languages[select.value]&&raw===samples[0][0]+'\n'+samples[0][3])return showText(languages[select.value].story);
 let translator;
 try{
 if(!window.Translator)throw Error();
 const opts={sourceLanguage:'en',targetLanguage};
 if(await Translator.availability(opts)==='unavailable')throw Error();
 message.textContent='Preparing the language pack. The first use may require a download.';
 translator=await Translator.create(opts);
 const text=await translator.translate(raw);
 if(id===serial)showText(text)
 }catch{if(id===serial)message.textContent='Local translation unavailable for this browser or language. Use Google Translate for non-confidential examples.'}
 finally{translator?.destroy?.()}
 };
 $('google').onclick=()=>{
 const target=select.value.split('-')[0];
 if(target==='en')return showText(raw);
 if(!confirm('Send the displayed question and original description to Google Translate in a new tab? The URL may appear in browser history. Do not send private exam material.'))return;
 const url=new URL('https://translate.google.com/');
 url.search=new URLSearchParams({sl:'en',tl:target,text:raw,op:'translate'});
 window.open(url.href,'_blank','noopener,noreferrer');
 };
}
