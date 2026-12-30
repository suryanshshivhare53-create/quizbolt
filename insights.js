async function importPdf(input){
 const file=input.files[0]
 if(!file)return
 const status=document.querySelector('#pdfStatus')
 const notes=document.querySelector('#notes')
 if(file.size>20*1024*1024){status.textContent='Choose a PDF smaller than 20 MB.';return}
 let pdf
 try{
  status.textContent='Reading PDF…'
  const pdfjs=await import('/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs'
  pdf=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
  const pages=[]
  for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
   const page=await pdf.getPage(pageNumber)
   const text=await page.getTextContent()
   pages.push(text.items.map(item=>(item.str||'')+(item.hasEOL?'\n':' ')).join('').trim())
   if(pages.join('\n').length+notes.value.length>60000)throw Error('Choose a shorter PDF excerpt (60,000 characters maximum).')
  }
  const extracted=pages.join('\n\n').trim()
  if(!extracted)throw Error('This PDF has no readable text. Paste its OCR text into the notes field.')
  notes.value=[notes.value,extracted].filter(Boolean).join('\n\n')
  status.textContent=file.name+' · '+pdf.numPages+' page(s) imported. Review the text above.'
 }catch(e){status.textContent=e.message}finally{input.value='';await pdf?.destroy()}
}
function renderInsights(report){
 const questions=report.history.filter(q=>q.counts)
 const topics=new Map()
 for(const q of questions){
  const topic=q.topic||report.title
  const totals=topics.get(topic)||{right:0,answers:0,seats:0}
  totals.right+=q.correct;totals.answers+=q.answered;totals.seats+=q.size
  topics.set(topic,totals)
 }
 const rows=[...topics.entries()].sort((a,b)=>a[1].right/(a[1].answers||1)-b[1].right/(b[1].answers||1))
 const missed=questions.filter(q=>q.answered>q.correct).sort((a,b)=>a.correct/a.answered-b.correct/b.answered)
 main.insertAdjacentHTML('beforeend','<article class="report-insights"><h2>Topics to revisit</h2><p>Accuracy uses submitted answers. Skips are shown separately.</p>'+rows.map(([topic,v])=>'<div class="topic-row"><strong>'+esc(topic)+'</strong><progress aria-label="Topic accuracy" value="'+v.right+'" max="'+(v.answers||1)+'"></progress><span>'+(v.answers?Math.round(100*v.right/v.answers)+'%':'No answers')+' · '+v.right+'/'+v.answers+' correct · '+(v.seats-v.answers)+' skipped</span></div>').join('')+'<h3>Wrong answers students chose</h3>'+ (missed.map(q=>'<details class="learning"><summary>'+esc(q.text)+'</summary>'+q.options.map((o,i)=>i!==q.key&&q.counts[i]?'<p>'+esc(o)+' · '+q.counts[i]+' of '+q.answered+' responses</p>':'').join('')+'</details>').join('')||'<p>No incorrect choices recorded.</p>')+(missed.length?'<button class="dark wide" id="followUp">Create follow-up quiz</button>':'')+'</article>')
 if(missed.length)$('#followUp').onclick=()=>followUp(report,missed)
}
function followUp(report,missed){
 if(ws){ws.onclose=null;ws.close();ws=null;sessionStorage.removeItem('room')}
 const questions=missed.slice(0,10).map(q=>{
  const answer=q.options[q.key]
  const evidence=q.evidence||q.explanation||''
  const start=evidence.toLowerCase().indexOf(answer.toLowerCase())
  const text=start>=0?'Complete the statement: '+evidence.slice(0,start)+'_____ '+evidence.slice(start+answer.length):q.text
  const popular=q.options.map((label,i)=>({label,votes:q.counts[i],i})).filter(o=>o.i!==q.key).sort((a,b)=>b.votes-a.votes)
  const options=shuffle([answer,...popular.map(o=>o.label)])
  return {text,topic:q.topic,options,correct:options.indexOf(answer),explanation:q.explanation,evidence:q.evidence}
 })
 const notes=questions.every(q=>q.evidence)?questions.map(q=>q.evidence).join('\n'):''
 draft={title:report.title+' · Follow-up',questions,seconds:30,settings:{prompt:report.title,level:'Medium',notes},source:'Practice from missed questions, lowest accuracy first. Review before hosting.'}
 review();window.scrollTo(0,0)
}
