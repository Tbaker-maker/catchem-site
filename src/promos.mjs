import { ROOT_CSS } from "./design.mjs";
// /promos. Cards come from /data/promos.json, already priced and tagged.
// Era, art type, and source type are chips. Sealed promo packs are a tab
// with no condition words. A trend arrow uses the day count stored on the row.

const ERAS = ["Mega", "Scarlet & Violet", "Sword & Shield", "Older"];
const ARTS = ["Special Illustration Rare", "Illustration Rare", "Full Art", "Alt Art", "Trainer Gallery", "Textured or Etched", "Holo", "Reverse Holo", "Regular"];
const SOURCES = ["Premium Collection", "UPC", "ETB", "Tin", "Box", "League", "Prerelease", "McDonald's", "Pokemon Center"];
const MONS = ["Pikachu", "Charizard", "Mewtwo", "Mew", "Eevee", "Umbreon", "Rayquaza", "Gengar", "Gardevoir", "Lucario", "Greninja", "Miraidon", "Koraidon"];

function chips(id, label, values, first) {
  const buttons = ['<button type="button" data-v="" aria-pressed="true">' + first + "</button>"].concat(
    values.map((value) => '<button type="button" data-v="' + String(value).replace(/"/g, "") + '">' + value + "</button>"),
  );
  return '<div class="art-chips" id="' + id + '" role="group" aria-label="' + label + '">' + buttons.join("") + "</div>";
}

// No regex in this string. It is pasted into a classic script, where a regex
// literal loses its backslashes.
const PAGE_JS = `
var doc=null;
var shown=48;
function money(n){return !(n>0)?"":"$"+Number(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});}
function html(s){
  var raw=String(s==null?"":s);
  var out="";
  for(var i=0;i<raw.length;i++){
    var c=raw.charAt(i);
    if(c==="&") out+="&"+"amp;";
    else if(c==="<") out+="&"+"lt;";
    else if(c===">") out+="&"+"gt;";
    else if(c==='"') out+="&"+"quot;";
    else if(c==="'") out+="&"+"#39;";
    else out+=c;
  }
  return out;
}
function pressed(id){
  var b=document.querySelector("#"+id+" button[aria-pressed="+String.fromCharCode(34)+"true"+String.fromCharCode(34)+"]");
  return b?String(b.getAttribute("data-v")||""):"";
}
function hasWord(name, word){
  var raw=String(name||"").toLowerCase();
  var want=String(word||"").toLowerCase();
  if(!want) return true;
  var i=raw.indexOf(want);
  while(i>=0){
    var before=i===0?" ":raw.charAt(i-1);
    var after=raw.charAt(i+want.length)||" ";
    var letter=function(c){return (c>="a"&&c<="z")||(c>="0"&&c<="9");};
    if(!letter(before)&&!letter(after)) return true;
    i=raw.indexOf(want, i+1);
  }
  return false;
}
function hideEmpty(id, rows, field){
  var root=document.getElementById(id);
  if(!root) return;
  var counts={};
  rows.forEach(function(r){
    var v=field==="mon"?"":String(r[field]||"");
    if(field==="mon") return;
    if(v) counts[v]=(counts[v]||0)+1;
  });
  root.querySelectorAll("button").forEach(function(b){
    var v=String(b.getAttribute("data-v")||"");
    if(!v) return;
    var n=field==="mon"?rows.filter(function(r){return hasWord(r.name,v);}).length:(counts[v]||0);
    b.hidden=n<1;
    if(b.hidden && b.getAttribute("aria-pressed")==="true"){
      b.setAttribute("aria-pressed","false");
      var all=root.querySelector("button[data-v='']");
      if(all) all.setAttribute("aria-pressed","true");
    }
  });
}
function arrow(trend){
  if(!trend||!trend.label) return "";
  var dir=trend.dir==="up"?"up":trend.dir==="down"?"down":"flat";
  var mark=dir==="up"?"▲":dir==="down"?"▼":"■";
  var n=Number(trend.pct);
  var text=dir==="flat"?"flat":((n>0?"+":"")+n+"%");
  return '<span class="promo-trend '+dir+'">'+mark+" "+html(text)+" "+html(trend.label)+"</span>";
}
function priceLine(row){
  function spoken(iso){
    var s=String(iso||"").slice(0,10);
    var p=s.split("-");
    if(p.length!==3 || p[0].length!==4 || p[1].length!==2 || p[2].length!==2) return "";
    var months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var mo=Number(p[1]);
    var da=Number(p[2]);
    if(!(mo>=1 && mo<=12 && da>=1 && da<=31)) return "";
    return months[mo-1]+" "+da+", "+p[0];
  }
  var raw="";
  if(row&&row.priceDate) raw=String(row.priceDate);
  else if(row&&row.trend&&row.trend.to) raw=String(row.trend.to);
  var day=spoken(raw);
  if(!day) return "";
  var page=(typeof pageDay==="string")?pageDay:"";
  var iso=String(raw).slice(0,10);
  var text;
  if(page && iso && iso<page) text="Price as of "+day+". Not updated today.";
  else if(page && iso===page) text="";
  else text=row.stale?("Price as of "+day):day;
  if(!text) return "";
  var cls=(row.stale||(page && iso<page))?"muted promo-old":"muted";
  return '<span class="'+cls+'">'+html(text)+"</span>";
}
function pidOf(id){
  var s=String(id||"");
  var mark="tcgcsv-";
  var at=s.indexOf(mark);
  if(at<0) return "";
  var n="";
  var i=at+mark.length;
  while(i<s.length && s.charAt(i)>="0" && s.charAt(i)<="9"){ n+=s.charAt(i); i++; }
  return n;
}
function tile(row, sealed){
  var href=(sealed?"/p/":"/c/")+encodeURIComponent(row.id);
  var pid=pidOf(row.id);
  var src=pid?"/api/card-img?pid="+pid:"";
  var img=src?'<img alt="'+html(row.name)+'" width="64" height="89" loading="lazy" decoding="async" class="'+(sealed?"shot":"shot card-face thumb")+'" '+(sealed?"":'data-crop-card="1" onload="if(window.cropCardEdge)cropCardEdge(this)" ')+'src="'+src+'">':'<span class="promo-blank" aria-hidden="true"></span>';
  var bits=[];
  if(row.set) bits.push(html(row.set));
  if(row.num) bits.push("#"+html(row.num));
  if(row.variant) bits.push(html(row.variant));
  if(!sealed && row.art) bits.push('<span class="artchip">'+html(row.art)+"</span>");
  if(!sealed && row.source) bits.push(html(row.source));
  return '<a class="promo-tile" href="'+href+'">'+img+'<span class="promo-copy"><b>'+html(row.name)+"</b>"+(bits.length?'<span class="muted">'+bits.join(" · ")+"</span>":"")+'<span class="promo-price"><b>'+money(row.price)+"</b>"+arrow(row.trend)+"</span>"+priceLine(row)+"</span></a>";
}
function draw(){
  var tab=pressed("promo-tabs")||"cards";
  var era=pressed("promo-era");
  var art=pressed("promo-art");
  var source=pressed("promo-source");
  var mon=pressed("promo-mon");
  var box=document.getElementById("promo-list");
  var note=document.getElementById("promo-note");
  var rows=tab==="sealed"?(doc.sealed||[]):(doc.cards||[]);
  if(tab!=="sealed"){
    rows=rows.filter(function(r){
      if(era && r.era!==era) return false;
      if(art && r.art!==art) return false;
      if(source && r.source!==source) return false;
      if(mon && !hasWord(r.name, mon)) return false;
      return true;
    });
  }
  document.getElementById("promo-art").hidden=tab==="sealed";
  document.getElementById("promo-source").hidden=tab==="sealed";
  document.getElementById("promo-era").hidden=tab==="sealed";
  document.getElementById("promo-mon").hidden=tab==="sealed";
  if(tab!=="sealed"){
    hideEmpty("promo-source", doc.cards||[], "source");
    hideEmpty("promo-art", doc.cards||[], "art");
    hideEmpty("promo-era", doc.cards||[], "era");
    hideEmpty("promo-mon", doc.cards||[], "mon");
  }
  var more=document.getElementById("promo-more");
  if(!rows.length){ box.innerHTML=""; note.hidden=false; note.textContent=tab==="sealed"?"No sealed promo packs in this file.":"No promos match these filters."; more.hidden=true; return; }
  note.hidden=true;
  var slice=rows.slice(0, shown);
  box.innerHTML=slice.map(function(r){ return tile(r, tab==="sealed"); }).join("");
  if(rows.length>shown){ more.hidden=false; more.textContent="Show more ("+(rows.length-shown)+" left)"; }
  else more.hidden=true;
}
function bind(id){
  var root=document.getElementById(id);
  if(!root) return;
  root.addEventListener("click",function(ev){
    var b=ev.target.closest("button");
    if(!b||!root.contains(b)) return;
    root.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed", x===b?"true":"false"); });
    shown=48;
    draw();
  });
}
fetch("/data/promos.json").then(function(r){ return r.ok?r.json():null; }).then(function(body){
  doc=body&&Array.isArray(body.cards)?body:null;
  if(!doc){ document.getElementById("promo-note").hidden=false; document.getElementById("promo-note").textContent="Promos did not load."; return; }
  var head=document.getElementById("promo-count");
  var fileDay=String(doc.asOf||"").slice(0,10);
  var page=(typeof pageDay==="string")?pageDay:"";
  var line=doc.count+" promos tracked. "+(doc.source||"TCGplayer market")+" price. Each card shows its own price date.";
  if(page && fileDay && fileDay<page) line+=" File date "+fileDay+". Not updated today.";
  else if(!page || fileDay!==page) line+=" File date "+fileDay+".";
  if(head) head.textContent=line;
  draw();
}).catch(function(){
  var note=document.getElementById("promo-note");
  note.hidden=false;
  note.textContent="Promos did not load.";
});
["promo-tabs","promo-era","promo-art","promo-source","promo-mon"].forEach(bind);
document.getElementById("promo-more").addEventListener("click",function(){ shown+=48; draw(); });
`;

export function renderPromos(pageDay = "") {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(pageDay || "").slice(0, 10)) ? String(pageDay).slice(0, 10) : "";
  const css = `<style>${ROOT_CSS}
.promo-page{max-width:1100px;overflow-x:clip}
.promo-page h1{font:600 34px/1.1 var(--serif);margin:8px 0}
.promo-tabs{margin-top:12px}
.promo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin:12px 0 28px}
.promo-tile{display:flex;gap:10px;align-items:flex-start;min-height:44px;min-width:0;padding:10px;border-radius:16px;background:var(--surface);border:1px solid var(--line);color:inherit;text-decoration:none}
.promo-copy b{overflow-wrap:anywhere}
.promo-tile img{width:64px;height:88px;object-fit:contain;border-radius:8px;background:var(--paper);flex:0 0 auto}
.promo-blank{width:64px;height:88px;border-radius:8px;background:var(--paper);flex:0 0 auto}
.promo-copy{display:flex;flex-direction:column;gap:4px;min-width:0}
.promo-copy b{font:600 14px/1.3 var(--sans)}
.promo-price{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.promo-trend{font:600 12px/1 var(--sans)}
.promo-trend.up{color:var(--up)}
.promo-trend.down{color:var(--down)}
.promo-trend.flat{color:var(--dim)}
.promo-old{color:var(--dim)}
.art-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;max-width:100%}
.art-chips button{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:inherit;font:600 13px/1 var(--sans);cursor:pointer}
.art-chips button[aria-pressed="true"]{border-color:var(--accent);color:var(--accent)}
.artchip{display:inline-flex;align-items:center;min-height:22px;padding:0 8px;border-radius:999px;background:var(--line);color:var(--dim);font:600 12px/1 var(--sans)}
.promo-more{min-height:44px;margin:4px 0 28px;padding:0 18px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:inherit;font:600 14px/1 var(--sans);cursor:pointer}
@media(max-width:640px){.promo-page h1{font-size:28px}.promo-grid{grid-template-columns:1fr}}
</style>`;
  return `<main id="main" tabindex="-1" class="wrap promo-page">
${css}
<h1>Promos</h1>
<p class="muted" id="promo-count">Promos tracked. TCGplayer market price.</p>
${chips("promo-tabs", "Promo list", ["Sealed promos"], "Cards")}
${chips("promo-era", "Era", ERAS, "All eras")}
${chips("promo-mon", "Popular Pokemon", MONS, "All Pokemon")}
${chips("promo-art", "Illustration style", ARTS, "All styles")}
${chips("promo-source", "Source product", SOURCES, "All sources")}
<p class="muted" id="promo-note" hidden>No promos match these filters.</p>
<div class="promo-grid" id="promo-list"></div>
<button type="button" id="promo-more" class="promo-more" hidden>Show more</button>
</main>
<script>
var pageDay=${JSON.stringify(day)};
${PAGE_JS}
</script>`;
}
