const handoutText={
 en:['Source values','Category','Explore by sound','Use the arrow keys to move between values. A higher tone means a larger value. Escape stops playback.','Read question','Play chart','Stop','Explore values','Read this value','Voice settings','Voice','Speed','Normal','Slow','Fast','Some voices use network services.','Device default','Use the table below if audio is unavailable.'],
 mr:['मूळ आकडे','गट','आवाजातून आलेख समजून घ्या','बाणाच्या कळांनी पुढील किंवा मागील मूल्य निवडा. मोठ्या मूल्यासाठी स्वर उंच होतो. आवाज थांबवण्यासाठी Escape दाबा.','प्रश्न वाचा','आलेख वाजवा','थांबा','मूल्य निवडा','हे मूल्य वाचा','आवाजाची सेटिंग्ज','आवाज','गती','सामान्य','हळू','जलद','काही आवाजांसाठी इंटरनेट लागते.','उपकरणाचा आवाज','आवाज उपलब्ध नसल्यास तक्ता वापरा.'],
 hi:['मूल आँकड़े','श्रेणी','ध्वनि से ग्राफ समझें','तीर वाली कुंजियों से मान चुनें। बड़ा मान ऊँचे स्वर से सुनाई देता है। रोकने के लिए Escape दबाएँ।','प्रश्न पढ़ें','ग्राफ बजाएँ','रोकें','मान चुनें','यह मान पढ़ें','आवाज़ की सेटिंग','आवाज़','गति','सामान्य','धीमी','तेज़','कुछ आवाज़ों के लिए इंटरनेट ज़रूरी है।','डिवाइस की आवाज़','आवाज़ उपलब्ध न हो तो तालिका का उपयोग करें।']
};
const prompts={
 mr:['2023 ते 2024 या काळात उत्पादनात किती टक्के वाढ झाली?','कोणत्या महिन्यात सर्वाधिक पाऊस पडला?','सरासरी तापमान काढा.','एकूण किती पुस्तके वाचली?'],
 hi:['2023 से 2024 तक उत्पादन में कितने प्रतिशत की वृद्धि हुई?','किस महीने में सबसे अधिक बारिश हुई?','औसत तापमान ज्ञात कीजिए।','कुल कितनी पुस्तकें पढ़ी गईं?']
};
const gloss={
 mr:{units:'एकके',mm:'मिलीमीटर',degrees:'अंश',books:'पुस्तके',July:'जुलै',August:'ऑगस्ट',September:'सप्टेंबर',Mon:'सोमवार',Tue:'मंगळवार',Wed:'बुधवार',Asha:'आशा',Noor:'नूर',Leo:'लिओ'},
 hi:{units:'इकाइयाँ',mm:'मिलीमीटर',degrees:'डिग्री',books:'पुस्तकें',July:'जुलाई',August:'अगस्त',September:'सितंबर',Mon:'सोमवार',Tue:'मंगलवार',Wed:'बुधवार',Asha:'आशा',Noor:'नूर',Leo:'लियो'}
};
function setupExport(d){
 const btn=$('student');
 btn.insertAdjacentHTML('beforebegin','<label>Handout language<select id="exportLang"><option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></select></label><div id="translatedFields"></div>');
 const select=$('exportLang'),fields=$('translatedFields');
 select.value=lang().slice(0,2);
 select.onchange=()=>{
  const l=select.value;
  fields.replaceChildren();btn.disabled=false;
  if(l==='en')return;
  const index=samples.findIndex(s=>s[0]===d.question);
  const parts=[['Question',prompts[l][index]],['Unit',gloss[l][d.unit]],...d.rows.map(p=>[p.label,/^\d+$/.test(p.label)?p.label:gloss[l][p.label]])];
  fields.innerHTML='<p>Check or supply the translation. The original values are locked. Review the wording with a fluent speaker before distribution.</p>'+parts.map(([name,v])=>'<label>'+esc(name)+'<input lang="'+l+'" required maxlength="600" value="'+esc(v||'')+'"></label>').join('')+'<label class="confirm"><input id="confirmTranslation" type="checkbox"> I checked the translated question, units and labels.</label>';
  btn.disabled=true;
  fields.oninput=e=>{
    if(e.target.id!=='confirmTranslation')$('confirmTranslation').checked=false;
    const inputs=Array.from(fields.querySelectorAll('[required]'),x=>x.value.trim());
    btn.disabled=!$('confirmTranslation').checked||!inputs.every(Boolean)||new Set(inputs.slice(2)).size!==d.rows.length;
  };
 };
 select.onchange();btn.onclick=()=>localizedDownload(d)
}
function localizedDownload(d){
 const l=$('exportLang').value,t=handoutText[l];
 const [q,u,...names]=l==='en'?[d.question,d.unit,...d.rows.map(p=>p.label)]:Array.from($('translatedFields').querySelectorAll('[required]'),x=>x.value.trim());
 const table='<table><caption>'+t[0]+'</caption><thead><tr><th scope="col">'+t[1]+'</th><th scope="col">'+esc(u)+'</th></tr></thead><tbody>'+d.rows.map((p,i)=>'<tr><th scope="row">'+esc(names[i])+'</th><td>'+Number(p.value)+'</td></tr>').join('')+'</tbody></table>';
 download('student-'+l+'.html','<!doctype html><html lang="'+l+'-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>EqualLens · '+t[0]+'</title><style>body{font:18px/1.65 system-ui;margin:5% auto;width:91%;max-width:760px;color:#16233b;overflow-wrap:anywhere}th,td{padding:10px;border:1px solid}table{border-collapse:collapse}</style><h1>'+esc(q)+'</h1>'+table+studentControls(t)+'</html>');
}
