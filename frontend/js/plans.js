"use strict";

// Only the six flags of the QALQAN training model are used here.
// The server still chooses and applies the actual plan.
const planLinks=["E1","E2","E3","E4","E5","E6"];
const planTitle=()=>t("Сравнение планов","Жоспарларды салыстыру");
const planPrice=n=>n+t(" ед."," бірл.");
const sameCut=(a,b)=>a.join(",")===b.join(",");
let study=null;
let preserved=new Set();

function studyRoutes(edges,flags){
 const paths=[];
 function visit(node,seen,route){
   if(node==="E"){paths.push(route);return}
   for(const k of planLinks){
     const [src,dst]=edges[k];
     if(flags[k]&&node===src&&!seen.includes(dst))visit(dst,[...seen,dst],[...route,k]);
   }
 }
 visit("A",["A"],[]);
 return paths;
}

function planOptions(paths,edges){
 const used=planLinks.filter(k=>paths.some(route=>route.includes(k)));
 const plans=[];
 // No more than 64 sets. Only keep sets with no redundant restrictions.
 for(let mask=1;mask<(1<<used.length);mask++){
   const cut=used.filter((k,i)=>mask&(1<<i));
   if(!paths.every(route=>cut.some(k=>route.includes(k))))continue;
   if(plans.some(p=>p.cut.every(k=>cut.includes(k))))continue;
   const cost=cut.reduce((sum,k)=>sum+edges[k][3],0);
   plans.push({cut,cost});
 }
 // Match backend/core/defense_engine.py, including the E6 tie break.
 plans.sort((a,b)=>a.cost-b.cost||a.cut.length-b.cut.length||
   Number(b.cut.includes("E6"))-Number(a.cut.includes("E6"))||
   a.cut.join(",").localeCompare(b.cut.join(","),"en"));
 return {used,plans};
}

function readPlan(d){
 const h=d.history[0], past=d.path_count===0;
 if(!h||!planLinks.every(k=>Array.isArray(d.edges[k])&&Number.isFinite(d.edges[k][3])&&d.edges[k][3]>0&&typeof d.flags[k]==="boolean"))return null;
 const flags={...d.flags};
 let expected;
 if(past){
   // An "apply" event only switched the listed edges from true to false.
   // Never reverse a reset, a manual file edit or an inconsistent record.
   if(!["apply","apply-plan"].includes(h.kind)||h.new_count!==0||!(h.old_count>0)||typeof h.changed!=="string")return null;
   expected=h.changed.split(",").map(k=>k.trim()).sort();
   if(expected.some(k=>!planLinks.includes(k)||flags[k]))return null;
   if(studyRoutes(d.edges,flags).length!==0)return null;
   for(const k of expected)flags[k]=true;
 }else{
   expected=[...d.cut].sort();
 }
 const paths=studyRoutes(d.edges,flags);
 if(paths.length!==(past?h.old_count:d.path_count)||!paths.length)return null;
 const {used,plans}=planOptions(paths,d.edges);
 if(!plans.length)return null;
 const selected=past&&h.kind==="apply-plan";
 const required=selected?h.decision?.preserve:[];
 if(!Array.isArray(required)||required.some(k=>!used.includes(k))||new Set(required).size!==required.length)return null;
 const chosen=plans.find(p=>p.cut.every(k=>!required.includes(k)));
 if(!chosen||!sameCut(chosen.cut,expected))return null;
 if(selected&&(chosen.cost!==h.decision.cost||!Array.isArray(h.decision.cut)||!sameCut(chosen.cut,h.decision.cut)))return null;
 if(!past&&(d.cut_cost!==plans[0].cost||d.forecast!==0))return null;
 return {id:h.id,past,selected,required,stamp:past?h.stamp:d.checked_at,
         paths,used,plans,best:plans[0],applied:past?chosen:null};
}

function planResult(s,keep){
 const kept=s.used.filter(k=>keep.has(k));
 const alt=s.plans.find(plan=>plan.cut.every(k=>!keep.has(k)))||null;
 const unavoidable=s.paths.filter(route=>route.every(k=>keep.has(k)));
 return {
   source:s.past?"last_apply_reconstructed":"current_model",
   event_id:s.id,as_of:s.stamp,paths_before:s.paths.length,
   paths_after:s.past?0:null,forecast:s.past?0:unavoidable.length,plan:s.best,
   applied:s.applied,preserved_at_apply:s.selected?s.required:null,
   simulation:{preserve:kept,plan:alt,extra_cost:alt?alt.cost-s.best.cost:null,
               minimum_paths_remaining:unavoidable.length}
 };
}

function refreshStudy(){
 const next=readPlan(data);
 if(!next||!study||next.id!==study.id){
   preserved=new Set(next?.selected?next.required:next?[next.best.cut[0]]:[]);
 }
 study=next;
 const button=$("planReview");
 button.hidden=!study;
 if(!study)return;
 const shown=study.applied||study.best;
 button.innerHTML='<span>'+t("Сравнить планы","Жоспарларды салыстыру")+'</span>'+
  '<small>'+(study.past?t("Применено","Қолданылды"):t("План","Жоспар"))+' · '+
  shown.cut.join(" + ")+' · '+planPrice(shown.cost)+'</small>'+icon("arrow");
}

