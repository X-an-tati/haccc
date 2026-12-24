"use strict";
function historyRows(all=false,limit=all?50:2){
 return data.history.slice(0,limit).map(h=>'<div class="detail hist"><time>'+(all?dt(h.stamp):tm(h.stamp))+'</time><div>'+events()[h.kind]+(h.decision&&Number.isFinite(h.decision.cost)?" · "+planPrice(h.decision.cost):"")+(all&&h.changed?'<br><small>'+String(h.changed).replace(/[^E1-6, ]/g,"")+'</small>':'')+(Number.isFinite(h.elapsed_ms)?'<br><small>'+latency(h)+'</small>':'')+'</div><b class="'+(h.new_count?"bad":"good")+'">'+(h.old_count===null?"":h.old_count+" → ")+h.new_count+'</b></div>').join("");
}
function pathRows(){
 return data.paths.map((p,i)=>'<div class="detail"><span class="rank">'+(i+1)+'</span><div class="chain">'+p.nodes.map(k=>names()[k]).join(icon("arrow"))+'</div><div class="weight">'+p.edges.map(k=>data.edges[k][2]).join(" + ")+' = <b>'+p.difficulty+'</b></div></div>').join("")||'<div class="detail good">'+icon("shield")+t("В модели нет путей до критического узла.","Модельде маңызды торапқа апаратын жол жоқ.")+'</div>';
}
function show(){
 renderExecutive();
 showSignals(false);
 refreshStudy();
 const n=data.path_count,h=data.history[0], ok=!n;
 $("stats").innerHTML=[
  ["nodes",t("Узлы сети","Желі тораптары"),5,"var(--blue)"],
  ["route",t("Пути риска","Тәуекел жолдары"),n,ok?"var(--a)":"var(--red)"],
  ["target",t("Критические узлы","Маңызды тораптар"),1,"var(--gold)"],
  ["cost",ok?t("Доп. меры, ед.","Қосымша шаралар, бірл."):t("Стоимость плана, ед.","Жоспар құны, бірл."),data.cut_cost,"var(--a)"]
 ].map(([ic,s,num,col])=>'<div class="stat" style="--c:'+col+'"><i>'+icon(ic)+'</i><div><span>'+s+'</span><b style="color:'+(ic==="route"?col:"inherit")+'">'+num+'</b></div></div>').join("");
 graph();
 $("paths").innerHTML=pathRows();$("history").innerHTML=historyRows();
 $("target").className=ok?"good":"";
 $("target").textContent=ok?t("Пути перекрыты","Жолдар жабылды"):data.cut.map(ends).join(" · ");
 const cost=data.cut_cost;
 const lastCheck=data.history.find(item=>Number.isFinite(item.elapsed_ms));
 $("latency").hidden=!lastCheck;
 $("latency").innerHTML=lastCheck?latency(lastCheck)+'<br>'+t("Последнее внешнее изменение","Соңғы сыртқы өзгеріс")+' · '+dt(lastCheck.stamp):"";
 $("why").textContent=ok?((data.flags.E6||!data.flags.E1)?t("Путей к базе данных нет. Сбросьте модель для повторной демонстрации.","Дерекқорға жол жоқ. Қайталау үшін модельді қалпына келтіріңіз."):t("При повторной проверке путей к базе данных нет. Добавьте тестовую связь, чтобы проверить реакцию модели.","Қайта тексергенде дерекқорға апаратын жол табылмады. Модельді сынау үшін жаңа байланыс қосыңыз.")):
 data.cut[0]==="E5"&&n===2?t("Оба пути проходят через E5. Ограничить эту связь стоит 3 единицы, а закрыть две ветки по отдельности — 4.","Екі жол да E5 арқылы өтеді. Осы байланысты шектеу құны 3 бірлік, ал екі тармақты бөлек жабу құны 4 бірлік."):
 data.cut[0]==="E6"&&n===1?t("Две меры стоят по 2 единицы. Закрываем добавленное исключение E6, чтобы сохранить исходные связи.","Екі шараның әрқайсысы 2 бірлік тұрады. Бастапқы байланыстарды сақтау үшін E6 ерекшелігін жабамыз."):t("Ограничить "+data.cut.join(", ")+". Это самый дешёвый набор мер, который перекрывает все найденные пути. Стоимость в модели — "+cost+".",data.cut.join(", ")+" байланысын шектеу керек. Бұл барлық табылған жолдарды жабатын ең арзан шаралар жиыны. Модельдегі құны — "+cost+".");
 const measured=Boolean(study&&study.past);
 if(measured){
   const change=study.applied.cut.join(" + ");
   $("why").textContent=t("Ограничили "+change+". Повторная проверка подтвердила, что все пути к базе данных перекрыты.",
     change+" байланысына шектеу қойылды. Қайта тексеру дерекқорға апаратын барлық жол жабылғанын растады.");
 }
 const left=measured?h.old_count:n;
 $("compare").innerHTML='<div><small>'+(measured?t("До защиты","Қорғанысқа дейін"):t("Путей сейчас","Қазір"))+'</small><b class="'+(left?"bad":"good")+'">'+left+'</b></div>'+icon("arrow")+'<div><small>'+(measured?t("После защиты","Қорғаныстан кейін"):t("Прогноз","Болжам"))+'</small><b class="good">'+data.forecast+'</b></div>';
 $("apply").innerHTML=icon("shield")+(ok?t("Путей нет","Жолдар жоқ"):t("Применить рекомендацию","Ұсынысты қолдану"));
 $("new").innerHTML=icon("plus")+t("Добавить тестовую связь","Сынақ байланысын қосу");
 $("apply").className=ok?"alt":"primary";$("new").className=ok?"primary":"alt";
}
function notice(s,err=false){
 clearTimeout(noteTimer);$("notice").textContent=s;
 $("notice").className=(s?"visible":"")+(err?" fail":"");
 if(s&&!err)noteTimer=setTimeout(()=>notice(""),5200);
}
function lockButtons(){
 const off=busy||failed||!data;
 $("apply").disabled=off||!data.cut.length;
 $("new").disabled=off||data.flags.E6||!data.flags.E1;
 $("reset").disabled=off;
 $("reportBtn").disabled=failed||!data;
 $("planReview").disabled=failed||!study;
}
function updateClock(){
 $("led").style.background=failed?"var(--red)":"var(--a)";
 $("updated").textContent=failed?t("Проверка недоступна","Тексеру қолжетімсіз"):t("Проверено в ","Тексерілді ")+tm(data.checked_at)+t(" · каждые 3 с"," · әр 3 с");
}
async function load(action="",manual=false,selection=null){
 if(busy)return;
 busy=true;lockButtons();
 try{
   const url=selection?"/api/plans/apply":action?"/api/demo/"+action:manual?"/api/scan":"/api/status";
   const options={method:action?"POST":"GET",cache:"no-store"};
   if(selection){
     options.headers={"Content-Type":"application/json"};
     options.body=JSON.stringify(selection);
   }
   let response=await fetch(url,options);
   let rejection="";
   if(selection&&[404,409,422].includes(response.status)){
     const detail=(await response.json()).detail;
     rejection=detail==="unavoidable_path"?
       t("Выбранные связи оставляют открытый путь. Измените выбор.","Таңдалған байланыстар ашық жол қалдырады. Таңдауды өзгертіңіз."):
       detail==="verification_failed"?
       t("Повторная проверка не подтвердила результат. Проверьте текущее состояние модели.","Қайта тексеру нәтижені растамады. Модельдің қазіргі күйін тексеріңіз."):
       t("План не применён. Сверьте выбор с обновлённой моделью.","Жоспар қолданылмады. Таңдауды жаңартылған модельмен салыстырыңыз.");
     response=await fetch("/api/scan",{cache:"no-store"});
     manual=true;
   }
   if(!response.ok)throw Error("HTTP "+response.status);
   const res=await response.json(),previous=last;
   if(selection&&!rejection&&(!res.verified||res.after.path_count!==0||
      !sameCut(res.applied.cut,selection.expected_cut)||res.applied.cost!==selection.expected_cost||
      !sameCut(res.applied.preserve,selection.preserve)||!selection.preserve.every(k=>res.after.flags[k])||
      !selection.expected_cut.every(k=>res.after.flags[k]===false)))throw Error("Unverified result");
   data=res.after||res;last=data.history[0].id;
   const recovered=failed;
   failed=false;
   if(recovered)notice("");
   if(last!==previous||recovered||manual){
     show();
     if($("dialog").open&&currentModal==="plans"){
       modal("plans");
       if(selection||last!==previous)$("dialog").scrollTop=0;
     }
   }
   $("signals").hidden=false;
   showSignals();
   if($("dialog").open&&["inventory","signalLog","A","B","C","D","E"].includes(currentModal)){
      const pos=$("dialog").scrollTop;
      modal(currentModal);
      $("dialog").scrollTop=pos;
   }
   updateClock();
   if(rejection){
     notice(rejection);
     if($("dialog").open&&currentModal==="plans"&&$("choiceStatus"))$("choiceStatus").textContent=rejection;
   }else if(action||previous&&previous!==last){
     const h=data.history[0];
     notice((action?events()[action]:events()[h.kind])+" · "+(res.before?res.before.path_count:h.old_count)+" → "+data.path_count);
   }else if(manual)notice(t("Модель проверена. Изменений нет.","Модель тексерілді. Өзгеріс жоқ."));
 }catch(e){
   const firstError=!failed;
   failed=true;$("signals").hidden=true;updateClock();
   if(firstError&&data){
     showSignals();
     if($("dialog").open&&["inventory","signalLog","plans",...Object.keys(names())].includes(currentModal))modal(currentModal);
   }
   notice(t("Данные не обновлены. Проверьте сервер и qalqan_data/model.json.","Деректер жаңартылмады. Сервер мен qalqan_data/model.json файлын тексеріңіз."),true);
 }finally{busy=false;lockButtons()}
}
let currentModal="";
function modal(key){
 if(!data&&key!=="method")return;
 currentModal=key;
 let heading="",html="";
 const nm=names();
 if(key==="method"){
   heading=t("Как работает модель","Модель қалай жұмыс істейді");
   html='<h3>'+t("Данные","Деректер")+'</h3><p>'+t("Пять вымышленных узлов и шесть заданных связей. Все параметры заданы вручную. Каждые 3 секунды сервер читает модель и сигналы локальных имитаторов, даже когда вкладка закрыта.","Бес ойдан шығарылған торап және алты байланыс. Барлық мән қолмен берілген. Бет жабық болса да, сервер әр 3 секунд сайын модель мен жергілікті сигналдарды оқиды.")+' <code>qalqan_data/model.json</code></p><h3>'+t("Как читать граф","Графты оқу")+'</h3><p>'+t("Стрелки показывают направление связи. Нажмите на узел или число, чтобы увидеть детали. Числа на связях — условные баллы сложности. Сумма баллов даёт сложность пути. Чем она ниже, тем проще путь в этой модели.","Бағыттауыштар байланыс бағытын көрсетеді. Толық ақпарат үшін торапты немесе санды басыңыз. Байланыс ұпайларының қосындысы жолдың күрделілігін береді. Ұпай аз болса, модельдегі жол оңайырақ.")+'</p><h3>'+t("Почему выбраны эти меры","Шараларды таңдау")+'</h3><p>'+t("Стоимость меры задана отдельно от сложности. Программа сравнивает все наборы ограничений и выбирает самый дешёвый из тех, что перекрывают каждый путь. После применения она заново читает файл и пересчитывает пути. Оценки учебные, они не измеряют вероятность инцидента.","Шараның құны күрделіліктен бөлек берілген. Бағдарлама барлық жолды жабатын ең арзан шектеулер жиынын таңдайды. Қолданған соң файлды қайта оқып, жолдарды тексереді. Ұпайлар оқиға ықтималдығын көрсетпейді.")+'</p>';
   html+='<h3>'+t("Значки на узлах","Торап белгілері")+'</h3><p>'+t("Бирюзовая волна означает свежий сигнал, красный восклицательный знак — устаревший, жёлтый крестик — ошибку данных. Серый минус означает ожидание первого сигнала, вопросительный знак — отсутствие обновлений от сервера. Нажмите на узел, чтобы открыть его историю.","Көгілдір толқын жаңа сигналды, қызыл леп белгісі ескірген сигналды, сары айқыш дерек қатесін көрсетеді. Сұр сызықша алғашқы сигнал күтіліп жатқанын, сұрақ белгісі серверден жаңарту келмегенін білдіреді. Тарихты көру үшін торапты басыңыз.")+'</p>';
   html+='<h3>'+planTitle()+'</h3><p>'+t("Отметьте связи, которые нужно сохранить открытыми. Программа найдёт самый дешёвый план при этом условии. При равной цене она предпочитает меньше мер, затем отмену тестового исключения E6. Если последнее действие было защитой, сравнение восстанавливает модель до этого действия по журналу и проверяет число путей. Кнопка в окне сравнения применяет выбранный план в модели. Сервер сверяет условия и заново проверяет результат. Кнопка на главной странице применяет базовую рекомендацию.","Ашық қалуы тиіс байланыстарды белгілеңіз. Бағдарлама осы шартқа сай ең арзан жоспарды табады. Баға тең болса, алдымен шара саны аз нұсқа, содан кейін E6 сынақ ерекшелігін жою таңдалады. Соңғы әрекет қорғаныс болса, модельдің алдыңғы күйі журнал бойынша қайта құрылып, жол саны тексеріледі. Салыстыру терезесіндегі батырма таңдалған жоспарды модельге қолданады. Сервер шарттарды тексеріп, нәтижені қайта есептейді. Басты беттегі батырма негізгі ұсынысты қолданады.")+'</p>';
 }else if(key==="plans"){
   heading=planTitle();
   html=failed?'<p><strong class="bad">'+t("Сравнение приостановлено до обновления данных.","Деректер жаңарғанша салыстыру тоқтатылды.")+'</strong></p>':planPanel();
 }else if(key==="journal"){
   heading=t("Журнал изменений","Өзгерістер журналы");
   html='<p>'+t("До 50 последних изменений · локальное время","Соңғы 50 өзгеріске дейін · жергілікті уақыт")+'</p>'+historyRows(true);
 }else if(key==="inventory"){
   heading=t("Узлы модели","Модель тораптары");
   html=inventoryRows()+'<p>'+t("Сигналы старше 12 секунд считаются устаревшими. Связи графа задаются отдельно.","12 секундтан асқан сигнал ескірген болып саналады. Граф байланыстары бөлек беріледі.")+'</p>';
 }else if(key==="signalLog"){
   heading=signalTitle();
   html='<p>'+t("До 50 последних событий · местное время","Соңғы 50 оқиғаға дейін · жергілікті уақыт")+'</p>'+signalRows();
 }else if(key==="report"){
   heading=t("Отчёт по учебной модели","Оқу моделі бойынша есеп");
   html='<div class="actions"><button class="primary" id="downloadPDF">'+t("Скачать PDF","PDF жүктеу")+'</button><button id="print">'+t("Печать","Басып шығару")+'</button><button id="json">'+t("Скачать JSON","JSON жүктеу")+'</button></div><div class="brand">'+$("brand").innerHTML+'</div><p>'+dt(data.checked_at)+' · '+data.source+'</p><h3>'+t("Узлов — 5 · Путей риска — ","Тораптар — 5 · Тәуекел жолдары — ")+data.path_count+'</h3>'+pathRows()+'<h3>'+$("target").textContent+'</h3><p>'+$("why").textContent+'</p>'+comparisonReport()+'<h3>'+t("Последние изменения","Соңғы өзгерістер")+'</h3>'+historyRows(true,5)+'<h3>'+signalTitle()+'</h3>'+signalRows(5)+'<p>'+t("Синтетические данные. Проверена только локальная модель.","Жасанды деректер. Тек жергілікті модель тексерілді.")+'</p>';
 }else if(nm[key]){
   heading=key+" · "+nm[key];
   html=nodeCard(key);
 }else{
   heading=key+" · "+ends(key);
   const e=data.edges[key];
   html='<h3>'+kind(key)+'</h3><p>'+t("Сложность перехода — ","Өту күрделілігі — ")+e[2]+t(" · Стоимость ограничения — "," · Шектеу құны — ")+e[3]+'</p><p>'+t("Источник · ручная разметка учебного примера","Дереккөзі · оқу мысалын қолмен белгілеу")+'</p><code>model.json · '+key+' = '+String(data.flags[key])+'</code>';
 }
 if(failed&&data&&["inventory","signalLog"].includes(key)){
   html='<p><strong class="bad">'+t("Обновление недоступно. Архив на ","Жаңарту мүмкін емес. Мұрағат уақыты — ")+dt(data.checked_at)+'</strong></p>'+html;
 }
 $("modalTitle").textContent=heading;$("body").innerHTML=html;
 if(key==="plans"&&!failed)bindPlanPanel();
 if(key==="report"){
   const snapshot=JSON.stringify({version:"3.0",model_only:true,...data,
     plan_comparison:study?planResult(study,preserved):null},null,2);
   $("dialog").scrollTop=0;
   $("downloadPDF").onclick=()=>{
     const button=$("downloadPDF");
     try{
       const file=makeQalqanPDF(JSON.parse(snapshot));
       const a=document.createElement("a");
       a.download="QALQAN-report.pdf";
       a.href=URL.createObjectURL(file);
       document.body.appendChild(a);a.click();a.remove();
       setTimeout(()=>URL.revokeObjectURL(a.href),60000);
     }catch(err){
       console.error(err);
       button.textContent=t("Ошибка PDF · Повторить","PDF қатесі · Қайталау");
     }
   };
   $("print").onclick=()=>window.print();
   $("json").onclick=()=>{
     const a=document.createElement("a");
     a.href=URL.createObjectURL(new Blob([snapshot],{type:"application/json"}));
     a.download="QALQAN-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   };
 }
 if(!$("dialog").open)$("dialog").showModal();
}
function language(s){
 lang=s;try{localStorage.setItem("qalqan.lang",s)}catch{}
 labels();if(data){show();updateClock()}if(!failed)notice("");
}
$("ru").onclick=()=>language("ru");$("kk").onclick=()=>language("kk");
$("refresh").onclick=()=>load("",true);
$("overview").onclick=()=>load("",true);
$("apply").onclick=()=>load("apply");$("new").onclick=()=>load("new-risk");
$("reset").onclick=()=>load("reset");
$("expand").onclick=()=>{$("map").classList.toggle("big");if(data)graph()};
$("graph").onclick=e=>{const el=e.target.closest("[data-key]");if(el)modal(el.dataset.key)};
$("graph").onkeydown=e=>{if(["Enter"," "].includes(e.key)&&e.target.dataset.key){e.preventDefault();modal(e.target.dataset.key)}};
for(const [id,key] of Object.entries({planReview:"plans",signalLog:"signalLog",journal:"journal",showAll:"journal",method:"method",inventory:"inventory",reportBtn:"report"}))$(id).onclick=()=>modal(key);
$("close").onclick=()=>$("dialog").close();
$("dialog").onclick=e=>{if(e.target===$("dialog"))$("dialog").close()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("dialog").open&&$("map").classList.contains("big"))$("expand").click()});
window.addEventListener("resize",()=>{if(data)graph()});
labels();load();setInterval(()=>load(),1500);

