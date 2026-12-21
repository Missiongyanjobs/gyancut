/* Gyan Cut Editor — editor.js
   Editor engine: state, media, multi-track timeline, layers, keyframes, playback, panels,
   arrow pad (object position), audio, voice-over, reverse, export and project saving.
   Needs filters.js to be loaded first. */
if(!window.GCFX){document.body.insertAdjacentHTML('afterbegin','<p style="position:fixed;inset:auto 10px 10px;z-index:99;background:#ff4468;color:#fff;padding:12px;border-radius:10px;font:600 14px sans-serif">filters.js load nahi hui. Charon files (index.html, style.css, filters.js, editor.js) ek hi folder mein rakho.</p>');throw new Error('filters.js missing')}
{
const{GLX,newU,clamp,eo,easeBack,bo,rnd,h2r,G,scr,snap,small,rrx,full,FX,FXM,FXCATS,HITS,CATCOL,FILTERS,FCATS,applyFilterU}=window.GCFX;

/* ===================== CORE: state, media, layers, render ===================== */
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d');
const FB=document.createElement('canvas'),fbx=FB.getContext('2d');
const BGF=document.createElement('canvas'),bgfx=BGF.getContext('2d');
const hiddenBox=$('#hidden');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let uidN=0;const uid=()=>++uidN;
const fmt=t=>{t=Math.max(0,t||0);const m=Math.floor(t/60),s=t-m*60;return m+':'+s.toFixed(1).padStart(4,'0')};
const fmtR=t=>{const m=Math.floor(t/60),s=Math.round(t-m*60);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
let tt;function toast(m,ms=2800){const el=$('#toast');el.textContent=m;el.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>el.classList.remove('on'),ms)}
let GLE=null,TGL=null;try{GLE=GLX.make()}catch(e){}try{TGL=GLX.make()}catch(e){}
const isMobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
const deep=o=>o==null?o:JSON.parse(JSON.stringify(o));

/* ---------- state ---------- */
const S={clips:[],layers:[],aspect:'9:16',custom:[2,3],prevQ:'full',wm:true,wmText:'@Mission Gyan Exams',videoVol:1,t:0,playing:false,sel:-1,selL:null,panel:null,ptab:null,safe:false,before:false,exp:{res:0,fps:30,q:'high',fmt:'auto'},projId:null,projName:''};
try{const sv=JSON.parse(localStorage.getItem('gyancut3')||'{}');Object.assign(S,{aspect:sv.aspect||S.aspect,wm:sv.wm!==false,wmText:sv.wmText??S.wmText})}catch(e){}
const saveSet=()=>{try{localStorage.setItem('gyancut3',JSON.stringify({aspect:S.aspect,wm:S.wm,wmText:S.wmText}))}catch(e){}};
const ADJ0={bri:0,con:0,sat:0,warm:0,tint:0,fade:0,hi:0,sh:0,vig:0,sharp:0,grain:0};
const CK0={on:0,color:'#00ff00',sim:.16,smooth:.08,spill:.5,shadow:0,bg:'black',bgColor:'#000000',bgMid:null};
const DN0={on:0,amt:.5,clarity:.3};
const pool=new Map(),lpool=new Map();
const len=c=>Math.max(0,((c.tout||0)-(c.tin||0))/(c.speed||1));
const total=()=>S.clips.reduce((a,c)=>a+len(c),0);
const endTime=()=>Math.max(total(),...S.layers.map(l=>l.start+l.dur),0);
const offsetOf=i=>{let o=0;for(let k=0;k<i;k++)o+=len(S.clips[k]);return o};
function locate(t){let o=0;for(let i=0;i<S.clips.length;i++){const L=len(S.clips[i]);if(t<o+L||i===S.clips.length-1)return{i,local:clamp(t-o,0,L)};o+=L}return{i:-1,local:0}}
const selClip=()=>S.clips[S.sel];
const selLayer=()=>S.layers.find(l=>l.id===S.selL);
const targets=()=>S.sel>=0&&S.clips[S.sel]?[S.clips[S.sel]]:S.clips;

/* ---------- media store (IndexedDB) ---------- */
const DB={db:null,ok:true,
 open(){if(this.db)return Promise.resolve(this.db);return new Promise((res,rej)=>{let r;try{r=indexedDB.open('gyancut',1)}catch(e){this.ok=false;return rej(e)}r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('media'))d.createObjectStore('media',{keyPath:'id'});if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'})};r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>{this.ok=false;rej(r.error)}})},
 async tx(store,mode,fn){const d=await this.open();return new Promise((res,rej)=>{const t=d.transaction(store,mode),st=t.objectStore(store);let out;const q=fn(st);if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
 put(store,v){return this.tx(store,'readwrite',s=>s.put(v))},get(store,k){return this.tx(store,'readonly',s=>s.get(k))},del(store,k){return this.tx(store,'readwrite',s=>s.delete(k))},all(store){return this.tx(store,'readonly',s=>s.getAll())}};
const newMid=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let storeWarned=false;
function storeMedia(blob,name,type){const mid=newMid();DB.put('media',{id:mid,blob,name:name||'media',type:type||blob.type}).catch(e=>{if(!storeWarned){storeWarned=true;toast('Browser storage mein media save nahi hua. Project dobara kholne par ye file maangni padegi.',4500)}});return mid}

/* ---------- undo / redo ---------- */
let HIST=[],hi=-1;
const CP=['id','mid','name','type','tin','tout','dur','speed','vol','fadeIn','fadeOut','filter','fint','hd','bg','rot','flip','zoom','px','py','opacity'];
const CPO=['adj','glow','crop','dn','ck'];
const ser=o=>JSON.parse(JSON.stringify(o,(k,v)=>k[0]==='_'?undefined:v));
function clipData(c){const o={};CP.forEach(k=>o[k]=c[k]);CPO.forEach(k=>o[k]=deep(c[k]));return o}
function snapState(){return JSON.stringify({clips:S.clips.map(clipData),layers:S.layers.map(ser),aspect:S.aspect,custom:S.custom,wm:S.wm,wmText:S.wmText,videoVol:S.videoVol})}
let saveTimer=0;
function commit(){const s=snapState();if(HIST[hi]===s)return;HIST=HIST.slice(0,hi+1);HIST.push(s);if(HIST.length>80)HIST.shift();hi=HIST.length-1;updUR();clearTimeout(saveTimer);saveTimer=setTimeout(()=>autoSave(),1500)}
function applyLayerData(L,d){for(const k of Object.keys(L))if(k[0]!=='_'&&!(k in d))delete L[k];Object.assign(L,deep(d))}
function restore(s){const d=JSON.parse(s);pause();
 S.clips=d.clips.filter(p=>pool.has(p.id)).map(p=>{const c=pool.get(p.id);Object.assign(c,deep(p));if(c.tout==null)c.tout=c.dur;applyDn(c);return c});
 S.layers=d.layers.filter(p=>lpool.has(p.id)).map(p=>{const L=lpool.get(p.id);applyLayerData(L,p);applyDn(L);return L});
 const sz=S.aspect!==d.aspect;Object.assign(S,{aspect:d.aspect,custom:d.custom||S.custom,wm:d.wm,wmText:d.wmText,videoVol:d.videoVol});
 if(vGain)vGain.gain.value=S.videoVol;
 if(S.sel>=S.clips.length)S.sel=-1;if(!selLayer())S.selL=null;
 setSize();saveSet();S.t=clamp(S.t,0,endTime());refresh();seekTo(S.t)}
function undo(){if(hi>0){hi--;restore(HIST[hi]);updUR();toast('Undo')}}
function redo(){if(hi<HIST.length-1){hi++;restore(HIST[hi]);updUR();toast('Redo')}}
function updUR(){$('#undoBtn').disabled=hi<=0;$('#redoBtn').disabled=hi>=HIST.length-1}

/* ---------- audio graph ---------- */
let AC=null,dest=null,oGain=null,vGain=null;
function ensureAudio(){if(AC){if(AC.state==='suspended')AC.resume();return}try{AC=new (window.AudioContext||window.webkitAudioContext)();dest=AC.createMediaStreamDestination();oGain=AC.createGain();oGain.connect(AC.destination);oGain.connect(dest);vGain=AC.createGain();vGain.gain.value=S.videoVol;vGain.connect(oGain);pool.forEach(routeClip);lpool.forEach(routeLayer)}catch(e){AC=null}}
function mkChain(src,out){const hp=AC.createBiquadFilter();hp.type='highpass';hp.frequency.value=10;const hum=AC.createBiquadFilter();hum.type='peaking';hum.frequency.value=50;hum.Q.value=6;hum.gain.value=0;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=20000;const pk=AC.createBiquadFilter();pk.type='peaking';pk.frequency.value=3000;pk.Q.value=.8;pk.gain.value=0;const cp=AC.createDynamicsCompressor();cp.threshold.value=0;cp.ratio.value=1;cp.knee.value=0;const g=AC.createGain();src.connect(hp);hp.connect(hum);hum.connect(lp);lp.connect(pk);pk.connect(cp);cp.connect(g);g.connect(out);return{hp,hum,lp,pk,cp,g}}
function setDn(ch,dn){if(!ch)return;const on=dn&&dn.on,a=on?dn.amt:0,c=on?dn.clarity:0;ch.hp.frequency.value=on?60+a*170:10;ch.hum.gain.value=on?-a*18:0;ch.lp.frequency.value=on?14000-a*7000:20000;ch.pk.gain.value=on?c*7:0;ch.cp.threshold.value=on?-18-12*c:0;ch.cp.ratio.value=on?2+2*c:1;ch.cp.knee.value=on?20:0}
function applyDn(o){if(o._ch)setDn(o._ch,o.dn)}
function routeClip(c){if(!AC||c.type!=='video'||c._ch||!c.el)return;try{c._src=AC.createMediaElementSource(c.el);c._ch=mkChain(c._src,vGain);setDn(c._ch,c.dn)}catch(e){}}
function routeLayer(L){if(!AC||L._ch||!L._el||!(L.kind==='video'||L.kind==='audio'||L.kind==='voice'))return;try{L._src=AC.createMediaElementSource(L._el);L._ch=mkChain(L._src,oGain);setDn(L._ch,L.dn)}catch(e){}}
const fadeEnv=(lt,L,fi,fo)=>Math.min(fi>0?clamp(lt/fi,0,1):1,fo>0?clamp((L-lt)/fo,0,1):1);
function updGains(){if(!AC)return;const{i,local}=locate(S.t);S.clips.forEach((c,j)=>{if(!c._ch)return;c._ch.g.gain.value=j===i?(c.vol??1)*fadeEnv(local,len(c),c.fadeIn||0,c.fadeOut||0):0});
 for(const L of S.layers){if(!L._ch)continue;const lt=S.t-L.start;L._ch.g.gain.value=(L.hidden||L.muted)?0:Math.max(0,kv(L,'vol',lt))*fadeEnv(lt,L.dur,L.fadeIn||0,L.fadeOut||0)}}

/* ---------- clips (main track) ---------- */
function mkVideo(url){const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.src=url;v.preservesPitch=true;hiddenBox.appendChild(v);return v}
function thumbFrom(el,w,h,sz=160){const c=document.createElement('canvas');c.width=c.height=sz;const x=c.getContext('2d'),s=Math.max(sz/w,sz/h);x.drawImage(el,(sz-w*s)/2,(sz-h*s)/2,w*s,h*s);let m=100;try{const d=x.getImageData(0,0,sz,sz).data;let a=0,n=0;for(let i=0;i<d.length;i+=40){a+=d[i]+d[i+1]+d[i+2];n++}m=a/n/3}catch(e){}return{url:c.toDataURL('image/jpeg',.72),canvas:c,mean:m}}
const seekP=(v,t)=>new Promise(r=>{let done=false;const f=()=>{if(!done){done=true;setTimeout(r,40)}};v.onseeked=f;setTimeout(f,2500);v.currentTime=t});
async function grabThumb(c){
 if(c.type==='image'){const el=c.el,w=el.naturalWidth||el.width,h=el.naturalHeight||el.height;if(!w)return;const r=thumbFrom(el,w,h);c.thumb=r.url;c.thumbC=r.canvas;c.strip=null;afterThumb();return}
 const v=mkVideo(c.url);v.muted=true;
 await new Promise(r=>{v.onloadedmetadata=r;v.onerror=r;setTimeout(r,5000)});
 const d=isFinite(v.duration)&&v.duration>0?v.duration:1;
 for(const t of[Math.min(1.2,d*.3),d*.5,d*.15,d*.8]){await seekP(v,clamp(t,0,Math.max(0,d-.05)));if(!v.videoWidth)continue;const res=thumbFrom(v,v.videoWidth,v.videoHeight);if(!c.thumb||res.mean>18){c.thumb=res.url;c.thumbC=res.canvas}if(res.mean>18)break}
 if(v.videoWidth){const n=8,fw=Math.round(56*v.videoWidth/v.videoHeight)||32,cn=document.createElement('canvas');cn.width=fw*n;cn.height=56;const x=cn.getContext('2d');for(let i=0;i<n;i++){await seekP(v,clamp(c.tin+(c.tout-c.tin)*(i+.5)/n,0,d-.05));x.drawImage(v,i*fw,0,fw,56)}c.strip=cn.toDataURL('image/jpeg',.6)}
 v.removeAttribute('src');v.load();v.remove();afterThumb()}
function afterThumb(){renderTimeline();fThumbKey='';if(S.panel==='filter')genFilterThumbs()}
function makeClip(file,url,type,p={}){
 const c=Object.assign({id:uid(),mid:null,name:file?file.name:'Freeze',url,type,el:null,dur:0,tin:0,tout:null,speed:1,vol:1,fadeIn:0,fadeOut:0,filter:'original',fint:1,adj:{...ADJ0},hd:0,glow:{on:0,mode:'auto',amt:.6,smooth:.5,cx:.5,cy:.32,r:.22},bg:'blur',rot:0,flip:0,zoom:1,px:0,py:0,opacity:1,crop:{l:0,t:0,r:0,b:0},dn:{...DN0},ck:{...CK0},thumb:'',thumbC:null,strip:null},p);
 CPO.forEach(k=>c[k]=deep(c[k]));
 if(type==='video'){const v=mkVideo(url);c.el=v;
  v.addEventListener('loadedmetadata',()=>{c.dur=isFinite(v.duration)&&v.duration>0?v.duration:(c.dur||0);if(c.tout==null)c.tout=c.dur;if(!c.dur)toast('Is video ki length nahi mil rahi');refresh();if(!c.thumb)grabThumb(c)},{once:true});
  v.addEventListener('error',()=>{c._missing=1;toast('Ye video file khul nahi rahi: '+c.name)})}
 else{c.dur=60;if(c.tout==null)c.tout=3;if(p.canvas){c.el=p.canvas;delete c.canvas;setTimeout(()=>grabThumb(c),0)}else{const im=new Image();im.onload=()=>{refresh();grabThumb(c)};im.onerror=()=>{c._missing=1};im.src=url;c.el=im}}
 if(c.ck&&c.ck.bgMid)loadBgMedia(c);
 pool.set(c.id,c);routeClip(c);return c}
function addFiles(files){if(!files.length)return;const at=S.sel>=0?S.sel+1:S.clips.length;const nc=files.map(f=>{const c=makeClip(f,URL.createObjectURL(f),f.type.startsWith('image')?'image':'video');c.mid=storeMedia(f,f.name,f.type);return c});S.clips.splice(at,0,...nc);toast(files.length+' file add hui');refresh();commit()}
function copyClip(c,extra){const p=clipData(c);delete p.id;p.thumb=c.thumb;p.thumbC=c.thumbC;p.strip=c.strip;if(c.type==='image'&&c.el instanceof HTMLCanvasElement)p.canvas=c.el;const n=makeClip(null,c.url,c.type,Object.assign(p,extra));n.name=c.name;if(c.type==='image'&&!(c.el instanceof HTMLCanvasElement))n.el=c.el;return n}
function splitAt(){if(!S.clips.length)return toast('Pehle video add karo');pause();const{i,local}=locate(S.t),c=S.clips[i];if(local<.2||len(c)-local<.2)return toast('Playhead ko clip ke beech mein rakho');const at=c.tin+local*c.speed,n=copyClip(c,{tin:at,tout:c.tout});c.tout=at;S.clips.splice(i+1,0,n);S.sel=i+1;refresh();commit();toast('Split ho gaya');[c,n].forEach(x=>{if(x.type==='video')grabThumb(x)})}
function removeClip(i){const c=S.clips[i];if(!c)return;pause();if(c.el&&c.type==='video')c.el.pause();S.clips.splice(i,1);S.sel=-1;S.t=clamp(S.t,0,endTime());refresh();commit();toast('Delete ho gaya (Undo se wapas la sakte ho)')}
function moveClip(d){const i=S.sel,j=i+d;if(i<0||j<0||j>=S.clips.length)return;[S.clips[i],S.clips[j]]=[S.clips[j],S.clips[i]];S.sel=j;refresh();commit()}
function freeze(){if(!S.clips.length)return;pause();const{i,local}=locate(S.t),c=S.clips[i],el=c.el;const[w,h]=elDims(c);if(!w)return toast('Frame abhi load nahi hua');const cn=document.createElement('canvas');cn.width=w;cn.height=h;cn.getContext('2d').drawImage(el,0,0,w,h);
 let idx=i+1;if(local>.2&&len(c)-local>.2){const at=c.tin+local*c.speed,n=copyClip(c,{tin:at,tout:c.tout});c.tout=at;S.clips.splice(i+1,0,n)}else if(local<=.2)idx=i;
 const f=makeClip(null,'','image',{canvas:cn,tout:2,filter:c.filter,fint:c.fint,adj:{...c.adj},hd:c.hd,glow:{...c.glow},bg:c.bg,rot:c.rot,flip:c.flip,crop:{...c.crop},zoom:c.zoom,px:c.px,py:c.py});f.name='Freeze';
 cn.toBlob(b=>{if(b){f.mid=storeMedia(b,'freeze.png','image/png');f.url=URL.createObjectURL(b)}},'image/png');
 S.clips.splice(idx,0,f);S.sel=idx;refresh();commit();toast('2 second ka freeze frame laga')}
function loadBgMedia(c){const m=c.ck.bgMid;if(!m)return;getMediaURL(m).then(u=>{if(!u)return;const isV=(c.ck.bgType||'').startsWith('video');if(isV){const v=mkVideo(u);v.muted=true;v.loop=true;c._bgEl=v}else{const im=new Image();im.src=u;c._bgEl=im}})}
async function getMediaURL(mid){try{const r=await DB.get('media',mid);return r&&r.blob?URL.createObjectURL(r.blob):null}catch(e){return null}}

/* ---------- layers ---------- */
const KORD=['video','image','sticker','text','blur','clean','audio','voice','fx'];
const VIS={video:1,image:1,text:1,sticker:1,blur:1,clean:1};
const AP={video:['x','y','scale','rot','opacity','vol'],image:['x','y','scale','rot','opacity'],text:['x','y','scale','rot','opacity'],sticker:['x','y','scale','rot','opacity'],blur:['x','y','w','h','amount','opacity'],clean:['x','y','w','h'],audio:['vol'],voice:['vol'],fx:['k']};
const KNAME={video:'Video',image:'Photo',sticker:'Sticker',text:'Text',blur:'Blur Layer',clean:'Cleanup',audio:'Music',voice:'Voice',fx:'Effect'};
function autoName(kind){let n=1;while(S.layers.some(l=>l.name===KNAME[kind]+' '+n))n++;return KNAME[kind]+' '+n}
function baseLayer(kind,extra={}){const T=Math.max(total(),.5);const st=clamp(S.t,0,Math.max(0,T-.3));const L=Object.assign({id:uid(),kind,name:'',start:st,dur:Math.min(3,Math.max(.5,T-st)),hidden:0,locked:0,opacity:1,x:.5,y:.5,scale:1,rot:0,kf:{},anim:{in:'none',inD:.5,out:'none',outD:.4}},extra);if(!L.name)L.name=autoName(kind);lpool.set(L.id,L);return L}
function insertLayer(L){const ord=KORD.indexOf(L.kind);let idx=0;for(let i=S.layers.length-1;i>=0;i--){if(KORD.indexOf(S.layers[i].kind)<=ord){idx=i+1;break}}S.layers.splice(idx,0,L)}
function attachMedia(L,url){L._url=url;L._missing=0;
 if(L.kind==='video'){const v=mkVideo(url);L._el=v;v.addEventListener('loadedmetadata',()=>{L.srcDur=isFinite(v.duration)?v.duration:L.srcDur||0;if(!L.ar)L.ar=v.videoWidth/v.videoHeight||1;if(L._new){L.dur=L.srcDur?Math.max(.3,L.srcDur-(L.tin||0)):5;L._new=0}refresh()},{once:true});v.addEventListener('error',()=>{L._missing=1});routeLayer(L)}
 else if(L.kind==='image'){const im=new Image();im.onload=()=>{if(!L.ar)L.ar=im.naturalWidth/im.naturalHeight||1;refresh()};im.onerror=()=>{L._missing=1};im.src=url;L._el=im}
 else if(L.kind==='audio'||L.kind==='voice'){const a=document.createElement('audio');a.preload='auto';a.src=url;hiddenBox.appendChild(a);L._el=a;a.addEventListener('loadedmetadata',()=>{L.srcDur=isFinite(a.duration)?a.duration:L.srcDur||0;if(L._new){L.dur=L.srcDur?Math.max(.3,L.srcDur-(L.tin||0)):5;L._new=0}refresh()},{once:true});a.addEventListener('error',()=>{L._missing=1});routeLayer(L);setTimeout(()=>makeWave(L),50)}}
function addLayer(L){insertLayer(L);S.selL=L.id;S.sel=-1;commit();refresh();return L}
function mediaLayerFromFile(f,kind){const url=URL.createObjectURL(f);const L=baseLayer(kind,{mid:storeMedia(f,f.name,f.type),tin:0,srcDur:0,speed:1,vol:1,fadeIn:0,fadeOut:0,dn:{...DN0},muted:0});L._new=1;if(VIS[kind])Object.assign(L,{w:.6,ar:0,crop:{l:0,t:0,r:0,b:0},flip:0,bw:0,bc:'#ffffff',shadow:0,radius:0,filter:'original',fint:1,adj:{...ADJ0},ck:{...CK0}});if(kind==='image')L.dur=Math.min(3,Math.max(.5,Math.max(total(),.5)-L.start));if(kind==='audio'||kind==='voice'){L.start=kind==='audio'&&!S.layers.some(l=>l.kind==='audio')?0:L.start;L.name=autoName(kind)}attachMedia(L,url);return L}
function dupLayer(L){const d=ser(L);delete d.id;const n=baseLayer(L.kind,deep(d));n.name=L.name+' copy';if(VIS[L.kind]&&L.kind!=='blur'&&L.kind!=='clean'){n.x=clamp(n.x+.04,0,1);n.y=clamp(n.y+.04,0,1)}else n.start=Math.min(L.start+L.dur,Math.max(0,endTime()-.3));if(L._url)attachMedia(n,L._url);if(L._plate)n._plate=L._plate;return n}
function delLayer(L){if(!L)return;if(L._el&&L._el.pause)L._el.pause();if(L._eng){L._eng.destroy();L._eng=null;kEng.delete(L.id)}S.layers=S.layers.filter(x=>x!==L);if(S.selL===L.id)S.selL=null;refresh();commit()}
function splitLayer(L){const lt=S.t-L.start;if(lt<.15||L.dur-lt<.15)return toast('Playhead ko layer ke beech mein rakho');const n=dupLayer(L);n.name=L.name+' B';n.start=S.t;n.dur=L.dur-lt;if(n.tin!=null)n.tin=(L.tin||0)+lt*(L.speed||1);n.x=L.x;n.y=L.y;n.kf={};for(const p in L.kf){n.kf[p]=L.kf[p].filter(k=>k.t>=lt).map(k=>({t:k.t-lt,v:k.v}))}L.kf=Object.fromEntries(Object.entries(L.kf).map(([p,a])=>[p,a.filter(k=>k.t<=lt)]));L.dur=lt;const i=S.layers.indexOf(L);S.layers.splice(i+1,0,n);S.selL=n.id;refresh();commit()}

/* ---------- keyframes ---------- */
const ease=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
function kv(L,p,lt){const k=L.kf&&L.kf[p];if(!k||!k.length)return L[p]??(p==='vol'||p==='k'||p==='scale'||p==='opacity'?1:0);if(lt<=k[0].t)return k[0].v;for(let i=1;i<k.length;i++){if(lt<=k[i].t){const a=k[i-1],b=k[i],u=(lt-a.t)/((b.t-a.t)||1);return a.v+(b.v-a.v)*ease(u)}}return k[k.length-1].v}
const hasKF=L=>L.kf&&Object.values(L.kf).some(a=>a&&a.length);
const kfTimes=L=>[...new Set(Object.values(L.kf||{}).flat().map(k=>Math.round(k.t*100)/100))].sort((a,b)=>a-b);
function kfAt(L,lt){return kfTimes(L).find(t=>Math.abs(t-lt)<.06)}
function setP(L,p,v){const old=L[p];L[p]=v;if(hasKF(L)&&(AP[L.kind]||[]).includes(p)){const lt=clamp(S.t-L.start,0,L.dur);const a=L.kf[p]=L.kf[p]||[];const e=a.find(k=>Math.abs(k.t-lt)<.06);if(e)e.v=v;else{if(!a.length){const t0=kfTimes(L);t0.forEach(t=>a.push({t,v:old??v}))}const e2=a.find(k=>Math.abs(k.t-lt)<.06);if(e2)e2.v=v;else a.push({t:lt,v});a.sort((x,y)=>x.t-y.t)}}}
function toggleKF(L){const lt=clamp(S.t-L.start,0,L.dur),ex=kfAt(L,lt);if(ex!=null){for(const p in L.kf)L.kf[p]=L.kf[p].filter(k=>Math.abs(k.t-ex)>=.06);toast('Keyframe hataya')}else{for(const p of AP[L.kind]||[]){const v=kv(L,p,lt);const a=L.kf[p]=L.kf[p]||[];a.push({t:lt,v});a.sort((x,y)=>x.t-y.t)}toast('Keyframe ◆ laga. Ab doosre time par jaake position/size badlo.')}commit();refresh()}
function moveKF(L,from,to){to=clamp(to,0,L.dur);for(const p in L.kf)L.kf[p].forEach(k=>{if(Math.abs(k.t-from)<.06)k.t=to});for(const p in L.kf)L.kf[p].sort((a,b)=>a.t-b.t)}
function lst(L,t){const lt=t-L.start,o={};for(const p of AP[L.kind]||[])o[p]=kv(L,p,lt);if(o.opacity==null)o.opacity=L.opacity??1;if(S.playing||rec||S.selL!==L.id||S.panel!=='L'||S.ptab==='Animation')animApply(L,o,lt);return o}
function animApply(L,o,lt){const a=L.anim;if(!a)return;const ap=(type,p,isIn)=>{if(p>=1||type==='none'||type==='type')return;const e=eo(p);switch(type){case'fade':o.opacity*=e;break;case'slide':o.y+=(1-e)*.2;o.opacity*=Math.min(1,e*2);break;case'slideL':o.x+=(isIn?-1:1)*(1-e)*.6;break;case'zoomin':o.scale*=.2+.8*e;o.opacity*=Math.min(1,e*2);break;case'zoomout':o.scale*=1+(1-e)*.8;o.opacity*=e;break;case'pop':o.scale*=Math.max(.01,easeBack(p));break;case'bounce':o.y-=(1-bo(p))*.22;break;case'rotate':o.rot+=(1-e)*(isIn?-180:180);o.scale*=.3+.7*e;break}};
 ap(a.in,clamp(lt/(a.inD||.5),0,1),1);ap(a.out,clamp((L.dur-lt)/(a.outD||.4),0,1),0)}

/* ---------- playback ---------- */
let cur=-1,imgBase=0,imgWall=0,stopAt=null,freeBase=0,freeWall=0;
function play(){if(endTime()<=0)return toast('Pehle video add karo');ensureAudio();if(S.t>=endTime()-.05)S.t=0;S.playing=true;startAt(S.t);syncMediaLayers(true);updPlay()}
function pause(){S.playing=false;stopAt=null;S.clips.forEach(c=>{if(c.type==='video'&&c.el)c.el.pause()});S.layers.forEach(L=>{if(L._el&&L._el.pause)L._el.pause()});updPlay()}
function startAt(t){freeBase=t;freeWall=performance.now();if(!S.clips.length||t>=total()){cur=-1;return}const{i,local}=locate(t);if(i<0)return;S.clips.forEach((c,j)=>{if(j!==i&&c.type==='video'&&c.el&&!c.el.paused)c.el.pause()});cur=i;const c=S.clips[i];
 if(c.type==='video'&&c.el){c.el.playbackRate=c.speed;c.el.currentTime=c.tin+local*c.speed;const p=c.el.play();if(p)p.catch(()=>{})}else{imgBase=offsetOf(i)+local;imgWall=performance.now()}
 const n=S.clips[i+1];if(n&&n.type==='video'&&n.el&&n.el!==c.el)n.el.currentTime=n.tin}
function seekTo(t){S.t=clamp(t,0,endTime());if(S.playing){startAt(S.t);syncMediaLayers(true)}else{const{i,local}=locate(S.t),c=S.clips[i];if(c&&c.type==='video'&&c.el&&S.t<=total())c.el.currentTime=c.tin+local*c.speed;syncMediaLayers(true)}}
function syncMediaLayers(force){for(const L of S.layers){const el=L._el;if(!el||!el.pause||L._missing)continue;const act=!L.hidden&&S.t>=L.start&&S.t<L.start+L.dur;if(!act){if(!el.paused)el.pause();continue}const want=(L.tin||0)+(S.t-L.start)*(L.speed||1);
 if(S.playing){el.playbackRate=L.speed||1;if(force||Math.abs(el.currentTime-want)>.3)el.currentTime=want;if(el.paused){const p=el.play();if(p)p.catch(()=>{})}}else{if(!el.paused)el.pause();if(force||Math.abs(el.currentTime-want)>.04)el.currentTime=want}}
 for(const c of S.clips)if(c.ck&&c.ck.on&&c._bgEl&&c._bgEl.play){const b=c._bgEl;if(S.playing&&b.paused)b.play().catch(()=>{});if(!S.playing&&!b.paused)b.pause()}}
function finish(){S.t=Math.min(S.t,endTime());pause();if(rec&&rec.state==='recording')rec.stop()}
function previewRange(a,b){pause();seekTo(a);play();stopAt=b}

/* ---------- drawing: main track ---------- */
const bgc=document.createElement('canvas'),bgx=bgc.getContext('2d');
function elDims(c){const el=c.el;if(!el||c._missing)return[0,0];if(c.type==='video')return el.readyState>=2?[el.videoWidth,el.videoHeight]:[0,0];return[el.naturalWidth||el.width||0,el.naturalHeight||el.height||0]}
function drawEl(x,c,W,H,mode){const[vw,vh]=elDims(c),cr=c.crop||{l:0,t:0,r:0,b:0},sx=vw*cr.l,sy=vh*cr.t,sw=Math.max(1,vw*(1-cr.l-cr.r)),sh=Math.max(1,vh*(1-cr.t-cr.b)),r=((c.rot||0)%360+360)%360,ew=r%180?sh:sw,eh=r%180?sw:sh;let s=mode==='cover'||mode==='bgcover'?Math.max(W/ew,H/eh):Math.min(W/ew,H/eh);if(mode!=='bgcover')s*=(c.zoom||1);x.save();x.translate(W/2+(mode==='bgcover'?0:(c.px||0)*W*.5),H/2+(mode==='bgcover'?0:(c.py||0)*H*.5));x.rotate(r*Math.PI/180);if(c.flip)x.scale(-1,1);x.drawImage(c.el,sx,sy,sw,sh,-sw*s/2,-sh*s/2,sw*s,sh*s);x.restore()}
function drawClipTo(x,c,W,H){x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.filter='none';const[vw]=elDims(c);
 const bg=c.bg||'blur';x.fillStyle=bg==='white'?'#fff':bg.startsWith('#')?bg:'#000';x.fillRect(0,0,W,H);
 if(c._missing){x.fillStyle='#333';x.fillRect(0,0,W,H);x.fillStyle='#ff8a9c';x.font=`700 ${W*.045}px Inter,sans-serif`;x.textAlign='center';x.fillText('Media nahi mila: '+String(c.name).slice(0,24),W/2,H/2);x.restore();return}
 if(vw){if(bg==='blur'){const bw=Math.max(8,W/14|0),bh=Math.max(8,H/14|0);if(bgc.width!==bw||bgc.height!==bh){bgc.width=bw;bgc.height=bh}drawEl(bgx,c,bw,bh,'bgcover');x.imageSmoothingEnabled=true;x.drawImage(bgc,0,0,W,H);x.fillStyle='rgba(0,0,0,.3)';x.fillRect(0,0,W,H)}x.globalAlpha=clamp(c.opacity??1,0,1);drawEl(x,c,W,H,bg==='fill'?'cover':'contain')}
 x.restore()}
function baseU(U,c){applyFilterU(U,c.filter,c.fint);const a=c.adj;U.A1=[a.bri*.8,1+a.con*.5,1+a.sat,0];U.A2=[a.warm,a.tint,a.fade,a.hi];U.A3=[a.vig*.9,a.sharp*.8,a.grain*.6,a.sh];U.EN[0]=c.hd||0;
 if(c.glow&&c.glow.on){U.EN[1]=c.glow.amt;U.EN[2]=c.glow.smooth;U.EN[3]=(c.glow.mode==='auto'&&maskOK)?1:2;U.EL=[c.glow.cx,1-c.glow.cy,c.glow.r,c.glow.r*(cv.width/cv.height)*1.3]}
 const k=c.ck;if(k&&k.on&&!S.before){U.CK=[1,k.sim,k.smooth,k.spill];U.CKC=h2r(k.color);U.CK2=[k.shadow,k.bg==='media'&&c._bgEl?2:k.bg==='color'?1:0,0,0];U.BGC=h2r(k.bgColor||'#000000')}}
function isDefU(c){const a=c.adj;return(c.filter==='original'||!c.fint)&&!c.hd&&!(c.glow&&c.glow.on)&&!(c.ck&&c.ck.on)&&Object.keys(ADJ0).every(k=>!a[k])}
const activeFx=t=>S.layers.filter(s=>s.kind==='fx'&&!s.hidden&&t>=s.start&&t<s.start+s.dur);
function mapT(U,T){U.XF=[T.s,T.r,T.x,T.y];U.SXY=[T.sx,T.sy];U.LT[1]+=1-T.a}
function blit2D(T,src){const W=G.W,H=G.H,x=G.x;x.save();x.translate(W/2+T.x*W,H/2+T.y*H);x.rotate(T.r);x.scale(T.s*T.sx,T.s*T.sy);x.globalAlpha=clamp(T.a,0,1);x.drawImage(src,-W/2,-H/2,W,H);x.restore()}
/* AI person mask (MediaPipe, optional) */
let SEG=null,segState='idle',maskOK=false,segTs=0,segFrame=0;
async function loadSeg(){if(segState!=='idle')return;segState='loading';if(S.panel==='glow')renderPanel();
 try{const V='0.10.14',base=`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}`;const m=await import(base+'/vision_bundle.mjs');const fs=await m.FilesetResolver.forVisionTasks(base+'/wasm');
  const mk=d=>m.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',delegate:d},runningMode:'VIDEO',outputConfidenceMasks:true,outputCategoryMask:false});
  try{SEG=await mk('GPU')}catch(e){SEG=await mk('CPU')}segState='ready'}catch(e){console.warn('AI load fail',e);segState='fail'}
 if(S.panel==='glow')renderPanel()}
function runSeg(){if(!SEG||(segFrame++%2))return;try{segTs=Math.max(segTs+1,performance.now()|0);SEG.segmentForVideo(FB,segTs,res=>{const ms=res.confidenceMasks;if(!ms||!ms.length)return;const mk=ms[0],f=mk.getAsFloat32Array(),inv=ms.length>1,w=mk.width,h=mk.height,d=new Uint8Array(w*h);for(let i=0;i<d.length;i++)d[i]=clamp((inv?1-f[i]:f[i])*255,0,255);if(GLE)GLE.setMask(d,w,h);maskOK=true})}catch(e){console.warn(e);segState='fail';SEG=null}}

/* ---------- render ---------- */
let mainSnapWanted=null;
function render(t){
 const W=cv.width,H=cv.height;
 ctx.setTransform(1,0,0,1,0,0);ctx.filter='none';ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 if(!S.clips.length&&!S.layers.length){ctx.fillStyle='#ff4468';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`800 ${W*.07}px "Baloo 2",sans-serif`;ctx.fillText('＋ Video / Photo',W/2,H/2);ctx.fillStyle='#a3a3a3';ctx.font=`600 ${W*.035}px Inter,sans-serif`;ctx.fillText('Neeche + dabao ya yahan tap karo',W/2,H/2+W*.08);return}
 const{i}=locate(t),c=t<=total()+1e-6?S.clips[i]:null;
 if(c){
  drawClipTo(fbx,c,W,H);
  const U=newU();baseU(U,c);const T={s:1,x:0,y:0,r:0,a:1,sx:1,sy:1},list=[];
  for(const s of activeFx(t)){const e=FXM[s.fx];if(!e)continue;const lt=t-s.start,k=kv(s,'k',lt);list.push([e,lt,s.dur,k]);if(e.tf)e.tf(T,lt,s.dur,k);if(e.gl)e.gl(U,lt,s.dur,k)}
  mapT(U,T);
  const useGL=GLE&&!GLE.lost&&(!isDefU(c)||list.some(([e])=>e.gl||e.tf));
  if(useGL&&c.glow&&c.glow.on&&c.glow.mode==='auto'){if(segState==='idle')loadSeg();else if(segState==='ready')runSeg()}
  let bgSrc=null;if(useGL&&c.ck&&c.ck.on&&c.ck.bg==='media'&&c._bgEl){const b=c._bgEl,bw=b.videoWidth||b.naturalWidth,bh=b.videoHeight||b.naturalHeight;if(bw){bgfx.fillStyle='#000';bgfx.fillRect(0,0,W,H);const s=Math.max(W/bw,H/bh);bgfx.drawImage(b,(W-bw*s)/2,(H-bh*s)/2,bw*s,bh*s);bgSrc=BGF}}
  let out=FB;if(useGL){try{out=GLE.render(FB,W,H,U,t,bgSrc)}catch(e){console.error(e);out=FB}}
  Object.assign(G,{x:ctx,W,H,FB:out});
  const d=list.find(([e])=>e.draw);
  ctx.save();if(d)d[0].draw(T,d[1],d[2],d[3]);else if(!useGL&&list.length)blit2D(T,out);else ctx.drawImage(out,0,0,W,H);ctx.restore();
  for(const[e,lt,L,k]of list)if(e.post){ctx.save();try{e.post(lt,L,k)}catch(err){console.error(err)}ctx.restore()}
 }
 if(mainSnapWanted){const L=mainSnapWanted;mainSnapWanted=null;const pc=document.createElement('canvas');pc.width=W;pc.height=H;pc.getContext('2d').drawImage(cv,0,0);L._plate=pc;L.plateData=pc.toDataURL('image/jpeg',.85);commit();toast('Clean frame set ho gaya')}
 drawLayers(t);drawWM();
 if(!rec)drawUI(t)}

/* ---------- drawing: layers ---------- */
const FONTS=[['Baloo 2','Baloo'],['Poppins','Poppins'],['Anton','Anton'],['Bebas Neue','Bebas'],['Pacifico','Pacifico'],['Permanent Marker','Marker'],['Inter','Inter']];
const ANIMS=[['none','None'],['fade','Fade'],['slide','Slide'],['slideL','Slide side'],['zoomin','Zoom in'],['zoomout','Zoom out'],['pop','Pop'],['bounce','Bounce'],['rotate','Rotate']];
const COLORS=['#ffffff','#000000','#facc15','#ff4468','#22d3ee','#4ade80','#fb923c','#a78bfa','#ff7ab6'];
const kEng=new Map();
function needKey(L){const a=L.adj||ADJ0;return(L.ck&&L.ck.on&&!S.before)||(L.filter&&L.filter!=='original'&&L.fint>0)||Object.keys(ADJ0).some(k=>a[k])}
function keyerFor(L){if(L._eng)return L._eng;if(kEng.size>=6)return null;const e=GLX.makeKeyer();if(e){L._eng=e;kEng.set(L.id,e)}return e}
function keyU(L){const U=newU();applyFilterU(U,L.filter,L.fint);const a=L.adj||ADJ0;U.A1=[a.bri*.8,1+a.con*.5,1+a.sat,0];U.A2=[a.warm,a.tint,a.fade,a.hi];U.A3=[0,0,0,a.sh];const k=L.ck;if(k&&k.on&&!S.before){U.CK=[1,k.sim,k.smooth,k.spill];U.CKC=h2r(k.color);U.CK2=[k.shadow,0,0,0]}return U}
function mediaDims(L){const el=L._el;if(!el||L._missing)return[0,0];if(L.kind==='video')return el.readyState>=2?[el.videoWidth,el.videoHeight]:[0,0];return[el.naturalWidth||0,el.naturalHeight||0]}
function drawMedia(L,t){const W=cv.width,H=cv.height,st=lst(L,t),[vw,vh]=mediaDims(L);const cr=L.crop||{l:0,t:0,r:0,b:0};const arS=(L.ar||1)*(1-cr.l-cr.r)/Math.max(.01,1-cr.t-cr.b);const w=L.w*W*st.scale,h=w/Math.max(.01,arS);
 L._box={cx:st.x*W,cy:st.y*H,w,h,rot:st.rot};
 if(!vw){if(L._missing){ctx.save();ctx.translate(st.x*W,st.y*H);ctx.fillStyle='rgba(60,60,60,.85)';ctx.fillRect(-w/2,-h/2,w,h);ctx.fillStyle='#ff8a9c';ctx.font=`700 ${W*.03}px Inter`;ctx.textAlign='center';ctx.fillText('Media nahi mila',0,0);ctx.restore()}return}
 let src=L._el,sx=vw*cr.l,sy=vh*cr.t,sw=vw*(1-cr.l-cr.r),sh=vh*(1-cr.t-cr.b);
 if(needKey(L)){const e=keyerFor(L);if(e){const s=Math.min(1,720/Math.max(vw,vh)),kw=Math.max(2,Math.round(vw*s)),kh=Math.max(2,Math.round(vh*s));try{src=e.render(L._el,kw,kh,keyU(L));sx*=s;sy*=s;sw*=s;sh*=s}catch(err){src=L._el}}}
 ctx.save();ctx.globalAlpha=clamp(st.opacity,0,1);ctx.translate(st.x*W,st.y*H);ctx.rotate(st.rot*Math.PI/180);
 const r=(L.radius||0)*Math.min(w,h)/2,keyed=L.ck&&L.ck.on;
 if(L.shadow>0){ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=W*.03*L.shadow;ctx.shadowOffsetY=W*.012*L.shadow;if(!keyed){rrx(ctx,-w/2,-h/2,w,h,r);ctx.fillStyle='#000';ctx.fill()}else{ctx.save();ctx.scale(L.flip?-1:1,1);ctx.drawImage(src,sx,sy,sw,sh,-w/2,-h/2,w,h);ctx.restore()}ctx.shadowColor='transparent'}
 ctx.save();if(r>0){rrx(ctx,-w/2,-h/2,w,h,r);ctx.clip()}ctx.scale(L.flip?-1:1,1);ctx.drawImage(src,sx,sy,sw,sh,-w/2,-h/2,w,h);ctx.restore();
 if(L.bw>0){ctx.lineWidth=L.bw*W*.012;ctx.strokeStyle=L.bc||'#fff';rrx(ctx,-w/2,-h/2,w,h,r);ctx.stroke()}
 ctx.restore()}
function textFont(L,fs){return`${L.italic?'italic ':''}${L.kind==='sticker'?'400':L.bold?'800':'600'} ${fs}px "${L.font||'Baloo 2'}","Noto Sans Devanagari","Noto Color Emoji",sans-serif`}
function wrapW(text,maxW){const out=[];for(const para of String(text).split('\n')){let line='';for(const w of para.split(' ')){const t=line?line+' '+w:w;if(ctx.measureText(t).width>maxW&&line){out.push(line);line=w}else line=t}out.push(line)}return out}
function drawTextL(L,t){const W=cv.width,H=cv.height,st=lst(L,t),fs=W*L.size/100;let str=L.text||'';const lt=t-L.start;
 if(L.anim&&L.anim.in==='type'&&(S.playing||rec||S.selL!==L.id||S.panel!=='L'||S.ptab==='Animation'))str=str.slice(0,Math.ceil(str.length*clamp(lt/Math.max(.4,L.dur*.5),0,1)));
 ctx.save();ctx.font=textFont(L,fs);ctx.textBaseline='middle';try{ctx.letterSpacing=((L.spacing||0)*fs*.2)+'px'}catch(e){}
 const lines=wrapW(L.text||'',W*.86),lh=fs*(L.lineH||1.15),mw=Math.max(fs*.5,...lines.map(l=>ctx.measureText(l).width)),bh=lines.length*lh;
 L._box={cx:st.x*W,cy:st.y*H,w:(mw+fs*.6)*st.scale,h:(bh+fs*.3)*st.scale,rot:st.rot};
 const shown=str.length<(L.text||'').length?wrapW(str,W*.86):lines;
 if(st.opacity<=0||!str.trim()){ctx.restore();return}
 ctx.globalAlpha=clamp(st.opacity,0,1);ctx.translate(st.x*W,st.y*H);ctx.rotate(st.rot*Math.PI/180);ctx.scale(st.scale,st.scale);
 const al=L.align||'center',ax=al==='left'?-mw/2:al==='right'?mw/2:0;ctx.textAlign=al;const top=-(lines.length-1)*lh/2;
 if(L.bg){ctx.fillStyle=hexA(L.bgColor||'#000000',L.bgOp??.6);rrx(ctx,-mw/2-fs*.3,top-lh/2-fs*.12,mw+fs*.6,bh+fs*.24,fs*.22);ctx.fill()}
 shown.forEach((l,k)=>{const y=top+k*lh;
  if(L.shadow>0){ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=fs*.25*L.shadow;ctx.shadowOffsetY=fs*.07*L.shadow}
  if(L.stroke>0){ctx.lineJoin='round';ctx.lineWidth=fs*.22*L.stroke;ctx.strokeStyle=L.strokeColor||'#000';ctx.strokeText(l,ax,y);ctx.shadowColor='transparent'}
  if(L.glow>0){ctx.shadowColor=L.color;ctx.shadowBlur=fs*.8*L.glow}
  ctx.fillStyle=L.color||'#fff';ctx.fillText(l,ax,y);ctx.shadowColor='transparent'});
 ctx.restore()}
const hexA=(h,a)=>{const[r,g,b]=h2r(h);return`rgba(${r*255|0},${g*255|0},${b*255|0},${a})`};
function regionPath(x,L,st,W,H){const w=st.w*W,h=st.h*H;x.translate(st.x*W,st.y*H);x.rotate((L.rot||0)*Math.PI/180);x.beginPath();
 if(L.shape==='ellipse')x.ellipse(0,0,Math.max(1,w/2),Math.max(1,h/2),0,0,Math.PI*2);
 else if(L.shape==='free'&&L.pts&&L.pts.length>2){L.pts.forEach((p,i)=>i?x.lineTo(p[0]*w,p[1]*h):x.moveTo(p[0]*w,p[1]*h));x.closePath()}
 else x.rect(-w/2,-h/2,w,h)}
function maskCanvas(L,st,W,H,feather){const m=scr('rgm'),mx=m.getContext('2d');mx.setTransform(1,0,0,1,0,0);mx.clearRect(0,0,W,H);const f=feather*Math.min(W,H)*.08;mx.save();if(f>.5){mx.shadowColor='#fff';mx.shadowBlur=f;mx.shadowOffsetX=W*3;mx.translate(-W*3,0)}regionPath(mx,L,st,W,H);mx.fillStyle='#fff';mx.fill();mx.restore();return m}
function drawBlur(L,t){const W=cv.width,H=cv.height,st=lst(L,t);Object.assign(G,{x:ctx,W,H});L._box={cx:st.x*W,cy:st.y*H,w:st.w*W,h:st.h*H,rot:L.rot||0};
 const snapC=snap('bls'),proc=scr('blp'),px=proc.getContext('2d'),a=clamp(st.amount,0,1);px.setTransform(1,0,0,1,0,0);
 if(L.mode==='mosaic'){const n=Math.max(3,Math.round(W/(6+a*70)));const s=small(snapC,W/n,'mos');px.imageSmoothingEnabled=false;px.drawImage(s,0,0,W,H);px.imageSmoothingEnabled=true}
 else{const k=3+a*30;const s=small(snapC,k,'gbs');const s2=small(s,1,'gbs2');px.imageSmoothingEnabled=true;px.drawImage(s2,0,0,W,H)}
 const m=maskCanvas(L,st,W,H,L.feather||0);px.globalCompositeOperation='destination-in';px.drawImage(m,0,0);px.globalCompositeOperation='source-over';
 ctx.save();ctx.globalAlpha=clamp(st.opacity,0,1);ctx.drawImage(proc,0,0);ctx.restore()}
function inpaintPushPull(img,mask,w,h){const mk=(w,h)=>({w,h,R:new Float32Array(w*h),G:new Float32Array(w*h),B:new Float32Array(w*h),W:new Float32Array(w*h)});
 const L0=mk(w,h);for(let i=0;i<w*h;i++){const k=mask[i*4+3]>40?0:1;L0.W[i]=k;L0.R[i]=img[i*4];L0.G[i]=img[i*4+1];L0.B[i]=img[i*4+2]}
 const lv=[L0];while(true){const p=lv[lv.length-1];if(p.w<=2||p.h<=2)break;const q=mk(Math.ceil(p.w/2),Math.ceil(p.h/2));
  for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++){let r=0,g=0,b=0,wt=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const sx=x*2+dx,sy=y*2+dy;if(sx>=p.w||sy>=p.h)continue;const j=sy*p.w+sx,ww=p.W[j];r+=p.R[j]*ww;g+=p.G[j]*ww;b+=p.B[j]*ww;wt+=ww}const o=y*q.w+x;if(wt>0){q.R[o]=r/wt;q.G[o]=g/wt;q.B[o]=b/wt;q.W[o]=Math.min(1,wt)}}
  lv.push(q)}
 for(let l=lv.length-2;l>=0;l--){const p=lv[l],q=lv[l+1];for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const j=y*p.w+x,wt=p.W[j];if(wt>=1)continue;const fx=Math.min(q.w-1,(x+.5)/2-.5),fy=Math.min(q.h-1,(y+.5)/2-.5),x0=Math.max(0,Math.floor(fx)),y0=Math.max(0,Math.floor(fy)),x1=Math.min(q.w-1,x0+1),y1=Math.min(q.h-1,y0+1),ax=clamp(fx-x0,0,1),ay=clamp(fy-y0,0,1);const bl=A=>(A[y0*q.w+x0]*(1-ax)+A[y0*q.w+x1]*ax)*(1-ay)+(A[y1*q.w+x0]*(1-ax)+A[y1*q.w+x1]*ax)*ay;p.R[j]=p.R[j]*wt+bl(q.R)*(1-wt);p.G[j]=p.G[j]*wt+bl(q.G)*(1-wt);p.B[j]=p.B[j]*wt+bl(q.B)*(1-wt);p.W[j]=1}}
 for(let i=0;i<w*h;i++){img[i*4]=L0.R[i];img[i*4+1]=L0.G[i];img[i*4+2]=L0.B[i];img[i*4+3]=255}return img}
function drawClean(L,t){const W=cv.width,H=cv.height,st=lst(L,t);Object.assign(G,{x:ctx,W,H});L._box={cx:st.x*W,cy:st.y*H,w:st.w*W,h:st.h*H,rot:L.rot||0};
 const proc=scr('clp'),px=proc.getContext('2d');px.setTransform(1,0,0,1,0,0);px.globalCompositeOperation='copy';
 const m=maskCanvas(L,st,W,H,L.feather??.3);
 if(L.method==='clone'){px.drawImage(cv,-(L.ox||0)*W,-(L.oy||0)*H)}
 else if(L.method==='plate'){if(!L._plate){if(L.plateData){const im=new Image();im.src=L.plateData;L._plate=im}return}px.drawImage(L._plate,0,0,W,H)}
 else if(L.method==='inpaint'){const bw=st.w*W*1.35+20,bh=st.h*H*1.35+20,x0=Math.max(0,Math.floor(st.x*W-bw/2)),y0=Math.max(0,Math.floor(st.y*H-bh/2)),w0=Math.min(W-x0,Math.ceil(bw)),h0=Math.min(H-y0,Math.ceil(bh));if(w0<4||h0<4)return;const s=Math.min(1,140/Math.max(w0,h0)),sw=Math.max(4,Math.round(w0*s)),sh=Math.max(4,Math.round(h0*s));
  const tc=scr('ipt',sw,sh),tx=tc.getContext('2d');tx.globalCompositeOperation='copy';tx.drawImage(cv,x0,y0,w0,h0,0,0,sw,sh);const mc=scr('ipm',sw,sh),mx=mc.getContext('2d');mx.clearRect(0,0,sw,sh);mx.save();mx.scale(sw/w0,sh/h0);mx.translate(-x0,-y0);regionPath(mx,L,st,W,H);mx.fillStyle='#fff';mx.fill();mx.restore();
  let id;try{id=tx.getImageData(0,0,sw,sh)}catch(e){return}const md=mx.getImageData(0,0,sw,sh).data;inpaintPushPull(id.data,md,sw,sh);tx.putImageData(id,0,0);px.clearRect(0,0,W,H);px.globalCompositeOperation='source-over';px.imageSmoothingEnabled=true;px.drawImage(tc,0,0,sw,sh,x0,y0,w0,h0)}
 else{const s=small(cv,24,'clm');px.imageSmoothingEnabled=true;px.drawImage(s,0,0,W,H)}
 px.globalCompositeOperation='destination-in';px.drawImage(m,0,0);px.globalCompositeOperation='source-over';
 ctx.save();ctx.globalAlpha=clamp(L.opacity??1,0,1);ctx.drawImage(proc,0,0);ctx.restore()}
function drawLayers(t){for(const L of S.layers){if(!VIS[L.kind]){continue}if(L.hidden||t<L.start||t>=L.start+L.dur){L._box=null;continue}try{if(L.kind==='video'||L.kind==='image')drawMedia(L,t);else if(L.kind==='text'||L.kind==='sticker')drawTextL(L,t);else if(L.kind==='blur')drawBlur(L,t);else if(L.kind==='clean')drawClean(L,t)}catch(e){console.error('layer',L.kind,e)}}}
function drawWM(){if(!S.wm||!S.wmText.trim())return;const W=cv.width,H=cv.height,fs=Math.min(W,H)*.042;ctx.save();ctx.font=`700 ${fs}px Inter,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=.35;ctx.shadowColor='#22d3ee';ctx.shadowBlur=fs*.6;ctx.fillStyle='#e6fdff';ctx.fillText(S.wmText,W/2,H*.78);ctx.restore()}

/* ---------- editing overlay (not exported) ---------- */
let guide={x:0,y:0},drawPts=null;
const HS=()=>{const r=cv.getBoundingClientRect();return 30*(r.width?cv.width/r.width:1)};
function boxCorners(b){const c=Math.cos(b.rot*Math.PI/180),s=Math.sin(b.rot*Math.PI/180),pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,d])=>{const x=a*b.w/2,y=d*b.h/2;return[b.cx+x*c-y*s,b.cy+x*s+y*c]});return pts}
function handles(L){const b0=L._box;if(!b0)return[];const m=HS()*2.4,b={...b0,w:Math.max(b0.w,m),h:Math.max(b0.h,m)},p=boxCorners(b),res=[{k:'del',p:p[0]},{k:'dup',p:p[1]},{k:'scale',p:p[2]}];if(L.kind==='blur'||L.kind==='clean')res.push({k:'rot',p:p[3]});return L.locked?[]:res}
function drawUI(t){const W=cv.width,H=cv.height;
 if(S.safe){ctx.save();ctx.fillStyle='rgba(255,60,90,.16)';ctx.fillRect(0,0,W,H*.1);ctx.fillRect(0,H*.8,W,H*.2);ctx.fillRect(W*.84,H*.45,W*.16,H*.35);ctx.strokeStyle='rgba(255,255,255,.5)';ctx.setLineDash([W*.012,W*.01]);ctx.lineWidth=W*.003;ctx.strokeRect(W*.04,H*.1,W*.8,H*.7);ctx.restore()}
 if(guide.x||guide.y){ctx.save();ctx.strokeStyle='#ff3df0';ctx.lineWidth=Math.max(1,W*.003);ctx.beginPath();if(guide.x){ctx.moveTo(W/2,0);ctx.lineTo(W/2,H)}if(guide.y){ctx.moveTo(0,H/2);ctx.lineTo(W,H/2)}ctx.stroke();ctx.restore()}
 const L=selLayer();if(L&&VIS[L.kind]&&L._box){const b=L._box,p=boxCorners(b);ctx.save();ctx.strokeStyle=L.locked?'rgba(255,200,0,.9)':'#fff';ctx.lineWidth=Math.max(1.5,W*.004);ctx.setLineDash([W*.014,W*.008]);ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  const r=HS()/2;for(const h of handles(L)){ctx.beginPath();ctx.arc(h.p[0],h.p[1],r,0,7);ctx.fillStyle=h.k==='del'?'#ff4468':'#fff';ctx.fill();ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=h.k==='del'?'#fff':'#111';ctx.font=`700 ${r*1.3}px Inter,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(h.k==='del'?'✕':h.k==='dup'?'+':h.k==='rot'?'↻':'⤡',h.p[0],h.p[1]+1)}ctx.restore()}
 if(drawPts&&drawPts.length>1){ctx.save();ctx.strokeStyle='#22d3ee';ctx.lineWidth=W*.006;ctx.beginPath();drawPts.forEach((q,i)=>i?ctx.lineTo(q[0]*W,q[1]*H):ctx.moveTo(q[0]*W,q[1]*H));ctx.stroke();ctx.restore()}
 const c=S.clips[locate(t).i];
 if(c&&S.panel==='glow'&&c.glow.on&&(c.glow.mode==='manual'||!maskOK)){ctx.save();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.setLineDash([W*.02,W*.015]);ctx.lineWidth=W*.004;ctx.beginPath();ctx.ellipse(c.glow.cx*W,c.glow.cy*H,c.glow.r*W,c.glow.r*W*1.3,0,0,7);ctx.stroke();ctx.restore()}
 if(S.before){ctx.save();ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(W*.03,H*.02,W*.3,H*.045);ctx.fillStyle='#fff';ctx.font=`700 ${W*.04}px Inter`;ctx.textBaseline='middle';ctx.fillText('BEFORE',W*.06,H*.043);ctx.restore()}}
function hitLayer(px,py){const t=S.t;for(let i=S.layers.length-1;i>=0;i--){const L=S.layers[i];if(!VIS[L.kind]||L.hidden||!L._box||t<L.start||t>=L.start+L.dur)continue;const b=L._box,c=Math.cos(-b.rot*Math.PI/180),s=Math.sin(-b.rot*Math.PI/180),dx=px-b.cx,dy=py-b.cy,lx=dx*c-dy*s,ly=dx*s+dy*c,pad=cv.width*.02;if(Math.abs(lx)<=b.w/2+pad&&Math.abs(ly)<=b.h/2+pad)return L}return null}
function handleAt(px,py){const L=selLayer();if(!L||!VIS[L.kind])return null;const r=HS()*.8;let best=null,bd=1e9;for(const h of handles(L)){const d=Math.hypot(px-h.p[0],py-h.p[1]);if(d<=r&&d<bd){bd=d;best=h.k}}return best}

function setSize(short){short=short||(S.prevQ==='fast'?480:720);const ar=S.aspect==='custom'?S.custom:S.aspect.split(':').map(Number);let w,h;if(ar[0]<=ar[1]){w=short;h=Math.round(short*ar[1]/ar[0])}else{h=short;w=Math.round(short*ar[0]/ar[1])}w+=w%2;h+=h%2;if(cv.width!==w||cv.height!==h)[cv.width,cv.height]=[w,h];for(const k of[FB,BGF])if(k.width!==w||k.height!==h){k.width=w;k.height=h}}

/* ===================== MULTI-TRACK TIMELINE ===================== */
let PPS=60;const tl=$('#tl'),tlin=$('#tlin');
const ROWH=30,MAINH=56,RULH=20,HDW=44;
const KCOL={video:'#2f80ed',image:'#7c5cff',sticker:'#e0559a',text:'#f0a33a',blur:'#1ba6bd',clean:'#12a594',audio:'#2fae6a',voice:'#e0653a',fx:'#6d70d8'};
const KICO={video:'▶',image:'▣',sticker:'☺',text:'T',blur:'◌',clean:'✧',audio:'♪',voice:'🎙',fx:'★'};
let progUntil=0;
let tlTouch=false,tlUserUntil=0,progVal=-9;
function setScroll(){const v=Math.round(S.t*PPS);if(Math.abs(tl.scrollLeft-v)>1){progUntil=performance.now()+150;tl.scrollLeft=v;progVal=tl.scrollLeft}}
['pointerdown','touchstart','wheel'].forEach(ev=>tl.addEventListener(ev,()=>{if(ev!=='wheel')tlTouch=true;tlUserUntil=performance.now()+700},{passive:true}));
['pointerup','pointercancel','touchend','touchcancel'].forEach(ev=>addEventListener(ev,()=>{if(tlTouch){tlTouch=false;tlUserUntil=performance.now()+700}},{passive:true}));
/* only a scroll the user makes (finger, mouse wheel, fling) moves the playhead; the app's own auto-scroll never pauses playback or export */
tl.addEventListener('scroll',()=>{if(tlDrag||rec)return;const now=performance.now(),user=tlTouch||now<tlUserUntil;if(!user)return;if(!tlTouch&&Math.abs(tl.scrollLeft-progVal)<=1)return;tlUserUntil=Math.max(tlUserUntil,now+250);if(endTime()<=0)return;if(S.playing)pause();seekTo(tl.scrollLeft/PPS)},{passive:true});
function updTime(){$('#tNow').textContent=fmt(S.t);$('#tTot').textContent=fmt(endTime())}
function half(){return(tl.clientWidth||360)/2}
function renderTimeline(){
 const T=endTime(),h=half(),wTot=Math.max(T*PPS+h*2,tl.clientWidth+2);
 let r='';const step=PPS<25?10:PPS<45?4:PPS<100?2:1;for(let t=0;t<=T+.01;t+=step/2){const major=Math.round(t/step*2)%2===0;r+=`<span class="rk" style="left:${h+t*PPS}px">${major?fmtR(t):'·'}</span>`}
 let rows=`<div id="ruler" style="width:${wTot}px">${r}</div>`;
 rows+=`<div class="row mainrow" style="width:${wTot}px;height:${MAINH}px"><div class="hd"><button class="add" id="addBtn" aria-label="Video ya photo add karo">${ico('plus')}</button></div>`+S.clips.map((c,i)=>{const L=len(c);const bg=c.strip?`background-image:url(${c.strip});background-size:100% 100%`:c.thumb?`background-image:url(${c.thumb})`:'';return`<div class="cb ${i===S.sel?'on':''}" data-i="${i}" style="left:${h+offsetOf(i)*PPS}px;width:${Math.max(4,L*PPS-2)}px;${bg}"><span>${L.toFixed(1)}s</span>${c.speed!==1?`<i>${c.speed}x</i>`:''}${c.ck&&c.ck.on?'<i style="left:3px;right:auto;background:#16a34a">CK</i>':''}${i===S.sel?'<b class="hl" data-h="cl"></b><b class="hr" data-h="cr"></b>':''}</div>`}).join('')+`</div>`;
 rows+=S.layers.map(L=>{const on=L.id===S.selL,col=KCOL[L.kind];let kd='';if(on)kd=kfTimes(L).map(t=>`<em class="kd" data-kt="${t}" style="left:${t*PPS-6}px"></em>`).join('');
  const bgs=L._wave?`background-image:url(${L._wave}),linear-gradient(${col},${col});background-size:100% 100%`:`background:${col}`;
  return`<div class="row ${L.hidden?'hid':''}" data-l="${L.id}" style="width:${wTot}px;height:${ROWH}px"><div class="hd" data-hd="${L.id}" title="${esc(L.name)}"><span style="color:${col}">${KICO[L.kind]}</span>${L.locked?'<small>🔒</small>':''}</div><div class="lb ${on?'on':''} ${L.locked?'lk':''}" data-lb="${L.id}" style="left:${h+L.start*PPS}px;width:${Math.max(10,L.dur*PPS-1)}px;${bgs}"><span>${esc(L.name)}${L.kind==='text'?': '+esc((L.text||'').slice(0,16)):L.kind==='sticker'?' '+esc(L.text):L.kind==='fx'&&FXM[L.fx]?': '+esc(FXM[L.fx].n):''}</span>${kd}${on&&!L.locked?'<b class="hl" data-h="l"></b><b class="hr" data-h="r"></b>':''}</div></div>`}).join('');
 tlin.innerHTML=rows;tlin.style.width=wTot+'px';
 $('#addBtn').onclick=e=>{e.stopPropagation();$('#fileV').click()};
 setScroll();updTime()}
addEventListener('resize',()=>renderTimeline());
function zoomTL(f){PPS=clamp(PPS*f,15,320);renderTimeline();setScroll()}
$('#zIn').onclick=()=>zoomTL(1.4);$('#zOut').onclick=()=>zoomTL(1/1.4);
tl.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoomTL(e.deltaY<0?1.15:1/1.15)}},{passive:false});
function snapT(t,ex){const th=8/PPS,cands=[S.t,0,total()];let o=0;for(const c of S.clips){o+=len(c);cands.push(o)}for(const L of S.layers){if(L===ex)continue;cands.push(L.start,L.start+L.dur)}let best=t,bd=th;for(const c of cands){const d=Math.abs(c-t);if(d<bd){bd=d;best=c}}return best}
/* pointer interactions */
let tlDrag=null;
tlin.addEventListener('click',e=>{if(tlDrag&&tlDrag.moved)return;const cb=e.target.closest('.cb'),lb=e.target.closest('.lb'),hd=e.target.closest('.hd[data-hd]');
 if(hd){openLayerMenu(+hd.dataset.hd);return}
 if(cb&&!e.target.closest('b')){const i=+cb.dataset.i;S.selL=null;S.sel=S.sel===i?-1:i;closePanel(true);refresh();return}
 if(lb&&!e.target.closest('b')&&!e.target.closest('em')){const L=S.layers.find(x=>x.id===+lb.dataset.lb);if(!L)return;if(S.selL===L.id&&!S.panel){openLayerPanel(L);return}selectLayer(L,true)}});
