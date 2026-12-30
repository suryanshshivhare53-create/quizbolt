const banks=[
['The Solar System','/planet|space|solar|astronom|moon/','🪐',
'Which planet is closest to the Sun?|Mercury|Venus|Earth|Mars',
'Which planet has the most prominent rings?|Saturn|Mars|Mercury|Earth',
'What keeps planets in orbit around the Sun?|Gravity|Friction|Sound|Wind',
'Which is the largest planet?|Jupiter|Uranus|Neptune|Earth',
'Which planet is called the Red Planet?|Mars|Venus|Saturn|Mercury',
'Which object is a star?|Sun|Moon|Pluto|Earth',
'Which planet is farthest from the Sun?|Neptune|Jupiter|Saturn|Venus',
'What is Earth’s natural satellite?|Moon|Venus|Pluto|Sun',
'What lies mostly between Mars and Jupiter?|Asteroid belt|Kuiper belt|Oort cloud|Saturn’s rings',
'Which planet rotates nearly on its side?|Uranus|Earth|Mercury|Mars'],
['World Geography','/geograph|countr|capital|continent|ocean/','🌎',
'What is the capital of Japan?|Tokyo|Osaka|Kyoto|Seoul',
'Which ocean is largest?|Pacific|Atlantic|Indian|Arctic',
'Which continent contains the Sahara?|Africa|Asia|Europe|Australia',
'Which country contains Rome?|Italy|Spain|France|Greece',
'Which river flows through Egypt?|Nile|Amazon|Danube|Ganges',
'Which country is largest by area?|Russia|China|Canada|India',
'What is the capital of Australia?|Canberra|Sydney|Perth|Melbourne',
'Which continent contains Peru?|South America|Asia|Europe|Africa',
'Which mountain is highest above sea level?|Everest|K2|Denali|Fuji',
'Which country borders Portugal by land?|Spain|France|Italy|Germany'],
['Photosynthesis','/photosynth|plants?|biology/','🌱',
'Which pigment absorbs light for photosynthesis in leaves?|Chlorophyll|Hemoglobin|Melanin|Keratin',
'Which gas do plants absorb for photosynthesis?|Carbon dioxide|Oxygen|Hydrogen|Helium',
'Which gas is released during photosynthesis in plants?|Oxygen|Nitrogen|Methane|Hydrogen',
'Where does photosynthesis occur in plant cells?|Chloroplast|Nucleus|Ribosome|Vacuole',
'What supplies energy for photosynthesis?|Light|Soil|Wind|Gravity',
'Which structures allow gas exchange in leaves?|Stomata|Roots|Seeds|Petals',
'Which sugar can plants make by photosynthesis?|Glucose|Lactose|Galactose only|Maltose only',
'Which tissue transports water up a plant?|Xylem|Phloem|Epidermis|Cork',
'Which organ usually takes in water from soil?|Root|Flower|Fruit|Leaf',
'What molecule is split to release oxygen in photosynthesis?|Water|Glucose|Carbon dioxide|Starch']]
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function question([text,right,...rest]){const options=shuffle([right,...rest]);return {text,options,correct:options.indexOf(right)}}
function sample(bank,count=5,mix=false){
 let rows=bank.slice(3);if(mix)shuffle(rows)
 return {title:bank[0],emoji:bank[2],questions:rows.slice(0,count).map(x=>question(x.split('|'))),seconds:30}
}
function offline(prompt,count,level){
 const pairs=prompt.split('\n').map(x=>x.split(/[:=]/)).filter(x=>x.length===2&&x.every(v=>v.trim())).map(row=>row.map(v=>v.trim()))
 if(pairs.length>=4)return {title:'Study notes',questions:shuffle(pairs).slice(0,count).map(([term,def])=>question(['Which term matches “'+def+'”?',term,...shuffle(pairs.map(p=>p[0]).filter(x=>x!==term)).slice(0,3)]))}
 if(/math|multipli|addition|subtraction|arithmetic/i.test(prompt)){
 const max={Easy:5,Medium:12,Hard:30}[level],op=/addition/i.test(prompt)?'+':/subtraction/i.test(prompt)?'−':'×'
 return {title:'Arithmetic practice',questions:shuffle(Array.from({length:max*max},(_,i)=>i)).slice(0,count).map(i=>{
 const a=1+i%max,b=1+Math.floor(i/max),n=op==='+'?a+b:op==='−'?a-b:a*b
 return question(['What is '+a+' '+op+' '+b+'?',...([n,n+1,n-1,n+3].map(String))])})}
 }
 const bank=banks.find(b=>new RegExp(b[1].slice(1,-1),'i').test(prompt))
 if(bank)return sample(bank,count,true)
 throw Error('Offline mode supports the example topics, arithmetic, or at least four lines of term: definition. Set OPENAI_API_KEY for other topics.')
}
const reasons=[
 ['Mercury follows the innermost orbit around the Sun.','Saturn’s broad rings contain countless pieces of ice and rock that reflect sunlight.','Gravity pulls each planet inward as it moves forward through space.','Jupiter has a diameter roughly eleven times Earth’s.','Iron oxides in the surface dust give Mars its reddish color.','The Sun produces energy through nuclear fusion in its core.','Neptune orbits beyond Uranus, the seventh planet.','The Moon orbits Earth, making it Earth’s natural satellite.','Many rocky bodies orbit the Sun in the belt between Mars and Jupiter.','Uranus has an axial tilt of about 98 degrees.'],
 ['Japan’s national government is based in Tokyo.','The Pacific covers more surface area than any other ocean.','The Sahara stretches across northern Africa.','Rome is the capital city of Italy.','The Nile flows north through Egypt to the Mediterranean Sea.','Russia spans northern Asia and eastern Europe.','Canberra was chosen as the national capital between Sydney and Melbourne.','Peru lies on the Pacific coast of South America.','Everest’s summit is about 8,849 metres above sea level.','Portugal shares its only land border with Spain on the Iberian Peninsula.'],
 ['Chlorophyll absorbs light, especially red and blue wavelengths.','Plants use carbon from carbon dioxide to build sugars.','Splitting water during the light reactions releases oxygen.','Chloroplasts contain chlorophyll and the structures needed for photosynthesis.','Light provides the energy needed to convert carbon dioxide and water into sugars.','Stomata are pores that open and close to regulate gas exchange.','Plants use products of photosynthesis to build glucose.','Xylem carries water from the roots toward the leaves.','Root hairs increase the surface area available for absorbing soil water.','Light-driven reactions split water molecules, releasing oxygen.']
]
function explanation(q){
 if(q.explanation!==undefined)return q.explanation
 for(const [i,bank] of banks.entries()){
 const j=bank.slice(3).findIndex(row=>row.startsWith(q.text+'|')&&row.split('|')[1]===q.options[q.correct])
 if(j>=0)return reasons[i][j]
 }
 const math=q.text.match(/^What is (\d+) ([+×−]) (\d+)\?$/)
 if(math){
 const [,a,op,b]=math
 return op==='×'?a+' groups of '+b+' gives '+q.options[q.correct]+'.':op==='+'?'Starting at '+a+' and counting forward '+b+' gives '+q.options[q.correct]+'.':'Starting at '+a+' and counting back '+b+' gives '+q.options[q.correct]+'.'
 }
 const definition=q.text.match(/^Which term matches “(.*)”\?$/)
 return definition?q.options[q.correct]+' means '+definition[1]+'.':''
}
