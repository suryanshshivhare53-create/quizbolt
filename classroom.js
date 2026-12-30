let retry
async function replaceQuestion(index,btn){
 const settings=draft.settings||{prompt:draft.title,level:'Medium'}
 if(!settings.prompt&&!settings.notes)return toast('Add a quiz title first.')
 btn.disabled=true;btn.textContent='Generating…'
 try{
 const exclude=draft.questions.map(q=>q.text)
 const data=await api('generate',{...settings,count:1,exclude})
 const candidates=data.offline?offline(settings.prompt,30,settings.level).questions:data.questions
 const next=candidates.find(q=>!exclude.includes(q.text))
 if(!next)throw Error('All available offline questions for this topic are in the quiz. Edit this question or enable AI generation.')
 if(btn.isConnected){draft.questions[index]=next;review();toast('Question replaced.')}
 }catch(e){toast(e.message)}finally{btn.disabled=false;btn.textContent='↻ Regenerate question'}
}
function displayControls(s){
 return '<div class="display-tools"><a class="soft" target="_blank" rel="noopener" href="/#room='+s.code+'&display='+s.displayToken+'">Open projector ↗</a>'+button(s.showRanks?'Hide projected rankings':'Show projected rankings','toggleRanks()','soft')+'</div>'
}
async function toggleRanks(){
 try{await api('rankings',{...session,visible:!state.showRanks})}catch(e){toast(e.message)}
}
function invitePanel(s,host){
 return '<div class="invite"><img width="178" height="178" src="/invite/'+s.code+'" alt="Scan to join room '+s.code+'"><div><small>JOIN ON THE SAME WI-FI</small><h1>'+s.code+'</h1><input aria-label="Student invite link" readonly onclick="this.select()" value="'+esc(s.url)+'">'+(host?button('Copy invite','copyInvite()','soft'):'')+'</div></div>'
}
async function copyInvite(){
 try{await navigator.clipboard.writeText('Join Quizbolt: '+state.url+' · Room '+state.code);toast('Invite copied.')}
 catch{const field=document.querySelector('.invite input');field.select();toast(document.execCommand('copy')?'Link copied.':'Select and copy the link.')}
}
function answerNotes(q){
 const wrong=q.counts.map((n,i)=>i===q.correct?0:n)
 const high=Math.max(...wrong)
 const choices=q.options.filter((_,i)=>high&&wrong[i]===high)
 return '<aside class="insight"><b>Why '+esc(q.options[q.correct])+'?</b><p>'+esc(q.explanation||'Your teacher selected this answer.')+'</p>'+(high?'<small>Most missed choice'+(choices.length>1?'s':'')+' · '+esc(choices.join(' / '))+' ('+high+(choices.length>1?' each':'')+')</small>':'')+'</aside>'
}
function project(s){
 const q=s.question
 document.body.classList.add('projector')
 header.innerHTML='<div class="wrap"><b class="brand">'+icon('bolt')+'Quizbolt</b><strong>Room '+s.code+'</strong>'+button('Full screen','document.documentElement.requestFullscreen().catch(()=>toast(\'Fullscreen unavailable\'))','soft')+'</div>'
 let content=''
 if(s.phase==='lobby')content=invitePanel(s,false)
 else if(s.phase==='done')content='<h1>Quiz complete</h1>'
 else content='<div class="row"><b>Question '+(s.index+1)+' of '+s.total+'</b>'+(s.phase==='play'?'<b class="tag" id="timer"></b>':(s.phase==='paused'?'<b class="tag">Paused</b>':'<b class="tag">Answer reveal</b>'))+'</div><h1>'+esc(q.text)+'</h1><div class="screen-choices">'+q.options.map((o,i)=>'<div class="'+(q.correct===i?'correct':'')+'"><b>'+'ABCD'[i]+'</b> '+esc(o)+(q.correct===i?' ✓':'')+'</div>').join('')+'</div>'+(s.phase==='reveal'?answerNotes(q):'')
 main.innerHTML='<h2>'+esc(s.title)+'</h2><article>'+content+'</article>'+(s.showRanks?ranking(s):'')
 timer()
}
function seats(){return read('quizboltSeats',[]).filter(x=>Date.now()-x.saved<21600000)}
function saveSeat(data){save('quizboltSeats',[{...data,saved:Date.now()},...seats().filter(x=>x.id!==data.id)].slice(0,16))}
function renderSeats(code){
 const list=seats().filter(s=>!code||s.code===code)
 if(!list.length)return
 $('form').insertAdjacentHTML('beforebegin','<div class="saved"><b>Return to your seat</b>'+list.map(s=>button(esc(s.name)+' · '+s.code,'restoreSeat(\''+s.id+'\')','soft')).join('')+'</div>')
}
async function restoreSeat(id){
 const seat=seats().find(s=>s.id===id)
 try{connect(await api('resume',seat))}catch(e){toast(e.message);if(e.message.includes('not found')||e.message.includes('unavailable')){save('quizboltSeats',seats().filter(s=>s.id!==id));join(seat.code)}}
}

function hostActions(s){
 const controls=[]
 if(s.phase==='play')controls.push(button('Pause timer',"controlRoom('pause')",'dark wide'))
 else if(s.phase==='paused')controls.push(button('Resume timer',"controlRoom('continue')",'dark wide'))
 else controls.push(button(s.phase==='lobby'?'Start quiz':s.index+1===s.total?'Finish quiz':'Next question','action()','dark wide'))
 controls.push(button('End quiz now',"if(confirm('End this quiz and save results? Only completed questions count.'))controlRoom('end')",'soft wide'))
 return controls.join('')
}
async function controlRoom(type){
 try{await api(type,{...session,index:state.index,phase:state.phase})}catch(e){toast(e.message)}
}
function loginTeacher(){
 nav()
 main.innerHTML='<article class="join"><h1>Teacher sign-in</h1><form><label>Teacher password<input id="teacherPassword" type="password" autocomplete="current-password" required></label><button class="dark">Sign in</button></form></article>'
 $('form').onsubmit=async event=>{
  event.preventDefault()
  try{await api('login',{password:$('#teacherPassword').value});location.assign('/')}catch(e){toast(e.message)}
 }
}
function exportScores(report){
 const quote=value=>{
  let text=String(value??'')
  if(/^[\s]*[=+@-]|^[\t\r\n]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
 }
 const rows=[['Quiz','Room','Rank','Student','Score'],...report.ranks.map((player,i)=>[report.title,report.code,report.ranks.findIndex(r=>r.score===player.score)+1,player.name,player.score])]
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const link=document.createElement('a');link.href=url;link.download='quizbolt-'+report.code+'-scores.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}

