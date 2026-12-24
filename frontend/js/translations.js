"use strict";
const $=id=>document.getElementById(id);
let lang="ru", data=null, busy=false, last="", failed=false, noteTimer=0;
try{if(localStorage.getItem("qalqan.lang")==="kk")lang="kk"}catch{}
const t=(ru,kk)=>lang==="ru"?ru:kk;
const art={
 nodes:'<rect x="8" y="3" width="8" height="6" rx="1.4"/><path d="M12 9v4M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>',
 route:'<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 18h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
 cost:'<path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
 report:'<path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 0v6h6M8 12h7m-7 4h5"/>',
 lab:'<path d="M9 3h6M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3m-7 12h10"/>',
 refresh:'<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',
 expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 shield:'<path d="M12 2 21 6v5q0 7-9 11-9-4-9-11V6Z"/><path d="m8 12 3 3 5-6"/>',
 plus:'<path d="M12 4v16M4 12h16"/>', arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 A:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
 B:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 12h18"/>',
 C:'<path d="M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0 5h20"/>',
 D:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.3M7 17.5h.3M12 6.5h5m-5 11h5"/>',
 E:'<ellipse cx="12" cy="5" rx="8.5" ry="3.5"/><path d="M3.5 5v14c0 4.7 17 4.7 17 0V5m-17 7c0 4.7 17 4.7 17 0"/>'
};
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art[k]+'</svg>';
const names=()=>({A:t("Станция","Станция"),B:t("Веб-сервис","Веб-сервис"),C:t("Файлы","Файлдар"),D:t("Приложение","Қолданба"),E:t("База данных","Дерекқор")});
const role=k=>k==="E"?t("Критический узел","Маңызды торап"):k==="A"?t("Начальный узел","Бастапқы торап"):t("Промежуточный узел","Аралық торап");
const kind=k=>({E1:t("Доступность сервиса","Сервиске қолжетімділік"),E2:t("Доверие к ключу","Кілтке сенім"),E3:t("Тестовый дефект сервиса","Сервистің сынақ ақауы"),E4:t("Совпадение меток доступа","Қолжетімділік белгілерінің сәйкестігі"),E5:t("Лишнее разрешение","Артық рұқсат"),E6:t("Тестовое исключение","Сынақ ерекшелігі")})[k];
const events=()=>({start:t("Первый запуск","Алғашқы іске қосу"),external:t("Изменён файл модели","Модель файлы өзгерді"),apply:t("Применена защита","Қорғаныс қолданылды"),"apply-plan":t("Применён выбранный план","Таңдалған жоспар қолданылды"),reset:t("Сброс модели","Модель қалпына келді"),"new-risk":t("Новая связь","Жаңа байланыс")});
const tm=s=>new Date(s).toLocaleTimeString("ru-RU",{hour12:false});
const dt=s=>new Date(s).toLocaleString(lang==="ru"?"ru-RU":"kk-KZ");
const title=(id,txt)=>{$(id).title=txt;$(id).setAttribute("aria-label",txt)};
function labels(){
 document.documentElement.lang=lang;
 $("ru").classList.toggle("on",lang==="ru");$("kk").classList.toggle("on",lang==="kk");
 const words={overview:t("Обзор","Шолу"),journal:t("Журнал","Журнал"),method:t("Методика","Әдістеме"),title:t("Карта рисков","Тәуекел картасы"),mapTitle:t("Граф связей","Байланыс графы"),pathTitle:t("Пути риска","Тәуекел жолдары"),historyTitle:t("Последние изменения","Соңғы өзгерістер"),showAll:t("Весь журнал","Барлық жазбалар"),reset:t("Сбросить","Қалпына келтіру"),inventory:t("Все узлы","Барлық тораптар"),metric:t("Сложность","Күрделілік")};
 for(const [id,txt] of Object.entries(words))$(id).textContent=txt;
 $("demo").innerHTML=icon("lab")+t("Учебная модель","Оқу моделі");
 $("reportBtn").innerHTML=icon("report")+t("Отчёт","Есеп");
 $("advice").innerHTML=icon("shield")+t("План защиты","Қорғаныс жоспары");
 $("legend").innerHTML=[["#ff837d",t("Путь риска","Тәуекел жолы")],["#71869d",t("Другая связь","Басқа байланыс")],["#54e4c0",t("Ограничено","Шектелген")]].map(([c,s])=>'<span><i style="--c:'+c+'"></i>'+s+'</span>').join("");
 $("source").textContent=t("Источник · локальная модель · ","Дереккөзі · жергілікті модель · ")+"qalqan_data/model.json";
 for(const [id,key,txt] of [["refresh","refresh",t("Перепроверить","Қайта тексеру")],["expand","expand",t("Развернуть или свернуть граф","Графты үлкейту немесе кішірейту")],["close","close",t("Закрыть","Жабу")]]){$(id).innerHTML=icon(key);title(id,txt)}
 title("reportBtn",t("Отчёт","Есеп"));title("graph",words.mapTitle);
}

function nodeStatus(id){
 const status=data.nodes[id];
 const text={live:t("Есть сигнал","Сигнал бар"),stale:t("Сигнал устарел","Сигнал ескірді"),
 model:t("Модель","Модель"),invalid:t("Ошибка данных","Дерек қатесі")};
 return '<small class="'+(status==="live"?"good":status==="model"?"muted":"bad")+'">'+text[status]+'</small>';
}
function latency(h){
 if(!h || !Number.isFinite(h.elapsed_ms))return "";
 const secs=(h.elapsed_ms/1000).toFixed(2).replace(".",",");
 return '<b>'+secs+' '+t("с","с")+'</b>'+t("от записи файла до фоновой проверки","файлды жазудан фондық тексеруге дейін");
}
