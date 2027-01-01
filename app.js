const $=s=>document.querySelector(s),main=$('main'),header=$('header')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
bolt:'M14 2 3 14h8l-1 8 11-13h-8Z',plus:'M12 5v14M5 12h14',books:'M4 4v16M9 4v16M14 5l5 15',chart:'M4 20v-6M11 20V4M18 20V9',join:'M14 4h6v16h-6M3 12h13m-5-5 5 5-5 5',spark:'M10 4Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-9ZM19 2v6m-3-3h6',clock:'M12 3a9 9 0 1 0 .01 0M12 7v6l4 2',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const button=(label,fn,cls='')=>'<button class="'+cls+'" onclick="'+fn+'">'+label+'</button>'
const read=(key,def)=>JSON.parse(localStorage.getItem(key)||'null')??def
const save=(key,x)=>localStorage.setItem(key,JSON.stringify(x))
let toastTimer
function toast(t){$('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',5000)}
async function api(action,b){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...b,action})})
 const d=await r.json();if(d.error)throw Error(d.error);return d
}
let library=[],reports=read('reports',[]),draft,session,ws,state,deadline
let generationMode="offline"
let teacherAccess=false
function nav(active){
 if(!teacherAccess){
 header.innerHTML='<div class="wrap"><b class="brand">'+icon('bolt')+'Quizbolt</b>'+button('Teacher sign-in','loginTeacher()','outline')+'</div>'
 return
 }
 header.innerHTML='<div class="wrap">'+button(icon('bolt')+'Quizbolt','home()','brand')+'<nav>'+['Create','Library','Reports'].map((s,i)=>button(icon(['plus','books','chart'][i])+s,['home()','libraryView()','reportView()'][i],active===i?'active':'')).join('')+'</nav>'+button(icon('join')+'Join quiz','join()','outline')+'</div>'
}
function cards(items){return '<div class="cards">'+items.map((q,i)=>button('<span class="pic">'+esc(q.emoji||'⚡')+'</span><span class="info"><strong>'+esc(q.title)+'</strong><small>'+q.questions.length+' questions &nbsp; · &nbsp; '+q.seconds+' sec</small></span>'+icon('arrow'),'edit('+i+')','card')).join('')+'</div>'}
function select(id,items,suffix,k,chosen){return '<label>'+icon(k)+'<select aria-label="'+id+'" id="'+id+'">'+items.map(x=>'<option '+(x===chosen?'selected':'')+' value="'+x+'">'+x+suffix+'</option>').join('')+'</select></label>'}
function home(){
 if(!teacherAccess)return join()
 nav(0)
 main.innerHTML=`<section class="hero"><div class="compose"><b class="tag">${icon('spark')} ${generationMode==="gpt"?"GPT QUIZ MAKER":"OFFLINE QUIZ MAKER"}</b>
 <h1>What’s the topic?</h1>
 <div class="prompt"><textarea id="prompt" maxlength="9000" placeholder="Describe your quiz or paste your study notes here…" aria-label="Topic"></textarea>
 <details class="learning"><summary>Teacher notes or PDF</summary><label class="upload">Import PDF<input id="pdfFile" type="file" accept="application/pdf" onchange="importPdf(this)"></label><textarea id="notes" maxlength="60000" aria-label="Teacher notes" placeholder="Paste source notes here. Use # headings to group topics."></textarea><span id="pdfStatus" role="status"></span></details><details class="learning"><summary>Learning settings</summary><div class="fields"><label>Grade level<select id="grade"><option>Any grade</option><option>Elementary</option><option>Middle school</option><option>High school</option><option>College</option></select></label><label>Learning objective<input id="objective" maxlength="240" placeholder="What should students learn?"></label></div></details><div class="tools">${select('count',[5,10],' questions','list')}${select('level',['Easy','Medium','Hard'],'','chart','Medium')}${button(icon('spark')+'Generate quiz','generate(this)','dark')}</div></div>
 <div class="examples">Try a topic ${['Solar system','Geography','Photosynthesis','Math'].map(t=>button(t,"suggest(this)")).join('')}</div></div><img src="/star.svg" alt=""></section>
 <div class="row"><h2>Recent quizzes</h2>${button('View library '+icon('arrow'),'libraryView()')}</div>${cards(library.slice(0,3))}
 <center>${button(icon('plus')+'Create manually','edit(-1)','link')}</center>`
}
function suggest(el){$('#prompt').value=el.innerText;$('#prompt').focus()}
async function generate(btn){
 const prompt=$('#prompt').value.trim(),level=$('#level').value,count=+$('#count').value
 if(!prompt&&!$('#notes').value.trim())return toast('Enter a topic first.')
 btn.disabled=true;btn.textContent='Generating…'
 try{
 const settings={prompt,notes:$('#notes').value.trim(),count,level,grade:$('#grade').value,objective:$('#objective').value.trim()}
 let data=await api('generate',settings)
 if(!btn.isConnected)return
 if(data.offline){data=offline(prompt,count,level);data.source='Offline draft · Topic banks use mixed difficulty. Arithmetic uses your selected level.'}
 draft={...data,settings,seconds:30};review();if(data.questions.length<count)toast('Created '+data.questions.length+' distinct questions from your notes.')
 }catch(e){
 toast(e.message)
 if(btn.isConnected){
 $('#generationError')?.remove()
 btn.closest('.prompt').insertAdjacentHTML('afterend','<article role="alert" id="generationError"><strong>Quiz generation needs another try</strong><p>'+esc(e.message)+'</p>'+button('Retry generation',"generate(document.querySelector('.tools .dark'))",'soft')+button('Write questions manually','manualFallback()','soft')+'</article>')
 }
 }finally{btn.disabled=false;btn.innerHTML=icon('spark')+'Generate quiz'}
}
function manualFallback(){
 draft={title:$('#prompt').value.trim(),seconds:30,settings:{prompt:$('#prompt').value,notes:$('#notes').value},questions:[blank()]};review()
}
function libraryView(){nav(1);main.innerHTML='<div class="row"><h1>Quiz library</h1>'+button('+ New quiz','home()','dark')+'</div>'+cards(library)}
function blank(){return {text:'',options:['','','',''],correct:0}}
function edit(i){draft=i<0?{title:'',seconds:30,questions:[blank()]}:structuredClone(library[i]);review()}
function review(){
 nav(1)
 main.innerHTML=`<div class="row"><h2>Review quiz</h2>${button('Save','persist(false)','outline')}${button('Host live '+icon('arrow'),'persist(true)','dark')}</div>
 ${draft.source?'<p>'+esc(draft.source)+'</p>':''}
 <div class="row"><input aria-label="Quiz title" placeholder="Quiz title" value="${esc(draft.title)}" oninput="draft.title=this.value">${select('seconds',[15,30,60,90],' sec','clock',draft.seconds)}</div>
 <p>Select the correct answer for each question.</p>${draft.questions.map((q,i)=>`<article><div class="row"><b>${i+1}.</b><input placeholder="Question" value="${esc(q.text)}" oninput="draft.questions[${i}].text=this.value">${draft.questions.length>1?button('Remove','removeQ('+i+')'):''}</div><div class="answers">${q.options.map((o,j)=>`<label><input aria-label="Correct answer" type="radio" name="q${i}" ${q.correct===j?'checked':''} onchange="draft.questions[${i}].correct=${j}"><input placeholder="Choice ${j+1}" value="${esc(o)}" oninput="draft.questions[${i}].options[${j}]=this.value"></label>`).join('')}</div><div class="explain-edit"><label>Topic<input value="${esc(q.topic||draft.title)}" oninput="draft.questions[${i}].topic=this.value"></label>${draft.settings?.notes?`<label>Source excerpt<textarea oninput="draft.questions[${i}].evidence=this.value">${esc(q.evidence)}</textarea></label>`:''}<label>Answer explanation<input placeholder="Explain why this answer is correct" value="${esc(explanation(q))}" oninput="draft.questions[${i}].explanation=this.value"></label>${button('↻ Regenerate question','replaceQuestion('+i+',this)','soft')}</div></article>`).join('')}
 ${button('+ Add question','addQ()','outline')}`
 $('#seconds').onchange=e=>draft.seconds=+e.target.value
}
function removeQ(i){draft.questions.splice(i,1);review()}
function addQ(){if(draft.questions.length>=30)return toast('Maximum 30 questions');draft.questions.push(blank());review();window.scrollTo(0,document.body.scrollHeight)}
async function persist(host){
 if(!draft.title.trim()||draft.questions.some(q=>!q.text.trim()||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim().toLowerCase())).size!==4))return toast('Add a title, questions and four distinct answers each.')
 draft.key??=Date.now()
 library=[draft,...library.filter(q=>q!==draft&&(!q.key?q.title!==draft.title:q.key!==draft.key))]
 save('library',library)
 if(!host)return libraryView()
 try{connect(await api('create',{...draft,questions:draft.questions.map(q=>({...q,explanation:explanation(q)}))}))}catch(e){toast(e.message)}
}