tlin.addEventListener('pointerdown',e=>{const hEl=e.target.closest('b[data-h]'),kd=e.target.closest('em.kd'),lb=e.target.closest('.lb.on'),hd=e.target.closest('.hd[data-hd]');
 let d=null;
 if(hEl){const k=hEl.dataset.h;if(k==='cl'||k==='cr'){const c=selClip();if(c)d={type:k,c,o:{tin:c.tin,tout:c.tout}}}else{const L=selLayer();if(L&&!L.locked)d={type:k,L,o:{start:L.start,dur:L.dur,tin:L.tin||0,kf:deep(L.kf)}}}}
 else if(kd){const L=selLayer();if(L&&!L.locked)d={type:'kf',L,from:+kd.dataset.kt}}
 else if(lb){const L=selLayer();if(L&&!L.locked&&lb.dataset.lb==L.id)d={type:'move',L,o:{start:L.start}}}
 else if(hd){const L=S.layers.find(x=>x.id===+hd.dataset.hd);if(L)d={type:'reorder',L,idx:S.layers.indexOf(L)}}
 if(!d)return;d.x0=e.clientX;d.y0=e.clientY;d.moved=false;d.pid=e.pointerId;tlDrag=d;try{e.target.setPointerCapture(e.pointerId)}catch(_){}
 if(d.type!=='reorder')e.preventDefault()});