// Local export. Each page is drawn at 3x resolution, using the browser's
// own Cyrillic/Kazakh fonts. No server roundtrip or external libraries.
function makeQalqanPDF(d){
 const p=d.plan_comparison, done=!!p?.applied, sim=p?.simulation;
 const chosen=done?p.applied:sim?.plan, conflict=!!p&&!done&&!chosen;
 const keep=done?(p.preserved_at_apply||[]):(sim?.preserve||[]);
 const before={...d.flags}, after={...d.flags};
 if(done)for(const k of chosen.cut)before[k]=true;
 if(!done&&chosen)for(const k of chosen.cut)after[k]=false;
 const count=f=>studyRoutes(d.edges,f).length;
 const W=800,H=1132,pages=[];
 const navy="#10233c",muted="#4a6279",mint="#00765f",red="#bc4237",blue="#275ca5",line="#d7e2eb";
 const cv=document.createElement("canvas");cv.width=W*3;cv.height=H*3;
 const c=cv.getContext("2d",{alpha:false});c.scale(3,3);
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(s,x,y,size=16,color=navy,bold=false,max=700,align="left"){
   c.font=(bold?"bold ":"")+size+"px Arial, Liberation Sans, sans-serif";c.textAlign=align;c.fillStyle=color;
   c.fillText(String(s),x,y,max);
 }
 function heading(i,label){
   box(0,0,W,H,"white");box(0,0,W,7,mint);
   text("QALQAN",44,53,24,navy,true);text(" /  3.0",168,53,18,muted);
   text((d.example?t("Пример  •  ","Үлгі  •  "):"")+t("Учебная модель","Оқу моделі")+"   •   "+dt(d.checked_at),756,52,15,muted,false,460,"right");
   box(44,72,712,1,line);text(label,44,122,32,navy,true);
   box(44,1062,712,1,line);text(t("Локальная модель  /  Условные единицы стоимости","Жергілікті модель  /  Шартты құн бірліктері"),44,1094,14,muted);
   text("0"+i+"   /   02",756,1094,15,navy,true,100,"right");
 }
 function finish(){
   const b=atob(cv.toDataURL("image/jpeg",0.95).split(",")[1]);
   if(b.charCodeAt(0)!==255||b.charCodeAt(1)!==216)throw Error("JPEG unavailable");
   pages.push(Uint8Array.from(b,s=>s.charCodeAt(0)));
 }
 function map(flags,x,title,mark){
   c.save();c.translate(x,328);box(0,0,348,236,"#f1f6fa");
   text(title,14,26,16,navy,true,260);text(count(flags),329,27,19,count(flags)?red:mint,true,36,"right");
   const coords={A:[30,137],B:[123,82],C:[123,195],D:[222,137],E:[317,137]};
   const hot=new Set(studyRoutes(d.edges,flags).flat());
   for(const [k,[a,b]] of Object.entries(d.edges)){
     if(k==="E6"&&!before.E6&&!after.E6)continue;
     const off=!flags[k], color=off?mint:hot.has(k)?red:"#71869a";
     let [x1,y1]=coords[a],[x2,y2]=coords[b],mx=(x1+x2)/2,my=(y1+y2)/2;
     const bend=k==="E6",angle=bend?Math.PI/2:Math.atan2(y2-y1,x2-x1);
     x2-=20*Math.cos(angle);y2-=20*Math.sin(angle);
     c.beginPath();c.moveTo(x1,y1);
     if(bend){c.lineTo(159,48);c.lineTo(317,48);mx=243;my=48}
     c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=2.5;c.setLineDash(off?[5,4]:[]);c.stroke();c.setLineDash([]);
     c.save();c.translate(x2,y2);c.rotate(angle);c.fillStyle=color;
     c.beginPath();c.moveTo(0,0);c.lineTo(-8,-5);c.lineTo(-8,5);c.fill();c.restore();
     box(mx-13,my-10,26,20,"#f1f6fa");text(k,mx,my+5,13,color,true,26,"center");
   }
   for(const [k,[x,y]] of Object.entries(coords)){
     c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.fillStyle=k==="E"?"#915319":k==="A"?mint:navy;c.fill();
     text(k,x,y+6,16,"white",true,28,"center");
   }
   c.restore();
 }
 const price=n=>planPrice(n);
 const stat=done?t("Проверено","Тексерілді"):conflict?t("Минимум с этими условиями","Осы шарттармен ең аз саны"):chosen?t("Прогноз","Болжам"):t("Текущее состояние","Қазіргі күй");
 heading(1,t("Отчёт о защите сети","Желіні қорғау есебі"));
 box(44,150,712,125,navy);
 text(t("ПУТИ РИСКА","ТӘУЕКЕЛ ЖОЛДАРЫ"),66,182,14,"#a7c2d5",true);
 const outcome=conflict?sim.minimum_paths_remaining:count(after);
 text(count(before)+(p?" → "+outcome:""),65,246,52,outcome?"#ffbc97":"#65ebca",true,180);
 text(stat,285,193,22,"white",true,440);
 text(done?t("Ограничили ","Шектелді ")+chosen.cut.join(" + ")+"   /   "+dt(p.as_of):
 conflict?t("Невозможно перекрыть все пути. План не применён.","Барлық жолды жабу мүмкін емес. Жоспар қолданылмады."):
 chosen?t("План ещё не применён.","Жоспар әлі қолданылмады."):t("Нет подтверждённого сравнения.","Расталған салыстыру жоқ."),285,231,16,"#d2e6f2",false,445);
 text(t("Граф связей","Байланыс графы"),44,310,21,navy,true);
 if(p&&!conflict){
   map(before,44,done?t("До защиты","Қорғанысқа дейін"):t("Сейчас","Қазір"));
   map(after,408,done?t("После защиты","Қорғаныстан кейін"):t("Прогноз","Болжам"));
 }else{
   map(before,44,t("Сейчас","Қазір"));
   text(t("Пути в модели","Модельдегі жолдар"),420,368,18,navy,true);
   const paths=studyRoutes(d.edges,before);
   if(!paths.length)text(t("Активных путей нет","Белсенді жол жоқ"),420,411,16,mint);
   paths.forEach((path,i)=>text(path.join(" → "),420,411+36*i,16,red,true));
 }
 text(Object.entries(names()).map(([k,v])=>k+"  "+v).join("     "),44,592,15,navy,true,712);
 for(const [x,col,label] of [[44,red,t("Путь риска","Тәуекел жолы")],[253,mint,t("Ограничено","Шектелген")],[479,"#71869a",t("Другая связь","Басқа байланыс")]]){
   box(x,617,23,3,col);text(label,x+32,624,14,muted);
 }
 text(planTitle(),44,676,22,navy,true);
 const rows=[[p?.plan,t("Базовый план","Негізгі жоспар"),blue],[chosen,done?t("Применённый план","Қолданылған жоспар"):t("Выбранный план","Таңдалған жоспар"),mint]];
 rows.forEach(([plan,label,col],i)=>{
   const y=716+i*66;text(label,44,y,17,navy,true,240);
   text(plan?plan.cut.join(" + "):"—",307,y,16,col,true,275);
   text(plan?price(plan.cost):"—",756,y,19,col,true,150,"right");
   box(44,y+13,712,7,"#ebf0f5");
   if(plan)box(44,y+13,712*plan.cost/Math.max(p.plan.cost,chosen?.cost||0),7,col);
 });
 const margin=chosen?chosen.cost-p.plan.cost:0;
 text((done?t("Сохранили по условию","Шарт бойынша сақталды"):t("Оставить открытыми","Ашық қалдыру"))+"   "+(keep.join(", ")||"—"),44,850,16,muted,false,395);
 if(chosen)text(t("Разница с базовым планом","Негізгі жоспардан айырмасы")+"   "+(margin?"+":"")+price(margin),756,850,16,navy,true,317,"right");
 box(44,883,712,146,"#edf7f5");box(44,883,4,146,mint);
 text(t("Рекомендация","Ұсыныс"),65,919,20,mint,true);
 const advice=conflict?t("Снимите хотя бы одну отметку в каждом из полностью сохранённых путей.","Толық сақталған әр жолдан кемінде бір белгіні алып тастаңыз."):
 done?t("После изменения связей повторите проверку путей к базе данных.","Байланыстар өзгерген соң дерекқорға апаратын жолдарды қайта тексеріңіз."):
 chosen?t("Проверьте выбранные связи и примените план в окне сравнения.","Таңдалған байланыстарды тексеріп, жоспарды салыстыру терезесінде қолданыңыз."):
 t("При изменении модели пересчитайте пути риска.","Модель өзгерсе, тәуекел жолдарын қайта есептеңіз.");
 text(advice,65,955,16,navy,false,665);
 text(t("Вывод относится только к заданным связям учебной модели.","Қорытынды тек оқу моделінде берілген байланыстарға қатысты."),65,995,15,muted,false,665);
 finish();
 heading(2,t("Журнал и сигналы узлов","Журнал және торап сигналдары"));
 function table(y,caption,headers,widths,items){
   text(caption,44,y,21,navy,true);box(44,y+19,712,37,"#e6eef5");
   headers.forEach((s,j)=>text(s,widths[j]+8,y+43,14,muted,true,widths[j+1]-widths[j]-15));
   if(!items.length)text(t("Нет записей","Жазба жоқ"),52,y+94,16,muted);
   items.slice(0,5).forEach((row,i)=>{
     const ty=y+85+i*40;
     row.forEach((s,j)=>text(s,widths[j]+8,ty,15,navy,j===row.length-1,widths[j+1]-widths[j]-15));
     box(44,ty+13,712,1,line);
   });
 }
 table(173,t("Последние изменения","Соңғы өзгерістер"),[t("Местное время","Жергілікті уақыт"),t("Действие","Әрекет"),t("Связи","Байланыстар"),t("Пути","Жолдар")],[44,233,531,666,756],
  d.history.map(h=>[dt(h.stamp),events()[h.kind]+(h.decision?" · "+price(h.decision.cost):""),h.changed||"—",(h.old_count??"—")+" → "+h.new_count]));
 table(474,signalTitle(),[t("Местное время","Жергілікті уақыт"),t("Узел","Торап"),t("Событие","Оқиға")],[44,244,467,756],
  d.signal_events.map(e=>[dt(e.stamp),names()[e.node],signalName(e.kind)]));
 const live=Object.values(d.nodes).filter(s=>s==="live").length;
 text(t("Состояние стенда","Стенд күйі"),44,790,21,navy,true);
 text(t("Свежие сигналы","Жаңа сигналдар")+"   "+live+"/5",756,790,17,mint,true,360,"right");
 Object.keys(names()).forEach((k,i)=>{
   const x=44+144*i, status=d.nodes[k];
   box(x,812,136,80,"#f0f5fa");text(k+" · "+names()[k],x+9,842,14,navy,true,118);
   text(({live:t("Свежий","Жаңа"),stale:t("Устарел","Ескірген"),invalid:t("Ошибка","Қате"),model:t("Ожидание","Күту")})[status]||"—",x+9,872,15,status==="live"?mint:muted,true,118);
 });
 text(t("Как читать отчёт","Есепті оқу"),44,935,18,navy,true);
 text(t("В каждой таблице до пяти последних записей. Время указано по часам браузера.","Әр кестеде соңғы бес жазбаға дейін көрсетіледі. Уақыт браузер бойынша берілген."),44,968,15,muted, false,710);
 text(t("Порог свежести сигнала — ","Сигналдың жарамдылық шегі — ")+d.signal_ttl+t(" с. Сигналы не меняют граф."," с. Сигналдар графты өзгертпейді."),44,996,15,muted);
 text(t("Состояние до защиты восстановлено по журналу, если применение подтверждено.","Қорғаныс расталса, алдыңғы күй журнал бойынша қалпына келтіріледі."),44,1024,15,muted,false,710);
 finish();
 return pdfPages(pages,cv.width,cv.height);
}

