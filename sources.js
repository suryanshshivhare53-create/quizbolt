// Source-based questions carry an exact excerpt. Keep answer keys out of student state until reveal.
const normalize=value=>String(value??'').replace(/\s+/g,' ').trim().toLowerCase()
function checkQuiz(questions,notes){
 const seen=new Set()
 for(const q of questions){
  if(!q||!normalize(q.text)||!Array.isArray(q.options)||q.options.length!==4||q.options.some(x=>typeof x!=='string'||!normalize(x))||new Set(q.options.map(normalize)).size!==4||![0,1,2,3].includes(q.correct))throw Error('Each question needs four different choices and one correct answer.')
  if(seen.has(normalize(q.text)))throw Error('Two questions have the same wording. Edit one before hosting.')
  seen.add(normalize(q.text))
  if(notes&&(!normalize(q.evidence)||!normalize(notes).includes(normalize(q.evidence))||!normalize(q.evidence).includes(normalize(q.options[q.correct]))))throw Error('The source excerpt must appear in the notes and contain the correct answer.')
 }
}
function fromNotes(settings){
 const {notes,count,exclude=[]}=settings
 let topic=settings.prompt||'Study notes'
 const facts=[]
 for(const line of notes.split(/\n/)){
  if(/^#{1,3}\s/.test(line)){topic=line.replace(/^#+\s*/,'');continue}
  for(const sentence of line.trim().split(/(?<=[.!?])\s+(?=[A-Z])/)){
   const match=sentence.match(/^(.{1,78}?)(?:\s*[:=]\s*|\s+(?:is|are|means|refers to|describes)\s+)(.{3,})$/i)
   if(match&&!facts.some(f=>normalize(f.answer)===normalize(match[1])))facts.push({answer:match[1].trim(),detail:match[2].trim(),topic,evidence:sentence})
  }
 }
 if(facts.length<4)throw Error('For offline source generation, include four distinct facts such as “Mercury is the closest planet to the Sun” or four term: definition pairs. Group topics with # headings.')
 const questions=facts.map((fact,index)=>{
  const text='Which term matches this description? '+fact.detail
  const options=[fact.answer,...facts.filter(f=>f!==fact).slice(0,3).map(f=>f.answer)]
  const offset=index%4
  const ordered=options.slice(offset).concat(options.slice(0,offset))
  return {text,options:ordered,correct:ordered.indexOf(fact.answer),topic:fact.topic,evidence:fact.evidence,explanation:fact.evidence}
 }).filter(q=>!exclude.includes(q.text)).slice(0,count)
 if(!questions.length)throw Error('All distinct facts are already in the quiz. Add another fact or edit the question.')
 checkQuiz(questions,notes)
 return {title:settings.prompt||'Study notes',questions,source:'Source excerpts checked · Offline draft'}
}
module.exports={checkQuiz,fromNotes}