tlin.addEventListener('pointermove',e=>{const d=tlDrag;if(!d)return;const dx=e.clientX-d.x0,dy=e.clientY-d.y0;if(!d.moved&&Math.hypot(dx,dy)<6)return;d.moved=true;const dt=dx/PPS;
 if(d.type==='move'){d.L.start=Math.max(0,snapT(d.o.start+dt,d.L));if(Math.abs(d.L.start+d.L.dur-snapT(d.L.start+d.L.dur,d.L))<8/PPS)d.L.start=Math.max(0,snapT(d.L.start+d.L.dur,d.L)-d.L.dur)}
 else if(d.type==='l'){const end=d.o.start+d.o.dur;let ns=clamp(snapT(d.o.start+dt,d.L),0,end-.2);const sp=d.L.speed||1;if(d.L.tin!=null&&d.L.srcDur)ns=Math.max(ns,d.o.start-d.o.tin/sp);const delta=ns-d.o.start;d.L.start=ns;d.L.dur=end-ns;if(d.L.tin!=null)d.L.tin=Math.max(0,d.o.tin+delta*sp);d.L.kf=deep(d.o.kf);for(const p in d.L.kf)d.L.kf[p].forEach(k=>k.t-=delta)}
 else if(d.type==='r'){let ne=Math.max(d.o.start+.2,snapT(d.o.start+d.o.dur+dt,d.L));const sp=d.L.speed||1;if(d.L.srcDur&&(d.L.kind==='video'||d.L.kind==='audio'||d.L.kind==='voice'))ne=Math.min(ne,d.o.start+(d.L.srcDur-(d.L.tin||0))/sp);d.L.dur=ne-d.o.start}
 else if(d.type==='kf'){const L=d.L,to=clamp(S.t-L.start+dt,0,L.dur);const nt=clamp(d.from+dt,0,L.dur);moveKF(L,d.cur??d.from,nt);d.cur=nt}
 else if(d.type==='cl'){const c=d.c;c.tin=clamp(d.o.tin+dt*c.speed,0,c.tout-.2)}
 else if(d.type==='cr'){const c=d.c;c.tout=clamp(d.o.tout+dt*c.speed,c.tin+.2,c.type==='video'&&c.dur?c.dur:60)}
 else if(d.type==='reorder'){const n=clamp(d.idx+Math.round(dy/ROWH),0,S.layers.length-1);const row=tlin.querySelector(`.row[data-l="${d.L.id}"]`);if(row){row.style.transform=`translateY(${dy}px)`;row.style.zIndex=5;row.style.opacity=.85}d.to=n;return}
 renderTimeline()});
function endTlDrag(){const d=tlDrag;if(!d)return;setTimeout(()=>{tlDrag=null},0);if(!d.moved)return;
 if(d.type==='reorder'&&d.to!=null&&d.to!==d.idx){S.layers.splice(d.idx,1);S.layers.splice(d.to,0,d.L);toast('Layer ka kram badla (neeche wali layer upar dikhti hai)')}
 if(d.type==='cl'||d.type==='cr')grabThumb(d.c);
 commit();refresh()}
tlin.addEventListener('pointerup',endTlDrag);tlin.addEventListener('pointercancel',endTlDrag);
function selectLayer(L,open){S.selL=L?L.id:null;S.sel=-1;if(L&&open)openLayerPanel(L);else refresh()}
function openLayerMenu(id){const L=S.layers.find(x=>x.id===id);if(!L)return;const i=S.layers.indexOf(L);
 modal(`<h3>${KICO[L.kind]} Layer</h3><div class="lbl">Naam</div><input class="tin" id="lmName" value="${esc(L.name)}"><div class="row"><button class="btn pr" id="lmEdit">Edit</button><button class="btn" id="lmHide">${L.hidden?'Show':'Hide'}</button><button class="btn" id="lmLock">${L.locked?'Unlock':'Lock'}</button><button class="btn" id="lmDup">Duplicate</button><button class="btn" id="lmUp" ${i===0?'disabled':''}>▲ Upar</button><button class="btn" id="lmDn" ${i===S.layers.length-1?'disabled':''}>▼ Neeche</button><button class="btn dg" id="lmDel">Delete</button></div><p class="hint">Neeche wali layer preview mein upar dikhti hai. Track ke icon ko upar-neeche kheench kar bhi kram badal sakte ho.</p><div class="row"><button class="btn" id="lmX">Band karo</button></div>`,()=>{
  const nm=$('#lmName');nm.onchange=()=>{L.name=nm.value.trim()||L.name;commit();refresh()};
  $('#lmEdit').onclick=()=>{closeModal();selectLayer(L,true)};$('#lmHide').onclick=()=>{L.hidden=L.hidden?0:1;closeModal();commit();refresh()};$('#lmLock').onclick=()=>{L.locked=L.locked?0:1;closeModal();commit();refresh()};
  $('#lmDup').onclick=()=>{closeModal();const n=dupLayer(L);S.layers.splice(S.layers.indexOf(L)+1,0,n);S.selL=n.id;commit();refresh()};
  $('#lmUp').onclick=()=>{S.layers.splice(i,1);S.layers.splice(i-1,0,L);closeModal();commit();refresh()};$('#lmDn').onclick=()=>{S.layers.splice(i,1);S.layers.splice(i+1,0,L);closeModal();commit();refresh()};
  $('#lmDel').onclick=()=>{closeModal();delLayer(L)};$('#lmX').onclick=closeModal})}

/* ===================== UI: icons, toolbars, panels ===================== */
const IP={
 canvas:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',music:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
 sticker:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>',text:'<path d="M5 5h14M12 5v15"/>',
 effect:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',filter:'<circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/>',
 glow:'<circle cx="11" cy="13" r="7"/><path d="M8.5 15s1 1.3 2.5 1.3 2.5-1.3 2.5-1.3M9 11h.01M13 11h.01M19 2v4M17 4h4"/>',hd:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 9v6M7 12h3.5M10.5 9v6M14 9v6h1.5a3 3 0 0 0 0-6z"/>',
 bg:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',wm:'<circle cx="12" cy="12" r="4"/><path d="M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',trim:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
 split:'<path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/>',delete:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
 audio:'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',speed:'<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4.5-4.5"/>',
 duplicate:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',rotate:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
 flip:'<path d="M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z"/>',freeze:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/>',
 capture:'<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13.5" r="3.5"/>',timing:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
 undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
 play:'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',pause:'<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor"/>',
 fs:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',fsx:'<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
 left:'<path d="M19 12H5M11 6l-6 6 6 6"/>',right:'<path d="M5 12h14M13 6l6 6-6 6"/>',help:'<circle cx="11" cy="11" r="7"/><path d="M9 9a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2M11 14.5h.01M16 16l4.5 4.5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',none:'<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>',
 pip:'<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="12" y="12" width="7" height="6" rx="1" fill="currentColor"/>',blur:'<circle cx="12" cy="12" r="8" stroke-dasharray="2 2.5"/><circle cx="12" cy="12" r="3"/>',
 clean:'<path d="M14 4l6 6-9 9H5v-6z"/><path d="M11 7l6 6M3 21h18"/>',chroma:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 17l4-5 3 3 2-2 3 4" /><circle cx="8" cy="9" r="1.5"/>',
 voice:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',reverse:'<path d="M20 12H6M10 7l-5 5 5 5"/><path d="M20 6v12"/>',
 crop:'<path d="M6 2v16h16M2 6h16v16"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',kf:'<path d="M12 3l7 9-7 9-7-9z"/>',
 copyp:'<rect x="8" y="3" width="12" height="14" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/>',pastep:'<path d="M9 4h6v3H9z"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
 hide:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 folder:'<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 up:'<path d="M12 19V5M6 11l6-6 6 6"/>',down:'<path d="M12 5v14M6 13l6 6 6-6"/>',center:'<circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
 rotl:'<path d="M4 11a8 8 0 1 1 2.3 5.7"/><path d="M4 4v7h7"/>',minus:'<path d="M5 12h14"/>',
 move:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
 fprev:'<path d="M6 5v14"/><path d="M19 6l-9 6 9 6z" fill="currentColor"/>',fnext:'<path d="M18 5v14"/><path d="M5 6l9 6-9 6z" fill="currentColor"/>'};