// Byte offsets are measured on encoded streams, including the binary JPEG data.
function pdfPages(pages,w,h){
 const encoder=new TextEncoder(), parts=[],offsets=[0];let size=0;
 function put(s){const b=typeof s==="string"?encoder.encode(s):s;parts.push(b);size+=b.length}
 function obj(id,value,stream){
   offsets[id]=size;put(id+" 0 obj\n"+value+"\n");
   if(stream){put("stream\n");put(stream);put("\nendstream\n")}
   put("endobj\n");
 }
 put("%PDF-1.4\n%");put(new Uint8Array([226,227,207,211,10]));
 obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
 obj(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+3*i)+" 0 R").join(" ")+"] >>");
 pages.forEach((img,i)=>{
   const id=3+i*3,draw="q 595.28 0 0 841.89 0 0 cm /Pic Do Q";
   obj(id,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Pic "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R >>");
   obj(id+1,"<< /Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+img.length+" >>",img);
   obj(id+2,"<< /Length "+draw.length+" >>",draw);
 });
 const start=size;
 put("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
 offsets.slice(1).forEach(n=>put(String(n).padStart(10,"0")+" 00000 n \n"));
 put("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n");
 return new Blob(parts,{type:"application/pdf"});
}

function renderExecutive(){
 const s=data.summary;if(!s)return;
 const title=t("Сводка безопасности","Қауіпсіздік қорытындысы");
 const state=s.score===0?t("Пути перекрыты","Жолдар жабылды"):t("Открытые пути требуют внимания","Ашық жолдарға назар аудару қажет");
 const mode=s.measured?t("Подтверждено журналом","Журналмен расталды"):t("Прогноз модели","Модель болжамы");
 $("executive").innerHTML=`<h2>${title}</h2><div class="stats"><div class="stat"><div><span>${t("Индекс риска","Тәуекел индексі")}</span><b>${s.score}/100</b></div></div><div class="stat"><div><span>${t("До → после","Дейін → кейін")}</span><b>${s.before} → ${s.after}</b></div></div><div class="stat"><div><span>${t("Снижение, пунктов","Төмендеу, балл")}</span><b>${s.before-s.after}</b></div></div></div><p>${state} · ${mode}</p><p class="muted">${t("Учебный индекс: число открытых путей / 3 × 100. Не оценка реальной сети.","Оқу индексі: ашық жолдар саны / 3 × 100. Нақты желі бағасы емес.")}</p>`;
}
