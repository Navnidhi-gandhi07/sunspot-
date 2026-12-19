'use strict';
const $=id=>document.getElementById(id), qa=s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const canvas=$('map'),ctx=canvas.getContext('2d');
let campus=null,prediction=null,walk=null,selected=null,selectedTab='spot',duration=60,showShadow=true,queryId=0,weatherId=0,routeId=0,debounceId,view={zoom:1,x:0,y:0},layout={w:0,h:0,scale:1,cx:0,cy:0};
const palette={sunny:'#e9b345',sunny_uncertain:'#d7a471',shaded:'#62758a',shade_uncertain:'#899bb0',night:'#5b6378',inside_building:'#a8a9a6',needs_review:'#a8a9a6'};
const labels={sunny:'Sunny',sunny_uncertain:'Likely sunny · uncertain',shaded:'Shaded',shade_uncertain:'Likely shaded · uncertain',night:'After dark',needs_review:'Needs review',inside_building:'Mapped indoors'};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
$('date').value=['year','month','day'].map(k=>today.find(p=>p.type===k).value).join('-');
function hhmm(){let t=+$('time').value;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function human(t){let [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM')}
function formatTime(s){return s?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(s)):'—'}
function params(extra={}){return new URLSearchParams({date:$('date').value,time:hhmm(),...extra})}
async function api(path,q){let r=await fetch(path+(q?'?'+q.toString():''));let d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d}
function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=Math.min(window.devicePixelRatio||1,2); canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);layout.w=r.width;layout.h=r.height;draw()}
function transformPoint(p){const [minx,miny,maxx,maxy]=campus.bounds; const scale=Math.min((layout.w-44)/(maxx-minx),(layout.h-48)/(maxy-miny))*view.zoom;layout.scale=scale;const x=(minx+maxx)/2,y=(miny+maxy)/2;return [layout.w/2+(p[0]-x)*scale+view.x,layout.h/2-(p[1]-y)*scale+view.y]}
function traceLine(coords){for(let i=0;i<coords.length;i++){let [x,y]=transformPoint(coords[i]);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}}
function trace(g){if(!g)return;switch(g.type){case'Polygon':g.coordinates.forEach(r=>{traceLine(r);ctx.closePath()});break;case'MultiPolygon':g.coordinates.forEach(p=>trace({type:'Polygon',coordinates:p}));break;case'LineString':traceLine(g.coordinates);break;case'MultiLineString':g.coordinates.forEach(traceLine);break;case'GeometryCollection':g.geometries.forEach(trace);break;case'Point':{let[x,y]=transformPoint(g.coordinates);ctx.moveTo(x+2,y);ctx.arc(x,y,2,0,Math.PI*2);break;}}}
function paint(g,fill,stroke,width=1,dash=[]){ctx.beginPath();trace(g);if(fill){ctx.fillStyle=fill;ctx.fill('evenodd')}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}}
function line(points,color,width,dash=[]){paint({type:'LineString',coordinates:points},null,color,width,dash)}
function draw(){
 if(!layout.w)return;ctx.clearRect(0,0,layout.w,layout.h);ctx.fillStyle='#efebdf';ctx.fillRect(0,0,layout.w,layout.h);if(!campus)return;
 paint(campus.boundary,'#f8f5e9','#849287',1.4,[6,4]);
 campus.outdoors.forEach(o=>paint(o.geometry,o.candidate?'#c9dfb6':'#dbdfc8','#a8bd9a',.5));
 campus.paths.forEach(p=>paint(p.geometry,null,p.kind==='service'?'#b4b1a5':'#bba989',p.kind==='service'?1.25:.75));
 if(showShadow&&prediction)paint(prediction.shadow,'rgba(70,88,110,.33)',null);
 campus.buildings.filter(b=>b.inside).forEach(b=>paint(b.geometry,b.height_source==='floor_estimate'?'#a6b4ad':'#c1c8c0','#969f97',.55));
 if(walk&&selectedTab==='walk'){
  line(walk.shortest.points,'#fcfcf8',7);line(walk.shortest.points,'#66758b',4);
  line(walk.sunny.points,'#fff',7);line(walk.sunny.points,'#167b72',4);
  line(walk.start_connector,'#385744',2,[3,4]);line(walk.end_connector,'#385744',2,[3,4]);
 }
 const records=prediction?new Map(prediction.spots.map(s=>[s.id,s])):new Map();
 for(let s of campus.seats){
  const state=records.get(s.id)?.state||s.status==='needs_review'&&'needs_review'||'sunny_uncertain';
  const [x,y]=transformPoint([s.x,s.y]),active=s.id===selected||(selectedTab==='walk'&&[ $('start').value,$('end').value].includes(s.id));
  if(x<0||y<0||x>layout.w||y>layout.h)continue;
  if(active){ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.fillStyle='#ffffffca';ctx.fill();ctx.strokeStyle='#375b43';ctx.lineWidth=2;ctx.stroke()}
  ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fillStyle=palette[state]||'#d5b667';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=state==='shaded'||state==='night'?'#fff':'#27362c';ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s.id.slice(1).replace(/^0/,''),x,y+.25);
  if(active&&selectedTab!=='walk'){ctx.font='600 11px system-ui';let w=ctx.measureText(s.name).width+16,tx=Math.min(Math.max(x-w/2,4),layout.w-w-4),ty=y-35;ctx.fillStyle='#fffefa';ctx.fillRect(tx,ty,w,22);ctx.strokeStyle='#9da89b';ctx.lineWidth=.8;ctx.strokeRect(tx,ty,w,22);ctx.fillStyle='#294236';ctx.textAlign='left';ctx.fillText(s.name,tx+8,ty+11)}
 }
 // Accurate 100 m scale at current zoom
 let w=100*layout.scale;ctx.lineWidth=2;ctx.strokeStyle='#425949';ctx.beginPath();ctx.moveTo(15,layout.h-18);ctx.lineTo(15+w,layout.h-18);ctx.stroke();ctx.font='10px system-ui';ctx.fillStyle='#425949';ctx.textBaseline='bottom';ctx.textAlign='center';ctx.fillText('100 m',15+w/2,layout.h-21);
}
function selectSpot(id){selected=id;renderSpots();renderAlert();draw()}
function renderSpots(){
 if(!prediction)return;const list=prediction.spots;const fits=list.filter(s=>s.fits).length;$('result-count').textContent=fits+' fit your stay';
 $('spots').innerHTML=list.map(s=>{
 const active=s.id===selected?' selected':'',sun=s.state==='sunny'||s.state==='sunny_uncertain';
 const minutes=s.minutes>=240?'240+':s.minutes;
 const note=s.state==='needs_review'?'Needs location review':labels[s.state]||s.state;
 return '<button class="spot-card'+active+'" data-seat="'+s.id+'"><span class="spot-icon '+(sun?'':'shade')+'">'+(sun?'☀':'◐')+'</span><span><span class="spot-name">'+esc(s.name)+'</span><span class="spot-meta">'+esc(note)+(s.robust_minutes?' · '+s.robust_minutes+'m robust':'')+'</span></span><span class="spot-time">'+(s.state==='needs_review'?'—':minutes)+'<small>'+(s.state==='needs_review'?'review':'min sunny')+'</small></span></button>'
 }).join('');
 qa('[data-seat]').forEach(b=>b.addEventListener('click',()=>selectSpot(b.dataset.seat)));
}
function updateSun(){if(!prediction)return;const s=prediction.solar;$('sun-angle').textContent=Math.round(s.elevation)+'°';$('sun-direction').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(s.azimuth/45)%8];$('map-subtitle').textContent='Thapar · '+human(prediction.time)+' IST · '+(s.daylight?'building-shadow model':'after dark');}
async function loadWeather(){
 const id=++weatherId;try{let w=await api('/api/weather',params());if(id!==weatherId)return;
 $('weather').innerHTML=w.available?'<span class="weather-icon">'+(w.cloud_cover>65?'☁':'☀')+'</span><div><strong>'+Math.round(w.temperature_2m)+'°C · '+w.cloud_cover+'% cloud</strong><small>'+Math.round(w.wind_speed_10m)+' km/h wind · Open-Meteo</small></div>':'<span class="weather-icon">☀</span><div><strong>Geometry-only forecast</strong><small>Weather unavailable for selected date</small></div>';
 }catch{if(id===weatherId)$('weather').innerHTML='<strong>Weather unavailable</strong>'}
}
async function refresh(){
 const id=++queryId; ++routeId; $('find-route').disabled=false; $('time-display').textContent=human(hhmm());$('map-loading').classList.remove('hidden');$('map-loading').textContent='Calculating sunlight…';
 try{let d=await api('/api/predict',params({duration}));if(id!==queryId)return;prediction=d;walk=null;if(!selected)selected=d.spots.find(s=>s.state!=='needs_review')?.id;renderSpots();renderAlert();updateSun();draw();$('connection').textContent='● Campus model ready';$('map-loading').classList.add('hidden');if(selectedTab==='walk')runRoute();loadWeather()}
 catch(e){if(id!==queryId)return;$('map-loading').textContent='Could not calculate: '+e.message;$('connection').textContent='● Model offline'}
}
function queueRefresh(){ $('time-display').textContent=human(hhmm());clearTimeout(debounceId);debounceId=setTimeout(refresh,180)}
$('date').addEventListener('change',queueRefresh);$('time').addEventListener('input',queueRefresh);
qa('[data-duration]').forEach(b=>b.addEventListener('click',()=>{duration=+b.dataset.duration;qa('[data-duration]').forEach(x=>x.classList.toggle('active',x===b));refresh()}));
qa('.tab').forEach(b=>b.addEventListener('click',()=>{selectedTab=b.dataset.tab;qa('.tab').forEach(t=>t.classList.toggle('active',t===b));qa('.mode').forEach(m=>m.classList.toggle('hidden',m.id!==selectedTab));if(selectedTab==='alert'){const current=prediction?.spots.find(s=>s.id===selected);if(!current?.shade_at){const transition=prediction?.spots.find(s=>s.shade_at);if(transition)selected=transition.id}renderSpots();renderAlert()}if(selectedTab==='walk')renderRoute();draw()}));
$('toggle-shadow').addEventListener('click',()=>{showShadow=!showShadow;$('toggle-shadow').classList.toggle('active',showShadow);$('toggle-shadow').setAttribute('aria-pressed',showShadow);draw()});
$('zoom-in').addEventListener('click',()=>{view.zoom=Math.min(4,view.zoom*1.3);draw()});$('zoom-out').addEventListener('click',()=>{view.zoom=Math.max(.7,view.zoom/1.3);draw()});$('reset-view').addEventListener('click',()=>{view={zoom:1,x:0,y:0};draw()});
canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom=Math.max(.7,Math.min(4,view.zoom*(e.deltaY>0?.88:1.13)));draw()},{passive:false});
let drag=null;canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,ox:view.x,oy:view.y,moved:false};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging')});
canvas.addEventListener('pointermove',e=>{if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;if(drag.moved){view.x=drag.ox+dx;view.y=drag.oy+dy;draw()}});
canvas.addEventListener('pointerup',e=>{canvas.classList.remove('dragging');if(!drag)return;if(!drag.moved&&campus){const r=canvas.getBoundingClientRect();let x=e.clientX-r.left,y=e.clientY-r.top;let nearest=campus.seats.map(s=>({s,d:Math.hypot(...transformPoint([s.x,s.y]).map((p,i)=>p-(i?y:x)))})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<18)selectSpot(nearest.s.id)}drag=null});
canvas.addEventListener('pointercancel',()=>{drag=null;canvas.classList.remove('dragging')});
new ResizeObserver(resize).observe(canvas);
function populate(){
 let options=campus.seats.filter(s=>s.status==='annotated').map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join('');
 $('start').innerHTML=options;$('end').innerHTML=options;$('start').value='s09';$('end').value='s12';
}
function renderRoute(){
 if(!walk)return;
 let cards=[['Shortest route',walk.shortest,'shortest'],['Sun-optimised route',walk.sunny,'sunny']];
 $('route-results').innerHTML=cards.map(([title,r,t])=>'<div class="route-card"><h3><span class="route-line '+t+'"></span>'+title+'</h3><p><strong>'+r.distance_m+' m</strong> · '+r.walk_minutes+' min · <strong>'+r.sun_percent+'% likely sun</strong></p><div class="route-bar"><div style="width:'+r.sun_percent+'%"></div></div><p>'+r.robust_sun_percent+'% robust sunlight scenario</p></div>').join('')+'<p class="placeholder">'+(walk.sunny.sun_percent===walk.shortest.sun_percent?'No brighter alternative found within a 50% detour limit. ': 'The sunny option balances exposure and distance. ')+'Dotted access connectors: '+walk.connectors_m.join(' m, ')+' m. '+esc(walk.note)+'</p>';
 draw();
}
async function runRoute(){
 const id=++routeId;$('find-route').disabled=true;$('route-results').innerHTML='<p class="placeholder">Calculating routes and sun exposure…</p>';
 try{let r=await api('/api/walk',params({start:$('start').value,end:$('end').value,preference:+$('preference').value/100}));if(id!==routeId)return;walk=r;renderRoute()}
 catch(e){if(id===routeId){walk=null;$('route-results').innerHTML='<p class="error">'+esc(e.message)+'</p>';draw()}}
 finally{if(id===routeId)$('find-route').disabled=false}
}
$('find-route').addEventListener('click',runRoute);['start','end'].forEach(id=>$(id).addEventListener('change',()=>{++routeId;walk=null;$('find-route').disabled=false;$('route-results').innerHTML='<p class="placeholder">Select Find walking routes to compare these endpoints.</p>';draw()}));
$('preference').addEventListener('input',()=>{$('preference-label').textContent=$('preference').value+'%'});
let alerts=[];
try{alerts=JSON.parse(localStorage.getItem('sunspot-reminders-v1')||'[]');if(!Array.isArray(alerts))alerts=[]}catch{alerts=[]}
let lead=15;
function saveAlerts(){try{localStorage.setItem('sunspot-reminders-v1',JSON.stringify(alerts))}catch{}}
function toast(message){
 let el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=message;document.body.appendChild(el);setTimeout(()=>el.remove(),8500);
}
function checkAlerts(){
 const now=Date.now();let changed=false;
 for(const a of alerts){
  if(!a.sent&&a.trigger<=now){
   a.sent=true;changed=true;toast('SunAlert: '+a.name+' may become shaded at '+formatTime(a.shadeAt)+'.');
   if('Notification' in window&&Notification.permission==='granted'){try{new Notification('SunSpot · Shade reminder',{body:a.name+' may become shaded at '+formatTime(a.shadeAt)})}catch{}}
  }
 }
 saveAlerts();
 if(selectedTab==='alert'&&changed)renderAlert();
}
function renderAlert(){
 if(!prediction||!campus)return;
 const spots=prediction.spots.filter(x=>x.state!=='needs_review'), s=spots.find(x=>x.id===selected)||spots[0];
 if(!s)return;const options=spots.map(x=>'<option value="'+x.id+'" '+(x.id===s.id?'selected':'')+'>'+esc(x.name)+'</option>').join('');
 let at=s.shade_at?new Date(s.shade_at).getTime():null,can=at!==null&&at-lead*60000>Date.now();
 let status=s.shade_at?'First predicted shade sample':s.minutes>=240?'No transition in the next 4 hours':'This spot is not predicted to be sunny now.';
 let cards=alerts.length?alerts.map(a=>'<div class="alert-row"><span><strong>'+esc(a.name)+'</strong><br>'+formatTime(a.trigger)+(a.sent?' · delivered':' · scheduled')+'</span><button data-remove-alert="'+esc(a.id)+'">Remove</button></div>').join(''):'<p class="placeholder">No scheduled reminders yet.</p>';
 $('alert-content').innerHTML='<label class="field">Outdoor spot<select id="alert-seat">'+options+'</select></label><div class="alert-box"><span class="alert-title">'+esc(s.name)+'</span><div class="alert-time">'+formatTime(s.shade_at)+'</div><p>'+esc(status)+' · 5-minute samples. '+(s.shade_at?'Estimated, not guaranteed.':'')+'</p></div><label class="field">Remind me before shade<select id="alert-lead"><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option></select></label><button class="primary" id="schedule" '+(can?'':'disabled')+'>Schedule reminder <span>◷</span></button><button id="preview" style="width:100%">Preview reminder</button><p class="spot-meta">Reminders run while this app is open. Browser notifications are optional. '+(!can?'Choose a future sunny date/time with a predicted shade transition to schedule.':'')+'</p><div class="result-title"><h3>Your reminders</h3></div>'+cards;
 $('alert-seat').addEventListener('change',e=>selectSpot(e.target.value));$('alert-lead').value=String(lead);$('alert-lead').addEventListener('change',e=>{lead=+e.target.value;renderAlert()});
 $('preview').addEventListener('click',()=>toast('Preview · '+s.name+' may become shaded soon. Consider moving to a sunnier spot.'));
 $('schedule').addEventListener('click',async()=>{
   const trigger=at-lead*60000;if(trigger<=Date.now()){toast('Choose a future reminder time.');return}
   if(alerts.some(a=>!a.sent&&a.spot===s.id&&a.trigger===trigger)){toast('This reminder is already scheduled.');return}
   alerts.push({id:Date.now()+'-'+s.id,spot:s.id,name:s.name,trigger,shadeAt:s.shade_at,sent:false});saveAlerts();
   if('Notification' in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch{}}
   toast('Reminder scheduled for '+formatTime(trigger)+' IST. Keep SunSpot open.');renderAlert()
 });
 qa('[data-remove-alert]').forEach(b=>b.addEventListener('click',()=>{alerts=alerts.filter(a=>a.id!==b.dataset.removeAlert);saveAlerts();renderAlert()}));
}
setInterval(checkAlerts,10000);

(async()=>{try{campus=await api('/api/campus');populate();resize();await refresh()}catch(e){$('map-loading').textContent='Could not load campus: '+e.message;$('connection').textContent='● Offline'}})();