const ico=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IP[n]||''}</svg>`;
[['newBtn','folder'],['helpBtn','help'],['undoBtn','undo'],['redoBtn','redo'],['fsBtn','fs'],['fsx','fsx'],['tPrevF','fprev'],['tNextF','fnext']].forEach(([id,n])=>{const el=$('#'+id);if(el)el.innerHTML=ico(n)});
$('#undoBtn').onclick=undo;$('#redoBtn').onclick=redo;
function updPlay(){const b=$('#playBtn');b.innerHTML=ico(S.playing?'pause':'play');b.setAttribute('aria-label',S.playing?'Pause':'Play')}

/* ---------- toolbars ---------- */
const TB={main:[['canvas','Canvas'],['music','Music'],['voice','Voice'],['sticker','Sticker'],['text','Text'],['pip','PiP'],['effect','Effect'],['filter','Filter'],['blur','Blur'],['clean','Cleanup'],['chroma','Chroma'],['glow','Face Glow'],['hd','HD Clear'],['bg','Background'],['wm','Watermark']],
 clip:[['back',''],['filter','Filter'],['effect','Effect'],['|'],['move','Position'],['trim','Precut'],['split','Split'],['delete','Delete'],['audio','Audio'],['speed','Speed'],['reverse','Reverse'],['chroma','Chroma'],['crop','Crop'],['bg','Background'],['duplicate','Duplicate'],['rotate','Rotate'],['flip','Flip'],['freeze','Freeze'],['capture','Capture'],['glow','Face Glow'],['hd','HD Clear'],['left','Peeche'],['right','Aage']],
 layer:[['back',''],['edit','Edit'],['move','Position'],['kf','Keyframe'],['split','Split'],['duplicate','Duplicate'],['delete','Delete'],['copyp','Copy style'],['pastep','Paste style'],['hide','Hide'],['lock','Lock']],
 fx:[['back',''],['effect','Change'],['timing','Timing'],['duplicate','Copy'],['delete','Delete'],['hide','Hide']]};
function renderTools(){const L=selLayer(),mode=L?(L.kind==='fx'?'fx':'layer'):S.sel>=0?'clip':'main',c=selClip();
 $('#tools').innerHTML=TB[mode].filter(([k])=>!(k==='move'&&L&&!VIS[L.kind])).map(([k,n])=>{if(k==='|')return'<span class="vsep"></span>';let nm=n;if(k==='trim'&&c&&c.type==='image')nm='Duration';if(k==='hide'&&L&&L.hidden)nm='Show';if(k==='lock'&&L&&L.locked)nm='Unlock';if(k==='kf'&&L&&kfAt(L,S.t-L.start)!=null)nm='◆ Hatao';return`<button class="tool ${k==='back'?'bk':''}" data-k="${k}" aria-label="${k==='back'?'Wapas':nm}">${ico(k==='trim'&&c&&c.type==='image'?'timing':k)}${k==='back'?'':`<span>${nm}</span>`}</button>`}).join('');
 $('#tools').querySelectorAll('.tool').forEach(b=>b.onclick=()=>toolAct(b.dataset.k,mode))}
let PROPCLIP=null;
const STYLEP={text:['font','size','bold','italic','color','stroke','strokeColor','shadow','glow','bg','bgColor','bgOp','align','spacing','lineH','anim','opacity'],sticker:['size','anim','opacity'],video:['filter','fint','adj','ck','bw','bc','shadow','radius','opacity','anim'],image:['filter','fint','adj','ck','bw','bc','shadow','radius','opacity','anim'],blur:['shape','mode','amount','feather','opacity'],clean:['method','feather'],audio:['vol','fadeIn','fadeOut','dn'],voice:['vol','fadeIn','fadeOut','dn']};
const grp=k=>k==='image'?'video':k==='voice'?'audio':k;
function copyProps(L){PROPCLIP={g:grp(L.kind),d:Object.fromEntries((STYLEP[L.kind]||[]).map(p=>[p,deep(L[p])]))};toast('Style copy hui')}
function pasteProps(L){if(!PROPCLIP)return toast('Pehle kisi layer ki style copy karo');if(PROPCLIP.g!==grp(L.kind))return toast('Ye style is tarah ki layer par nahi lagti');Object.assign(L,deep(PROPCLIP.d));applyDn(L);commit();refresh();toast('Style paste hui')}
function toolAct(k,mode){
 if(k==='back'){S.sel=-1;S.selL=null;closePanel(true);refresh();return}
 const L=selLayer(),c=selClip();
 if(mode==='layer'||mode==='fx'){switch(k){case'edit':return openLayerPanel(L);case'move':return openLayerPanel(L,'Position');case'kf':return toggleKF(L);case'split':return splitLayer(L);case'duplicate':{const n=dupLayer(L);S.layers.splice(S.layers.indexOf(L)+1,0,n);S.selL=n.id;commit();refresh();return}case'delete':return delLayer(L);case'copyp':return copyProps(L);case'pastep':return pasteProps(L);case'hide':L.hidden=L.hidden?0:1;commit();refresh();return;case'lock':L.locked=L.locked?0:1;commit();refresh();return;case'effect':return openPanel('effect');case'timing':return openPanel('timing')}}
 switch(k){
  case'split':return splitAt();case'delete':return removeClip(S.sel);
  case'duplicate':if(c){S.clips.splice(S.sel+1,0,copyClip(c,{}));S.sel++;refresh();commit();toast('Copy ho gaya')}return;
  case'rotate':if(c){c.rot=((c.rot||0)+90)%360;refresh();commit()}return;
  case'flip':if(c){c.flip=c.flip?0:1;commit()}return;
  case'freeze':return freeze();case'capture':return capture();case'reverse':return reverseDialog(c);
  case'move':return c?openPanel('move'):toast('Pehle clip chuno');case'left':return moveClip(-1);case'right':return moveClip(1);
  case'pip':return $('#fileP').click();
  case'music':return $('#fileA').click();
  case'text':{if(!endTime())return toast('Pehle video add karo');const T=baseLayer('text',{text:'Apna text likho',font:'Baloo 2',size:8,bold:1,italic:0,color:'#ffffff',stroke:.7,strokeColor:'#000000',shadow:0,glow:0,bg:0,bgColor:'#000000',bgOp:.6,align:'center',spacing:0,lineH:1.15,y:.3});T.anim={in:'pop',inD:.45,out:'fade',outD:.3};addLayer(T);openLayerPanel(T,'Text');setTimeout(()=>{const ta=$('#tTxt');if(ta){ta.focus();ta.select()}},50);return}
  case'blur':{if(!endTime())return toast('Pehle video add karo');const B=baseLayer('blur',{shape:'rect',mode:'gauss',x:.5,y:.4,w:.4,h:.18,amount:.6,feather:.3,rot:0});addLayer(B);openLayerPanel(B,'Blur');return}
  case'clean':{if(!endTime())return toast('Pehle video add karo');const C=baseLayer('clean',{shape:'ellipse',method:'inpaint',x:.5,y:.4,w:.22,h:.08,feather:.35,ox:.15,oy:0,rot:0});addLayer(C);openLayerPanel(C,'Method');return}
  case'chroma':{if(!S.clips.length)return toast('Pehle video add karo');if(S.sel<0){S.sel=locate(S.t).i;S.selL=null}return openPanel('chroma')}
 }
 if(!S.clips.length&&!['canvas','wm','sticker','voice'].includes(k))return toast('Pehle video ya photo add karo');
 openPanel(k)}

/* ---------- panel framework with scroll memory ---------- */
let fxCat='Hits',fxQ='',fCat='Sab',fThumbKey='',fThumbs={},fxThumbs={},fxQueue=[],fxBusy=false;const SCM={};
function scKey(){const n=S.panel;return n+'|'+(n==='effect'?(fxQ?'q:'+fxQ:fxCat):n==='filter'?(S.ptab||'Filter')+'|'+fCat:n==='L'?(selLayer()||{}).kind+'|'+S.ptab:S.ptab||'')}
function saveScroll(){const p=$('#panel');if(!p||!p.dataset.k||p.hidden)return;const st=p.querySelector('.strip'),pb=p.querySelector('.pb'),pl=p.querySelector('.pills'),fc=p.querySelector('#fCats');SCM[p.dataset.k]={s:st?st.scrollLeft:0,b:pb?pb.scrollTop:0,l:pl?pl.scrollLeft:0,c:fc?fc.scrollLeft:0}}
function restoreScroll(){const p=$('#panel'),m=SCM[p.dataset.k];if(!m)return;const st=p.querySelector('.strip'),pb=p.querySelector('.pb'),pl=p.querySelector('.pills'),fc=p.querySelector('#fCats');if(st)st.scrollLeft=m.s;if(pb)pb.scrollTop=m.b;if(pl)pl.scrollLeft=m.l;if(fc)fc.scrollLeft=m.c}
function openPanel(name,tab){saveScroll();S.panel=name;S.ptab=tab||null;$('#tools').hidden=true;$('#panel').hidden=false;$('#panel').dataset.k='';renderPanel();if(name==='glow'){const T=targets();if(T[0]&&!T[0].glow.on){T.forEach(x=>x.glow.on=1);commit();renderPanel()}}}
function openLayerPanel(L,tab){if(!L)return;S.selL=L.id;S.sel=-1;if(L.kind==='fx'){openPanel('effect');refresh();return}const tabs=LTABS[L.kind];if(!tab&&S.panel==='L'&&S.ptab==='Position')tab='Position';openPanel('L',tab&&tabs.includes(tab)?tab:tabs[0]);renderTools();renderTimeline();scrollRowIntoView(L)}
function scrollRowIntoView(L){const row=tlin.querySelector(`.row[data-l="${L.id}"]`);if(!row)return;const top=row.offsetTop,bt=top+row.offsetHeight;if(top<tl.scrollTop+RULH)tl.scrollTop=top-RULH;else if(bt>tl.scrollTop+tl.clientHeight)tl.scrollTop=bt-tl.clientHeight}
function closePanel(silent){if(!S.panel)return;npStop();saveScroll();S.panel=null;S.before=false;chromaPick=false;drawMode=false;$('#panel').hidden=true;$('#tools').hidden=false;if(!silent){commit();refresh()}}
function head(pills,cur,extra=''){return`<div class="phd"><div class="pills">${extra}${pills.map(p=>`<button class="pill ${p===cur?'on':''}" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div><button class="ok" id="pOk" aria-label="Done">${ico('ok')}</button></div>`}
function sl(id,label,min,max,step,val,show){return`<div class="lbl">${label}<small id="${id}V">${show}</small></div><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">`}
function bindSl(id,fn,fmtf){const el=$('#'+id);if(!el)return;el.oninput=()=>{const v=+el.value;fn(v);if(fmtf)$('#'+id+'V').textContent=fmtf(v);if(!S.playing)render(S.t)};el.onchange=()=>{commit();renderTimeline()}}
const chip=(attr,val,label,on)=>`<button class="chip ${on?'on':''}" data-${attr}="${esc(val)}">${label}</button>`;
const pct=v=>Math.round(v*100)+'%';
const LTABS={text:['Text','Style','Position','Animation','Timing'],sticker:['Sticker','Position','Animation','Timing'],video:['Position','Crop','Style','Filter','Chroma','Audio','Animation','Timing'],image:['Position','Crop','Style','Filter','Chroma','Animation','Timing'],blur:['Blur','Position','Timing'],clean:['Method','Position','Timing'],audio:['Audio','Timing'],voice:['Audio','Timing']};
const EMOJI=['🔥','💯','😂','😎','❤️','👍','👏','🎉','⭐','✨','⚡','📚','✅','❌','🎯','🏆','💪','🙏','😱','🤯','👀','👉','👈','⬆️','⬇️','➡️','💡','📝','🧠','⏰','🚀','💥','😍','🥳','😢','🤔','👑','💰','📢','🎓'];
function chromaHTML(k,forClip){return`<div class="row" style="margin-top:4px"><button class="btn ${k.on?'dg':'pr'}" id="ckOn">${k.on?'Chroma band karo':'Chroma Key lagao'}</button><button class="btn ${chromaPick?'pr':''}" id="ckPick">${chromaPick?'Ab preview par tap karo…':'🎯 Rang chuno (tap)'}</button><button class="btn ${S.before?'pr':''}" id="ckBefore">${S.before?'After dikhao':'Before dekho'}</button></div>
 <div class="chips" style="margin-top:8px">${chip('ckc','#00ff00','<span class="dot" style="background:#00c853"></span>Green',k.color==='#00ff00')}${chip('ckc','#0047ff','<span class="dot" style="background:#0047ff"></span>Blue',k.color==='#0047ff')}<label class="chip">Custom <input type="color" id="ckCol" value="${k.color}"></label></div>
 ${sl('ckSim','Similarity',0,.5,.005,k.sim,pct(k.sim/.5))}${sl('ckSm','Smoothness (edge feather)',0,.3,.005,k.smooth,pct(k.smooth/.3))}${sl('ckSp','Spill reduction',0,1,.01,k.spill,pct(k.spill))}${sl('ckSh','Shadow preserve',0,1,.01,k.shadow,pct(k.shadow))}
 ${forClip?`<div class="lbl">Naya background</div><div class="chips">${chip('ckbg','black','Black',k.bg==='black')}${chip('ckbg','color','Color',k.bg==='color')}${chip('ckbg','media','Image / Video file',k.bg==='media')}</div>${k.bg==='color'?`<div class="row"><input type="color" id="ckBgC" value="${k.bgColor||'#000000'}"></div>`:''}${k.bg==='media'?`<div class="row"><button class="btn" id="ckBgF">${k.bgMid?'Background badlo':'Background file chuno'}</button></div>`:''}`:'<p class="hint">Is layer ke peeche jo bhi hai (main video ya doosri layer) wahi background banega.</p>'}
 <p class="hint">Live preview phone ki speed par depend karta hai. Pehle "Rang chuno" se green/blue par tap karo, phir Similarity badhao jab tak background na hat jaye.</p>`}
function renderPanel(){const p=$('#panel'),n=S.panel;if(!n)return;saveScroll();const c=selClip(),T=targets(),L=selLayer();let h='';
 const scope=S.sel>=0?`Clip ${S.sel+1}`:'Sab clips';
 switch(n){
 case'effect':{const seg=L&&L.kind==='fx'?L:null;h=head(FXCATS,fxQ?null:fxCat,`<input class="srch" id="fxQ" type="search" placeholder="Search" value="${esc(fxQ)}" aria-label="Effect search">`)+`<div class="pb"><div class="strip" id="fxStrip"></div>${seg?sl('fxK','Strength',.2,2,.1,seg.k,seg.k.toFixed(1)+'x'):''}<p class="hint">${FX.length} effects • Tap karo: playhead se effect ki nayi layer banegi. Effect main video par lagta hai.</p></div>`;break}
 case'filter':{const tab=S.ptab||'Filter';h=head(['Filter','Adjust'],tab);
  if(tab==='Filter')h+=`<div class="pb"><div class="chips" id="fCats">${FCATS.map(k=>chip('fc',k,k,k===fCat)).join('')}</div><div class="strip one" id="fStrip" style="margin-top:8px"></div>${sl('fInt','Intensity',0,1,.01,(c||T[0]).fint,pct((c||T[0]).fint))}<div class="row"><button class="btn" id="fAll">Sab clips par lagao</button></div><p class="hint">${scope} par lagega.</p></div>`;
  else{const a=(c||T[0]).adj;h+=`<div class="pb">${[['bri','Brightness'],['con','Contrast'],['sat','Saturation'],['warm','Warmth'],['tint','Tint'],['hi','Highlight'],['sh','Shadow'],['fade','Fade'],['sharp','Sharpen'],['vig','Vignette'],['grain','Grain']].map(([k,l])=>sl('a_'+k,l,['sharp','vig','grain','fade'].includes(k)?0:-1,1,.01,a[k],Math.round(a[k]*100))).join('')}<div class="row"><button class="btn" id="aReset">Reset</button><button class="btn" id="aAll">Sab clips par lagao</button></div></div>`}
  break}
 case'glow':{const g=(c||T[0]).glow;const st=segState==='loading'?'AI model load ho raha hai…':segState==='ready'?(maskOK?'AI ne insaan ko pehchaan liya. Sirf unpar glow lag raha hai.':'AI taiyaar hai, video chalao.'):segState==='fail'?'AI model yahan load nahi ho saka (is page par bahar ki files block hain). Manual use karo: preview par chehre ko tap karo.':'Auto (AI) insaan ko apne aap pehchanta hai.';
  h=head(['Auto (AI)','Manual'],g.mode==='manual'?'Manual':'Auto (AI)')+`<div class="pb">${sl('gAmt','Glow',0,1,.01,g.amt,Math.round(g.amt*100))}${sl('gSm','Skin smooth',0,1,.01,g.smooth,Math.round(g.smooth*100))}${g.mode==='manual'||segState==='fail'?sl('gR','Size',.08,.5,.01,g.r,Math.round(g.r*100)):''}<p class="hint">${g.mode==='manual'?'Preview par chehre ko tap karo ya kheencho. Dotted gola glow ki jagah hai, background waisa hi rahega.':st}</p><div class="row"><button class="btn ${g.on?'dg':'pr'}" id="gOn">${g.on?'Face Glow band karo':'Face Glow lagao'}</button><button class="btn" id="gAll">Sab clips par lagao</button></div><p class="hint">${scope}</p></div>`;break}
 case'hd':{const v=(c||T[0]).hd;h=head(['HD Clear'],'HD Clear')+`<div class="pb">${sl('hdA','Clarity',0,1,.01,v,Math.round(v*100))}<div class="row"><button class="btn" id="hdAll">Sab clips par lagao</button></div><p class="hint">Sharpness, detail aur clarity badhata hai (ye AI upscaler nahi hai). Export mein 1080p chuno.</p><p class="hint">${scope}</p></div>`;break}
 case'bg':{const b=(c||T[0]).bg;const opts=[['blur','Blur'],['#000000','Black'],['white','White'],['#ff4468','Pink'],['#2563eb','Blue'],['#facc15','Yellow'],['#16a34a','Green'],['fill','Fill (crop)']];h=head(['Background'],'Background')+`<div class="pb"><div class="chips" style="flex-wrap:wrap">${opts.map(([k,l])=>chip('bg',k,l,b===k)).join('')}</div><p class="hint">Video frame mein fit na ho to khaali jagah mein kya dikhe. ${scope}</p></div>`;break}
 case'audio':{const dn=c.dn;h=head(['Audio'],'Audio')+`<div class="pb">${sl('vol','Volume',0,2,.01,c.vol,pct(c.vol))}<div class="row"><button class="btn" id="mute">${c.vol?'Original audio mute':'Unmute'}</button></div>${sl('fIn','Fade in',0,5,.1,c.fadeIn||0,(c.fadeIn||0).toFixed(1)+'s')}${sl('fOut','Fade out',0,5,.1,c.fadeOut||0,(c.fadeOut||0).toFixed(1)+'s')}
  <div class="lbl">Noise reduction (basic)</div><div class="row" style="margin-top:0"><button class="btn ${dn.on?'pr':''}" id="dnOn">${dn.on?'ON':'OFF'}</button><button class="btn" id="dnReset">Original audio wapas</button></div>${sl('dnA','Noise kam karo',0,1,.01,dn.amt,pct(dn.amt))}${sl('dnC','Voice clarity',0,1,.01,dn.clarity,pct(dn.clarity))}
  <p class="hint">Ye filters (high-pass, hum cut, low-pass, compressor) se hiss/hum/dhun kam karta hai. AI noise removal nahi hai. Original audio hamesha safe rehta hai.</p>
  <div class="row"><button class="btn" id="exA">Audio alag karo (detach)</button><button class="btn" id="exD">Audio download</button></div></div>`;break}
 case'speed':h=head(['Speed'],'Speed')+`<div class="pb">${sl('spd','Speed',.25,4,.05,c.speed,c.speed.toFixed(2)+'x')}<div class="chips">${[.5,1,1.5,2,3].map(v=>chip('sp',v,v+'x',c.speed===v)).join('')}</div></div>`;break;
 case'trim':h=head([c.type==='image'?'Duration':'Precut'],c.type==='image'?'Duration':'Precut')+`<div class="pb">${c.type==='image'?sl('dur','Kitni der dikhe',.5,15,.1,c.tout-c.tin,(c.tout-c.tin).toFixed(1)+'s'):sl('tin','Shuru',0,c.dur||1,.05,c.tin,c.tin.toFixed(1)+'s')+sl('tout','Ant',0,c.dur||1,.05,c.tout,(c.tout||0).toFixed(1)+'s')}<p class="hint">Timeline par clip ke kinaare (safed patti) kheench kar bhi trim kar sakte ho.</p></div>`;break;
 case'crop':{const cr=c.crop;h=head(['Crop / Position'],'')+`<div class="pb">${sl('cl','Left crop',0,.45,.01,cr.l,pct(cr.l))}${sl('cr','Right crop',0,.45,.01,cr.r,pct(cr.r))}${sl('ct','Top crop',0,.45,.01,cr.t,pct(cr.t))}${sl('cb','Bottom crop',0,.45,.01,cr.b,pct(cr.b))}${sl('cz','Zoom',1,3,.01,c.zoom||1,(c.zoom||1).toFixed(2)+'x')}${sl('cpx','Left / Right',-1,1,.01,c.px||0,Math.round((c.px||0)*100))}${sl('cpy','Upar / Neeche',-1,1,.01,c.py||0,Math.round((c.py||0)*100))}${sl('cop','Opacity',0,1,.01,c.opacity??1,pct(c.opacity??1))}<div class="row"><button class="btn" id="cRes">Reset</button></div></div>`;break}
 case'chroma':{h=head(['Chroma Key'],'Chroma Key')+`<div class="pb">${chromaHTML(c.ck,true)}<p class="hint">${scope}</p></div>`;break}
 case'timing':{if(!L){closePanel(true);return}const Tt=Math.max(endTime(),1);h=head([FXM[L.fx]?FXM[L.fx].n:'Effect'],'')+`<div class="pb">${sl('sSt','Shuru',0,Tt,.05,L.start,fmt(L.start))}${sl('sDu','Kitni der',.3,Math.max(.5,Tt),.05,L.dur,L.dur.toFixed(1)+'s')}${sl('sK','Strength',.2,2,.1,L.k,L.k.toFixed(1)+'x')}<div class="row"><button class="btn" id="sAll">Poori video par</button><button class="btn" id="sPrev">▶ Dekho</button></div></div>`;break}
 case'canvas':{const ars=[['9:16','9:16 Shorts'],['16:9','16:9 YouTube'],['1:1','1:1'],['4:5','4:5 Insta'],['3:4','3:4'],['custom','Custom']];h=head(['Canvas'],'Canvas')+`<div class="pb"><div class="chips" style="flex-wrap:wrap">${ars.map(([k,l])=>chip('ar',k,l,S.aspect===k)).join('')}</div>${S.aspect==='custom'?`<div class="row"><input class="tin" style="width:80px" id="cuW" type="number" min="1" max="50" value="${S.custom[0]}"> : <input class="tin" style="width:80px" id="cuH" type="number" min="1" max="50" value="${S.custom[1]}"></div>`:''}<div class="lbl">Preview quality</div><div class="chips">${chip('pq','full','Full (720p)',S.prevQ==='full')}${chip('pq','fast','Fast (480p, bhari video ke liye)',S.prevQ==='fast')}</div><div class="row"><button class="btn ${S.safe?'pr':''}" id="safeT">Safe-area guide: ${S.safe?'ON':'OFF'}</button></div><p class="hint">Fast preview sirf editing ke waqt halka chalta hai. Export hamesha poori quality mein hota hai. Safe-area guide sirf preview mein dikhta hai, export mein nahi.</p></div>`;break}
 case'wm':h=head(['Watermark'],'Watermark')+`<div class="pb"><div class="row"><button class="btn ${S.wm?'pr':''}" id="wmT">${S.wm?'Watermark: ON':'Watermark: OFF'}</button></div><div class="lbl">Text</div><input class="tin" id="wmText" value="${esc(S.wmText)}"><p class="hint">Agar video mein pehle se watermark hai to OFF kar do, warna do baar dikhega.</p></div>`;break;
 case'sticker':h=head(['Sticker'],'Sticker')+`<div class="pb"><div class="emj">${EMOJI.map(e=>`<button data-em="${e}">${e}</button>`).join('')}</div><p class="hint">Sticker par tap karo: nayi layer banegi. Preview par sticker ko tap karke edit karo.</p></div>`;break;
 case'voice':h=head(['Voice-over'],'Voice-over')+`<div class="pb"><div class="row" style="margin-top:0"><button class="btn ${voiceRec?'dg':'pr'}" id="vRec">${voiceRec?'■ Recording band karo':'● Recording shuru karo'}</button></div><p class="hint">${voiceRec?'Recording chal rahi hai… video chal raha hai, bolte raho.':'Playhead ('+fmt(S.t)+') se recording shuru hogi. Video chalega (awaaz band), aap bolte jao. Headphone behtar hain.'}</p><p class="hint">Microphone ki permission chahiye. Claude wale page par mic aksar block hota hai, GitHub wale link par chalega.</p></div>`;break;
 case'move':{if(!c){closePanel(true);return}h=head(['Position'],'Position')+`<div class="pb"><div class="lname">${c.type==='image'?'▣ Photo':'▶ Video'} <b>Clip ${S.sel+1}</b> (main track)</div>${padHTML('clip')}<p class="hint">Frame ke andar clip ko hilata hai. Crop aur opacity ke liye Crop tool.</p></div>`;break}
 case'L':{if(!L){closePanel(true);return}h=renderLayerPanel(L);break}
 }
 p.innerHTML=h;p.dataset.k=scKey();bindPanel(n);restoreScroll()}
function posHTML(L){const lt=S.t-L.start,isR=L.kind==='blur'||L.kind==='clean',st=lst(L,clamp(S.t,L.start,L.start+L.dur-.001));const on=kfAt(L,lt)!=null;
 let h=`<div class="row" style="margin-top:0"><button class="btn ${on?'pr':''}" id="kfB">◆ ${on?'Keyframe hatao':'Keyframe lagao'}</button><span class="hint" style="align-self:center">${kfTimes(L).length} keyframes${hasKF(L)?' • badlav is time par save hoga':''}</span></div>`;
 h=padHTML(L.kind)+h;
 h+=sl('px','Left / Right',0,1,.005,st.x,Math.round(st.x*100))+sl('py','Upar / Neeche',0,1,.005,st.y,Math.round(st.y*100));
 if(isR)h+=sl('pw','Width',.02,1,.005,st.w,Math.round(st.w*100))+sl('ph2','Height',.02,1,.005,st.h,Math.round(st.h*100))+sl('pr','Rotate',-180,180,1,L.rot||0,(L.rot||0)+'°');
 else h+=sl('ps','Size',.1,4,.01,st.scale,Math.round(st.scale*100)+'%')+sl('pr','Rotate',-180,180,1,st.rot,Math.round(st.rot)+'°')+sl('po','Opacity',0,1,.01,kv(L,'opacity',lt),pct(kv(L,'opacity',lt)));
 h+=`<div class="lbl">Align</div><div class="chips">${[['l','Left'],['cx','Center'],['r','Right'],['t','Top'],['cy','Middle'],['b','Bottom']].map(([k,l])=>chip('al',k,l)).join('')}</div>`;
 if(L.kind==='video'||L.kind==='image')h+=`<div class="lbl">Layout</div><div class="chips" style="flex-wrap:wrap">${[['full','Full screen'],['br','PiP ↘'],['tl','PiP ↖'],['lh','Split left'],['rh','Split right'],['th','Split top'],['bh','Split bottom']].map(([k,l])=>chip('lay',k,l)).join('')}</div>`;
 if(isR&&S.clips.length)h+=`<div class="row"><button class="btn" id="trk">Auto track (beta)</button></div><p class="hint">Auto track main video mein is jagah ki cheez ko aage ke frames mein dhoondh kar keyframes lagata hai. Saaf, dheere chalne wali cheezon par achha chalta hai. Galat ho to Undo karo aur keyframes haath se lagao.</p>`;
 h+=`<p class="hint">Preview par layer ko ungli se kheencho. Kone ka ⤡ handle size${isR?'':'/rotate'} badalta hai. Keyframe: ek time par ◆ lagao, phir playhead aage le jaakar position badlo.</p>`;return h}
function animHTML(L){const a=L.anim;const list=L.kind==='text'?[...ANIMS,['type','Typewriter']]:ANIMS;return`<div class="lbl">In animation</div><div class="chips" style="flex-wrap:wrap">${list.map(([k,l])=>chip('ai',k,l,a.in===k)).join('')}</div>${sl('aiD','In duration',.1,3,.05,a.inD,a.inD.toFixed(2)+'s')}<div class="lbl">Out animation</div><div class="chips" style="flex-wrap:wrap">${ANIMS.map(([k,l])=>chip('ao',k,l,a.out===k)).join('')}</div>${sl('aoD','Out duration',.1,3,.05,a.outD,a.outD.toFixed(2)+'s')}<div class="row"><button class="btn" id="aPrev">▶ Dekho</button></div>`}
function timingHTML(L){const Tt=Math.max(endTime(),L.start+L.dur,1);let h=sl('tSt','Shuru (timeline)',0,Tt,.05,L.start,fmt(L.start))+sl('tDu','Kitni der',.2,Math.max(Tt,L.dur),.05,L.dur,L.dur.toFixed(1)+'s');if(L.tin!=null&&L.srcDur)h+=sl('tIn','Source se shuru (trim start)',0,Math.max(.1,L.srcDur-.2),.05,L.tin,L.tin.toFixed(1)+'s');if(L.kind==='video')h+=sl('tSp','Speed',.25,4,.05,L.speed||1,(L.speed||1).toFixed(2)+'x');h+=`<div class="row"><button class="btn" id="tNow">Playhead se shuru</button><button class="btn" id="tFull">Poori video</button><button class="btn" id="tSplit">Playhead par split</button></div><p class="hint">Timeline par layer ki patti ke kinaare kheench kar bhi trim kar sakte ho.</p>`;return h}
function renderLayerPanel(L){const tab=S.ptab||LTABS[L.kind][0];let h=head(LTABS[L.kind],tab)+'<div class="pb">';
 h+=`<div class="lname">${KICO[L.kind]} <b>${esc(L.name)}</b>${L.locked?' 🔒 (locked)':''}${L.hidden?' (hidden)':''}</div>`;
 if(tab==='Position')h+=posHTML(L);else if(tab==='Animation')h+=animHTML(L);else if(tab==='Timing')h+=timingHTML(L);
 else if(tab==='Text'){h+=`<textarea id="tTxt" rows="2" placeholder="Yahan likho…">${esc(L.text)}</textarea><div class="lbl">Font</div><div class="chips" style="flex-wrap:wrap">${FONTS.map(([f,l])=>`<button class="chip fnt ${L.font===f?'on':''}" data-f="${f}" style="font-family:'${f}'">${l} आप</button>`).join('')}</div><div class="chips" style="margin-top:8px">${chip('tb','bold','<b>B</b> Bold',L.bold)}${chip('tb','italic','<i>I</i> Italic',L.italic)}${['left','center','right'].map(a=>chip('ta',a,a==='left'?'⇤ Left':a==='right'?'Right ⇥':'↔ Center',L.align===a)).join('')}</div>${sl('tSz','Font size',2,20,.5,L.size,L.size)}${sl('tLs','Letter spacing',-.5,2,.05,L.spacing||0,(L.spacing||0).toFixed(2))}${sl('tLh','Line spacing',.8,2.2,.05,L.lineH||1.15,(L.lineH||1.15).toFixed(2))}`}
 else if(tab==='Style'&&L.kind==='text'){h+=`<div class="lbl">Rang</div><div class="chips">${COLORS.map(cl=>`<button class="sw ${L.color===cl?'on':''}" data-c="${cl}" style="background:${cl}" aria-label="${cl}"></button>`).join('')}<input type="color" id="tCol" value="${L.color}" aria-label="Apna rang"></div>${sl('tSk','Outline',0,1.5,.05,L.stroke||0,pct((L.stroke||0)/1.5))}<div class="row" style="margin-top:4px"><span class="hint">Outline rang</span><input type="color" id="tSkC" value="${L.strokeColor||'#000000'}"></div>${sl('tSh','Shadow',0,1.5,.05,L.shadow||0,pct((L.shadow||0)/1.5))}${sl('tGl','Glow',0,1.5,.05,L.glow||0,pct((L.glow||0)/1.5))}<div class="lbl">Background</div><div class="row" style="margin-top:0"><button class="btn ${L.bg?'pr':''}" id="tBg">${L.bg?'ON':'OFF'}</button><input type="color" id="tBgC" value="${L.bgColor||'#000000'}"></div>${sl('tBgO','Background opacity',0,1,.01,L.bgOp??.6,pct(L.bgOp??.6))}`}
 else if(tab==='Sticker')h+=`<div class="emj">${EMOJI.map(e=>`<button data-em="${e}" class="${L.text===e?'on':''}">${e}</button>`).join('')}</div>${sl('tSz','Base size',4,30,.5,L.size,L.size)}<p class="hint">Emoji par tap karne se ye sticker badal jayega.</p>`;
 else if(tab==='Crop'){const cr=L.crop;h+=`${sl('cl','Left',0,.45,.01,cr.l,pct(cr.l))}${sl('cr','Right',0,.45,.01,cr.r,pct(cr.r))}${sl('ct','Top',0,.45,.01,cr.t,pct(cr.t))}${sl('cb','Bottom',0,.45,.01,cr.b,pct(cr.b))}<div class="row"><button class="btn" id="cRes">Reset crop</button></div>`}
 else if(tab==='Style'){h+=`<div class="row" style="margin-top:0"><button class="btn ${L.flip?'pr':''}" id="mFlip">⇋ Flip</button></div>${sl('mBw','Border',0,1,.01,L.bw||0,pct(L.bw||0))}<div class="chips">${COLORS.map(cl=>`<button class="sw ${L.bc===cl?'on':''}" data-bc="${cl}" style="background:${cl}" aria-label="${cl}"></button>`).join('')}</div>${sl('mSh','Shadow',0,1.5,.05,L.shadow||0,pct((L.shadow||0)/1.5))}${sl('mRad','Rounded corners',0,1,.01,L.radius||0,pct(L.radius||0))}`}
 else if(tab==='Filter'){h+=`<div class="chips" style="flex-wrap:wrap">${FILTERS.map(f=>chip('lf',f.id,esc(f.n),L.filter===f.id)).join('')}</div>${sl('lfi','Intensity',0,1,.01,L.fint,pct(L.fint))}${sl('lab','Brightness',-1,1,.01,L.adj.bri,Math.round(L.adj.bri*100))}${sl('lac','Contrast',-1,1,.01,L.adj.con,Math.round(L.adj.con*100))}${sl('las','Saturation',-1,1,.01,L.adj.sat,Math.round(L.adj.sat*100))}<p class="hint">Ye filter sirf is layer par lagta hai. Bade effects (Effect tool) main video par lagte hain.</p>`}
 else if(tab==='Chroma')h+=chromaHTML(L.ck,false);
 else if(tab==='Audio'){const dn=L.dn||DN0;h+=`${sl('lv','Volume',0,2,.01,kv(L,'vol',S.t-L.start),pct(kv(L,'vol',S.t-L.start)))}<div class="row"><button class="btn" id="lMute">${L.muted?'Unmute':'Mute'}</button><button class="btn ${kfAt(L,S.t-L.start)!=null?'pr':''}" id="kfB">◆ Volume keyframe</button></div>${sl('lfi2','Fade in',0,5,.1,L.fadeIn||0,(L.fadeIn||0).toFixed(1)+'s')}${sl('lfo','Fade out',0,5,.1,L.fadeOut||0,(L.fadeOut||0).toFixed(1)+'s')}<div class="lbl">Noise reduction (basic)</div><div class="row" style="margin-top:0"><button class="btn ${dn.on?'pr':''}" id="dnOn">${dn.on?'ON':'OFF'}</button></div>${sl('dnA','Noise kam karo',0,1,.01,dn.amt,pct(dn.amt))}${sl('dnC','Voice clarity',0,1,.01,dn.clarity,pct(dn.clarity))}<p class="hint">Basic filters, AI nahi. ${L.kind==='voice'?'Voice-over':'Music'} ki original file safe rehti hai.</p>`}
 else if(tab==='Blur'){h+=`<div class="lbl">Shape</div><div class="chips">${[['rect','▭ Rectangle'],['ellipse','◯ Circle / Oval'],['free','✎ Freehand']].map(([k,l])=>chip('bs',k,l,L.shape===k)).join('')}</div>${L.shape==='free'?`<div class="row"><button class="btn ${drawMode?'pr':''}" id="bDraw">${drawMode?'Ab preview par ungli se ghera banao…':'✎ Shape draw karo'}</button></div>`:''}<div class="lbl">Type</div><div class="chips">${chip('bm','gauss','Gaussian blur',L.mode==='gauss')}${chip('bm','mosaic','Mosaic / Pixel',L.mode==='mosaic')}</div>${sl('bA','Intensity',0,1,.01,kv(L,'amount',S.t-L.start),pct(kv(L,'amount',S.t-L.start)))}${sl('bF','Feather (soft edge)',0,1,.01,L.feather,pct(L.feather))}${sl('bO','Transparency / opacity',0,1,.01,kv(L,'opacity',S.t-L.start),pct(kv(L,'opacity',S.t-L.start)))}<p class="hint">Blur sirf is ghere ke andar lagta hai. Har Blur Layer ki apni settings aur apni timeline hoti hai. Teen ya zyada layers bana sakte ho.</p>`}
 else if(tab==='Method'){h+=`<div class="chips" style="flex-wrap:wrap">${[['mask','Mask (dhakna)'],['inpaint','Inpaint (aas-paas se bharna)'],['clone','Clone (paas se copy)'],['plate','Clean frame (doosre time se)']].map(([k,l])=>chip('cm',k,l,L.method===k)).join('')}</div>
  <p class="hint">${{mask:'<b>Masking:</b> jagah ko dhundhla karke chhupata hai. Cheez hatati nahi, bas chhupti hai.',inpaint:'<b>Inpainting:</b> ghere ko aas-paas ke rangon se bharta hai. Chhote nishaan, daag ya saade background par likhe text ke liye achha hai. Bade ya detail wale object par dhabba dikh sakta hai.',clone:'<b>Clone:</b> paas ki kisi jagah ke pixel copy karke dhakta hai. Neeche "Source" sliders se jagah chuno.',plate:'<b>Clean frame (frame reconstruction):</b> agar camera sthir hai aur cheez kisi aur time par nahi thi, to us time ka frame use karta hai. Playhead wahan le jao jahan cheez nahi hai, phir button dabao.'}[L.method]}</p>
  ${L.method==='clone'?sl('cox','Source left / right',-.5,.5,.005,L.ox||0,Math.round((L.ox||0)*100))+sl('coy','Source upar / neeche',-.5,.5,.005,L.oy||0,Math.round((L.oy||0)*100)):''}${L.method==='plate'?`<div class="row"><button class="btn pr" id="cPlate">Is time ka frame clean frame banao</button></div><p class="hint">${L.plateData?'Clean frame set hai.':'Abhi clean frame set nahi hai.'}</p>`:''}
  <div class="lbl">Shape</div><div class="chips">${[['rect','▭ Rectangle'],['ellipse','◯ Oval'],['free','✎ Freehand']].map(([k,l])=>chip('bs',k,l,L.shape===k)).join('')}</div>${L.shape==='free'?`<div class="row"><button class="btn ${drawMode?'pr':''}" id="bDraw">${drawMode?'Ab preview par ghera banao…':'✎ Shape draw karo'}</button></div>`:''}${sl('bF','Feather (soft edge)',0,1,.01,L.feather??.3,pct(L.feather??.3))}
  <p class="hint">AI object removal (bhaari model wala) GyanCut mein nahi hai. Ye tool sirf apni ya permission wali video ke liye hai. Doosron ka watermark ya logo hatane ke liye ise use na karein.</p>`}
 return h+'</div>'}
function bindPanel(n){const p=$('#panel'),c=selClip(),T=targets(),L=selLayer();
 const ok=$('#pOk');if(ok)ok.onclick=()=>closePanel();
 p.querySelectorAll('.pill[data-p]').forEach(b=>b.onclick=()=>{const v=b.dataset.p;saveScroll();if(n==='effect'){fxCat=v;fxQ='';renderPanel();return}if(n==='glow'){T.forEach(x=>{x.glow.mode=v==='Manual'?'manual':'auto';x.glow.on=1});commit();renderPanel();return}S.ptab=v;drawMode=false;chromaPick=false;renderPanel()});
 if(n==='effect'){const q=$('#fxQ');q.oninput=()=>{fxQ=q.value;renderFxStrip();p.querySelectorAll('.pill').forEach(b=>b.classList.toggle('on',!fxQ&&b.dataset.p===fxCat))};renderFxStrip();bindSl('fxK',v=>{if(L)L.k=v},v=>v.toFixed(1)+'x')}
 if(n==='filter'){p.querySelectorAll('[data-fc]').forEach(b=>b.onclick=()=>{saveScroll();fCat=b.dataset.fc;renderPanel()});if($('#fStrip'))renderFStrip();bindSl('fInt',v=>T.forEach(x=>x.fint=v),pct);
  const fa=$('#fAll');if(fa)fa.onclick=()=>{const s=c||T[0];S.clips.forEach(x=>{x.filter=s.filter;x.fint=s.fint});commit();toast('Sab clips par filter lag gaya')};
  Object.keys(ADJ0).forEach(k=>bindSl('a_'+k,v=>T.forEach(x=>x.adj[k]=v),v=>Math.round(v*100)));
  const ar=$('#aReset');if(ar)ar.onclick=()=>{T.forEach(x=>x.adj={...ADJ0});commit();renderPanel()};const aa=$('#aAll');if(aa)aa.onclick=()=>{const s=c||T[0];S.clips.forEach(x=>x.adj={...s.adj});commit();toast('Sab clips par laga')}}
 if(n==='glow'){bindSl('gAmt',v=>T.forEach(x=>x.glow.amt=v),v=>Math.round(v*100));bindSl('gSm',v=>T.forEach(x=>x.glow.smooth=v),v=>Math.round(v*100));bindSl('gR',v=>T.forEach(x=>x.glow.r=v),v=>Math.round(v*100));
  $('#gOn').onclick=()=>{const on=(c||T[0]).glow.on?0:1;T.forEach(x=>x.glow.on=on);commit();renderPanel()};$('#gAll').onclick=()=>{const s=(c||T[0]).glow;S.clips.forEach(x=>x.glow={...s});commit();toast('Sab clips par laga')}}
 if(n==='hd'){bindSl('hdA',v=>T.forEach(x=>x.hd=v),v=>Math.round(v*100));$('#hdAll').onclick=()=>{const v=(c||T[0]).hd;S.clips.forEach(x=>x.hd=v);commit();toast('Sab clips par laga')}}
 if(n==='canvas'){p.querySelectorAll('[data-ar]').forEach(b=>b.onclick=()=>{S.aspect=b.dataset.ar;setSize();saveSet();commit();renderPanel()});const cw=$('#cuW'),ch=$('#cuH');if(cw)[cw,ch].forEach(e=>e.onchange=()=>{S.custom=[clamp(+cw.value||1,1,50),clamp(+ch.value||1,1,50)];setSize();commit()});p.querySelectorAll('[data-pq]').forEach(b=>b.onclick=()=>{S.prevQ=b.dataset.pq;setSize();renderPanel()});$('#safeT').onclick=()=>{S.safe=!S.safe;renderPanel()}}
 if(n==='bg')p.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{T.forEach(x=>x.bg=b.dataset.bg);commit();renderPanel()});
 if(n==='audio'){bindSl('vol',v=>{c.vol=v},pct);$('#mute').onclick=()=>{c.vol=c.vol?0:1;commit();renderPanel()};bindSl('fIn',v=>c.fadeIn=v,v=>v.toFixed(1)+'s');bindSl('fOut',v=>c.fadeOut=v,v=>v.toFixed(1)+'s');
  $('#dnOn').onclick=()=>{c.dn.on=c.dn.on?0:1;applyDn(c);commit();renderPanel()};$('#dnReset').onclick=()=>{c.dn={...DN0};c.vol=1;c.fadeIn=c.fadeOut=0;applyDn(c);commit();renderPanel();toast('Original audio wapas')};bindSl('dnA',v=>{c.dn.amt=v;applyDn(c)},pct);bindSl('dnC',v=>{c.dn.clarity=v;applyDn(c)},pct);
  $('#exA').onclick=()=>extractAudio(c,false);$('#exD').onclick=()=>extractAudio(c,true)}
 if(n==='speed'){bindSl('spd',v=>{c.speed=Math.round(v*100)/100;renderTimeline()},v=>v.toFixed(2)+'x');p.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{c.speed=+b.dataset.sp;commit();refresh();renderPanel()})}
 if(n==='trim'){bindSl('tin',v=>{c.tin=Math.min(v,c.tout-.2);pause();seekTo(offsetOf(S.sel));renderTimeline()},v=>v.toFixed(1)+'s');bindSl('tout',v=>{c.tout=Math.max(v,c.tin+.2);pause();seekTo(offsetOf(S.sel)+len(c)-.05);renderTimeline()},v=>v.toFixed(1)+'s');bindSl('dur',v=>{c.tout=c.tin+v;renderTimeline()},v=>v.toFixed(1)+'s')}
 if(n==='crop'){[['cl','l'],['cr','r'],['ct','t'],['cb','b']].forEach(([id,k])=>bindSl(id,v=>c.crop[k]=v,pct));bindSl('cz',v=>c.zoom=v,v=>v.toFixed(2)+'x');bindSl('cpx',v=>c.px=v,v=>Math.round(v*100));bindSl('cpy',v=>c.py=v,v=>Math.round(v*100));bindSl('cop',v=>c.opacity=v,pct);$('#cRes').onclick=()=>{c.crop={l:0,t:0,r:0,b:0};c.zoom=1;c.px=c.py=0;c.opacity=1;commit();renderPanel()}}
 if(n==='chroma')bindChroma(c.ck,true,c);
 if(n==='timing'&&L){bindSl('sSt',v=>{L.start=clamp(v,0,Math.max(0,endTime()-.2));seekTo(L.start+.05);renderTimeline()},fmt);bindSl('sDu',v=>{L.dur=v;renderTimeline()},v=>v.toFixed(1)+'s');bindSl('sK',v=>L.k=v,v=>v.toFixed(1)+'x');$('#sAll').onclick=()=>{L.start=0;L.dur=Math.max(.5,endTime());commit();refresh();renderPanel()};$('#sPrev').onclick=()=>previewRange(L.start,L.start+L.dur)}
 if(n==='wm'){$('#wmT').onclick=()=>{S.wm=!S.wm;saveSet();commit();renderPanel()};const w=$('#wmText');w.oninput=()=>{S.wmText=w.value;saveSet()};w.onchange=commit}
 if(n==='sticker')p.querySelectorAll('[data-em]').forEach(b=>b.onclick=()=>{if(!endTime())return toast('Pehle video add karo');const st=baseLayer('sticker',{text:b.dataset.em,size:14,y:.45,font:'Inter'});st.anim={in:'pop',inD:.4,out:'none',outD:.3};addLayer(st);openLayerPanel(st,'Position')});
 if(n==='voice')$('#vRec').onclick=()=>voiceRec?stopVoice():startVoice();
 if(n==='L'&&L)bindLayer(L);
 if($('#npad'))bindPad()}
