"use strict";
const signalTitle=()=>t("События узлов","Торап оқиғалары");
const signalName=kind=>({
 connected:t("Первый сигнал","Алғашқы сигнал"),
 lost:t("Сигнал устарел","Сигнал ескірді"),
 restored:t("Сигнал восстановлен","Сигнал қалпына келді"),
 invalid:t("Неверный формат сигнала","Сигнал пішімі қате")
})[kind];
const signalState=k=>failed?"unknown":data.nodes[k];
function signalLabel(k){
 return ({
  live:t("Свежий сигнал","Жаңа сигнал"),
  stale:signalName("lost"),
  invalid:signalName("invalid"),
  model:t("Ожидание первого сигнала","Алғашқы сигналды күту"),
  unknown:t("Статус недоступен","Күйі белгісіз")
 })[signalState(k)];
}
function nodeDetails(k){
 const v=data.inventory[k];
 const seen=v.last_seen?dt(v.last_seen)+(failed?"":" · "+v.age_sec+t(" с назад"," с бұрын")):t("Нет корректного сигнала","Дұрыс сигнал жоқ");
 return '<div class="reading"><small>'+seen+'</small><code>'+v.source+'</code></div>';
}
function nodeCard(k){
 const state=signalState(k);
 const tone={live:"good",stale:"bad",invalid:"gold",model:"muted",unknown:"muted"}[state];
 const age=data.signal_ttl;
 const help={
  live:t("Возраст сигнала на момент проверки не превышал "+age+" с.","Тексеру кезінде сигналдың жасы "+age+" секундтан аспады."),
  stale:t("Сигнал старше "+age+" с. Проверьте источник на стенде.","Сигнал "+age+" секундтан асқан. Стендтегі дереккөзді тексеріңіз."),
  invalid:t("Проверьте формат файла сигнала. Ниже указан последний корректный сигнал.","Сигнал файлының пішімін тексеріңіз. Төменде соңғы дұрыс сигнал көрсетілген."),
  model:t("Узел есть в модели. Ждём первый сигнал стенда.","Торап модельде бар. Стендтен алғашқы сигнал күтілуде."),
  unknown:t("Обновление недоступно. Последняя проверка — ","Жаңарту мүмкін емес. Соңғы тексеру — ")+dt(data.checked_at)
 };
 const all=data.signal_events.slice(0,50);
 const rows=all.filter(e=>e.node===k);
 const count=type=>rows.filter(e=>e.kind===type).length;
 const paths=data.paths.filter(p=>p.nodes.includes(k)).length;
 const metric=(caption,n)=>'<div><small>'+caption+'</small><b>'+n+'</b></div>';
 const events=rows.slice(0,3).map(e=>{
   const cls=e.status==="stale"?"bad":e.status==="invalid"?"gold":"good";
   return '<div class="node-event"><time>'+dt(e.stamp)+'</time><span class="'+cls+'">'+signalName(e.kind)+'</span></div>';
 }).join("");
 const edges=Object.keys(data.edges).filter(i=>data.edges[i].slice(0,2).includes(k)&&(i!=="E6"||data.flags.E6));
 return '<section class="node-card"><div class="node-head"><span class="'+tone+'"><svg viewBox="-12 -12 24 24" aria-hidden="true">'+signalBadge(state)+'</svg>'+signalLabel(k)+'</span><small>'+role(k)+'</small></div>'+
  '<p>'+help[state]+'</p>'+nodeDetails(k)+
  '<h3>'+t("События узла","Торап оқиғалары")+'</h3>'+
  '<div class="node-summary">'+metric(t("Сигнал устарел","Сигнал ескірді"),count("lost"))+
  metric(t("Восстановления","Қалпына келді"),count("restored"))+
  metric(t("Ошибки данных","Дерек қателері"),count("invalid"))+'</div>'+
  '<small class="node-scope">'+t("В расчёт входят до 50 последних событий всего стенда. Записей узла на экране — ","Есепте барлық торап бойынша ең көбі 50 соңғы оқиға ескерілді. Көрсетілген жазбалар — ")+Math.min(3,rows.length)+t(" из "," / ")+rows.length+'.</small>'+
  (events||'<div class="node-event muted">'+t("В этой выборке нет событий узла.","Бұл бөлікте торап оқиғалары жоқ.")+'</div>')+
  '<h3>'+t("Связи в модели","Модельдегі байланыстар")+'</h3>'+
  '<div class="node-paths">'+t("Пути риска с этим узлом","Осы торап қатысатын тәуекел жолдары")+'<b>'+paths+'</b></div>'+
  edges.map(i=>'<div class="node-event"><span>'+i+' · '+ends(i)+'</span><small>'+(data.flags[i]?t("Активна","Белсенді"):t("Ограничена","Шектелген"))+'</small></div>').join("")+
  '<small class="node-scope">'+t("Сигналы стенда не меняют связи и пути риска в учебной модели.","Стенд сигналдары оқу моделіндегі байланыстар мен тәуекел жолдарын өзгертпейді.")+'</small></section>';
}
function inventoryRows(){
 return Object.keys(names()).map(k=>'<div class="detail inventory-row">'+icon(k)+'<b>'+k+' · '+names()[k]+'</b>'+nodeStatus(k)+nodeDetails(k)+'</div>').join("");
}
function signalRows(limit=50){
 return data.signal_events.slice(0,limit).map(e=>{
  const bad=e.status==="stale"||e.status==="invalid";
  return '<div class="detail signal-event"><time>'+dt(e.stamp)+'</time><span>'+names()[e.node]+'</span><strong class="'+(bad?'bad':'good')+'">'+signalName(e.kind)+'</strong></div>';
 }).join("")||'<p>'+t("Сигналы пока не поступали.","Сигналдар әлі түскен жоқ.")+'</p>';
}
let signalKey="";
function showSignals(updateGraph=true){
 if(failed){
   signalKey="";
   $("inventory").textContent=t("Все узлы","Барлық тораптар")+" · ?";
   if(updateGraph&&data)paintSignals();
   return;
 }
 const live=Object.values(data.nodes).filter(s=>s==="live").length;
 const lost=Object.keys(data.nodes).filter(k=>["stale","invalid"].includes(data.nodes[k]));
 const event=data.signal_events[0];
 const key=lang+"-"+(event?event.id:0)+"-"+Object.values(data.nodes).join("-");
 if(key===signalKey)return;
 signalKey=key;
 if(updateGraph)paintSignals();
 $("inventory").textContent=t("Все узлы","Барлық тораптар")+" · "+live+"/5";
 $("signalLog").textContent=signalTitle();
 const el=$("signalInfo");
 if(lost.length){
   el.className="bad";
   el.textContent=lost.map(k=>names()[k]+" — "+signalName(data.nodes[k]==="invalid"?"invalid":"lost")).join(" · ");
 }else if(live===5&&event&&event.kind==="restored"){
   el.className="good";
   el.textContent="5/5 · "+tm(event.stamp)+" · "+names()[event.node]+" — "+signalName(event.kind);
 }else{
   el.className=live===5?"good":"muted";
   el.textContent=live?t("Свежие сигналы","Жаңа сигналдар")+" · "+live+"/5":t("Ожидание сигналов стенда","Стенд сигналдарын күту");
 }
}