function comparisonReason(r){
 const alt=r.simulation.plan, keep=r.simulation.preserve;
 if(!alt){
   return t("С этими условиями перекрыть все пути нельзя. Снимите хотя бы одну отметку на указанном пути.",
            "Осы шарттармен барлық жолды жабу мүмкін емес. Көрсетілген жолдан кемінде бір белгіні алып тастаңыз.");
 }
 if(sameCut(alt.cut,r.plan.cut)){
   return keep.length?t("Основной план уже сохраняет выбранные связи.","Негізгі жоспар таңдалған байланыстарды сақтайды."):
     t("Выберите связи, которые должны остаться открытыми.","Ашық қалуы тиіс байланыстарды таңдаңыз.");
 }
 if(r.simulation.extra_cost>0){
   const diff=planPrice(r.simulation.extra_cost);
   return t("Оба варианта перекрывают все пути. Сохранение выбранных связей стоит дополнительно "+diff,
            "Екі нұсқа да барлық жолды жабады. Таңдалған байланыстарды сақтау үшін қосымша "+diff+" қажет.");
 }
 if(r.plan.cut.length!==alt.cut.length){
   return t("Цена одинакова. Основной план требует меньше мер.","Баға бірдей. Негізгі жоспарға азырақ шара қажет.");
 }
 if(r.plan.cut.includes("E6")&&!alt.cut.includes("E6")){
   return t("Цена и число мер совпадают. QALQAN отдаёт приоритет отмене тестового исключения E6.",
            "Баға мен шара саны бірдей. QALQAN алдымен E6 сынақ ерекшелігін жояды.");
 }
 return t("Цена и число мер совпадают. Выбор определён порядком кодов связей.",
          "Баға мен шара саны бірдей. Жоспар байланыс кодтарының ретімен таңдалды.");
}

function planChart(s,keep){
 const result=planResult(s,keep), alt=result.simulation.plan;
 const maxCost=Math.max(s.best.cost,alt?alt.cost:0);
 function bar(plan,caption,cls){
   const links=plan.cut.map(k=>'<li><b>'+k+'</b><span>'+ends(k)+'</span><span>'+planPrice(data.edges[k][3])+'</span></li>').join("");
   return '<div class="plan-bar '+cls+'"><div><strong>'+caption+'</strong><b>'+planPrice(plan.cost)+'</b></div>'+
      '<div class="price-track" aria-hidden="true"><i style="width:'+Math.round(100*plan.cost/maxCost)+'%"></i></div>'+
      '<ul aria-label="'+t("Ограничиваемые связи","Шектелетін байланыстар")+'">'+links+'</ul></div>';
 }
 let rows=bar(s.best,s.past&&sameCut(s.applied.cut,s.best.cut)?t("Применённый план","Қолданылған жоспар"):t("Базовый план QALQAN","QALQAN негізгі жоспары"),s.selected&&!sameCut(s.applied.cut,s.best.cut)?"alt-price":"best-price");
 if(alt&&!sameCut(alt.cut,s.best.cut)){
   rows+=bar(alt,s.selected?t("Применённый план","Қолданылған жоспар"):t("Выбранный план","Таңдалған жоспар"),s.selected?"best-price":"alt-price");
 }else if(!alt){
   const open=s.paths.filter(route=>route.every(k=>keep.has(k)));
   rows+='<div class="plan-conflict"><b>'+t("Останется путей — ","Қалатын жол саны — ")+open.length+'</b>'+
         open.map(p=>'<div>'+p.join(" → ")+'</div>').join("")+'</div>';
 }
 const reason=s.selected?t("Проверка пройдена. Ограничили ","Жоспар тексерілді. Шектелген байланыстар — ")+s.applied.cut.join(" + ")+
    (s.required.length?t(". Сохранили ",". Ашық қалған байланыстар — ")+s.required.join(", "):"")+".":comparisonReason(result);
 return rows+'<div class="price-reason'+(!alt?' conflict-note':'')+'">'+reason+'</div>';
}

function outcomeText(s,keep){
 const result=planResult(s,keep), n=result.forecast;
 if(s.past&&result.simulation.minimum_paths_remaining){
   return t("В сравнении","Салыстыруда")+" · "+s.paths.length+" → "+result.simulation.minimum_paths_remaining;
 }
 const title=s.past?t("Проверено","Тексерілді"):
   n?t("Лучший результат","Ең жақсы нәтиже"):t("Прогноз","Болжам");
 return title+" · "+s.paths.length+" → "+n;
}