function bindLayer(L){const p=$('#panel');const set=(k,v)=>setP(L,k,v);
 const kb=$('#kfB');if(kb)kb.onclick=()=>{toggleKF(L);renderPanel()};
 bindSl('px',v=>set('x',v),v=>Math.round(v*100));bindSl('py',v=>set('y',v),v=>Math.round(v*100));bindSl('ps',v=>set('scale',v),v=>Math.round(v*100)+'%');bindSl('pr',v=>{if(L.kind==='blur'||L.kind==='clean')L.rot=v;else set('rot',v)},v=>Math.round(v)+'°');bindSl('po',v=>set('opacity',v),pct);bindSl('pw',v=>set('w',v),v=>Math.round(v*100));bindSl('ph2',v=>set('h',v),v=>Math.round(v*100));
 p.querySelectorAll('[data-al]').forEach(b=>b.onclick=()=>{const k=b.dataset.al,bx=L._box,W=cv.width,H=cv.height;const hw=bx?bx.w/2/W:.1,hh=bx?bx.h/2/H:.05;if(k==='l')set('x',hw);if(k==='r')set('x',1-hw);if(k==='cx')set('x',.5);if(k==='t')set('y',hh);if(k==='b')set('y',1-hh);if(k==='cy')set('y',.5);commit();renderPanel()});
 p.querySelectorAll('[data-lay]').forEach(b=>b.onclick=()=>{layoutPreset(L,b.dataset.lay);commit();renderPanel()});
 const tk=$('#trk');if(tk)tk.onclick=()=>autoTrack(L);
 p.querySelectorAll('[data-ai]').forEach(b=>b.onclick=()=>{L.anim.in=b.dataset.ai;commit();renderPanel();previewRange(L.start,Math.min(L.start+L.dur,L.start+1.5))});
 p.querySelectorAll('[data-ao]').forEach(b=>b.onclick=()=>{L.anim.out=b.dataset.ao;commit();renderPanel();previewRange(Math.max(L.start,L.start+L.dur-1.5),L.start+L.dur)});
 bindSl('aiD',v=>L.anim.inD=v,v=>v.toFixed(2)+'s');bindSl('aoD',v=>L.anim.outD=v,v=>v.toFixed(2)+'s');const ap=$('#aPrev');if(ap)ap.onclick=()=>previewRange(L.start,L.start+L.dur);
 bindSl('tSt',v=>{L.start=v;renderTimeline();if(!S.playing)seekTo(v+.05)},fmt);bindSl('tDu',v=>{L.dur=v;renderTimeline()},v=>v.toFixed(1)+'s');bindSl('tIn',v=>{L.tin=v;syncMediaLayers(true)},v=>v.toFixed(1)+'s');bindSl('tSp',v=>{L.speed=v},v=>v.toFixed(2)+'x');
 const tn=$('#tNow');if(tn)tn.onclick=()=>{L.start=clamp(S.t,0,Math.max(0,endTime()-.2));commit();refresh()};const tf=$('#tFull');if(tf)tf.onclick=()=>{L.start=0;L.dur=Math.max(.5,total()||endTime());commit();refresh()};const ts=$('#tSplit');if(ts)ts.onclick=()=>splitLayer(L);
 const tx=$('#tTxt');if(tx){tx.oninput=()=>{L.text=tx.value;if(!S.playing)render(S.t)};tx.onchange=()=>{commit();renderTimeline()}}
 p.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{L.font=b.dataset.f;try{document.fonts.load(`800 40px "${L.font}"`).then(()=>render(S.t))}catch(e){}commit();renderPanel()});
 p.querySelectorAll('[data-tb]').forEach(b=>b.onclick=()=>{const k=b.dataset.tb;L[k]=L[k]?0:1;commit();renderPanel()});p.querySelectorAll('[data-ta]').forEach(b=>b.onclick=()=>{L.align=b.dataset.ta;commit();renderPanel()});
 bindSl('tSz',v=>L.size=v,v=>v);bindSl('tLs',v=>L.spacing=v,v=>v.toFixed(2));bindSl('tLh',v=>L.lineH=v,v=>v.toFixed(2));
 p.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{L.color=b.dataset.c;commit();renderPanel()});const tc=$('#tCol');if(tc){tc.oninput=()=>{L.color=tc.value};tc.onchange=commit}
 const tsk=$('#tSkC');if(tsk){tsk.oninput=()=>{L.strokeColor=tsk.value};tsk.onchange=commit}bindSl('tSk',v=>L.stroke=v,v=>pct(v/1.5));bindSl('tSh',v=>L.shadow=v,v=>pct(v/1.5));bindSl('tGl',v=>L.glow=v,v=>pct(v/1.5));
 const tbg=$('#tBg');if(tbg)tbg.onclick=()=>{L.bg=L.bg?0:1;commit();renderPanel()};const tbc=$('#tBgC');if(tbc){tbc.oninput=()=>{L.bgColor=tbc.value};tbc.onchange=commit}bindSl('tBgO',v=>L.bgOp=v,pct);
 p.querySelectorAll('.emj [data-em]').forEach(b=>b.onclick=()=>{L.text=b.dataset.em;commit();renderPanel();renderTimeline()});
 if(L.crop){[['cl','l'],['cr','r'],['ct','t'],['cb','b']].forEach(([id,k])=>bindSl(id,v=>L.crop[k]=v,pct));const cr=$('#cRes');if(cr)cr.onclick=()=>{L.crop={l:0,t:0,r:0,b:0};commit();renderPanel()}}
 const mf=$('#mFlip');if(mf)mf.onclick=()=>{L.flip=L.flip?0:1;commit();renderPanel()};bindSl('mBw',v=>L.bw=v,pct);p.querySelectorAll('[data-bc]').forEach(b=>b.onclick=()=>{L.bc=b.dataset.bc;if(!L.bw)L.bw=.3;commit();renderPanel()});bindSl('mSh',v=>L.shadow=v,v=>pct(v/1.5));bindSl('mRad',v=>L.radius=v,pct);
 p.querySelectorAll('[data-lf]').forEach(b=>b.onclick=()=>{L.filter=b.dataset.lf;if(!L.fint)L.fint=1;commit();p.querySelectorAll('[data-lf]').forEach(x=>x.classList.toggle('on',x===b))});bindSl('lfi',v=>L.fint=v,pct);bindSl('lab',v=>L.adj.bri=v,v=>Math.round(v*100));bindSl('lac',v=>L.adj.con=v,v=>Math.round(v*100));bindSl('las',v=>L.adj.sat=v,v=>Math.round(v*100));
 if(L.ck&&$('#ckOn'))bindChroma(L.ck,false,L);
 bindSl('lv',v=>set('vol',v),pct);const lm=$('#lMute');if(lm)lm.onclick=()=>{L.muted=L.muted?0:1;commit();renderPanel()};bindSl('lfi2',v=>L.fadeIn=v,v=>v.toFixed(1)+'s');bindSl('lfo',v=>L.fadeOut=v,v=>v.toFixed(1)+'s');
 const dno=$('#dnOn');if(dno&&L.dn){dno.onclick=()=>{L.dn.on=L.dn.on?0:1;applyDn(L);commit();renderPanel()};bindSl('dnA',v=>{L.dn.amt=v;applyDn(L)},pct);bindSl('dnC',v=>{L.dn.clarity=v;applyDn(L)},pct)}
 p.querySelectorAll('[data-bs]').forEach(b=>b.onclick=()=>{L.shape=b.dataset.bs;if(L.shape==='free'&&!L.pts)drawMode=true;commit();renderPanel()});const bd=$('#bDraw');if(bd)bd.onclick=()=>{drawMode=!drawMode;renderPanel()};
 p.querySelectorAll('[data-bm]').forEach(b=>b.onclick=()=>{L.mode=b.dataset.bm;commit();renderPanel()});bindSl('bA',v=>set('amount',v),pct);bindSl('bF',v=>L.feather=v,pct);bindSl('bO',v=>set('opacity',v),pct);
 p.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>{L.method=b.dataset.cm;commit();renderPanel()});bindSl('cox',v=>L.ox=v,v=>Math.round(v*100));bindSl('coy',v=>L.oy=v,v=>Math.round(v*100));const cp=$('#cPlate');if(cp)cp.onclick=()=>{L._plate=null;mainSnapWanted=L;render(S.t);renderPanel()}}