function join(code=''){
 nav()
 main.innerHTML=`<article class="join"><h1>Join a quiz</h1><form><input required placeholder="Room code" id="code" inputmode="numeric" maxlength="6" value="${esc(code)}"><input required placeholder="Your nickname" id="name" maxlength="24"><button class="dark">Join room ${icon('arrow')}</button></form></article>`
 renderSeats(code)
 $('form').onsubmit=async e=>{e.preventDefault();try{connect(await api('join',{code:$('#code').value.trim(),name:$('#name').value}))}catch(err){toast(err.message)}}
}
function connect(data){
 clearTimeout(retry)
 session=data
 if(!data.projector)sessionStorage.room=JSON.stringify(data)
 if(data.name)saveSeat(data)
 if(!data.projector)history.replaceState(null,'','/')
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/'+data.code+'/'+data.id)
 socket.onmessage=e=>{if(ws!==socket)return;state=JSON.parse(e.data);if(session.name)for(const row of state.ranks)row.mine=row.name===session.name;deadline=Date.now()+state.left;live()}
 socket.onclose=()=>{if(socket!==ws)return
 retry=setTimeout(()=>{if(ws===socket)connect(data)},3500)
 main.innerHTML='<article>Reconnecting to room '+esc(data.code)+'…  '+button('Reconnect','connect(session)','outline')+button('Leave','leave()')+'</article>'
 }
}
function leave(){clearTimeout(retry);ws?.close();ws=null;sessionStorage.removeItem('room');state=null;session=null;home()}
async function action(answer){
 try{await api(answer===undefined?'advance':'answer',{...session,index:state.index,phase:state.phase,answer})}catch(e){toast(e.message)}
}
function timer(){if($('#timer'))$('#timer').textContent=Math.max(0,Math.ceil((deadline-Date.now())/1000))+'s'}
setInterval(timer,200)
function ranking(s){return '<article><h2>Leaderboard</h2>'+ (s.ranks.map((r,i)=>'<div class="rank '+(r.mine?'mine':'')+'"><b>'+ (i&&r.score===s.ranks[i-1].score?s.ranks.findIndex(x=>x.score===r.score)+1:i+1)+'</b><span>'+esc(r.name)+(r.mine?' (you)':'')+'</span><strong>'+r.score+' pts</strong></div>').join('')||'Waiting for players…')+'</article>'}
function live(){
 const s=state,q=s.question,play=s.phase==='play',lobby=s.phase==='lobby',done=s.phase==='done'
 if(s.projector)return project(s)
 header.innerHTML='<div class="wrap"><b class="brand">'+icon('bolt')+'Quizbolt</b><b>Room '+s.code+'</b>'+button(done?'Exit':'Leave',done?'leave()':"if(confirm(\'Leave this room?\'))leave()",'outline')+'</div>'
 if(s.host)header.querySelector('.wrap').insertAdjacentHTML('beforeend',displayControls(s))
 if(done){
 if(s.host&&!reports.some(r=>r.reportId===s.reportId)){reports.unshift(s);save('reports',reports.slice(0,50))}
 return summary(s)
 }
 let content=lobby?`<div class="lobby">${s.host?invitePanel(s,true):'<h2>You’re in!</h2>Waiting for your teacher to start…'}</div>`:
 `<div class="row"><b>Question ${s.index+1} of ${s.total}</b><b class="tag" id="${play?'timer':'revealed'}">${play?'':s.phase==='paused'?'Paused · '+Math.ceil(s.left/1000)+'s left':'Results'}</b></div>
 <h2>${esc(q.text)}</h2><div class="choices">${q.options.map((o,i)=>`<button class="${i===q.correct?'correct':s.answer===i?'selected':''}" ${s.host||!play||s.answer!=null?'disabled':''} onclick="action(${i})">
 ${q.counts?'<i style="width:'+100*q.counts[i]/Math.max(1,s.answered)+'%"></i>':''}
 <b>${'ABCD'[i]}</b><span>${esc(o)} ${s.answer===i?' • You':''}</span><strong>${i===q.correct?'✓ ':''}${q.counts?q.counts[i]+(q.counts[i]===1?' vote':' votes'):''}</strong></button>`).join('')}</div>
 <p>${s.answered} of ${s.ranks.length} answered ${!s.host&&s.answer!=null?((play||s.phase==='paused')?' · Answer locked':q.correct===s.answer?' · Correct! +100':' · Incorrect'):''}</p>`
 main.innerHTML=`<div class="row"><h2>${esc(s.title)}</h2><b>${s.ranks.length} players</b></div><div class="split"><article>${content}${s.phase==='reveal'?answerNotes(q):''}
 ${s.host?hostActions(s):''}</article>${ranking(s)}</div>`
 timer()
}
function summary(s){
 const correct=s.history.reduce((a,q)=>a+q.correct,0),answers=s.history.reduce((a,q)=>a+q.answered,0)
 main.innerHTML=`<div class="row"><h2>${esc(s.title)} · Results</h2></div><div class="split"><article><h2>${answers?Math.round(100*correct/answers)+'% accuracy':'No responses'}</h2><p>${s.ranks.length} players · ${correct} correct out of ${answers} answers</p>${s.history.map((q,i)=>`<p>${i+1}. ${esc(q.text)}</p><progress value="${q.correct}" max="${q.size||1}"></progress> ${q.correct}/${q.size} correct`).join('')}</article>${ranking(s)}</div>`
 if(s.host){const exportButton=document.createElement('button');exportButton.className='outline';exportButton.textContent='Export scores CSV';exportButton.onclick=()=>exportScores(s);main.querySelector('.row').append(exportButton)}
 if(s.host&&s.history.some(q=>q.counts))renderInsights(s)
}
async function reportView(){
 nav(2)
 try{
 const stored=await api('reports',{})
 reports=[...stored,...reports.filter(old=>!stored.some(r=>r.reportId===old.reportId||(!old.reportId&&r.code===old.code)))]
 }catch(e){toast(e.message)}
 main.innerHTML='<h1>Reports</h1>'+(reports.map((r,i)=>button(esc(r.title)+' · Room '+r.code+' · '+r.ranks.length+' players '+icon('arrow'),'summary(reports['+i+'])','card wide')).join('')||'<article>Finish a live quiz to see your class results here.</article>')
}
const room=new URLSearchParams(location.search).get('join')
const display=new URLSearchParams(location.hash.slice(1))
async function initialize(){
 if(display.has('display'))return connect({code:display.get('room'),id:display.get('display'),projector:true})
 if(room!==null)return join(room)
 const saved=JSON.parse(sessionStorage.room||'null')
 if(saved?.name)return connect(saved)
 const access=await api('access',{});teacherAccess=access.teacher;generationMode=access.aiMode||'offline'
 if(!teacherAccess)return join()
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/teacher-tools.js';script.onload=resolve;script.onerror=reject;document.head.append(script)})
 library=read('library',banks.map((b,i)=>({...sample(b),key:i+1})))
 if(saved)connect(saved);else home()
}
initialize().catch(()=>toast('Could not load Quizbolt. Refresh to reconnect.'))
