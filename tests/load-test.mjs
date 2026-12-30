import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const base='http://127.0.0.1:3956'
const resultsDir=fs.mkdtempSync(path.join(os.tmpdir(),'quizbolt-load-'))
const server=spawn(process.execPath,[path.join(path.dirname(fileURLToPath(import.meta.url)),'../dist/server.js')],{env:{...process.env,OPENAI_API_KEY:'',PORT:'3956',RESULTS_DIR:resultsDir,NODE_ENV:'test',FRONTEND_ORIGIN:base,TEACHER_PASSWORD:'',TLS_KEY_PATH:'',TLS_CERT_PATH:''},stdio:['ignore','pipe','inherit']})
const clients=[],ack=[],visible=[],startDelivery=[]
async function send(action,body,expected=true){
 const response=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,action})})
 const data=await response.json()
 assert.equal(response.ok,expected,JSON.stringify(data))
 return data
}
async function waitFor(check){
 const end=Date.now()+25000
 while(!check()){if(Date.now()>end)throw Error('Timed out waiting for classroom state');await delay(10)}
}
function subscribe(client){
 client.socket=new WebSocket(base.replace('http','ws')+'/'+client.code+'/'+client.id,{headers:{Origin:base}})
 client.socket.onmessage=event=>{
  const s=JSON.parse(event.data)
  client.state=s
  if(s.phase==='play'&&s.index===client.round){
   if(client.started&&!client.sawStart){startDelivery.push(performance.now()-client.started);client.sawStart=true}
   if(s.answer!=null&&client.sent&&!client.sawAnswer){visible.push(performance.now()-client.sent);client.sawAnswer=true}
  }
 }
}
function stats(a){const sorted=[...a].sort((a,b)=>a-b);return Object.fromEntries([50,95,99,100].map(n=>['p'+n,Math.round(sorted[Math.ceil(sorted.length*n/100)-1])]))}
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server startup failed')})])
 const questions=Array.from({length:3},(_,i)=>({text:'Load test item '+(i+1),options:['A','B','C','D'],correct:0,topic:'Load test'}))
 const host=await send('create',{title:'300-student test',seconds:15,questions})
 for(let batch=0;batch<12;batch++){
  await Promise.all(Array.from({length:25},async(_,i)=>{
   const client=await send('join',{code:host.code,name:'Student '+(25*batch+i)})
   clients.push(client);subscribe(client)
  }))
 }
 await waitFor(()=>clients.every(c=>c.state?.ranks.length===300))
 for(let round=0;round<3;round++){
  const started=performance.now()
  for(const c of clients)Object.assign(c,{round,started,sent:0,sawStart:false,sawAnswer:false})
  await send('advance',{...host,phase:round?'reveal':'lobby',index:round-1})
  await waitFor(()=>clients.every(c=>c.sawStart))
  assert.ok(new Set(clients.map(c=>c.state.question.options.join(''))).size>1)
  assert.ok(clients.every(c=>c.state.question.correct===undefined&&c.state.question.explanation===undefined))
  if(round===0){
   await send('pause',{...seat(clients[0]),index:round,phase:'play'},false)
   await send('pause',{...host,index:round,phase:'play'})
   await waitFor(()=>clients.every(c=>c.state.phase==='paused'))
   await send('answer',{...seat(clients[0]),index:round,answer:0},false)
   await send('continue',{...host,index:round,phase:'paused'})
   await waitFor(()=>clients.every(c=>c.state.phase==='play'))
  }
  await Promise.all(clients.map(async(c,i)=>{
   c.sent=performance.now()
   await send('answer',{...seat(c),index:round,answer:c.state.question.options.indexOf('ABCD'[i%4])})
   ack.push(performance.now()-c.sent)
  }))
  await waitFor(()=>clients.every(c=>c.sawAnswer))
  await send('answer',{...seat(clients[0]),index:round,answer:1},false)
  await send('advance',{...host,index:round,phase:'play'},false)
  await waitFor(()=>clients.every(c=>c.state.phase==='reveal'))
  assert.equal(clients[0].state.history[round].correct,75)
  assert.equal(clients[0].state.ranks[0].score,100*(round+1))
  if(round===0){
   const c=clients[0];c.socket.close();c.state=null
   await send('resume',seat(c));subscribe(c)
   await waitFor(()=>c.state?.ranks.length===300)
   assert.equal(c.state.question.options[c.state.answer],'A')
  }
 }
 await send('advance',{...host,index:2,phase:'reveal'})
 await waitFor(()=>clients.every(c=>c.state.phase==='done'))
 assert.equal((await send('reports',{}))[0].ranks[0].score,300)
 console.log(JSON.stringify({students:300,rounds:3,samples:ack.length,acknowledgmentMs:stats(ack),answerVisibleMs:stats(visible),startVisibleMs:stats(startDelivery),node:process.version,cpu:os.cpus()[0].model},null,2))
}finally{for(const c of clients)c.socket?.close();server.kill();await once(server,'exit');fs.rmSync(resultsDir,{recursive:true,force:true})}
function seat(c){return {code:c.code,id:c.id}}