function bindChroma(k,forClip,obj){
 $('#ckOn').onclick=()=>{k.on=k.on?0:1;commit();renderPanel();refresh()};$('#ckPick').onclick=()=>{chromaPick=!chromaPick;renderPanel()};$('#ckBefore').onclick=()=>{S.before=!S.before;renderPanel()};
 $('#panel').querySelectorAll('[data-ckc]').forEach(b=>b.onclick=()=>{k.color=b.dataset.ckc;k.on=1;commit();renderPanel()});const cc=$('#ckCol');cc.oninput=()=>{k.color=cc.value;k.on=1};cc.onchange=()=>{commit();renderPanel()};
 bindSl('ckSim',v=>k.sim=v,v=>pct(v/.5));bindSl('ckSm',v=>k.smooth=v,v=>pct(v/.3));bindSl('ckSp',v=>k.spill=v,pct);bindSl('ckSh',v=>k.shadow=v,pct);
 $('#panel').querySelectorAll('[data-ckbg]').forEach(b=>b.onclick=()=>{k.bg=b.dataset.ckbg;commit();renderPanel();if(k.bg==='media'&&!k.bgMid)$('#fileBg').click()});const bc=$('#ckBgC');if(bc){bc.oninput=()=>{k.bgColor=bc.value};bc.onchange=commit}const bf=$('#ckBgF');if(bf)bf.onclick=()=>$('#fileBg').click()}
function layoutPreset(L,k){const W=cv.width,H=cv.height,ar=L.ar||1;L.crop={l:0,t:0,r:0,b:0};const fit=(bw,bh,cx,cy)=>{const tAr=bw*W/(bh*H);if(ar>tAr){const keep=tAr/ar;L.crop.l=L.crop.r=(1-keep)/2}else{const keep=ar/tAr;L.crop.t=L.crop.b=(1-keep)/2}L.w=bw;setP(L,'scale',1);setP(L,'x',cx);setP(L,'y',cy);setP(L,'rot',0)};
 if(k==='full')fit(1,1,.5,.5);if(k==='lh')fit(.5,1,.25,.5);if(k==='rh')fit(.5,1,.75,.5);if(k==='th')fit(1,.5,.5,.25);if(k==='bh')fit(1,.5,.5,.75);
 if(k==='br'||k==='tl'){L.w=.38;setP(L,'scale',1);setP(L,'rot',0);const h=.38*W/ar/H;setP(L,'x',k==='br'?1-.19-.04:.19+.04);setP(L,'y',k==='br'?1-h/2-.2:h/2+.08);L.radius=.15;L.shadow=.8}}

/* ---------- effect & filter strips ---------- */
function sampleScene(s){const c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,s);g.addColorStop(0,'#7dd3fc');g.addColorStop(.55,'#fbcfe8');g.addColorStop(1,'#fdba74');x.fillStyle=g;x.fillRect(0,0,s,s);x.fillStyle='#fff7d6';x.beginPath();x.arc(s*.78,s*.28,s*.1,0,7);x.fill();x.fillStyle='rgba(71,85,105,.75)';for(let i=0;i<8;i++){const w=s*.11,h=s*(.18+.2*rnd(i));x.fillRect(i*s*.13,s*.72-h,w,h+s)}x.fillStyle='#e11d48';rrx(x,s*.3,s*.62,s*.4,s*.5,s*.12);x.fill();x.fillStyle='#f1c27d';x.beginPath();x.arc(s*.5,s*.48,s*.12,0,7);x.fill();x.fillStyle='#3b2416';x.beginPath();x.arc(s*.5,s*.43,s*.125,Math.PI,0);x.fill();return c}
let SAMPLE=null;const tcv=document.createElement('canvas');tcv.width=tcv.height=96;const tcx=tcv.getContext('2d');
function thumbRender(base,e,filterId,extra){const W=96,H=96,save={...G};const U=newU(),T={s:1,x:0,y:0,r:0,a:1,sx:1,sy:1},pv=e?(e.pv??1.3):0,L=3;
 if(filterId)applyFilterU(U,filterId,1);if(extra)extra(U);if(e){if(e.tf)e.tf(T,pv,L,1);if(e.gl)e.gl(U,pv,L,1)}mapT(U,T);
 let out=base;if(TGL){try{out=TGL.render(base,W,H,U,pv)}catch(err){out=base}}
 Object.assign(G,{x:tcx,W,H,FB:out});tcx.setTransform(1,0,0,1,0,0);tcx.globalAlpha=1;tcx.globalCompositeOperation='source-over';tcx.filter='none';tcx.fillStyle='#000';tcx.fillRect(0,0,W,H);
 try{tcx.save();if(e&&e.draw)e.draw(T,pv,L,1);else if(!TGL&&e)blit2D(T,out);else tcx.drawImage(out,0,0,W,H);tcx.restore();if(e&&e.post){tcx.save();e.post(pv,L,1);tcx.restore()}}catch(err){console.error(e&&e.id,err)}
 Object.assign(G,save);return tcv.toDataURL('image/jpeg',.75)}
function fxList(){const q=fxQ.trim().toLowerCase();if(q)return FX.filter(e=>(e.n+' '+e.c).toLowerCase().includes(q));if(fxCat==='Hits')return HITS.map(id=>FXM[id]).filter(Boolean);if(fxCat==='Trending')return FX.slice(16,90);if(fxCat==='Sab')return FX;return FX.filter(e=>e.c===fxCat)}
function renderFxStrip(){const st=$('#fxStrip');if(!st)return;const L=selLayer(),seg=L&&L.kind==='fx'?L:null,list=fxList();
 st.innerHTML=`<div class="tile ${seg?'':'on'}" data-x="none" role="button" tabindex="0"><div class="im">${ico('none')}</div><b style="background:#bbb">${seg?'Hatao':'Original'}</b></div>`+(list.length?list.map(e=>`<div class="tile ${seg&&seg.fx===e.id?'on':''}" data-x="${e.id}" role="button" tabindex="0"><div class="im" data-th="${e.id}">${fxThumbs[e.id]?`<img src="${fxThumbs[e.id]}" alt="">`:''}</div><b style="background:${CATCOL[e.c]||'#ccc'}">${esc(e.n)}</b></div>`).join(''):'<p class="hint">Koi effect nahi mila.</p>');
 st.onclick=ev=>{const t=ev.target.closest('.tile');if(t)applyFx(t.dataset.x)};
 fxQueue=list.filter(e=>!fxThumbs[e.id]).map(e=>e.id);pumpFx()}
function pumpFx(){if(fxBusy||!fxQueue.length)return;fxBusy=true;setTimeout(()=>{if(!SAMPLE)SAMPLE=sampleScene(96);const n=fxQueue.splice(0,10);for(const id of n){const e=FXM[id];if(!e||fxThumbs[id])continue;fxThumbs[id]=thumbRender(SAMPLE,e);const im=document.querySelector(`[data-th="${id}"]`);if(im)im.innerHTML=`<img src="${fxThumbs[id]}" alt="">`}fxBusy=false;if(fxQueue.length)pumpFx()},16)}
function applyFx(id){if(!endTime())return toast('Pehle video add karo');let L=selLayer();if(L&&L.kind!=='fx')L=null;
 if(id==='none'){if(L){S.layers=S.layers.filter(f=>f!==L);S.selL=null;commit();refresh();renderPanel()}return}
 const created=!L;if(!L){L=baseLayer('fx',{fx:id,k:1});insertLayer(L);S.selL=L.id}else L.fx=id;
 commit();renderTimeline();renderTools();
 if(created)renderPanel();else{const st=$('#fxStrip');if(st)st.querySelectorAll('.tile').forEach(t=>t.classList.toggle('on',t.dataset.x===id))}
 previewRange(L.start,L.start+L.dur)}
function genFilterThumbs(){const c=selClip()||S.clips[0];const base=(c&&c.thumbC)||SAMPLE||(SAMPLE=sampleScene(96));const key=(c&&c.thumb)||'s';if(key===fThumbKey)return;fThumbKey=key;fThumbs={};
 const bc=document.createElement('canvas');bc.width=bc.height=96;bc.getContext('2d').drawImage(base,0,0,96,96);
 let i=0;const step=()=>{const n=FILTERS.slice(i,i+8);i+=8;for(const f of n){fThumbs[f.id]=thumbRender(bc,null,f.id);const im=document.querySelector(`[data-ft="${f.id}"]`);if(im)im.innerHTML=`<img src="${fThumbs[f.id]}" alt="">`}
  if(!fThumbs.__hd){fThumbs.__hd=thumbRender(bc,null,null,U=>{U.EN[0]=.9});fThumbs.__glow=thumbRender(bc,null,null,U=>{U.EN[1]=.8;U.EN[2]=.6;U.EN[3]=2;U.EL=[.5,.55,.3,.35]});['hd','glow'].forEach(k=>{const im=document.querySelector(`[data-ft="__${k}"]`);if(im)im.innerHTML=`<img src="${fThumbs['__'+k]}" alt="">`})}
  if(i<FILTERS.length)setTimeout(step,16)};step()}
function renderFStrip(){const st=$('#fStrip');if(!st)return;const c=selClip()||targets()[0];const list=FILTERS.filter(f=>fCat==='Sab'||f.cat===fCat||f.id==='original');
 st.innerHTML=`<div class="tile" data-sp="hd" role="button" tabindex="0"><div class="im" data-ft="__hd">${fThumbs.__hd?`<img src="${fThumbs.__hd}" alt="">`:ico('hd')}</div><b style="background:#4fd8d0">HD Clear</b></div><div class="tile" data-sp="glow" role="button" tabindex="0"><div class="im" data-ft="__glow">${fThumbs.__glow?`<img src="${fThumbs.__glow}" alt="">`:ico('glow')}</div><b style="background:#ffd166">Face Glow</b></div>`+
  list.map(f=>`<div class="tile ${c&&c.filter===f.id?'on':''}" data-f="${f.id}" role="button" tabindex="0"><div class="im" data-ft="${f.id}">${fThumbs[f.id]?`<img src="${fThumbs[f.id]}" alt="">`:''}</div><b style="background:#e6e6e6">${esc(f.n)}</b></div>`).join('');
 st.onclick=ev=>{const t=ev.target.closest('.tile');if(!t)return;if(t.dataset.sp)return openPanel(t.dataset.sp);targets().forEach(x=>{x.filter=t.dataset.f;if(!x.fint)x.fint=1});commit();st.querySelectorAll('.tile[data-f]').forEach(x=>x.classList.toggle('on',x===t));const fi=$('#fInt');if(fi&&!(+fi.value)){fi.value=1;$('#fIntV').textContent='100%'}};
 genFilterThumbs()}

/* ---------- preview: tap-to-edit, drag, resize, rotate ---------- */
let chromaPick=false,drawMode=false;
{let D=null;const P=e=>{const r=cv.getBoundingClientRect();return{u:clamp((e.clientX-r.left)/r.width,0,1),v:clamp((e.clientY-r.top)/r.height,0,1),px:(e.clientX-r.left)/r.width*cv.width,py:(e.clientY-r.top)/r.height*cv.height,cx:e.clientX,cy:e.clientY}};
 cv.addEventListener('pointerdown',e=>{if(!endTime()){$('#fileV').click();return}const q=P(e);
  if(chromaPick){pickColor(q);return}
  if(drawMode){const L=selLayer();if(L&&(L.kind==='blur'||L.kind==='clean')){drawPts=[[q.u,q.v]];D={m:'draw',L};cv.setPointerCapture(e.pointerId);return}}
  const hk=handleAt(q.px,q.py),L0=selLayer();
  if(hk){D={m:hk,L:L0,q0:q,st:snapL(L0),moved:false};cv.setPointerCapture(e.pointerId);return}
  const L=hitLayer(q.px,q.py);
  if(L){if(L.id===S.selL){D={m:L.locked?'none':'move',L,q0:q,st:snapL(L),moved:false};cv.setPointerCapture(e.pointerId)}else{pause();openLayerPanel(L);D={m:'none'}}return}
  const c=S.clips[locate(S.t).i];
  if(S.panel==='glow'&&c&&c.glow.on&&(c.glow.mode==='manual'||!maskOK)){D={m:'glow'};cv.setPointerCapture(e.pointerId);targets().forEach(x=>{x.glow.cx=q.u;x.glow.cy=q.v});return}
  if(S.selL){S.selL=null;closePanel(true);refresh();return}
  S.playing?pause():play()});
 cv.addEventListener('pointermove',e=>{if(!D||D.m==='none')return;const q=P(e);
  if(D.m==='draw'){drawPts.push([q.u,q.v]);return}
  if(D.m==='glow'){targets().forEach(x=>{x.glow.cx=q.u;x.glow.cy=q.v});return}
  const r=cv.getBoundingClientRect(),moveCss=Math.hypot(q.cx-D.q0.cx,q.cy-D.q0.cy);if(!D.moved&&moveCss<6)return;D.moved=true;const L=D.L,W=cv.width,H=cv.height;
  if(D.m==='move'){let x=D.st.x+(q.u-D.q0.u),y=D.st.y+(q.v-D.q0.v);guide.x=Math.abs(x-.5)<.012;guide.y=Math.abs(y-.5)<.012;if(guide.x)x=.5;if(guide.y)y=.5;setP(L,'x',x);setP(L,'y',y)}
  else if(D.m==='scale'){const b=D.st.box;if(!b)return;const cx=b.cx,cy=b.cy;
   if(L.kind==='blur'||L.kind==='clean'){const a=-(L.rot||0)*Math.PI/180,dx=q.px-cx,dy=q.py-cy,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);setP(L,'w',clamp(Math.abs(lx)*2/W,.02,1.2));setP(L,'h',clamp(Math.abs(ly)*2/H,.02,1.2))}
   else{const d0=Math.hypot(D.q0.px-cx,D.q0.py-cy)||1,d1=Math.hypot(q.px-cx,q.py-cy),a0=Math.atan2(D.q0.py-cy,D.q0.px-cx),a1=Math.atan2(q.py-cy,q.px-cx);setP(L,'scale',clamp(D.st.scale*d1/d0,.05,8));let rot=D.st.rot+(a1-a0)*180/Math.PI;for(const sn of[-180,-90,0,90,180])if(Math.abs(rot-sn)<4)rot=sn;setP(L,'rot',rot)}}
  else if(D.m==='rot'){const b=D.st.box;if(!b)return;const a0=Math.atan2(D.q0.py-b.cy,D.q0.px-b.cx),a1=Math.atan2(q.py-b.cy,q.px-b.cx);L.rot=Math.round(D.st.rotR+(a1-a0)*180/Math.PI)}
  if(!S.playing)render(S.t)});
 const up=()=>{if(!D)return;const d=D;D=null;guide.x=guide.y=0;
  if(d.m==='draw'){const L=d.L,pts=drawPts||[];drawPts=null;drawMode=false;if(pts.length>4){let x0=1,y0=1,x1=0,y1=0;pts.forEach(([u,v])=>{x0=Math.min(x0,u);y0=Math.min(y0,v);x1=Math.max(x1,u);y1=Math.max(y1,v)});const w=Math.max(.02,x1-x0),h=Math.max(.02,y1-y0);L.kf={};L.x=(x0+x1)/2;L.y=(y0+y1)/2;L.w=w;L.h=h;L.rot=0;L.shape='free';L.pts=pts.filter((_,i)=>i%2===0).map(([u,v])=>[(u-L.x)/w,(v-L.y)/h]);commit();toast('Freehand shape ban gaya')}renderPanel();return}
  if(d.m==='del'&&!d.moved){delLayer(d.L);closePanel(true);return}
  if(d.m==='dup'&&!d.moved){const n=dupLayer(d.L);S.layers.splice(S.layers.indexOf(d.L)+1,0,n);commit();openLayerPanel(n);return}
  if(d.moved||d.m==='glow'){commit();if(S.panel)renderPanel()}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
function snapL(L){const lt=S.t-L.start;return{x:kv(L,'x',lt),y:kv(L,'y',lt),scale:kv(L,'scale',lt),rot:kv(L,'rot',lt),rotR:L.rot||0,box:L._box?{...L._box}:null}}
function pickColor(q){let col=null;const L=selLayer();
 try{if(L&&(L.kind==='video'||L.kind==='image')&&L._box){const b=L._box,a=-b.rot*Math.PI/180,dx=q.px-b.cx,dy=q.py-b.cy,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);const u=clamp(lx/b.w+.5,0,1),v=clamp(ly/b.h+.5,0,1),[vw,vh]=mediaDims(L),cr=L.crop;const sx=(cr.l+u*(1-cr.l-cr.r))*vw,sy=(cr.t+v*(1-cr.t-cr.b))*vh;const t=scr('pick',1,1),x=t.getContext('2d');x.drawImage(L._el,(L.flip?vw-sx:sx),sy,1,1,0,0,1,1);col=x.getImageData(0,0,1,1).data}
  else{const x=fbx.getImageData(Math.floor(q.u*FB.width),Math.floor(q.v*FB.height),1,1);col=x.data}}catch(e){}
 chromaPick=false;if(!col)return toast('Rang nahi mil saka');const hex='#'+[0,1,2].map(i=>col[i].toString(16).padStart(2,'0')).join('');const k=L&&L.ck?L.ck:(selClip()||S.clips[locate(S.t).i]).ck;k.color=hex;k.on=1;commit();renderPanel();toast('Rang chuna: '+hex)}

/* ---------- main loop ---------- */
function tick(){
 if(S.playing){
  if(cur>=0&&S.clips[cur]){const c=S.clips[cur],off=offsetOf(cur);
   if(c.type==='video'&&c.el&&!c._missing){if(c.el.currentTime>=c.tout-.04||c.el.ended){c.el.pause();next(c,off)}else S.t=off+Math.max(0,(c.el.currentTime-c.tin)/c.speed)}
   else{S.t=imgBase+(performance.now()-imgWall)/1000;if(S.t>=off+len(c))next(c,off)}}
  else{S.t=freeBase+(performance.now()-freeWall)/1000;if(S.t>=endTime()){S.t=endTime();finish()}}
  if(stopAt!=null&&S.t>=stopAt){const sa=stopAt;pause();S.t=sa}
  syncMediaLayers(false)}
 updGains();setScroll();npTick();
 try{render(S.t)}catch(e){console.error(e)}
 updTime();if(rec&&rec.state==='recording')expProgress();
 requestAnimationFrame(tick)}
function next(c,off){if(cur+1<S.clips.length){S.t=off+len(c)+.001;startAt(S.t)}else if(endTime()>total()+.05){cur=-1;S.t=total();freeBase=S.t;freeWall=performance.now()}else finish()}

/* ---------- buttons, files, modals, keyboard ---------- */
$('#playBtn').onclick=()=>S.playing?pause():play();
$('#fileV').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
$('#fileP').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;if(!endTime()&&!S.clips.length)toast('Tip: pehle main video daalo, phir PiP');let last;for(const f of fs){last=mediaLayerFromFile(f,f.type.startsWith('image')?'image':'video');insertLayer(last);if(last.kind==='video')Object.assign(last,{x:.7,y:.3,w:.45})}S.selL=last.id;commit();refresh();openLayerPanel(last,'Position')};
$('#fileA').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const L=mediaLayerFromFile(f,'audio');addLayer(L);openLayerPanel(L,'Audio');toast('Music ki nayi track bani')};
$('#fileBg').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const c=selClip()||S.clips[locate(S.t).i];if(!c)return;c.ck.bgMid=storeMedia(f,f.name,f.type);c.ck.bgType=f.type;c.ck.bg='media';c.ck.on=1;const u=URL.createObjectURL(f);if(f.type.startsWith('video')){const v=mkVideo(u);v.muted=true;v.loop=true;c._bgEl=v}else{const im=new Image();im.src=u;c._bgEl=im}commit();renderPanel()};
$('#fsBtn').onclick=()=>{$('#app').classList.add('fs')};$('#fsx').onclick=()=>{$('#app').classList.remove('fs');renderTimeline()};
function modal(html,bind){$('#mbox').innerHTML=html;$('#modal').hidden=false;if(bind)bind()}
function closeModal(){$('#modal').hidden=true}
$('#helpBtn').onclick=()=>modal(`<h3>GyanCut kaise use karein</h3><div class="hint" style="font-size:14px;color:#ddd;line-height:1.6">• <b>+</b> se main video/photo jodo. <b>PiP</b> se video ke upar doosri video ya photo.<br>• Har text, sticker, photo, blur, music ki apni alag track hoti hai. Track ke icon par tap karo: rename, hide, lock, duplicate, delete, upar/neeche.<br>• Preview mein kisi text/sticker/photo par tap karo, uski settings khul jayengi. Dobara pakad kar kheencho to hilega. Kone: ✕ delete, + copy, ⤡ size/rotate.<br>• Timeline par chuni hui patti ke safed kinaare kheench kar trim karo, beech se kheench kar time badlo. − / + se zoom.<br>• ◆ Keyframe: ek time par lagao, aage jaakar position/size badlo, apne aap animation ban jayega.<br>• Blur, Cleanup, Chroma, Reverse, Voice-over, Audio detach sab toolbar mein hain.<br>• <b>✥ Position</b> (toolbar ya layer ka Position tab): ↑ ↓ ← → tir se chuni hui cheez ko preview par hilao. Ek tap = thoda, daba ke rakho = lagatar. <b>Fine</b> = 1-2px, <b>Fast</b> = 10-100px. Beech wala ◎ = center. Ye timeline ya playhead ko nahi hilata.<br>• Play button ke dono taraf: <b>−1s / +1s</b> aur <b>|◀ ▶|</b> ek-ek frame. Ye sirf playhead ko hilate hain.<br>• Kaam apne aap is browser mein save hota hai (📁 button).<br>• Desktop: Space play, Ctrl+Z/Y, Delete, Ctrl+D copy, Ctrl+C/V style, S split, K keyframe, tir buttons se hilao.</div><div class="row"><button class="btn pr" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal);
$('#newBtn').onclick=()=>openProjects();
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)||!$('#modal').hidden)return;const k=e.key.toLowerCase(),L=selLayer(),m=e.ctrlKey||e.metaKey;
 if(m&&k==='z'&&!e.shiftKey){e.preventDefault();undo()}else if(m&&(k==='y'||(k==='z'&&e.shiftKey))){e.preventDefault();redo()}
 else if(m&&k==='d'&&L){e.preventDefault();const n=dupLayer(L);S.layers.splice(S.layers.indexOf(L)+1,0,n);S.selL=n.id;commit();refresh()}
 else if(m&&k==='c'&&L){copyProps(L)}else if(m&&k==='v'&&L){pasteProps(L)}
 else if(k===' '){e.preventDefault();S.playing?pause():play()}
 else if((k==='delete'||k==='backspace')&&(L||S.sel>=0)){e.preventDefault();if(L)delLayer(L);else removeClip(S.sel)}
 else if(k==='s'&&!m){L?splitLayer(L):splitAt()}else if(k==='k'&&L){toggleKF(L);if(S.panel)renderPanel()}
 else if(k==='escape'){S.selL=null;S.sel=-1;closePanel(true);refresh()}
 else if(k==='+'||k==='='){zoomTL(1.4)}else if(k==='-'){zoomTL(1/1.4)}
 else if(k.startsWith('arrow')&&L&&VIS[L.kind]&&!L.locked){e.preventDefault();const st=e.shiftKey?.05:.01,lt=S.t-L.start;if(k==='arrowleft')setP(L,'x',kv(L,'x',lt)-st);if(k==='arrowright')setP(L,'x',kv(L,'x',lt)+st);if(k==='arrowup')setP(L,'y',kv(L,'y',lt)-st);if(k==='arrowdown')setP(L,'y',kv(L,'y',lt)+st);clearTimeout(L._kt);L._kt=setTimeout(commit,400)}
 else if(k.startsWith('arrow')&&!L){e.preventDefault();seekTo(S.t+(k==='arrowright'?1:k==='arrowleft'?-1:0)/(e.shiftKey?1:10))}});
function refresh(){renderTools();renderTimeline();updTime();if(S.panel)renderPanel()}

/* ===================== IO: audio tools, reverse, tracking, export, projects ===================== */
let DL=null;try{window.claude?.use?.('downloads').then(d=>{DL=d}).catch(()=>{})}catch(e){}
async function saveBlob(blob,name){if(DL){try{await DL.save({filename:name,data:blob});toast('Save ho gaya');return true}catch(e){const c=e&&e.code;if(c==='declined'){toast('Cancel kiya');return false}if(c==='rate_limited'){toast('Thoda ruk kar dobara dabao');return false}if(c==='host_unavailable'){toast('Ye app file save nahi kar sakti. Link ko Chrome mein kholo.');return false}if(c==='rejected_extension'||c==='extension_not_enabled'){toast('Is page par ye file type save nahi hota. GitHub wale link se try karo.',4500);return false}}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();toast('Download shuru hua');return true}
const stamp=()=>{const d=new Date();return`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}_${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}`};
let noUI=false;
function capture(){pause();noUI=true;const r0=rec;rec=rec||{state:'x'};render(S.t);rec=r0;noUI=false;cv.toBlob(b=>{if(b)saveBlob(b,`GyanCut_frame_${stamp()}.png`)},'image/png')}
function pickMime(fmt){const L=[['mp4','video/mp4;codecs=avc1.640028,mp4a.40.2'],['mp4','video/mp4;codecs=avc1.42E01E,mp4a.40.2'],['mp4','video/mp4;codecs=avc1,mp4a'],['mp4','video/mp4;codecs=avc1,opus'],['mp4','video/mp4;codecs=avc1'],['mp4','video/mp4'],['webm','video/webm;codecs=vp9,opus'],['webm','video/webm;codecs=vp8,opus'],['webm','video/webm']];for(const[f,m]of L){if(fmt&&fmt!=='auto'&&f!==fmt)continue;try{if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m}catch(e){}}return''}
function verifyBlob(blob,ew){return new Promise(res=>{if(!blob||!blob.size)return res(null);const v=document.createElement('video');v.muted=true;v.preload='metadata';const u=URL.createObjectURL(blob);let done=false;const fin=r=>{if(done)return;done=true;res(r)};v.onloadedmetadata=()=>fin({w:v.videoWidth,h:v.videoHeight,url:u});v.onerror=()=>fin(null);setTimeout(()=>fin(null),12000);v.src=u})}

/* ---------- audio helpers ---------- */
async function decodeMedia(url){const ab=await(await fetch(url)).arrayBuffer();if(ab.byteLength>150e6)throw new Error('File bahut badi hai');const oc=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);return await new Promise((res,rej)=>{const p=oc.decodeAudioData(ab,res,rej);if(p&&p.catch)p.catch(rej)})}
function wavBlob(buf){const ch=buf.numberOfChannels,sr=buf.sampleRate,n=buf.length,b=new ArrayBuffer(44+n*ch*2),d=new DataView(b);const w=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};w(0,'RIFF');d.setUint32(4,36+n*ch*2,true);w(8,'WAVE');w(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,ch,true);d.setUint32(24,sr,true);d.setUint32(28,sr*ch*2,true);d.setUint16(32,ch*2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*ch*2,true);const cd=[];for(let k=0;k<ch;k++)cd.push(buf.getChannelData(k));let o=44;for(let i=0;i<n;i++)for(let k=0;k<ch;k++){const s=clamp(cd[k][i],-1,1);d.setInt16(o,s<0?s*32768:s*32767,true);o+=2}return new Blob([b],{type:'audio/wav'})}
function sliceBuf(buf,a,b,reverse){const sr=buf.sampleRate,i0=clamp(Math.floor(a*sr),0,buf.length),i1=clamp(Math.floor(b*sr),i0+1,buf.length),ch=buf.numberOfChannels;const ctxA=AC||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,sr);const out=ctxA.createBuffer(ch,i1-i0,sr);for(let k=0;k<ch;k++){const s=buf.getChannelData(k).slice(i0,i1);if(reverse)s.reverse();out.copyToChannel(s,k)}return out}
async function makeWave(L){if(!L._url||L._wave)return;try{const buf=await decodeMedia(L._url),d=buf.getChannelData(0),n=300,step=Math.max(1,Math.floor(d.length/n));const c=document.createElement('canvas');c.width=n;c.height=28;const x=c.getContext('2d');x.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<Math.min(d.length,(i+1)*step);j+=8)m=Math.max(m,Math.abs(d[j]));const h=Math.max(1,m*26);x.fillRect(i,14-h/2,1,h)}L._wave=c.toDataURL();if(!L.srcDur||!isFinite(L.srcDur))L.srcDur=buf.duration;renderTimeline()}catch(e){}}
async function extractAudio(c,download){if(!c||c.type!=='video')return toast('Photo mein audio nahi hota');toast('Audio nikal rahe hain…');let buf;try{buf=await decodeMedia(c.url)}catch(e){return toast('Is video ka audio decode nahi ho saka (shayad isme audio hai hi nahi).',4000)}
 const out=sliceBuf(buf,c.tin,c.tout,false),wav=wavBlob(out);if(download)return saveBlob(wav,`GyanCut_audio_${stamp()}.wav`);
 const f=new File([wav],(c.name||'audio')+'.wav',{type:'audio/wav'});const L=mediaLayerFromFile(f,'audio');L._new=0;L.name='Audio: '+String(c.name).slice(0,14);L.start=offsetOf(S.clips.indexOf(c));L.speed=c.speed;L.dur=len(c);L.srcDur=out.duration;c.vol=0;insertLayer(L);S.selL=null;commit();refresh();renderPanel();toast('Audio alag track par aa gaya. Clip ka original audio mute hua (Undo se wapas).',4000)}

/* ---------- voice-over ---------- */
let voiceRec=null,voiceChunks=[],voiceStart=0,voiceStream=null,voiceT0=0;
async function startVoice(){if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return micFail('API');try{voiceStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch(e){return micFail(e.name||e.message)}
 ensureAudio();const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch(e){return false}})||'';
 voiceRec=new MediaRecorder(voiceStream,mime?{mimeType:mime}:{});voiceChunks=[];voiceRec.ondataavailable=e=>{if(e.data.size)voiceChunks.push(e.data)};voiceRec.onstop=finishVoice;voiceStart=S.t;voiceT0=performance.now();if(oGain)oGain.gain.value=0;voiceRec.start(500);if(endTime()>S.t+.1)play();renderPanel()}
function micFail(why){modal(`<h3>Microphone nahi chala</h3><p class="hint" style="font-size:14px">Mic ki permission nahi mili ya ye page mic use nahi kar sakta (${esc(why)}). Claude ke andar wale page par mic aksar block rehta hai. GitHub wale link par Chrome mein kholo aur mic ki permission do.</p><div class="row"><button class="btn" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal)}
function stopVoice(){if(voiceRec&&voiceRec.state==='recording')voiceRec.stop();pause()}
function finishVoice(){try{voiceStream.getTracks().forEach(t=>t.stop())}catch(e){}if(oGain)oGain.gain.value=1;const secs=(performance.now()-voiceT0)/1000;const blob=new Blob(voiceChunks,{type:(voiceRec&&voiceRec.mimeType)||'audio/webm'});voiceRec=null;if(!blob.size){renderPanel();return toast('Recording khaali thi')}
 const f=new File([blob],'voice.'+(blob.type.includes('mp4')?'m4a':'webm'),{type:blob.type});const L=mediaLayerFromFile(f,'voice');L._new=0;L.start=voiceStart;L.dur=Math.max(.3,secs);insertLayer(L);S.selL=L.id;commit();refresh();openLayerPanel(L,'Audio');toast('Voice-over ki nayi track bani')}