function planPanel(){
 if(!study)return '<p>'+t("Модель изменилась. Сейчас нет плана для сравнения.","Модель өзгерді. Қазір салыстыратын жоспар жоқ.")+'</p>';
 const s=study;
 const stamp=s.past?t("По журналу защиты","Қорғаныс журналы бойынша"):t("Текущая модель","Ағымдағы модель");
 const links=s.used.map(k=>'<label class="keep-link"><input type="checkbox" value="'+k+'" '+(preserved.has(k)?"checked":"")+'>'+
    '<b>'+k+'</b><span>'+ends(k)+'</span></label>').join("");
 const choices=s.selected?"":'<fieldset id="keepLinks"><legend>'+
   (s.past?t("Для сравнения оставить открытыми","Салыстыру үшін ашық қалдыру"):t("Какие связи оставить открытыми?","Қандай байланыстар ашық қалсын?"))+
   '</legend><div class="keep-grid">'+links+'</div></fieldset>';
 let footer="";
 if(!s.past){
   footer='<div class="choice-controls"><button class="primary" id="commitPlan" type="button" disabled></button>'+
    '<small id="choiceStatus" role="status"></small></div>';
 }else{
   footer='<small class="plan-note">'+t("Результат записан в журнал. Для новой демонстрации нажмите «Сбросить» на главной странице.",
    "Нәтиже журналға жазылды. Жаңа көрсетілім үшін басты беттегі «Қалпына келтіру» батырмасын басыңыз.")+'</small>';
 }
 return '<div class="plan-study"><div class="plan-line"><small>'+stamp+' · '+dt(s.stamp)+'</small>'+
   '<strong id="choiceForecast" aria-live="polite">'+outcomeText(s,preserved)+'</strong></div>'+
   choices+'<div id="planChart" aria-live="polite" aria-atomic="true">'+planChart(s,preserved)+'</div>'+footer+'</div>';
}

function syncChoice(){
 if(!study)return;
 const selection=planResult(study,preserved).simulation.plan;
 const button=$("commitPlan");
 $("choiceForecast").textContent=outcomeText(study,preserved);
 $("choiceForecast").className=selection?"":"not-feasible";
 if(study.past)return;
 button.disabled=!selection||failed||!data.can_apply_plan;
 button.textContent=selection?t("Применить и проверить","Қолдану және тексеру")+" · "+selection.cut.join(" + ")+" · "+planPrice(selection.cost):
    t("Нет допустимого плана","Жарамды жоспар жоқ");
 $("choiceStatus").textContent=!data.can_apply_plan?
   t("Для применения перезапустите Python-сервер QALQAN.","Қолдану үшін QALQAN Python серверін қайта іске қосыңыз."):
   selection?t("Изменится только учебная модель. На главной странице применяется базовая рекомендация.",
     "Тек оқу моделі өзгереді. Басты бетте негізгі ұсыныс қолданылады."):
    t("Настройки модели не изменены.","Модель баптаулары өзгермеді.");
}

function bindPlanPanel(){
 if(!study||study.selected)return;
 $("keepLinks").onchange=e=>{
   const k=e.target.value;
   if(!study||!study.used.includes(k))return;
   if(e.target.checked)preserved.add(k);else preserved.delete(k);
   $("planChart").innerHTML=planChart(study,preserved);
   syncChoice();
 };
 syncChoice();
 if(study.past)return;
 const openedId=study.id;
 $("commitPlan").onclick=async()=>{
   if(!study||study.past||failed||!data.can_apply_plan||study.id!==openedId)return;
   if(busy){
     $("choiceStatus").textContent=t("Идёт обновление. Повторите нажатие через секунду.","Жаңарту жүріп жатыр. Бір секундтан кейін қайта басыңыз.");
     return;
   }
   const choice=planResult(study,preserved).simulation;
   if(!choice.plan)return;
   $("commitPlan").disabled=true;
   $("keepLinks").disabled=true;
   $("choiceStatus").textContent=t("Сервер проверяет модель…","Сервер модельді тексеріп жатыр…");
   await load("apply-plan",false,{event_id:openedId,preserve:choice.preserve,
      expected_cut:choice.plan.cut,expected_cost:choice.plan.cost});
 };
}
function comparisonReport(){
 if(!study)return "";
 const kept=study.used.filter(k=>preserved.has(k));
 return '<section class="study-report"><h3>'+planTitle()+'</h3><small>'+
   (study.past?t("До последней защиты","Соңғы қорғанысқа дейін"):t("Текущая модель","Ағымдағы модель"))+' · '+
   dt(study.stamp)+' · '+t("Путей — ","Жол саны — ")+study.paths.length+'</small><br><small>'+
   (study.selected?t("Сохранённые связи","Сақталған байланыстар"):t("Условие сравнения · сохранить связи","Салыстыру шарты · байланыстарды сақтау"))+' · '+(kept.join(", ")||t("нет условий","шарт жоқ"))+
   '</small><br><b>'+outcomeText(study,preserved)+'</b>'+planChart(study,preserved)+'</section>';
}
