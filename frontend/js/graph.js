"use strict";
const compact=()=>window.innerWidth<=610&&!$("map").classList.contains("big");
const ends=k=>data.edges[k].slice(0,2).map(i=>names()[i]).join(" → ");
// These indicators only describe the heartbeat. They never change the model.
const signalStyle={
 live:["#54e4c0","M-6 0H-3L-1 -4 1.4 4 3 0H6"],
 stale:["#ff837d","M0 -5V1 M0 4.4v.2"],
 invalid:["#f5bf6a","M-3.4 -3.4L3.4 3.4 M-3.4 3.4L3.4 -3.4"],
 model:["#a9bacb","M-4 0H4"],
 unknown:["#a9bacb","M-3 -2.7C-3 -6 3 -6 3 -2.7C3 -1 0 -1 0 1 M0 4.4v.2"]
};
function signalBadge(state){
 const [color,d]=signalStyle[state]||signalStyle.unknown;
 return '<circle r="10.5" fill="'+color+'" stroke="#0d1622" stroke-width="2.4"/>'+
        '<path d="'+d+'" stroke="#081623" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
}
function nodeLabel(k){
 return names()[k]+" · "+role(k)+" · "+signalLabel(k);
}
function paintSignals(){
 // Keep the SVG groups mounted, including keyboard focus and the dialog opener.
 for(const k of Object.keys(names())){
   const group=$("node-"+k);
   if(!group)continue;
   const label=nodeLabel(k);
   group.setAttribute("aria-label",label);
   $("node-title-"+k).textContent=label;
   $("badge-"+k).innerHTML=signalBadge(signalState(k));
 }
}
function graph(){
 const m=compact(), svg=$("graph"), active=new Set(data.paths.flatMap(p=>p.edges));
 const pos=m?{A:[183,43],B:[83,172],C:[283,172],D:[183,301],E:[183,437]}:
 {A:[86,171],B:[297,70],C:[297,270],D:[505,171],E:[720,171]};
 const curves=m?{
 E1:["M158 60 Q83 80 83 138",102,99],E2:["M208 60 Q283 80 283 138",264,99],
 E3:["M105 192 Q167 223 176 267",153,228],E4:["M261 192 Q199 223 190 267",213,228],
 E5:["M183 358V402",183,378],E6:["M53 172 H44 Q23 172 23 198 V412 Q23 437 48 437H148",23,315]
 }:{
 E1:["M118 158 C174 158 184 70 259 70",188,113],
 E2:["M118 184 C174 184 184 270 259 270",188,229],
 E3:["M331 70 C400 70 414 158 468 158",403,113],
 E4:["M331 270 C400 270 414 184 468 184",403,229],
 E5:["M540 171 H681",611,171],
 E6:["M326 52 Q349 30 395 30 H650 Q720 30 720 100 V132",566,30]};
 svg.setAttribute("viewBox",m?"0 0 366 505":"0 0 810 363");
 const colors={hot:"#ff837d",quiet:"#688099",off:"#54e4c0"};
 let html='<defs>'+Object.entries(colors).map(([id,c])=>'<marker id="'+id+'" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path fill="'+c+'" d="M0 0L7 3.5 0 7Z"/></marker>').join("")+'</defs>';
 for(const [key,[d,x,y]] of Object.entries(curves)){
   if(key==="E6"&&!data.flags.E6)continue;
   const state=!data.flags[key]?"off":active.has(key)?"hot":"quiet", col=colors[state];
   html+='<g tabindex="0" role="button" data-key="'+key+'" aria-label="'+ends(key)+'"><title>'+key+' · '+kind(key)+'</title><path d="'+d+'" fill="none" stroke="transparent" stroke-width="19"/><path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="2" marker-end="url(#'+state+')" '+(state==="off"?'stroke-dasharray="6 6"':'')+'/><circle class="ring" cx="'+x+'" cy="'+y+'" r="12" fill="#142131" stroke="'+col+'" stroke-opacity=".75"/><text x="'+x+'" y="'+(y+4.7)+'" fill="'+col+'" font-size="14" font-weight="600" text-anchor="middle">'+(state==="off"?"✓":data.edges[key][2])+'</text></g>';
 }
 for(const [key,[x,y]] of Object.entries(pos)){
   const color=key==="A"?"#56e7c5":key==="E"?"#f5bf6a":"#8cbfff";
   const id=names()[key], r=m?26:31;
   const label=nodeLabel(key), offset=m?19:22;
   const dx=m&&key==="D"?27:(!m&&key==="B"?-offset:offset);
   const dy=m&&key==="D"?0:-offset;
   html+='<g tabindex="0" role="button" data-key="'+key+'" id="node-'+key+'" transform="translate('+x+' '+y+')" aria-label="'+label+'"><title id="node-title-'+key+'">'+label+'</title><circle r="'+(r+6)+'" fill="'+color+'" opacity=".065"/><circle class="ring" r="'+r+'" fill="#152538" stroke="'+color+'" stroke-width="1.8"/><g transform="translate(-14 -14) scale(1.16)" stroke="'+color+'" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+art[key]+'</g><text y="'+(r+23)+'" fill="#eef4fe" text-anchor="middle" font-size="'+(m?13:16)+'" font-weight="600" stroke="#0f1927" stroke-width="4" paint-order="stroke">'+id+'</text>';
   html+='<g id="badge-'+key+'" aria-hidden="true" transform="translate('+dx+' '+dy+')">'+signalBadge(signalState(key))+'</g>';
   if(!m&&(key==="A"||key==="E"))html+='<text y="74" fill="'+color+'" text-anchor="middle" font-size="13">'+(key==="A"?t("Начало","Бастау"):t("Критический узел","Маңызды торап"))+'</text>';
   html+='</g>';
 }
 svg.innerHTML=html;
}