/* ---------- reverse ---------- */
function reverseDialog(c){if(!c||c.type!=='video')return toast('Reverse sirf video clip par hota hai');if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return toast('Is browser mein reverse nahi ho sakta. Chrome use karo.');const D=c.tout-c.tin;
 modal(`<h3>Reverse</h3><p class="hint" style="font-size:14px">Clip ${D.toFixed(1)}s ki hai. Isme lagbhag ${Math.ceil(D*2.3+2)} second lagenge, tab tak screen on rakho. Original clip safe rahegi (Undo se wapas aa jayegi).</p><div class="lbl">Audio</div><div class="chips">${chip('ra','reverse','Audio bhi ulta',1)}${chip('ra','keep','Audio seedha',0)}${chip('ra','mute','Bina audio',0)}</div>${D>60?'<p class="hint" style="color:#ffb4c2">Lambi clip: memory bachane ke liye 540p mein banegi.</p>':''}<div class="row"><button class="btn pr" id="rGo">Reverse karo</button><button class="btn" id="rNo">Cancel</button></div>`,()=>{let am='reverse';document.querySelectorAll('[data-ra]').forEach(b=>b.onclick=()=>{am=b.dataset.ra;document.querySelectorAll('[data-ra]').forEach(x=>x.classList.toggle('on',x===b))});$('#rNo').onclick=closeModal;$('#rGo').onclick=()=>doReverse(c,am)})}
async function doReverse(c,am){pause();ensureAudio();let cancel=false;const prog=(p,t)=>{const b=$('#rBar');if(b){b.style.width=Math.round(p*100)+'%';$('#rTxt').textContent=t}};
 modal(`<h3>Reverse ho raha hai…</h3><div class="bar"><i id="rBar"></i></div><p id="rTxt" class="hint">Shuru…</p><div class="row"><button class="btn dg" id="rCan">Cancel</button></div>`,()=>$('#rCan').onclick=()=>{cancel=true});
 let v=null;try{
  v=mkVideo(c.url);v.muted=true;await new Promise((res,rej)=>{if(v.readyState>=1)return res();v.onloadedmetadata=res;v.onerror=()=>rej(new Error('Ye video browser mein decode nahi ho rahi'));setTimeout(()=>rej(new Error('Video load nahi hui')),12000)});
  const a=c.tin,b=Math.min(c.tout,isFinite(v.duration)?v.duration:c.tout),D=b-a;if(D<.2)throw new Error('Clip bahut chhoti hai');
  const maxS=D>60?540:720,s=Math.min(1,maxS/Math.max(v.videoWidth,v.videoHeight)),cw=Math.max(2,Math.round(v.videoWidth*s/2)*2),ch=Math.max(2,Math.round(v.videoHeight*s/2)*2);
  const cap=document.createElement('canvas');cap.width=cw;cap.height=ch;const cx=cap.getContext('2d');const frames=[];let pending=0;
  await seekP(v,a);
  if('requestVideoFrameCallback' in HTMLVideoElement.prototype){
   await new Promise((res,rej)=>{let done=false;const fin=()=>{if(!done){done=true;v.pause();res()}};
    const cb=(now,meta)=>{if(done)return;if(cancel)return fin();const mt=meta.mediaTime;if(mt>=b-.001||v.ended)return fin();cx.drawImage(v,0,0,cw,ch);pending++;cap.toBlob(bl=>{pending--;if(bl)frames.push({t:mt,b:bl});if(v.paused&&!done&&pending<3)v.play().catch(()=>{})},'image/jpeg',.86);if(pending>6)v.pause();prog(.5*clamp((mt-a)/D,0,1),'Frames padh rahe hain… '+frames.length);v.requestVideoFrameCallback(cb)};
    v.requestVideoFrameCallback(cb);v.onended=fin;const watch=setInterval(()=>{if(done)return clearInterval(watch);if(v.currentTime>=b-.02)fin()},200);v.play().catch(e=>rej(new Error('Video play nahi hui: '+e.message)))});
  }else{for(let t=a;t<b&&!cancel;t+=1/24){await seekP(v,t);cx.drawImage(v,0,0,cw,ch);const bl=await new Promise(r=>cap.toBlob(r,'image/jpeg',.86));if(bl)frames.push({t,b:bl});prog(.5*(t-a)/D,'Frames padh rahe hain… '+frames.length)}}
  while(pending>0)await new Promise(r=>setTimeout(r,30));
  if(cancel)throw new Error('cancel');
  frames.sort((x,y)=>x.t-y.t);if(frames.length<2)throw new Error('Frames nahi mile. Ye video format browser padh nahi pa raha.');
  let abuf=null;if(am!=='mute'){try{prog(.5,'Audio padh rahe hain…');const full=await decodeMedia(c.url);abuf=sliceBuf(full,a,b,am==='reverse')}catch(e){toast('Audio decode nahi hua, bina audio ke banega')}}
  const out=document.createElement('canvas');out.width=cw;out.height=ch;const ox=out.getContext('2d');const list=frames.slice().reverse();
  const bm=new Map();const getBM=async i=>{if(bm.has(i))return bm.get(i);const p=createImageBitmap(list[i].b);bm.set(i,p);return p};
  ox.drawImage(await getBM(0),0,0);
  const vs=out.captureStream(30),ad=AC.createMediaStreamDestination();let src=null;if(abuf){src=AC.createBufferSource();src.buffer=abuf;src.connect(ad)}
  const ms=new MediaStream([...vs.getVideoTracks(),...(abuf?ad.stream.getAudioTracks():[])]);const mime=pickMime('auto');const r=new MediaRecorder(ms,mime?{mimeType:mime,videoBitsPerSecond:8e6}:{});const chunks=[];r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const stopped=new Promise(res=>r.onstop=res);
  r.start(500);if(src)src.start();const t0=performance.now();let idx=0,drawn=-1;
  while(true){if(cancel)break;const el=(performance.now()-t0)/1000;if(el>=D)break;while(idx+1<list.length&&(b-list[idx+1].t)<=el)idx++;for(let k=idx;k<Math.min(list.length,idx+4);k++)getBM(k);if(drawn!==idx){ox.drawImage(await getBM(idx),0,0);drawn=idx;for(const k of[...bm.keys()])if(k<idx-1){bm.get(k).then(x=>x.close&&x.close());bm.delete(k)}}prog(.5+.5*el/D,'Ulta video ban raha hai… '+Math.round(el/D*100)+'%');await new Promise(r2=>requestAnimationFrame(r2))}
  r.stop();if(src)try{src.stop()}catch(e){}await stopped;
  if(cancel)throw new Error('cancel');
  const blob=new Blob(chunks,{type:(r.mimeType||mime||'video/webm').split(';')[0]});const okv=await verifyBlob(blob);if(!okv||!okv.w)throw new Error('Bana hua video khul nahi raha');
  const p=clipData(c);delete p.id;Object.assign(p,{tin:0,tout:D,dur:D,mid:storeMedia(blob,'reverse.'+(blob.type.includes('mp4')?'mp4':'webm'),blob.type),thumb:'',thumbC:null,strip:null});
  const n=makeClip(null,okv.url,'video',p);n.name=String(c.name).replace(/ \(reverse\)$/,'')+' (reverse)';if(am!=='keep'&&am!=='reverse')n.vol=0;
  const i=S.clips.indexOf(c);if(i>=0)S.clips.splice(i,1,n);S.sel=i;commit();refresh();closeModal();toast('Reverse ho gaya. Original clip Undo se wapas aa sakti hai.',4000)
 }catch(e){if(e.message==='cancel'){closeModal();toast('Reverse cancel kiya')}else modal(`<h3>Reverse nahi ho saka</h3><p class="hint" style="font-size:14px">${esc(e.message||String(e))}</p><p class="hint">Original clip waisi hi hai.</p><div class="row"><button class="btn" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal)}
 finally{if(v){v.pause();v.removeAttribute('src');v.load();v.remove()}}}

/* ---------- auto track (template matching on main video) ---------- */
async function autoTrack(L){const ci=locate(S.t).i,c0=S.clips[ci];if(!c0||c0.type!=='video'||S.t>total())return toast('Auto track sirf main video clip par chalta hai');pause();
 const t0=S.t,tEnd=Math.min(L.start+L.dur,offsetOf(ci)+len(c0));if(tEnd-t0<.2)return toast('Is clip mein aage samay kam hai');
 let cancel=false;modal(`<h3>Tracking…</h3><div class="bar"><i id="kBar"></i></div><p class="hint" id="kTxt"></p><div class="row"><button class="btn dg" id="kCan">Roko</button></div>`,()=>$('#kCan').onclick=()=>{cancel=true});
 const v=mkVideo(c0.url);v.muted=true;await new Promise(r=>{if(v.readyState>=1)return r();v.onloadedmetadata=r;setTimeout(r,8000)});
 const W=cv.width,H=cv.height,sw=Math.round(W/4),sh=Math.round(H/4),tc=document.createElement('canvas');tc.width=sw;tc.height=sh;const tx=tc.getContext('2d',{willReadFrequently:true});const proxy=Object.assign({},c0,{el:v,_missing:0});
 const gray=async t=>{await seekP(v,c0.tin+(t-offsetOf(ci))*c0.speed);drawClipTo(tx,proxy,sw,sh);const d=tx.getImageData(0,0,sw,sh).data,g=new Float32Array(sw*sh);for(let i=0;i<g.length;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return g};
 const st=lst(L,t0);let cx=st.x*sw,cy=st.y*sh;const bx0=L._box,fw=bx0?bx0.w/W:(st.w||.15),fh=bx0?bx0.h/H:(st.h||.1);const tw=clamp(Math.round(fw*sw),6,sw/2),th=clamp(Math.round(fh*sh),6,sh/2);
 let g=await gray(t0);let tpl=new Float32Array(tw*th);const grab=(g,x,y)=>{const o=new Float32Array(tw*th);for(let j=0;j<th;j++)for(let i=0;i<tw;i++){const X=clamp(Math.round(x-tw/2+i),0,sw-1),Y=clamp(Math.round(y-th/2+j),0,sh-1);o[j*tw+i]=g[Y*sw+X]}return o};tpl=grab(g,cx,cy);
 const lt0=t0-L.start;for(const p of['x','y']){L.kf[p]=(L.kf[p]||[]).filter(k=>k.t<lt0-.01);L.kf[p].push({t:lt0,v:p==='x'?st.x:st.y})}
 const R=Math.max(5,Math.round(sw*.07)),dt=.1;let n=0,lost=0;
 for(let t=t0+dt;t<=tEnd&&!cancel;t+=dt){g=await gray(t);let best=1e18,bx=cx,by=cy;for(let oy=-R;oy<=R;oy++)for(let ox=-R;ox<=R;ox++){const x0=cx+ox,y0=cy+oy;let sad=0;for(let j=0;j<th;j+=2){const Y=clamp(Math.round(y0-th/2+j),0,sh-1);for(let i=0;i<tw;i+=2){const X=clamp(Math.round(x0-tw/2+i),0,sw-1);sad+=Math.abs(g[Y*sw+X]-tpl[j*tw+i])}if(sad>best)break}if(sad<best){best=sad;bx=x0;by=y0}}
  const avg=best/((tw/2)*(th/2));if(avg>45)lost++;cx=bx;cy=by;const nw=grab(g,cx,cy);for(let i=0;i<tpl.length;i++)tpl[i]=tpl[i]*.75+nw[i]*.25;
  const lt=t-L.start;L.kf.x.push({t:lt,v:cx/sw});L.kf.y.push({t:lt,v:cy/sh});n++;const pb=$('#kBar');if(pb){pb.style.width=Math.round((t-t0)/(tEnd-t0)*100)+'%';$('#kTxt').textContent=`${n} frames track hue`}}
 for(const p of AP.blur)if(!L.kf[p]&&p!=='x'&&p!=='y'){}v.removeAttribute('src');v.load();v.remove();closeModal();commit();refresh();toast(lost>n*.3?`Tracking ho gayi, par ${lost} jagah pakki nahi. Preview dekh kar zaroorat ho to keyframe theek karo.`:`Tracking ho gayi: ${n} keyframes lage`,4500)}

/* ---------- export ---------- */
let rec=null,chunks=[],cancelled=false,wake=null,expStart=0,expLastT=0,expLastWall=0,expOpts=null,stallTimer=0;
function dimsFor(short){const ar=S.aspect==='custom'?S.custom:S.aspect.split(':').map(Number);let w,h;if(ar[0]<=ar[1]){w=short;h=Math.round(short*ar[1]/ar[0])}else{h=short;w=Math.round(short*ar[0]/ar[1])}return[w+w%2,h+h%2]}
async function detectCaps(){const C={mp4:!!pickMime('mp4'),webm:!!pickMime('webm'),rec:!!(window.MediaRecorder&&cv.captureStream),maxTex:GLE?GLE.maxTex:4096,mem:navigator.deviceMemory||0,cores:navigator.hardwareConcurrency||0,mobile:isMobile,ve:'VideoEncoder' in window,res:[]};
 for(const r of[720,1080,1440,2160]){const[w,h]=dimsFor(r),o={r,w,h,ok:true,why:'',fps60:false};
  if(Math.max(w,h)>C.maxTex){o.ok=false;o.why='GPU limit ('+C.maxTex+'px)'}
  else if(C.mem&&C.mem<=2&&r>720){o.ok=false;o.why='Phone ki memory kam hai'}
  else if(C.mem&&C.mem<=4&&r>1080){o.ok=false;o.why='Memory kam hai'}
  else if(C.mobile&&r>1080&&!(C.mem>=8)){o.ok=false;o.why='Phone par real-time export ke liye bahut bhaari'}
  if(o.ok&&C.ve){const lv=r<=1080?'640028':r<=1440?'640032':'640033';const test=async fps=>{for(const codec of[`avc1.${lv}`,r<=1080?'vp09.00.40.08':'vp09.00.51.08']){try{const s=await VideoEncoder.isConfigSupported({codec,width:w,height:h,framerate:fps,bitrate:Math.min(60e6,w*h*fps*.12)});if(s&&s.supported)return true}catch(e){}}return false};
   if(!(await test(30))){o.ok=false;o.why='Encoder support nahi karta'}else o.fps60=await test(60)&&!(C.mem&&C.mem<4)&&(C.cores===0||C.cores>=4)}
  else if(o.ok&&!C.ve&&r>1080){o.ok=false;o.why='Is browser mein jaanch nahi ho sakti'}
  else if(o.ok&&!C.ve)o.fps60=r<=1080&&!C.mobile;
  C.res.push(o)}
 const okR=C.res.filter(x=>x.ok).map(x=>x.r);C.rec1=C.mobile?(okR.includes(1080)?1080:720):(okR.includes(1080)?1080:720);return C}
$('#exportBtn').onclick=async()=>{if(!endTime())return toast('Pehle video add karo');if(!window.MediaRecorder||!cv.captureStream)return modal(`<h3>Export nahi ho sakta</h3><p class="hint" style="font-size:14px">Ye browser video record (MediaRecorder) support nahi karta. Android par Chrome ya desktop par Chrome/Edge use karo.</p><div class="row"><button class="btn" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal);
 modal('<h3>Export</h3><p class="hint">Device ki capability jaanch rahe hain…</p>');const C=await detectCaps();const o={res:S.exp.res&&C.res.find(x=>x.r===S.exp.res&&x.ok)?S.exp.res:C.rec1,fps:S.exp.fps,q:S.exp.q,fmt:S.exp.fmt==='auto'?(C.webm?'webm':'mp4'):S.exp.fmt};if(o.fmt==='mp4'&&!C.mp4)o.fmt='webm';if(o.fmt==='webm'&&!C.webm&&C.mp4)o.fmt='mp4';
 const draw=()=>{const R=C.res.find(x=>x.r===o.res);if(o.fps===60&&!(R&&R.fps60))o.fps=30;
  $('#mbox').innerHTML=`<h3>Export</h3><div class="lbl">Resolution</div><div class="chips" style="flex-wrap:wrap">${C.res.map(x=>`<button class="chip ${o.res===x.r?'on':''}" data-r="${x.r}" ${x.ok?'':'disabled style="opacity:.4"'}>${x.r===2160?'4K':x.r+'p'} <small>${x.w}×${x.h}</small>${x.r===C.rec1?' ★':''}</button>`).join('')}</div>${C.res.filter(x=>!x.ok).map(x=>`<p class="hint">${x.r===2160?'4K':x.r+'p'}: ${esc(x.why)}</p>`).join('')}
  <div class="lbl">FPS</div><div class="chips">${chip('f',30,'30 FPS',o.fps===30)}<button class="chip ${o.fps===60?'on':''}" data-f="60" ${R&&R.fps60?'':'disabled style="opacity:.4"'}>60 FPS</button></div>
  <div class="lbl">Quality (bitrate)</div><div class="chips">${chip('q','low','Kam (chhoti file)',o.q==='low')}${chip('q','med','Medium',o.q==='med')}${chip('q','high','High',o.q==='high')}</div>
  <div class="lbl">Format</div><div class="chips">${C.webm?chip('fm','webm','WebM ★',o.fmt==='webm'):''}${C.mp4?chip('fm','mp4','MP4',o.fmt==='mp4'):''}</div>${!C.mp4?'<p class="hint">Is browser mein MP4 recording nahi hai, isliye sirf WebM banega (YouTube par seedha upload hota hai).</p>':'<p class="hint">MP4 isliye dikh raha hai kyunki ye browser MP4 recording sach mein support karta hai. Android Chrome par WebM sabse bharosemand hai.</p>'}
  <p class="hint">★ = is device ke liye sujhaav. Video ${fmt(endTime())} ka hai, export real-time hota hai (utna hi time). Bhaari effects ya 60 FPS par purane phone mein frames chhoot sakte hain.</p>
  <div class="row"><button class="btn pr" id="eGo">Export shuru karo</button><button class="btn" id="eNo">Cancel</button></div>`;
  document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{o.res=+b.dataset.r;draw()});document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{o.fps=+b.dataset.f;draw()});document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{o.q=b.dataset.q;draw()});document.querySelectorAll('[data-fm]').forEach(b=>b.onclick=()=>{o.fmt=b.dataset.fm;draw()});
  $('#eNo').onclick=closeModal;$('#eGo').onclick=()=>{S.exp={res:o.res,fps:o.fps,q:o.q,fmt:o.fmt};startExport(o)}};draw()};
function expFail(msg){try{if(rec&&rec.state==='recording'){cancelled=true;rec.stop()}}catch(e){}rec=null;clearInterval(stallTimer);setSize();pause();try{wake&&wake.release()}catch(e){}modal(`<h3>Export nahi ho saka</h3><p class="hint" style="font-size:14px">${esc(msg)}</p><p class="hint">Aapka project safe hai. Kam resolution ya 30 FPS se dobara try karo.</p><div class="row"><button class="btn" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal)}
async function startExport(o){pause();ensureAudio();closePanel(true);S.sel=-1;S.selL=null;refresh();setSize(o.res);if(cv.width<2)return expFail('Canvas nahi bana');
 const mime=pickMime(o.fmt);const bpp={low:.05,med:.09,high:.15}[o.q]||.12;const br=Math.round(Math.min(60e6,Math.max(2e6,cv.width*cv.height*o.fps*bpp)));
 let stream;try{const tracks=[...cv.captureStream(o.fps).getVideoTracks()];if(dest)tracks.push(...dest.stream.getAudioTracks());stream=new MediaStream(tracks);rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:br,audioBitsPerSecond:192000}:{})}catch(e){return expFail('Recorder shuru nahi hua: '+e.message)}
 chunks=[];cancelled=false;expOpts=o;rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};rec.onerror=e=>expFail('Recording error: '+((e.error&&e.error.message)||'unknown'));
 rec.onstop=async()=>{clearInterval(stallTimer);try{wake&&wake.release()}catch(e){}wake=null;const r0=rec;rec=null;setSize();if(cancelled){closeModal();return}
  const type=((r0&&r0.mimeType)||mime||'video/webm').split(';')[0],ext=type.includes('mp4')?'mp4':'webm',blob=new Blob(chunks,{type});
  modal('<h3>File check ho rahi hai…</h3>');const v=await verifyBlob(blob);if(!v||!v.w)return expFail('Video file bani par khul nahi rahi. Dobara try karo.');
  const took=((performance.now()-expStart)/1000).toFixed(0);
  modal(`<h3>Video taiyaar hai ✓</h3><video id="mVid" controls playsinline></video><div class="row"><button class="btn pr" id="mDl">Download ⬇</button><button class="btn" id="mCl">Band karo</button></div><p class="hint">${v.w}×${v.h} • ${o.fps} FPS • ${ext.toUpperCase()} • ${(blob.size/1048576).toFixed(1)} MB • ${took}s laga${ext==='webm'?' • YouTube par WebM seedha upload hota hai.':''}</p>`,()=>{$('#mVid').src=v.url;$('#mDl').onclick=()=>saveBlob(blob,`GyanCut_${stamp()}.${ext}`);$('#mCl').onclick=()=>{$('#mVid').pause();closeModal()}})};
 modal(`<h3>Video ban raha hai…</h3><div class="bar"><i id="mBar"></i></div><p id="mPct" style="text-align:center">0%</p><p class="hint" id="mEta"></p><p class="hint">Screen on rakho, app band mat karo.</p><div class="row"><button class="btn dg" id="mCan">Cancel</button></div>`,()=>$('#mCan').onclick=()=>{cancelled=true;pause();if(rec&&rec.state==='recording')rec.stop()});
 try{wake=await navigator.wakeLock?.request('screen')}catch(e){}
 S.t=0;expStart=performance.now();expLastT=0;expLastWall=expStart;try{rec.start(1000)}catch(e){return expFail('Recorder start nahi hua: '+e.message)}play();
 stallTimer=setInterval(()=>{if(!rec)return clearInterval(stallTimer);if(S.t>expLastT+.05){expLastT=S.t;expLastWall=performance.now()}else if(performance.now()-expLastWall>10000)expFail('Video 10 second se aage nahi badha (shayad koi clip decode nahi ho rahi).')},1000)}
function expProgress(){const T=endTime()||1,p=clamp(S.t/T,0,1),b=$('#mBar');if(!b)return;b.style.width=(p*100)+'%';$('#mPct').textContent=Math.round(p*100)+'%';const el=(performance.now()-expStart)/1000;if(p>.03)$('#mEta').textContent='Lagbhag '+Math.max(0,Math.round(el/p-el))+' second baaki'}

/* ---------- projects (IndexedDB) ---------- */
let saveWarned=false;
function projJSON(){return{v:4,name:S.projName,aspect:S.aspect,custom:S.custom,wm:S.wm,wmText:S.wmText,videoVol:S.videoVol,exp:S.exp,clips:S.clips.map(clipData),layers:S.layers.map(ser),t:S.t}}
function smallThumb(){try{const c=document.createElement('canvas'),s=Math.min(1,120/Math.max(cv.width,cv.height));c.width=Math.max(1,cv.width*s|0);c.height=Math.max(1,cv.height*s|0);c.getContext('2d').drawImage(cv,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.6)}catch(e){return''}}
async function autoSave(force){if(!S.clips.length&&!S.layers.length&&!force)return;try{if(!S.projId){S.projId='p'+Date.now().toString(36);S.projName=S.projName||('Project '+new Date().toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}))}await DB.put('projects',{id:S.projId,name:S.projName,updated:Date.now(),thumb:smallThumb(),data:JSON.stringify(projJSON())});try{localStorage.setItem('gyancut_last',S.projId)}catch(e){}return true}catch(e){if(!saveWarned){saveWarned=true;toast('Project browser mein save nahi ho paya (storage band ya bhari hai).',4500)}return false}}
function clearProject(){pause();S.clips.forEach(c=>{if(c.el&&c.el.pause){c.el.pause()}});S.layers.forEach(L=>{if(L._el&&L._el.pause)L._el.pause();if(L._eng)L._eng.destroy()});kEng.clear();S.clips=[];S.layers=[];S.sel=-1;S.selL=null;S.t=0;closePanel(true);HIST=[];hi=-1}
async function loadProject(id){let r;try{r=await DB.get('projects',id)}catch(e){r=null}if(!r)return toast('Project nahi mila');let d;try{d=JSON.parse(r.data)}catch(e){return toast('Project file kharab hai')}
 clearProject();S.projId=id;S.projName=r.name;Object.assign(S,{aspect:d.aspect||'9:16',custom:d.custom||[2,3],wm:d.wm!==false,wmText:d.wmText??S.wmText,videoVol:d.videoVol??1,exp:d.exp||S.exp});
 const missing=[];let maxId=0;
 for(const cd of d.clips||[]){maxId=Math.max(maxId,cd.id);let url=cd.mid?await getMediaURL(cd.mid):null;const c=makeClip(null,url||'',cd.type,Object.assign({},cd,{tout:cd.tout??null}));c.id=cd.id;pool.set(c.id,c);if(!url){c._missing=1;missing.push(cd.name||'clip')}S.clips.push(c)}
 for(const ld of d.layers||[]){maxId=Math.max(maxId,ld.id);const L=deep(ld);lpool.set(L.id,L);if(L.mid){const url=await getMediaURL(L.mid);if(url)attachMedia(L,url);else{L._missing=1;missing.push(L.name)}}S.layers.push(L)}
 uidN=Math.max(uidN,maxId)+1;setSize();commit();refresh();seekTo(d.t||0);try{localStorage.setItem('gyancut_last',id)}catch(e){}
 if(missing.length)modal(`<h3>Kuch media nahi mila</h3><p class="hint" style="font-size:14px">Ye files browser storage mein nahi mili (shayad storage clear hua): ${missing.map(esc).join(', ')}.</p><p class="hint">Baaki editing (text, effects, timing) wapas aa gayi hai. Gayab clip ko delete karke file dobara add karo.</p><div class="row"><button class="btn" id="mx">Theek hai</button></div>`,()=>$('#mx').onclick=closeModal);else toast('Project khul gaya: '+r.name)}
async function gcMedia(){try{const ps=await DB.all('projects'),keep=new Set();const add=j=>{try{const d=typeof j==='string'?JSON.parse(j):j;(d.clips||[]).forEach(c=>{if(c.mid)keep.add(c.mid);if(c.ck&&c.ck.bgMid)keep.add(c.ck.bgMid)});(d.layers||[]).forEach(l=>{if(l.mid)keep.add(l.mid)})}catch(e){}};ps.forEach(p=>add(p.data));add(projJSON());const ms=await DB.all('media');for(const m of ms)if(!keep.has(m.id))await DB.del('media',m.id)}catch(e){}}
async function openProjects(){let list=[];try{list=(await DB.all('projects')).sort((a,b)=>b.updated-a.updated)}catch(e){}
 modal(`<h3>📁 Projects</h3><div class="row" style="margin-top:0"><button class="btn pr" id="pNew">＋ Naya project</button><button class="btn" id="pSave">💾 Abhi save karo</button></div><div class="lbl">Naam (abhi wala)</div><input class="tin" id="pName" value="${esc(S.projName||'')}" placeholder="Project ka naam"><div class="plist">${list.length?list.map(p=>`<div class="pit ${p.id===S.projId?'cur':''}"><img src="${p.thumb||''}" alt=""><div class="pin"><b>${esc(p.name)}</b><small>${new Date(p.updated).toLocaleString('en-IN')}</small><div class="row" style="margin-top:6px"><button class="btn" data-po="${p.id}">Kholo</button><button class="btn" data-pr="${p.id}">Rename</button><button class="btn" data-pd="${p.id}">Copy</button><button class="btn dg" data-px="${p.id}">Delete</button></div></div></div>`).join(''):'<p class="hint">Abhi koi saved project nahi hai.</p>'}</div><p class="hint">Projects isi browser mein save hote hain (videos bhi). Browser data clear karne par mit jayenge.</p><div class="row"><button class="btn" id="mx">Band karo</button></div>`,()=>{
  $('#mx').onclick=closeModal;const nm=$('#pName');nm.onchange=()=>{S.projName=nm.value.trim()||S.projName;autoSave(true)};
  $('#pSave').onclick=async()=>{S.projName=nm.value.trim()||S.projName;const ok=await autoSave(true);toast(ok?'Save ho gaya':'Save nahi hua');openProjects()};
  $('#pNew').onclick=async()=>{if(S.clips.length||S.layers.length)await autoSave(true);clearProject();S.projId=null;S.projName='';try{localStorage.removeItem('gyancut_last')}catch(e){}setSize();commit();refresh();closeModal();toast('Naya project')};
  document.querySelectorAll('[data-po]').forEach(b=>b.onclick=async()=>{if(S.projId!==b.dataset.po&&(S.clips.length||S.layers.length))await autoSave(true);closeModal();loadProject(b.dataset.po)});
  document.querySelectorAll('[data-pr]').forEach(b=>b.onclick=async()=>{const p=list.find(x=>x.id===b.dataset.pr);const row=b.closest('.pin');row.querySelector('b').outerHTML=`<input class="tin" value="${esc(p.name)}" id="rn_${p.id}">`;const inp=$('#rn_'+p.id);inp.focus();inp.onchange=async()=>{p.name=inp.value.trim()||p.name;await DB.put('projects',p);if(p.id===S.projId)S.projName=p.name;openProjects()}});
  document.querySelectorAll('[data-pd]').forEach(b=>b.onclick=async()=>{const p=list.find(x=>x.id===b.dataset.pd);await DB.put('projects',{...p,id:'p'+Date.now().toString(36),name:p.name+' (copy)',updated:Date.now()});openProjects()});
  document.querySelectorAll('[data-px]').forEach(b=>b.onclick=()=>{const p=list.find(x=>x.id===b.dataset.px);b.outerHTML=`<button class="btn dg" id="cx_${p.id}">Pakka delete?</button>`;$('#cx_'+p.id).onclick=async()=>{await DB.del('projects',p.id);if(p.id===S.projId){S.projId=null;try{localStorage.removeItem('gyancut_last')}catch(e){}}await gcMedia();openProjects()}})})}
async function checkRecovery(){let last=null;try{last=localStorage.getItem('gyancut_last')}catch(e){}if(!last)return;let r=null;try{r=await DB.get('projects',last)}catch(e){}if(!r||S.clips.length||S.layers.length)return;
 modal(`<h3>Pichla project mila</h3><div class="pit"><img src="${r.thumb||''}" alt=""><div class="pin"><b>${esc(r.name)}</b><small>${new Date(r.updated).toLocaleString('en-IN')}</small></div></div><div class="row"><button class="btn pr" id="rcY">Kholo</button><button class="btn" id="rcN">Naya shuru karo</button></div>`,()=>{$('#rcY').onclick=()=>{closeModal();loadProject(last)};$('#rcN').onclick=()=>{closeModal();try{localStorage.removeItem('gyancut_last')}catch(e){}}})}

/* ===================== ARROW SYSTEM: move the selected object on the preview =====================
   Up / Down / Left / Right only change the chosen object's position on the canvas (and its rotate / size).
   They never move the timeline, a clip's time, or the playhead.
   Works for: Text, Sticker, Photo layer, Video overlay (PiP), Blur, Cleanup, and the main-track clip (Position tool). */
const NP={mode:'fine',fine:2,fast:20};
try{Object.assign(NP,JSON.parse(localStorage.getItem('gyancut_nudge')||'{}'))}catch(e){}
if(NP.mode!=='fast')NP.mode='fine';if(![1,2].includes(NP.fine))NP.fine=2;if(![10,20,50,100].includes(NP.fast))NP.fast=20;
const saveNP=()=>{try{localStorage.setItem('gyancut_nudge',JSON.stringify(NP))}catch(e){}};
const NP_HOME={text:[.5,.3],sticker:[.5,.45],video:[.7,.3],image:[.5,.5],blur:[.5,.4],clean:[.5,.4]};
const NP_WH={blur:[.4,.18],clean:[.22,.08]};
const refWH=()=>dimsFor(1080);
const isRegion=L=>L.kind==='blur'||L.kind==='clean';
let npHold=null,npCT=0,npGT=0,npLast=0;

/* which object the pad controls: the selected layer (Position tab) or the selected main clip (Position panel) */
function npTarget(){
 if(S.panel==='move'){const c=selClip();return c?{c}:null}
 if(S.panel==='L'){const L=selLayer();return L&&VIS[L.kind]?{L}:null}
 return null}
const npLt=L=>clamp(S.t-L.start,0,L.dur);
function npGet(T){if(T.L){const lt=npLt(T.L);return{x:kv(T.L,'x',lt),y:kv(T.L,'y',lt)}}return{x:.5+(T.c.px||0)*.5,y:.5+(T.c.py||0)*.5}}
function npSet(T,x,y){x=clamp(x,-.5,1.5);y=clamp(y,-.5,1.5);if(T.L){setP(T.L,'x',x);setP(T.L,'y',y)}else{T.c.px=(x-.5)*2;T.c.py=(y-.5)*2}}
function npLocked(T){if(T.L&&T.L.locked){toast('Ye layer locked hai. Pehle Unlock karo.');return true}return false}
const npWrap=a=>{a=((a+180)%360+360)%360-180;return a===-180?180:a};

/* one step of movement; dx/dy are -1, 0 or 1; mult speeds up a long hold in Fine mode */
function npMove(dx,dy,mult){const T=npTarget();if(!T||npLocked(T))return;if(S.playing)pause();
 const[RW,RH]=refWH(),p=npGet(T),s=(NP.mode==='fast'?NP.fast:NP.fine)*(mult||1);
 npSet(T,dx?(Math.round(p.x*RW)+dx*s)/RW:p.x,dy?(Math.round(p.y*RH)+dy*s)/RH:p.y);npAfter(T)}
function npRotate(dir,mult){const T=npTarget();if(!T||!T.L||npLocked(T))return;if(S.playing)pause();const L=T.L,fast=NP.mode==='fast';
 const cur=isRegion(L)?(L.rot||0):kv(L,'rot',npLt(L));
 let v=fast?(dir>0?Math.floor(cur/15+1e-6)*15+15:Math.ceil(cur/15-1e-6)*15-15):Math.round(cur)+dir*(mult||1);v=npWrap(v);
 if(isRegion(L))L.rot=v;else setP(L,'rot',v);npAfter(T)}
function npScale(dir,mult){const T=npTarget();if(!T||npLocked(T))return;if(S.playing)pause();const fast=NP.mode==='fast',m=mult||1;
 if(T.c){const c=T.c;c.zoom=clamp(Math.round(((c.zoom||1)+dir*(fast?.1:.01)*m)*100)/100,1,3);npAfter(T);return}
 const L=T.L,lt=npLt(L);
 if(isRegion(L)){const f=1+dir*(fast?.1:.02)*m;setP(L,'w',clamp(kv(L,'w',lt)*f,.02,1.2));setP(L,'h',clamp(kv(L,'h',lt)*f,.02,1.2))}
 else setP(L,'scale',clamp(Math.round((kv(L,'scale',lt)+dir*(fast?.1:.01)*m)*100)/100,.05,8));
 npAfter(T)}
function npCenter(axis){const T=npTarget();if(!T||npLocked(T))return;if(S.playing)pause();const p=npGet(T);npSet(T,axis==='y'?p.x:.5,axis==='x'?p.y:.5);npAfter(T);npCommit()}
function npReset(what){const T=npTarget();if(!T||npLocked(T))return;if(S.playing)pause();
 if(T.c){if(what==='size')T.c.zoom=1;else{T.c.px=0;T.c.py=0}}
 else{const L=T.L;if(what==='pos'){const h=NP_HOME[L.kind]||[.5,.5];npSet(T,h[0],h[1])}
  else if(what==='rot'){if(isRegion(L))L.rot=0;else setP(L,'rot',0)}
  else if(what==='size'){if(isRegion(L)){const d=NP_WH[L.kind];setP(L,'w',d[0]);setP(L,'h',d[1])}else setP(L,'scale',1)}}
 npAfter(T);npCommit()}
function npAfter(T){const p=npGet(T);guide.x=Math.abs(p.x-.5)<.0006;guide.y=Math.abs(p.y-.5)<.0006;clearTimeout(npGT);npGT=setTimeout(()=>{guide.x=guide.y=0},700);
 npSync();if(!S.playing)render(S.t);clearTimeout(npCT);npCT=setTimeout(npCommit,450)}
function npCommit(){clearTimeout(npCT);commit();renderTimeline();npSliders()}

/* press = one step at once; keep holding = repeats until the finger is lifted */
function npStop(){const h=npHold;if(!h)return;npHold=null;clearTimeout(h.t0);clearInterval(h.ti);h.btn.classList.remove('held');try{if(h.btn.hasPointerCapture&&h.btn.hasPointerCapture(h.pid))h.btn.releasePointerCapture(h.pid)}catch(e){}if(h.end)h.end()}
function npBindHold(btn,fn,end){if(!btn)return;
 btn.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();npStop();if(btn.disabled)return;try{btn.setPointerCapture(e.pointerId)}catch(_){}
  const h={btn,pid:e.pointerId,start:performance.now(),end};npHold=h;btn.classList.add('held');fn(1);
  h.t0=setTimeout(()=>{if(npHold!==h)return;h.ti=setInterval(()=>{if(npHold!==h)return;if(!btn.isConnected)return npStop();fn(NP.mode==='fine'&&performance.now()-h.start>1800?3:1)},45)},380)});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>btn.addEventListener(ev,()=>{if(npHold&&npHold.btn===btn)npStop()}));
 btn.addEventListener('click',e=>{if(e.detail===0&&!btn.disabled){fn(1);if(end)end()}});
 btn.addEventListener('contextmenu',e=>e.preventDefault())}
['pointerup','pointercancel','blur'].forEach(ev=>addEventListener(ev,npStop));
document.addEventListener('visibilitychange',()=>{if(document.hidden)npStop()});

function padHTML(kind){const isClip=kind==='clip',isR=kind==='blur'||kind==='clean',fast=NP.mode==='fast',[RW,RH]=refWH();
 const steps=fast?[10,20,50,100]:[1,2],cur=fast?NP.fast:NP.fine;
 const k=(d,lab,ic)=>`<button class="np-k" data-nd="${d}" aria-label="${lab}">${ico(ic)}</button>`;
 return`<div class="npad" id="npad">
 <div class="np-main"><div class="np-grid"><span></span>${k('up','Upar le jao','up')}<span></span>${k('left','Left le jao','left')}<button class="np-k np-c" data-nc="both" aria-label="Beech mein (center)">${ico('center')}</button>${k('right','Right le jao','right')}<span></span>${k('down','Neeche le jao','down')}<span></span></div>
 <div class="np-side"><div class="np-seg" role="group" aria-label="Movement speed"><button data-npm="fine" class="${fast?'':'on'}">Fine</button><button data-npm="fast" class="${fast?'on':''}">Fast</button></div>
 <div class="np-steps">${steps.map(s=>`<button data-nps="${s}" class="${s===cur?'on':''}" aria-label="${s} pixel">${s}</button>`).join('')}<span class="np-u">px</span></div>
 <div class="np-xy"><label for="npX">X</label><input id="npX" type="number" step="1" enterkeyhint="done"><label for="npY">Y</label><input id="npY" type="number" step="1" enterkeyhint="done"></div><div class="np-ref">${RW}×${RH} px grid • object ka center</div></div></div>
 <div class="np-btns"><button class="np-b" data-nc="x">↔ Center</button><button class="np-b" data-nc="y">↕ Center</button>${isClip?'':`<button class="np-b" data-nr="pos">⟲ Reset position</button>`}</div>
 ${isClip?'':`<div class="np-row"><span class="np-l">Rotate</span><button class="np-k" data-nrot="-1" aria-label="Ulta ghumao">${ico('rotl')}</button><span class="np-v" id="npRot"></span><button class="np-k" data-nrot="1" aria-label="Seedha ghumao">${ico('rotate')}</button><button class="np-b np-z" data-nr="rot" aria-label="Rotate reset">⟲ 0°</button></div>`}
 <div class="np-row"><span class="np-l">${isClip?'Zoom':'Size'}</span><button class="np-k" data-nsc="-1" aria-label="Chhota karo">${ico('minus')}</button><span class="np-v" id="npSc"></span><button class="np-k" data-nsc="1" aria-label="Bada karo">${ico('plus')}</button><button class="np-b np-z" data-nr="size" aria-label="Size reset">⟲ ${isClip?'1x':isR?'Size':'100%'}</button></div>
 <div class="np-note" id="npNote"></div>
 <p class="hint">Ek tap = ${cur}px${isClip?'':`, rotate ${fast?'15°':'1°'}`}. Daba ke rakho = lagatar chalega. Ye sirf chuni hui cheez ko preview par hilata hai, timeline ya playhead ko nahi.</p></div>`}

function bindPad(){const pad=$('#npad');if(!pad)return;
 pad.querySelectorAll('[data-nd]').forEach(b=>{const d=b.dataset.nd,dx=d==='left'?-1:d==='right'?1:0,dy=d==='up'?-1:d==='down'?1:0;npBindHold(b,m=>npMove(dx,dy,m),npCommit)});
 pad.querySelectorAll('[data-nrot]').forEach(b=>npBindHold(b,m=>npRotate(+b.dataset.nrot,m),npCommit));
 pad.querySelectorAll('[data-nsc]').forEach(b=>npBindHold(b,m=>npScale(+b.dataset.nsc,m),npCommit));
 pad.querySelectorAll('[data-nc]').forEach(b=>b.onclick=()=>npCenter(b.dataset.nc));
 pad.querySelectorAll('[data-nr]').forEach(b=>b.onclick=()=>npReset(b.dataset.nr));
 pad.querySelectorAll('[data-npm]').forEach(b=>b.onclick=()=>{NP.mode=b.dataset.npm;saveNP();renderPanel()});
 pad.querySelectorAll('[data-nps]').forEach(b=>b.onclick=()=>{NP[NP.mode]=+b.dataset.nps;saveNP();renderPanel()});
 const xi=$('#npX'),yi=$('#npY');
 [xi,yi].forEach(inp=>{inp.onkeydown=e=>{if(e.key==='Enter')inp.blur()};inp.onchange=()=>{const T=npTarget();if(!T)return;const v=parseFloat(inp.value);if(!isFinite(v)||npLocked(T)){npSync(true);return}
  const[RW,RH]=refWH(),p=npGet(T);if(inp===xi)npSet(T,Math.round(v)/RW,p.y);else npSet(T,p.x,Math.round(v)/RH);npAfter(T);npCommit()}});
 $('#npNote').onclick=e=>{const b=e.target.closest('[data-nn]');if(!b)return;const T=npTarget();if(!T)return;const a=b.dataset.nn;
  if(a==='unlock'&&T.L){T.L.locked=0;commit();refresh()}
  else if(a==='show'&&T.L){T.L.hidden=0;commit();refresh()}
  else if(a==='go'){pause();if(T.L)seekTo(clamp(S.t,T.L.start,T.L.start+Math.max(0,T.L.dur-.05)));else{const i=S.clips.indexOf(T.c),o=offsetOf(i);seekTo(clamp(S.t,o,o+Math.max(0,len(T.c)-.05)))}npSync(true)}};
 npSync(true)}

function npState(T){if(T.L){const L=T.L;if(L.locked)return'lock';if(L.hidden)return'hid';if(S.t<L.start||S.t>=L.start+L.dur)return'away';return'ok'}
 const i=S.clips.indexOf(T.c);if(i<0)return'ok';if(S.t>total()+1e-6||locate(S.t).i!==i)return'away';return'ok'}
/* refresh the numbers shown in the pad without rebuilding it (so a held button keeps working) */
function npSync(force){const pad=$('#npad');if(!pad)return;const T=npTarget();if(!T)return;
 const[RW,RH]=refWH(),p=npGet(T),X=String(Math.round(p.x*RW)),Y=String(Math.round(p.y*RH)),xi=$('#npX'),yi=$('#npY');
 if(xi&&document.activeElement!==xi&&xi.value!==X)xi.value=X;if(yi&&document.activeElement!==yi&&yi.value!==Y)yi.value=Y;
 const ro=$('#npRot');if(ro&&T.L){const r=isRegion(T.L)?(T.L.rot||0):kv(T.L,'rot',npLt(T.L));const s=Math.round(r)+'°';if(ro.textContent!==s)ro.textContent=s}
 const sc=$('#npSc');if(sc){let s;if(T.c)s=(T.c.zoom||1).toFixed(2)+'x';else if(isRegion(T.L)){const lt=npLt(T.L);s=Math.round(kv(T.L,'w',lt)*RW)+'×'+Math.round(kv(T.L,'h',lt)*RH)}else s=Math.round(kv(T.L,'scale',npLt(T.L))*100)+'%';if(sc.textContent!==s)sc.textContent=s}
 const st=npState(T);if(!force&&pad.dataset.ns===st)return;pad.dataset.ns=st;
 const lk=st==='lock';pad.classList.toggle('lk',lk);pad.querySelectorAll('.np-k,.np-b,input').forEach(b=>b.disabled=lk);
 const n=$('#npNote'),what=T.L?'layer':'clip';
 n.innerHTML=st==='lock'?'🔒 Ye layer locked hai, isliye tir kaam nahi karenge. <button class="np-b" data-nn="unlock">Unlock</button>'
  :st==='hid'?'Ye layer hidden hai, preview mein nahi dikhegi. <button class="np-b" data-nn="show">Show</button>'
  :st==='away'?`Playhead is ${what} ke time par nahi hai, isliye ye abhi preview mein nahi dikh rahi. Tir phir bhi position badlenge. <button class="np-b" data-nn="go">Playhead ko ${what} par lao</button>`:'';
 n.classList.toggle('on',st!=='ok')}
/* keep the old sliders in the Position tab in step with the pad */
function npSliders(){const T=npTarget();if(!T||!T.L)return;const L=T.L,lt=npLt(L);
 const set=(id,v,txt)=>{const el=$('#'+id);if(!el)return;el.value=v;const l=$('#'+id+'V');if(l)l.textContent=txt};
 const x=kv(L,'x',lt),y=kv(L,'y',lt);set('px',x,Math.round(x*100));set('py',y,Math.round(y*100));
 if(isRegion(L)){const w=kv(L,'w',lt),h=kv(L,'h',lt);set('pw',w,Math.round(w*100));set('ph2',h,Math.round(h*100));set('pr',L.rot||0,(L.rot||0)+'°')}
 else{const s=kv(L,'scale',lt),r=kv(L,'rot',lt);set('ps',s,Math.round(s*100)+'%');set('pr',r,Math.round(r)+'°')}}
function npTick(){if(S.panel!=='L'&&S.panel!=='move')return;const n=performance.now();if(n-npLast<150)return;npLast=n;npSync()}

/* ---------- timeline navigation buttons (separate from the arrow pad: these move only the playhead) ---------- */
const frameDur=()=>1/((S.exp&&S.exp.fps)||30);
function navStep(d){if(endTime()<=0)return toast('Pehle video add karo');if(S.playing)pause();seekTo(clamp(S.t+d,0,endTime()))}
npBindHold($('#tBack1'),()=>navStep(-1));npBindHold($('#tPrevF'),()=>navStep(-frameDur()));
npBindHold($('#tNextF'),()=>navStep(frameDur()));npBindHold($('#tFwd1'),()=>navStep(1));


/* ---------- start ---------- */
setSize();updPlay();refresh();commit();
if(!GLE)setTimeout(()=>toast('Is phone par WebGL nahi mila, filters aur kuch effects kaam nahi karenge.'),900);
requestAnimationFrame(tick);
setTimeout(checkRecovery,300);
if(getComputedStyle($('#app')).display!=='flex')setTimeout(()=>toast('style.css load nahi hui. Charon files (index.html, style.css, filters.js, editor.js) ek hi folder mein rakho.',7000),1200);

}
