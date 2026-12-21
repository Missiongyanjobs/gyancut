/* Gyan Cut Editor — filters.js
   WebGL colour-grade engine (filters, HD Clear, Face Glow, chroma key, distortions),
   the effects library (FX) and the filter presets (FILTERS).
   Must load BEFORE editor.js. Everything editor.js needs is shared through window.GCFX. */
{
/* ===== WebGL engine: colour grade, HD clear, face glow, distortions, stylize ===== */
const GLX=(()=>{
const VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const BS='precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,v)*.227027;s+=texture2D(t,v+d*1.3846154)*.3162162;s+=texture2D(t,v-d*1.3846154)*.3162162;s+=texture2D(t,v+d*3.2307692)*.0702703;s+=texture2D(t,v-d*3.2307692)*.0702703;gl_FragColor=s;}';
const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform sampler2D tI,tS,tL,tM;
uniform vec2 R;uniform float T;
uniform vec4 XF;uniform vec2 SXY;uniform vec4 DI,DI2,SP,BL,CH,ST,ST2,TN,LT,LT2;uniform vec2 MI;
uniform vec4 G1,G2,G3;uniform vec3 GS,GH;uniform vec2 GX;uniform float GM;
uniform vec4 A1,A2,A3,EN,EL;
uniform vec4 CK,CK2;uniform vec3 CKC,BGC;uniform sampler2D tB;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 rot(vec2 p,float a){float s=sin(a),c=cos(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
vec3 hue(vec3 c,float a){vec3 k=vec3(.57735);float ca=cos(a);return c*ca+cross(k,c)*sin(a)+k*dot(k,c)*(1.-ca);}
vec3 grade(vec3 c,vec4 g1,vec4 g2,float sh,float spl,vec3 gs,vec3 gh,float bw){
 c*=exp2(g1.x);
 c.r+=g2.x*.07;c.b-=g2.x*.07;
 c.g-=g2.y*.05;c.r+=g2.y*.025;c.b+=g2.y*.025;
 float L=lum(c);
 c+=sh*.22*(1.-smoothstep(0.,.55,L));
 c+=g2.w*.22*smoothstep(.45,1.,L);
 c=(c-.5)*g1.y+.5;
 L=lum(c);
 float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));
 c=mix(vec3(L),c,g1.z*(1.+g1.w*(1.-clamp((mx-mn)*2.,0.,1.))));
 L=clamp(lum(c),0.,1.);
 c+=spl*((gs-.5)*(1.-L)+(gh-.5)*L)*.55;
 c=mix(c,vec3(lum(c)),bw);
 c=c*(1.-g2.z*.22)+g2.z*.14;
 return c;
}
void main(){
 vec2 uv=v;
 if(SP.x>1.){if(SP.z>.5)uv.y=fract(uv.y*SP.x);else uv.y=.5+(fract(uv.y*SP.x)-.5)/SP.x;}
 if(SP.y>1.){if(SP.z>.5)uv.x=fract(uv.x*SP.y);else uv.x=.5+(fract(uv.x*SP.y)-.5)/SP.y;}
 if(MI.x>.5&&MI.x<1.5)uv.x=uv.x<.5?uv.x:1.-uv.x;
 else if(MI.x>1.5&&MI.x<2.5)uv.y=uv.y>.5?uv.y:1.-uv.y;
 else if(MI.x>2.5){uv.x=uv.x<.5?uv.x:1.-uv.x;uv.y=uv.y>.5?uv.y:1.-uv.y;}
 vec2 asp=vec2(R.x/R.y,1.);
 vec2 p=(uv-.5)*asp;
 p-=vec2(XF.z,-XF.w)*asp;
 p=rot(p,XF.y);
 p/=XF.x*SXY;
 float r=length(p);
 if(DI.x!=0.)p=rot(p,DI.x*smoothstep(.75,0.,r));
 if(DI.y!=0.)p*=1.-DI.y*.5*smoothstep(.75,0.,r);
 if(DI2.x!=0.)p*=1.+DI2.x*(r*r-.3);
 if(DI.z!=0.)p.x+=sin(p.y*18.+T*5.)*.02*DI.z;
 if(DI2.y!=0.)p.y+=sin(p.x*18.+T*5.)*.02*DI2.y;
 if(DI.w!=0.)p+=normalize(p+1e-5)*sin(r*45.-T*12.)*.008*DI.w;
 if(DI2.w>1.){float a=atan(p.y,p.x),s=6.2831853/DI2.w;a=mod(a,s);a=abs(a-s*.5);p=vec2(cos(a),sin(a))*r;}
 uv=p/asp+.5;
 if(DI2.z>0.){float row=floor(uv.y*28.),tk=floor(T*14.);if(hs(vec2(row,tk))<.3*DI2.z+.04)uv.x+=(hs(vec2(row,tk+9.))-.5)*.3*DI2.z;}
 if(SP.w>1.){vec2 q=R/SP.w;uv=(floor(uv*q)+.5)/q;}
 float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
 vec3 col;
 float rs=CH.x/R.x;
 if(rs!=0.||CH.y!=0.){vec2 o=vec2(rs,0.)+(uv-.5)*CH.y*.03;col=vec3(texture2D(tI,uv+o).r,texture2D(tI,uv).g,texture2D(tI,uv-o).b);}
 else col=texture2D(tI,uv).rgb;
 float ka=1.,ksh=0.;
 if(CK.x>.5){vec2 kc=vec2(dot(CKC,vec3(-.169,-.331,.5)),dot(CKC,vec3(.5,-.419,-.081)));vec2 pc=vec2(dot(col,vec3(-.169,-.331,.5)),dot(col,vec3(.5,-.419,-.081)));float d=distance(pc,kc);ka=smoothstep(CK.y,CK.y+CK.z+.001,d);float sp=clamp(1.-d/(CK.y+CK.z+.15),0.,1.);col=mix(col,vec3(lum(col)),sp*CK.w);ksh=clamp(1.-lum(col)/max(lum(CKC),.05),0.,1.)*CK2.x*(1.-ka);}
 if(BL.y>0.){vec3 a=col;for(int i=1;i<8;i++){float f=1.-float(i)*BL.y*.025;a+=texture2D(tI,(uv-.5)*f+.5).rgb;}col=a/8.;}
 if(BL.z!=0.||BL.w!=0.){vec3 a=vec3(0.);for(int i=0;i<8;i++){a+=texture2D(tI,uv+vec2(BL.z,BL.w)*(float(i)/7.-.5)*.07).rgb;}col=a/8.;}
 vec3 bs=texture2D(tS,uv).rgb,bl=texture2D(tL,uv).rgb;
 if(BL.x>0.)col=mix(col,mix(bs,bl,clamp(BL.x*2.-1.,0.,1.)),clamp(BL.x*2.,0.,1.));
 vec2 px=1./R;
 vec3 nb=(texture2D(tI,uv+vec2(px.x,0.)).rgb+texture2D(tI,uv-vec2(px.x,0.)).rgb+texture2D(tI,uv+vec2(0.,px.y)).rgb+texture2D(tI,uv-vec2(0.,px.y)).rgb)*.25;
 if(EN.x>0.){vec3 b=col;col=b+(b-nb)*2.2*EN.x+(b-bs)*.9*EN.x+(b-bl)*.35*EN.x;float L=lum(col);col=mix(vec3(L),col,1.+.15*EN.x);col=(col-.5)*(1.+.06*EN.x)+.5;}
 if(EN.w>.5){float m=0.;if(EN.w<1.5)m=texture2D(tM,vec2(uv.x,1.-uv.y)).r;else{vec2 e=(uv-EL.xy)/EL.zw;m=1.-smoothstep(.55,1.,length(e));}
  if(m>.001){float ed=length(col-bs);float k=EN.z*m*(1.-smoothstep(.04,.24,ed));col=mix(col,bs,k);col=1.-(1.-col)*(1.-bl*.6*EN.y*m);col=mix(col,col*vec3(1.05,1.02,.99)+.05,EN.y*m*.6);}}
 if(A3.y>0.)col+=(col-nb)*A3.y*2.;
 if(GM>0.){vec3 g=grade(col,G1,G2,G3.x,G3.y,GS,GH,GX.x);g=1.-(1.-g)*(1.-bl*GX.y*.5);col=mix(col,g,GM);}
 col=grade(col,A1,A2,A3.w,0.,vec3(.5),vec3(.5),0.);
 if(CK.x>.5){vec3 bgc=CK2.y>1.5?texture2D(tB,uv).rgb:CK2.y>.5?BGC:vec3(0.);bgc*=1.-ksh;col=mix(bgc,col,ka);}
 if(CH.z>0.||CH.w>0.){float l1=lum(texture2D(tI,uv+vec2(px.x,0.)).rgb)-lum(texture2D(tI,uv-vec2(px.x,0.)).rgb);float l2=lum(texture2D(tI,uv+vec2(0.,px.y)).rgb)-lum(texture2D(tI,uv-vec2(0.,px.y)).rgb);float e=clamp(length(vec2(l1,l2))*5.,0.,1.);col+=e*CH.z*vec3(.35,.95,1.)*1.6;col=mix(col,vec3(1.-e*1.4),clamp(CH.w,0.,1.));}
 if(ST.x>0.)col=mix(col,1.-col,clamp(ST.x,0.,1.));
 if(ST.y>0.)col=mix(col,1.-abs(1.-2.*col),clamp(ST.y,0.,1.));
 if(ST.z>0.){float L=clamp(lum(col),0.,1.);vec3 th=L<.25?mix(vec3(0.,0.,.3),vec3(.5,0.,.8),L*4.):L<.5?mix(vec3(.5,0.,.8),vec3(1.,.1,.1),(L-.25)*4.):L<.75?mix(vec3(1.,.1,.1),vec3(1.,.9,0.),(L-.5)*4.):mix(vec3(1.,.9,0.),vec3(1.),(L-.75)*4.);col=mix(col,th,clamp(ST.z,0.,1.));}
 if(ST.w>1.)col=floor(col*ST.w+.5)/ST.w;
 if(ST2.x>1.){vec2 fc=v*R;vec2 cell=floor(fc/ST2.x);vec2 cc=(cell+.5)*ST2.x;float L=lum(texture2D(tI,cc/R).rgb);float d=length(fc-cc)/ST2.x;float dt=1.-smoothstep(0.,.08,d-(1.-L)*.62);col=mix(col*.25+vec3(.75,.73,.68),col*.3,dt);}
 if(ST2.y>0.)col=mix(col,vec3(lum(col)),clamp(ST2.y,0.,1.));
 if(ST2.z>0.){vec3 se=vec3(dot(col,vec3(.393,.769,.189)),dot(col,vec3(.349,.686,.168)),dot(col,vec3(.272,.534,.131)));col=mix(col,se,clamp(ST2.z,0.,1.));}
 if(ST2.w!=0.)col=hue(col,ST2.w);
 if(TN.a>0.)col=mix(col,col*(.35+TN.rgb*1.3)+TN.rgb*.08,clamp(TN.a,0.,1.));
 col=(col-.5)*LT2.z+.5;col=mix(vec3(lum(col)),col,LT2.w);
 float bm=LT.z+GX.y*0.;
 if(bm>0.)col=1.-(1.-col)*(1.-bl*bm);
 float vg=G3.w*GM+A3.x+LT.w;
 if(vg!=0.){vec2 q=v-.5;col*=1.-vg*dot(q,q)*2.2;}
 float gr=G3.z*GM+A3.z+LT2.x;
 if(gr>0.){float n=hs(floor(v*R)+fract(T*7.3)*100.);col+=(n-.5)*gr*.2;}
 if(LT2.y>0.)col*=1.-LT2.y*.55*step(.5,fract(v.y*R.y/4.));
 col=mix(col,vec3(1.),clamp(LT.x,0.,1.));
 col*=1.-clamp(LT.y,0.,1.);
 col*=inb;
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
const UN=['CK','CK2','CKC','BGC','XF','SXY','DI','DI2','SP','MI','BL','CH','ST','ST2','TN','LT','LT2','G1','G2','G3','GS','GH','GX','GM','A1','A2','A3','EN','EL'];
function make(){
  const c=document.createElement('canvas');c.width=c.height=2;
  let gl=null;try{gl=c.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,alpha:false})}catch(e){}
  if(!gl)return null;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  const pr=f=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p};
  let pB,pM;try{pB=pr(BS);pM=pr(FS)}catch(e){console.error(e);return null}
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t};
  const tI=tex(),tM=tex(),tB=tex();gl.bindTexture(gl.TEXTURE_2D,tB);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  gl.bindTexture(gl.TEXTURE_2D,tM);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,1,1,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,new Uint8Array([0]));gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  const F={};let sz='';
  const fbo=(w,h)=>{const t=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return{t,f,w,h}};
  function size(W,H){const k=W+'x'+H;if(k===sz)return;sz=k;c.width=W;c.height=H;for(const n in F){gl.deleteTexture(F[n].t);gl.deleteFramebuffer(F[n].f)}const hw=Math.max(1,W>>1),hh=Math.max(1,H>>1),qw=Math.max(1,W>>2),qh=Math.max(1,H>>2);F.a=fbo(hw,hh);F.b=fbo(hw,hh);F.c=fbo(qw,qh);F.d=fbo(qw,qh)}
  const uB={t:gl.getUniformLocation(pB,'t'),d:gl.getUniformLocation(pB,'d')};
  const uM={};[...UN,'R','T','tI','tS','tL','tM','tB'].forEach(n=>uM[n]=gl.getUniformLocation(pM,n));
  const blur=(src,dst,dx,dy)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,dst.w,dst.h);gl.useProgram(pB);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src);gl.uniform1i(uB.t,0);gl.uniform2f(uB.d,dx,dy);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
  let lost=false;c.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
  return{canvas:c,get lost(){return lost},maxTex:gl.getParameter(gl.MAX_TEXTURE_SIZE),
    setMask(data,w,h){gl.bindTexture(gl.TEXTURE_2D,tM);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,h,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,data);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)},
    render(src,W,H,U,time,bgSrc){
      size(W,H);const sc=W/720;
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tI);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      if(bgSrc){gl.bindTexture(gl.TEXTURE_2D,tB);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bgSrc);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}
      const need=U.EN[0]>0||U.EN[3]>0||U.GX[1]>0||U.LT[2]>0||U.BL[0]>0;
      if(need){blur(tI,F.a,2/W,0);blur(F.a.t,F.b,0,1/F.b.h);blur(F.b.t,F.c,3/F.b.w,0);blur(F.c.t,F.d,0,1.5/F.d.h)}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(pM);
      [[tI,'tI'],[F.b.t,'tS'],[F.d.t,'tL'],[tM,'tM'],[tB,'tB']].forEach(([t,n],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(uM[n],i)});
      gl.uniform2f(uM.R,W,H);gl.uniform1f(uM.T,time||0);
      const CH=U.CH.slice(),SP=U.SP.slice(),ST2=U.ST2.slice();CH[0]*=sc;SP[3]*=sc;ST2[0]*=sc;
      const vals=Object.assign({},U,{CH,SP,ST2});
      for(const n of UN){const a=vals[n],l=uM[n];if(l==null)continue;if(typeof a==='number')gl.uniform1f(l,a);else if(a.length===2)gl.uniform2fv(l,a);else if(a.length===3)gl.uniform3fv(l,a);else gl.uniform4fv(l,a)}
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      return c;
    }};
}
/* overlay keyer: chroma key + filter grade, alpha output */
const KS=`precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec4 CK,CK2;uniform vec3 CKC;uniform vec4 G1,G2,G3;uniform vec3 GS,GH;uniform vec2 GX;uniform float GM;uniform vec4 A1,A2,A3;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
`+FS.slice(FS.indexOf('vec3 grade('),FS.indexOf('void main(){'))+`void main(){vec3 c=texture2D(t,v).rgb;float a=1.;
 if(CK.x>.5){vec2 kc=vec2(dot(CKC,vec3(-.169,-.331,.5)),dot(CKC,vec3(.5,-.419,-.081)));vec2 pc=vec2(dot(c,vec3(-.169,-.331,.5)),dot(c,vec3(.5,-.419,-.081)));float d=distance(pc,kc);a=smoothstep(CK.y,CK.y+CK.z+.001,d);float sp=clamp(1.-d/(CK.y+CK.z+.15),0.,1.);c=mix(c,vec3(lum(c)),sp*CK.w);float sh=clamp(1.-lum(c)/max(lum(CKC),.05),0.,1.)*CK2.x*(1.-a);float A=a+(1.-a)*sh;c=A>.001?c*a/A:c;a=A;}
 if(GM>0.)c=mix(c,grade(c,G1,G2,G3.x,G3.y,GS,GH,GX.x),GM);
 c=grade(c,A1,A2,A3.w,0.,vec3(.5),vec3(.5),0.);
 gl_FragColor=vec4(clamp(c,0.,1.),a);}`;
const KUN=['CK','CK2','CKC','G1','G2','G3','GS','GH','GX','GM','A1','A2','A3'];
function makeKeyer(){
  const c=document.createElement('canvas');c.width=c.height=2;
  let gl=null;try{gl=c.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,alpha:true})}catch(e){}
  if(!gl)return null;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  let p;try{p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,KS));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p))}catch(e){console.error(e);return null}
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const u={};[...KUN,'t'].forEach(n=>u[n]=gl.getUniformLocation(p,n));
  return{canvas:c,destroy(){try{gl.getExtension('WEBGL_lose_context')?.loseContext()}catch(e){}},
    render(src,w,h,U){if(c.width!==w||c.height!==h){c.width=w;c.height=h}gl.viewport(0,0,w,h);gl.useProgram(p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.uniform1i(u.t,0);
      for(const n of KUN){const a=U[n],l=u[n];if(l==null)continue;if(typeof a==='number')gl.uniform1f(l,a);else if(a.length===2)gl.uniform2fv(l,a);else if(a.length===3)gl.uniform3fv(l,a);else gl.uniform4fv(l,a)}
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return c}};
}
return{make,makeKeyer};
})();
function newU(){return{XF:[1,0,0,0],SXY:[1,1],DI:[0,0,0,0],DI2:[0,0,0,0],SP:[1,1,0,0],MI:[0,0],BL:[0,0,0,0],CH:[0,0,0,0],ST:[0,0,0,0],ST2:[0,0,0,0],TN:[1,1,1,0],LT:[0,0,0,0],LT2:[0,0,1,1],G1:[0,1,1,0],G2:[0,0,0,0],G3:[0,0,0,0],GS:[.5,.5,.5],GH:[.5,.5,.5],GX:[0,0],GM:0,A1:[0,1,1,0],A2:[0,0,0,0],A3:[0,0,0,0],EN:[0,0,0,0],EL:[.5,.6,.2,.15],CK:[0,.2,.1,.5],CK2:[0,0,0,0],CKC:[0,1,0],BGC:[0,0,0]}}

/* ===== shared helpers ===== */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const eo=p=>1-Math.pow(1-clamp(p,0,1),3);
const easeBack=p=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(p-1,3)+c1*Math.pow(p-1,2)};
const bo=p=>{p=clamp(p,0,1);const n=7.5625,d=2.75;if(p<1/d)return n*p*p;if(p<2/d)return n*(p-=1.5/d)*p+.75;if(p<2.5/d)return n*(p-=2.25/d)*p+.9375;return n*(p-=2.625/d)*p+.984375};
const fr=x=>x-Math.floor(x);
const rnd=i=>fr(Math.sin(i*127.1+311.7)*43758.5453);
const h2r=h=>{h=h.replace('#','');return[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]};
const G={x:null,W:720,H:1280,FB:null};
const SCR=new Map();
function scr(n,w=G.W,h=G.H){const k=n+w+'x'+h;let c=SCR.get(k);if(!c){c=document.createElement('canvas');c.width=w;c.height=h;SCR.set(k,c)}return c}
function snap(n){const c=scr(n),x=c.getContext('2d');x.globalCompositeOperation='copy';x.drawImage(G.x.canvas,0,0);x.globalCompositeOperation='source-over';return c}
function small(src,div,n){const w=Math.max(4,G.W/div|0),h=Math.max(4,G.H/div|0),c=scr(n,w,h),x=c.getContext('2d');x.globalCompositeOperation='copy';x.imageSmoothingEnabled=true;x.drawImage(src,0,0,w,h);x.globalCompositeOperation='source-over';return c}
function ov(col,op='source-over',a=1){const x=G.x;x.save();x.globalCompositeOperation=op;x.globalAlpha=clamp(a,0,1);x.fillStyle=col;x.fillRect(0,0,G.W,G.H);x.restore()}
function vign(a,col='0,0,0',inner=.28){const x=G.x,W=G.W,H=G.H,g=x.createRadialGradient(W/2,H/2,Math.min(W,H)*inner,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},${clamp(a,0,1)})`);x.save();x.fillStyle=g;x.fillRect(0,0,W,H);x.restore()}
function rrx(x,X,Y,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(X,Y,w,h,r);else x.rect(X,Y,w,h)}
function crop(SW,SH,tw,th){const ar=tw/th;let sw=SW,sh=SW/ar;if(sh>SH){sh=SH;sw=SH*ar}return[(SW-sw)/2,(SH-sh)/2,sw,sh]}
function glowDot(x,px,py,r,col,a){if(r<=0||a<=0)return;const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(${col},${clamp(a,0,1)})`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill()}
function heart(x,cx,cy,s){x.beginPath();x.moveTo(cx,cy+s*.35);x.bezierCurveTo(cx-s*.6,cy-s*.05,cx-s*.3,cy-s*.55,cx,cy-s*.2);x.bezierCurveTo(cx+s*.3,cy-s*.55,cx+s*.6,cy-s*.05,cx,cy+s*.35);x.fill()}
function spark(x,cx,cy,r){x.beginPath();x.moveTo(cx,cy-r);x.quadraticCurveTo(cx,cy,cx+r,cy);x.quadraticCurveTo(cx,cy,cx,cy+r);x.quadraticCurveTo(cx,cy,cx-r,cy);x.quadraticCurveTo(cx,cy,cx,cy-r);x.fill()}
function poly(x,cx,cy,r,n,rot=0){x.beginPath();for(let i=0;i<=n;i++){const a=rot+i/n*Math.PI*2;i?x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):x.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)}x.closePath()}
function starP(x,cx,cy,r,n=5,ir=.45,rot=-Math.PI/2){x.beginPath();for(let i=0;i<=n*2;i++){const a=rot+i/(n*2)*Math.PI*2,rr=i%2?r*ir:r;i?x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):x.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath()}
function parts(n,seed,fn){for(let i=0;i<n;i++)fn(rnd(seed+i*1.13),rnd(seed+i*2.71+.37),rnd(seed+i*3.17+.71),i)}
function bgBlur(dark=.45){const x=G.x,s=small(G.FB,12,'bgb');x.save();x.imageSmoothingEnabled=true;x.drawImage(s,0,0,G.W,G.H);x.fillStyle=`rgba(0,0,0,${dark})`;x.fillRect(0,0,G.W,G.H);x.restore()}
function full(){G.x.drawImage(G.FB,0,0,G.W,G.H)}
function cardAt(cx,cy,w,h,rot,o={}){const x=G.x,W=G.W;x.save();x.translate(cx,cy);x.rotate(rot||0);x.globalAlpha=clamp(o.a??1,0,1);if(o.shadow!==false){x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=W*.04}rrx(x,-w/2,-h/2,w,h,o.r??W*.035);x.fillStyle=o.bg||'#000';x.fill();x.shadowBlur=0;x.save();x.clip();if(o.src)x.drawImage(G.FB,o.src[0],o.src[1],o.src[2],o.src[3],-w/2,-h/2,w,h);else x.drawImage(G.FB,-w/2,-h/2,w,h);x.restore();if(o.border){x.lineWidth=o.bw||W*.012;x.strokeStyle=o.border;x.stroke()}if(o.neon){x.lineWidth=W*.01;x.strokeStyle=`hsl(${((o.lt||0)*120)%360},100%,60%)`;x.shadowColor=x.strokeStyle;x.shadowBlur=W*.04;x.stroke()}x.restore()}
function polaroidAt(cx,cy,cw,rot,a=1){const x=G.x,W=G.W,H=G.H,pad=cw*.06,iw=cw-pad*2,ih=iw*1.05,ch=ih+pad*2+cw*.16,[sx,sy,sw,sh]=crop(W,H,iw,ih);x.save();x.translate(cx,cy);x.rotate(rot);x.globalAlpha=clamp(a,0,1);x.shadowColor='rgba(0,0,0,.4)';x.shadowBlur=W*.035;x.fillStyle='#fbfaf6';x.fillRect(-cw/2,-ch/2,cw,ch);x.shadowBlur=0;x.drawImage(G.FB,sx,sy,sw,sh,-iw/2,-ch/2+pad,iw,ih);x.restore()}

/* ===== envelopes ===== */
function EV(s){if(typeof s==='function')return s;let inv=false;if(s[0]==='!'){inv=true;s=s.slice(1)}const t=s[0],a=parseFloat(s.slice(1))||0;let f;
 switch(t){
  case'c':f=()=>1;break;
  case'r':f=(lt,L)=>clamp(lt/Math.max(L,.01),0,1);break;
  case'e':f=(lt,L)=>eo(lt/Math.max(L,.01));break;
  case'i':f=lt=>1-eo(lt/(a||.6));break;
  case'o':f=(lt,L)=>clamp((lt-(L-(a||.6)))/(a||.6),0,1);break;
  case'b':{const P=a||.5;f=lt=>Math.exp(-(lt%P)/P*6);break}
  case'p':f=lt=>.5-.5*Math.cos(lt*(a||3));break;
  case's':f=lt=>Math.floor(lt*(a||8))%2;break;
  case'n':f=lt=>rnd(Math.floor(lt*(a||10))*1.7+.3)<.38?1:0;break;
  case'w':f=lt=>Math.sin(lt*(a||3));break;
  case'x':{const d=a||.5;f=(lt,L)=>Math.max(1-eo(lt/d),clamp((lt-(L-d))/d,0,1));break}
  case'h':f=(lt,L)=>Math.sin(Math.PI*clamp(lt/Math.max(L,.01),0,1));break;
  case'k':{const P=a||1;f=lt=>{const p=(lt%P)/P;return Math.exp(-p*5)*Math.cos(p*18)};break}
  default:f=()=>1;
 }
 return inv?(lt,L)=>1-f(lt,L):f}

/* ===== primitive builders ===== */
const tfP=f=>({tf:f}),glP=f=>({gl:f}),poP=f=>({post:f}),drP=f=>({draw:f});
const Zm=(e,a)=>{e=EV(e);return tfP((T,lt,L,k)=>{T.s*=Math.max(.05,1+a*k*e(lt,L))})};
const Sk=(e,a,f=50)=>{e=EV(e);return tfP((T,lt,L,k)=>{const m=a*k*e(lt,L);T.x+=(Math.sin(lt*f)+Math.sin(lt*f*1.7)*.5)*m;T.y+=(Math.cos(lt*f*1.15)+Math.sin(lt*f*.7)*.5)*m;T.r+=Math.sin(lt*f*.9)*m*.8;T.s*=1+Math.abs(m)*2.5})};
const Jt=(e,a,rate=12,ax=1,ay=1)=>{e=EV(e);return tfP((T,lt,L,k)=>{const s=Math.floor(lt*rate),m=a*k*e(lt,L);T.x+=(rnd(s)-.5)*2*m*ax;T.y+=(rnd(s+.5)-.5)*2*m*ay;T.s*=1+m*2})};
const Ro=(e,deg)=>{e=EV(e);return tfP((T,lt,L,k)=>{T.r+=deg*Math.PI/180*k*e(lt,L)})};
const Sw=(e,deg,f=3)=>{e=EV(e);return tfP((T,lt,L,k)=>{T.r+=Math.sin(lt*f)*deg*Math.PI/180*k*e(lt,L);T.s*=1+Math.abs(deg)/220})};
const Mv=(e,dx,dy)=>{e=EV(e);return tfP((T,lt,L,k)=>{const m=e(lt,L)*k;T.x+=dx*m;T.y+=dy*m})};
const Bo=(dx,dy,d=.8)=>tfP((T,lt)=>{const m=1-bo(lt/d);T.x+=dx*m;T.y+=dy*m});
const Sq=(e,a,f=9)=>{e=EV(e);return tfP((T,lt,L,k)=>{const w=Math.sin(lt*f)*a*k*e(lt,L);T.sx*=1+w;T.sy*=1-w})};
const Fx=e=>{e=EV(e);return tfP((T,lt,L)=>{T.sx*=Math.max(.02,Math.abs(Math.cos(e(lt,L)*Math.PI/2)))})};
const Fy=e=>{e=EV(e);return tfP((T,lt,L)=>{T.sy*=Math.max(.02,Math.abs(Math.cos(e(lt,L)*Math.PI/2)))})};
const Sxy=(e,ax,ay)=>{e=EV(e);return tfP((T,lt,L,k)=>{const m=e(lt,L)*k;T.sx*=Math.max(.02,1+ax*m);T.sy*=Math.max(.02,1+ay*m)})};
const Fd=e=>{e=EV(e);return tfP((T,lt,L)=>{T.a*=1-clamp(e(lt,L),0,1)})};
const Gl=(f,i,e,a)=>{e=EV(e);return glP((U,lt,L,k)=>{U[f][i]+=a*k*e(lt,L)})};
const Blur=(e,a)=>Gl('BL',0,e,a),ZB=(e,a)=>Gl('BL',1,e,a),MBx=(e,a)=>Gl('BL',2,e,a),MBy=(e,a)=>Gl('BL',3,e,a);
const Rgb=(e,a)=>Gl('CH',0,e,a),Rch=(e,a)=>Gl('CH',1,e,a),Edge=(e,a)=>Gl('CH',2,e,a),Sketch=(e,a=1)=>Gl('CH',3,e,a);
const Neg=(e,a=1)=>Gl('ST',0,e,a),Sol=(e,a=1)=>Gl('ST',1,e,a),Therm=(e,a=1)=>Gl('ST',2,e,a);
const Post=n=>glP(U=>{U.ST[3]=n}),Half=n=>glP(U=>{U.ST2[0]=n});
const Bw=(e,a=1)=>Gl('ST2',1,e,a),Sep=(e,a=1)=>Gl('ST2',2,e,a),Hue=(e,deg)=>Gl('ST2',3,e,deg*Math.PI/180);
const Tint=(e,hex,a=.6)=>{e=EV(e);const c=h2r(hex);return glP((U,lt,L,k)=>{const m=a*Math.min(k,1.5)*e(lt,L);if(m>U.TN[3]){U.TN[0]=c[0];U.TN[1]=c[1];U.TN[2]=c[2];U.TN[3]=Math.min(1,m)}})};
const Fl=(e,a=1)=>Gl('LT',0,e,a),Dk=(e,a=1)=>Gl('LT',1,e,a),Blm=(e,a)=>Gl('LT',2,e,a),Vg=(e,a)=>Gl('LT',3,e,a);
const Gr=(e,a)=>Gl('LT2',0,e,a),Scn=(e,a)=>Gl('LT2',1,e,a),Con=(e,a)=>Gl('LT2',2,e,a),Sat=(e,a)=>Gl('LT2',3,e,a);
const Swl=(e,a)=>Gl('DI',0,e,a),Bul=(e,a)=>Gl('DI',1,e,a),Wav=(e,a)=>Gl('DI',2,e,a),Rip=(e,a)=>Gl('DI',3,e,a);
const Fish=(e,a)=>Gl('DI2',0,e,a),WavY=(e,a)=>Gl('DI2',1,e,a),Glt=(e,a)=>Gl('DI2',2,e,a);
const Kal=n=>glP(U=>{U.DI2[3]=n}),Spl=(r,c,m=0)=>glP(U=>{U.SP[0]=r;U.SP[1]=c;U.SP[2]=m}),Pix=(e,a)=>Gl('SP',3,e,a),Mir=m=>glP(U=>{U.MI[0]=m});
const Shp=(e,a)=>Gl('A3',1,e,a),Brt=(e,a)=>Gl('A1',0,e,a);
const PV=v=>({pv:v});

/* ===== 2D overlays ===== */
function drawParts(type,n,lt,o){
 const x=G.x,W=G.W,H=G.H,sd=o.seed||(type.length*13.7);
 x.save();
 const col=o.col;
 switch(type){
  case'hearts':parts(n,sd,(a,b,c,i)=>{const p=fr(b+lt*(.08+.08*c));x.globalAlpha=Math.min(1,(1-p)*2);x.fillStyle=col||`rgb(255,${70+c*90|0},${130+c*40|0})`;heart(x,a*W+Math.sin(lt*1.5+i)*W*.04,H*(1.08-p*1.25),W*(.05+.05*c))});break;
  case'heartfly':parts(n,sd,(a,b,c,i)=>{const p=fr(a+lt*(.1+.1*c));x.globalAlpha=.9;x.fillStyle=col||'#ff4f8b';heart(x,W*(1.1-p*1.25),H*(.15+.7*b)+Math.sin(lt*3+i)*H*.02,W*(.04+.04*c))});break;
  case'heartburst':{const P=1.4,p=(lt%P)/P;parts(n,sd+Math.floor(lt/P),(a,b,c,i)=>{const ang=a*Math.PI*2,d=eo(p)*W*(.3+.5*b);x.globalAlpha=1-p;x.fillStyle=col||(i%2?'#ff3d7f':'#ff9ac0');heart(x,W/2+Math.cos(ang)*d,H/2+Math.sin(ang)*d,W*(.03+.05*c)*(1-p*.4))});break}
  case'stars':x.globalCompositeOperation='screen';x.fillStyle=col||'#fff';x.shadowColor=x.fillStyle;x.shadowBlur=W*.02;parts(n,sd,(a,b,c,i)=>{const r=W*.03*(.4+.6*c)*Math.max(0,Math.sin(lt*3+i*1.7));if(r>.5)spark(x,a*W,b*H,r)});break;
  case'glitter':x.globalCompositeOperation='screen';x.fillStyle=col||'#fff6d0';parts(n,sd,(a,b,c,i)=>{const r=W*.012*(.4+c)*Math.max(0,Math.sin(lt*6+i*2.3));if(r>.3)spark(x,a*W,b*H,r)});break;
  case'snow':x.fillStyle='rgba(255,255,255,.88)';parts(n,sd,(a,b,c,i)=>{x.beginPath();x.arc(a*W+Math.sin(lt+i)*W*.02,fr(b+lt*(.04+.07*c))*H,W*(.003+.007*c),0,7);x.fill()});break;
  case'realsnow':parts(n,sd,(a,b,c,i)=>{const r=W*(.002+.012*c*c);glowDot(x,a*W+Math.sin(lt*.8+i)*W*.03,fr(b+lt*(.03+.06*c))*H,r*1.8,'255,255,255',.5+c*.4)});break;
  case'rain':ov('#1e3a5f','multiply',.22);x.strokeStyle='rgba(190,210,255,.55)';x.lineWidth=Math.max(1,W*.0025);x.beginPath();parts(n,sd,(a,b,c)=>{const y=fr(b+lt*(.9+.6*c))*H*1.2-H*.1,px=a*W*1.1;x.moveTo(px,y);x.lineTo(px-W*.015,y+H*.05)});x.stroke();break;
  case'sparks':x.globalCompositeOperation='lighter';parts(n,sd,(a,b,c,i)=>{const p=fr(b+lt*(.15+.25*c));glowDot(x,a*W+Math.sin(lt*3+i)*W*.02,H*(1-p*1.1),W*.012*(1+c),col||'255,160,50',(1-p)*.9)});break;
  case'burst':{x.globalCompositeOperation='lighter';const P=1.2,p=(lt%P)/P;parts(n,sd+Math.floor(lt/P),(a,b,c)=>{const ang=a*Math.PI*2,d=eo(p)*W*(.2+.6*b);glowDot(x,W/2+Math.cos(ang)*d,H/2+Math.sin(ang)*d,W*.012*(1+c),col||'255,200,90',(1-p))});break}
  case'bokeh':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>glowDot(x,fr(a+lt*.02*(c-.5))*W,fr(b+lt*.015)*H,W*(.05+.08*c),(col&&col[i%col.length])||['255,200,120','255,120,200','120,200,255'][i%3],.45));break;
  case'confetti':{const cols=['#f43f5e','#facc15','#22d3ee','#4ade80','#a78bfa'];parts(n,sd,(a,b,c,i)=>{const y=fr(b+lt*(.12+.18*c))*H*1.1-H*.05,px=a*W+Math.sin(lt*2+i)*W*.03,s=W*(.022+.016*c);x.save();x.translate(px,y);x.rotate(lt*(2+c*4)+i);x.scale(1,Math.cos(lt*5+i));x.fillStyle=cols[i%5];x.fillRect(-s/2,-s/4,s,s/2);x.restore()});break}
  case'fireflies':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>glowDot(x,W*(a+.08*Math.sin(lt*(.5+c)+i)),H*(b+.06*Math.cos(lt*(.4+c)+i*2)),W*.025,col||'200,255,120',.5+.5*Math.sin(lt*2+i)));break;
  case'bubbles':x.strokeStyle='rgba(220,245,255,.75)';x.lineWidth=Math.max(1,W*.003);parts(n,sd,(a,b,c,i)=>{x.beginPath();x.arc(a*W+Math.sin(lt*2+i)*W*.02,H*(1.05-fr(b+lt*(.06+.08*c))*1.15),W*(.015+.03*c),0,7);x.stroke()});break;
  case'dust':x.globalCompositeOperation='screen';x.fillStyle='rgba(255,250,230,.8)';parts(n,sd,(a,b,c,i)=>{x.globalAlpha=.3+.7*Math.abs(Math.sin(lt+i));x.beginPath();x.arc(fr(a+lt*.01*(c-.5))*W,fr(b-lt*.01*c)*H,W*.002*(1+c*2),0,7);x.fill()});break;
  case'dustspread':{x.globalCompositeOperation='screen';const P=2,p=(lt%P)/P;parts(n,sd,(a,b,c)=>{const ang=a*Math.PI*2,d=eo(p)*W*(.1+.7*b);glowDot(x,W/2+Math.cos(ang)*d,H/2+Math.sin(ang)*d,W*.008*(1+c),'255,240,210',(1-p)*.8)});break}
  case'butterflies':parts(n,sd,(a,b,c,i)=>{const px=W*fr(a+lt*(.05+.05*c))*1.2-W*.1,py=H*(b+.05*Math.sin(lt*2+i)),s=W*(.035+.03*c),fl=Math.abs(Math.sin(lt*12+i*3));x.save();x.translate(px,py);x.rotate(Math.sin(lt+i)*.4);x.fillStyle=(col&&col[i%col.length])||['#ff7ab6','#ffd166','#7ad7ff','#c792ff'][i%4];x.shadowColor=x.fillStyle;x.shadowBlur=s*.6;for(const sgn of[-1,1]){x.save();x.scale(sgn*(.25+.75*fl),1);x.beginPath();x.ellipse(s*.45,-s*.2,s*.45,s*.32,-.4,0,7);x.ellipse(s*.35,s*.25,s*.3,s*.22,.4,0,7);x.fill();x.restore()}x.restore()});break;
  case'petals':parts(n,sd,(a,b,c,i)=>{const y=fr(b+lt*(.06+.08*c))*H*1.1-H*.05,px=a*W+Math.sin(lt*1.5+i)*W*.05,s=W*(.018+.015*c);x.save();x.translate(px,y);x.rotate(lt*(1+c*2)+i);x.fillStyle=col||'rgba(255,170,200,.9)';x.beginPath();x.ellipse(0,0,s,s*.55,0,0,7);x.fill();x.restore()});break;
  case'leaves':parts(n,sd,(a,b,c,i)=>{const y=fr(b+lt*(.05+.07*c))*H*1.1-H*.05,px=a*W+Math.sin(lt*1.2+i)*W*.06,s=W*(.03+.02*c);x.save();x.translate(px,y);x.rotate(lt*(1+c)+i);x.fillStyle=['#e8590c','#f08c00','#c92a2a'][i%3];starP(x,0,0,s,5,.5);x.fill();x.restore()});break;
  case'diamonds':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>{const s=W*.035*(.4+c)*(.5+.5*Math.sin(lt*4+i));x.fillStyle=`rgba(${['200,230,255','255,220,255','255,255,255'][i%3]},.85)`;x.save();x.translate(a*W,fr(b+lt*.05)*H);x.rotate(Math.PI/4);x.fillRect(-s/2,-s/2,s,s);x.restore()});break;
  case'dots':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>glowDot(x,a*W+Math.sin(lt+i)*W*.03,b*H+Math.cos(lt*.8+i)*H*.02,W*(.02+.03*c),col||'255,110,190',.6+.4*Math.sin(lt*3+i)));break;
  case'octagons':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>{x.fillStyle=`rgba(${['255,210,150','180,220,255','255,170,220'][i%3]},.28)`;poly(x,fr(a+lt*.03*(c-.5))*W,fr(b+lt*.02)*H,W*(.04+.07*c),8,lt*.3+i);x.fill()});break;
  case'clouds':parts(n,sd,(a,b,c,i)=>{const px=fr(a+lt*(.02+.02*c))*W*1.4-W*.2,py=b*H;glowDot(x,px,py,W*(.18+.15*c),'255,255,255',.35)});break;
  case'smoke':parts(n,sd,(a,b,c,i)=>{const px=W*(a+.1*Math.sin(lt*.3+i)),py=H*(b+.05*Math.cos(lt*.25+i));glowDot(x,px,py,W*(.25+.2*c),'200,200,210',.3)});break;
  case'lights':x.globalCompositeOperation='screen';parts(n,sd,(a,b,c,i)=>glowDot(x,W*(.5+.45*Math.sin(lt*(1+c)+i*2)),H*(.5+.45*Math.cos(lt*(.8+c)+i*3)),W*(.04+.04*c),['255,80,200','80,200,255','255,220,80','140,255,120'][i%4],.7));break;
  case'comets':x.globalCompositeOperation='lighter';parts(n,sd,(a,b,c,i)=>{const p=fr(a+lt*(.3+.3*c)),px=W*(1.2-p*1.5),py=H*(b*.8+p*.3),len=W*.25;const g=x.createLinearGradient(px,py,px+len,py-len*.4);g.addColorStop(0,'rgba(255,240,200,.95)');g.addColorStop(1,'rgba(255,120,40,0)');x.strokeStyle=g;x.lineWidth=W*.008*(1+c);x.beginPath();x.moveTo(px,py);x.lineTo(px+len,py-len*.4);x.stroke();glowDot(x,px,py,W*.02,'255,230,180',.9)});break;
 }
 x.restore();
}
const PART=(type,n=40,o={})=>poP((lt,L,k)=>drawParts(type,Math.max(1,Math.round(n*clamp(k,.3,2))),lt,o));
const Leak=(cA='255,120,40',cB='255,60,140',a=.85,sp=1)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,a*k);[[.1+.3*Math.sin(lt*.5*sp),.2+.2*Math.cos(lt*.4*sp),cA],[.9+.2*Math.cos(lt*.6*sp),.8+.15*Math.sin(lt*.7*sp),cB]].forEach(([u,v,c])=>{const px=W*u,py=H*v,r=Math.max(W,H)*.55,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(${c},.75)`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(0,0,W,H)});x.restore()});
const Rays=(col='255,240,200',a=1,org='top',spin=.6)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,cx=org==='corner'?0:W/2,cy=org==='center'?H/2:org==='corner'?0:-H*.05,R=Math.hypot(W,H)*1.1;x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,a*k);const g=x.createRadialGradient(cx,cy,0,cx,cy,R);g.addColorStop(0,`rgba(${col},.6)`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;const n=org==='center'?18:12;for(let i=0;i<n;i++){const base=org==='center'?i/n*Math.PI*2+lt*spin*.3:org==='corner'?Math.PI*(.05+.4*i/(n-1)):Math.PI*(.15+.7*i/(n-1));const ang=base+Math.sin(lt*spin+i)*.05,w=.03+.02*rnd(i);x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(ang-w)*R,cy+Math.sin(ang-w)*R);x.lineTo(cx+Math.cos(ang+w)*R,cy+Math.sin(ang+w)*R);x.closePath();x.fill()}glowDot(x,cx,Math.max(0,cy),W*.6,col,.45);x.restore()});
const Godly=()=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,cx=W/2,cy=H*.42,pu=.85+.15*Math.sin(lt*3);x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,k);const R=Math.hypot(W,H);for(let i=0;i<20;i++){const a=i/20*Math.PI*2+lt*.25,w=.04;const g=x.createRadialGradient(cx,cy,0,cx,cy,R*.7);g.addColorStop(0,'rgba(255,225,150,.5)');g.addColorStop(1,'rgba(255,200,100,0)');x.fillStyle=g;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(a-w)*R,cy+Math.sin(a-w)*R);x.lineTo(cx+Math.cos(a+w)*R,cy+Math.sin(a+w)*R);x.closePath();x.fill()}glowDot(x,cx,cy,W*.55*pu,'255,215,140',.7);glowDot(x,cx,cy,W*.16*pu,'255,255,240',1);x.fillStyle='#fff6d6';x.shadowColor='#ffd27a';x.shadowBlur=W*.02;parts(26,77,(a,b,c,i)=>{const ang=a*Math.PI*2+lt*.4,d=W*(.12+.4*fr(b+lt*.15));const r=W*.012*(.5+c)*Math.max(0,Math.sin(lt*4+i));if(r>.4)spark(x,cx+Math.cos(ang)*d,cy+Math.sin(ang)*d,r)});x.restore()});
const Flare=(col='255,220,160')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,px=W*(.15+.7*fr(lt*.12)),py=H*.18,cx=W/2,cy=H/2;x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,k);glowDot(x,px,py,W*.5,col,.85);[[.4,.06,'120,200,255'],[.7,.035,'255,150,220'],[1.2,.09,'150,255,200'],[1.5,.05,'255,220,120']].forEach(([f,r,c])=>glowDot(x,px+(cx-px)*f*2,py+(cy-py)*f*2,W*r,c,.4));x.restore()});
const Spot=(a=.8,mv=1)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,cx=W*(.5+.22*mv*Math.sin(lt*.9)),cy=H*(.45+.12*mv*Math.cos(lt*.7)),r=Math.min(W,H)*.45,g=x.createRadialGradient(cx,cy,r*.4,cx,cy,r*1.4);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${Math.min(.92,a*k)})`);x.fillStyle=g;x.fillRect(0,0,W,H)});
const Bars=(e='i.6')=>{e=EV(e);return poP((lt,L)=>{const x=G.x,W=G.W,H=G.H,h=(W<H?H*.1:H*.12)*(1-e(lt,L));x.fillStyle='#000';x.fillRect(0,0,W,h);x.fillRect(0,H-h,W,h)})};
const Neon=()=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,m=W*.035;x.strokeStyle=`hsl(${(lt*120)%360},100%,60%)`;x.lineWidth=Math.max(2,W*.012);x.shadowColor=x.strokeStyle;x.shadowBlur=W*.04*k;rrx(x,m,m,W-2*m,H-2*m,W*.05);x.stroke();x.stroke()});
const Film=(roll=1)=>poP(lt=>{const x=G.x,W=G.W,H=G.H,bw=W*.085,hh=bw*.55,gap=bw*1.1,off=(lt*H*.25*roll)%gap;x.fillStyle='#0a0a0a';x.fillRect(0,0,bw,H);x.fillRect(W-bw,0,bw,H);x.fillStyle='rgba(240,240,230,.85)';for(let y=-gap+off;y<H;y+=gap){rrx(x,bw*.22,y,bw*.56,hh,bw*.1);x.fill();rrx(x,W-bw*.78,y,bw*.56,hh,bw*.1);x.fill()}});
const VFrame=()=>poP(()=>{const x=G.x,W=G.W,H=G.H,b=W*.05;x.fillStyle='#f3ead7';x.beginPath();x.rect(0,0,W,H);x.rect(b,b,W-2*b,H-2*b);x.fill('evenodd');x.strokeStyle='rgba(120,90,50,.7)';x.lineWidth=Math.max(1,W*.004);x.strokeRect(b*1.35,b*1.35,W-2.7*b,H-2.7*b);vign(.35,'90,60,20')});
const tc=lt=>{const s=Math.floor(lt),f=Math.floor((lt%1)*30);return '00:00:'+String(s).padStart(2,'0')+':'+String(f).padStart(2,'0')};
const Cam=()=>poP(lt=>{const x=G.x,W=G.W,H=G.H,m=W*.06,l=W*.09,fs=W*.045;x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=Math.max(1,W*.006);x.beginPath();[[m,m,1,1],[W-m,m,-1,1],[m,H-m,1,-1],[W-m,H-m,-1,-1]].forEach(([a,b,sx,sy])=>{x.moveTo(a,b+sy*l);x.lineTo(a,b);x.lineTo(a+sx*l,b)});x.stroke();x.font=`700 ${fs}px monospace`;x.textBaseline='middle';x.fillStyle='#fff';x.fillText('REC',m+fs*1.4,m+fs*1.3);if(Math.floor(lt*2)%2===0){x.fillStyle='#f33';x.beginPath();x.arc(m+fs*.65,m+fs*1.3,fs*.35,0,7);x.fill()}x.fillStyle='#fff';x.textAlign='right';x.fillText(tc(lt),W-m-fs*.3,H-m-fs*1.3);x.fillText('HD',W-m-fs*.3,m+fs*1.3)});
const TVF=()=>poP(()=>{const x=G.x,W=G.W,H=G.H,b=W*.07;x.fillStyle='#2b2118';x.beginPath();x.rect(0,0,W,H);if(x.roundRect)x.roundRect(b,b,W-2*b,H-2*b,W*.12);else x.rect(b,b,W-2*b,H-2*b);x.fill('evenodd');x.strokeStyle='#4a3a2a';x.lineWidth=W*.01;rrx(x,b,b,W-2*b,H-2*b,W*.12);x.stroke();vign(.6,'0,0,0',.35)});
const Label=(text,st='love')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.textAlign='center';x.textBaseline='middle';
 if(st==='love'){const s=Math.max(.01,easeBack(clamp(lt/.6,0,1)));x.translate(W/2,H*.5);x.scale(s,s);x.font=`800 ${W*.11}px "Pacifico","Baloo 2",cursive`;x.fillStyle='#ff4f8b';x.shadowColor='#ff8ab8';x.shadowBlur=W*.04;x.fillText(text,0,0);x.shadowBlur=0;x.lineWidth=W*.006;x.strokeStyle='#fff';x.strokeText(text,0,0)}
 else if(st==='pixel'){if(Math.floor(lt*3)%2===0||lt>1.5){x.font=`900 ${W*.13}px "Press Start 2P","Courier New",monospace`;x.fillStyle='#ff2a2a';x.shadowColor='#ff0000';x.shadowBlur=W*.03;x.fillText(text,W/2,H*.45);x.font=`700 ${W*.04}px monospace`;x.fillStyle='#fff';x.shadowBlur=0;if(Math.floor(lt*2)%2)x.fillText('PRESS START',W/2,H*.56)}}
 else if(st==='end'){const a=clamp((lt-.3)/.8,0,1);x.globalAlpha=a;x.font=`italic 700 ${W*.12}px Georgia,serif`;x.fillStyle='#fff';x.shadowColor='#000';x.shadowBlur=W*.02;x.fillText(text,W/2,H*.5)}
 else if(st==='play'){x.textAlign='left';x.font=`700 ${W*.05}px monospace`;x.fillStyle='rgba(255,255,255,.88)';x.shadowColor='#000';x.shadowBlur=4;x.fillText(text,W*.07,H*.08)}
 x.restore()});
const Sweep=(dir='d',col='255,255,255',wd=.12,sp=.5,a=.8)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,p=fr(lt*sp);x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,a*k);let g;
 if(dir==='h'){const y=p*H*1.2-H*.1;g=x.createLinearGradient(0,y-H*wd,0,y+H*wd);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.5,`rgba(${col},.9)`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(0,y-H*wd,W,H*wd*2)}
 else if(dir==='v'){const X=p*W*1.3-W*.15;g=x.createLinearGradient(X-W*wd,0,X+W*wd,0);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.5,`rgba(${col},.9)`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(X-W*wd,0,W*wd*2,H)}
 else{const D=W+H,s=p*D*1.4-D*.2;x.translate(s,0);x.rotate(.5);g=x.createLinearGradient(-W*wd,0,W*wd,0);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.5,`rgba(${col},.85)`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(-W*wd,-D,W*wd*2,D*3)}
 x.restore()});
const Slices=(e='c',n=7,amp=.035,mode='h')=>{e=EV(e);return poP((lt,L,k)=>{const m=e(lt,L);if(m<=0)return;const s=snap('sl'),x=G.x,W=G.W,H=G.H,st=Math.floor(lt*12);
 for(let i=0;i<n;i++){const off=(mode==='j'?(rnd(st*3+i)-.5)*2:Math.sin(lt*3+i*2))*amp*k*m;
  if(mode==='v'){const X=rnd(i+.3)*W*.95,w=Math.min(W-X,W*(.03+.06*rnd(i+.6)));if(w>0)x.drawImage(s,X,0,w,H,X,off*H,w,H)}
  else{const y=(mode==='j'?rnd(st+i):rnd(i+.3))*H*.95,h=Math.min(H-y,H*(.02+.05*rnd(i+.6)));if(h>0)x.drawImage(s,0,y,W,h,off*W,y,W,h)}}})};
const DiagSlices=(n=5,amp=.04)=>poP((lt,L,k)=>{const s=snap('ds'),x=G.x,W=G.W,H=G.H,D=W+H;for(let i=0;i<n;i++){const c0=(i/n)*D*1.2-D*.1,c1=c0+D/n*.5,off=Math.sin(lt*3+i*1.7)*amp*W*k;x.save();x.beginPath();x.moveTo(c0,0);x.lineTo(c1,0);x.lineTo(c1-H,H);x.lineTo(c0-H,H);x.closePath();x.clip();x.drawImage(s,off,-off);x.restore()}});
const Cracks=(e='c')=>{e=EV(e);return poP((lt,L,k)=>{const m=e(lt,L);if(m<=0)return;const x=G.x,W=G.W,H=G.H,cx=W*.55,cy=H*.42;x.save();x.strokeStyle='rgba(255,255,255,.85)';x.lineWidth=Math.max(1,W*.003);x.shadowColor='#fff';x.shadowBlur=W*.006;for(let i=0;i<14;i++){let px=cx,py=cy;const a0=i/14*Math.PI*2+rnd(i)*.3;x.beginPath();x.moveTo(px,py);const seg=6;for(let j=1;j<=seg;j++){const d=Math.hypot(W,H)*.09*j*m;const a=a0+(rnd(i*9+j)-.5)*.5;x.lineTo(cx+Math.cos(a)*d,cy+Math.sin(a)*d)}x.stroke()}for(let r=1;r<=3;r++){x.beginPath();for(let i=0;i<=14;i++){const a=i/14*Math.PI*2,d=W*.08*r*m*(1+rnd(i+r)*.3);i?x.lineTo(cx+Math.cos(a)*d,cy+Math.sin(a)*d):x.moveTo(cx+Math.cos(a)*d,cy+Math.sin(a)*d)}x.stroke()}x.restore()})};
const Lightning=(col='160,200,255')=>poP((lt,L,k)=>{const st=Math.floor(lt*8);if(rnd(st*.7)>.55)return;const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='lighter';x.strokeStyle=`rgba(${col},.95)`;x.shadowColor=`rgb(${col})`;x.shadowBlur=W*.03;for(let b=0;b<2;b++){let px=W*(.2+.6*rnd(st+b)),py=0;x.lineWidth=W*(.006-b*.002);x.beginPath();x.moveTo(px,py);while(py<H*.85){py+=H*.05;px+=(rnd(st*5+py)-.5)*W*.12;x.lineTo(px,py)}x.stroke()}ov(`rgba(${col},1)`,'screen',.12);x.restore()});
const SoundBars=()=>poP(lt=>{const x=G.x,W=G.W,H=G.H,n=24,bw=W/n;x.save();x.globalCompositeOperation='screen';for(let i=0;i<n;i++){const h=H*.04+H*.16*Math.abs(Math.sin(lt*6+i*.7)*Math.sin(lt*2.3+i*1.3));const g=x.createLinearGradient(0,H,0,H-h);g.addColorStop(0,'rgba(80,200,255,.9)');g.addColorStop(1,'rgba(255,80,220,.6)');x.fillStyle=g;rrx(x,i*bw+bw*.15,H*.97-h,bw*.7,h,bw*.3);x.fill()}x.restore()});
const Speed=(e='c')=>{e=EV(e);return poP((lt,L,k)=>{const m=e(lt,L);if(m<=0)return;const x=G.x,W=G.W,H=G.H,cx=W/2,cy=H/2,R=Math.hypot(W,H);x.save();x.fillStyle=`rgba(255,255,255,${.75*m})`;const st=Math.floor(lt*15);for(let i=0;i<60;i++){const a=i/60*Math.PI*2+rnd(st+i)*.08,r0=R*(.32+.12*rnd(st*2+i)),w=.006+.01*rnd(i+st);x.beginPath();x.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);x.lineTo(cx+Math.cos(a-w)*R,cy+Math.sin(a-w)*R);x.lineTo(cx+Math.cos(a+w)*R,cy+Math.sin(a+w)*R);x.closePath();x.fill()}x.restore()})};
const Grid=(col='255,255,255',n=6,pulse=1)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,a=.25+.5*(pulse?Math.exp(-(lt%.5)*8):1);x.save();x.globalCompositeOperation='screen';x.strokeStyle=`rgba(${col},${a*Math.min(1,k)})`;x.lineWidth=Math.max(1,W*.003);x.beginPath();for(let i=1;i<n;i++){x.moveTo(W*i/n,0);x.lineTo(W*i/n,H)}const m=Math.round(n*H/W);for(let i=1;i<m;i++){x.moveTo(0,H*i/m);x.lineTo(W,H*i/m)}x.stroke();x.restore()});
const Shape=(kind='diamond',col='120,230,255')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,cx=W/2,cy=H/2,P=.8,p=(lt%P)/P,r=Math.min(W,H)*(.2+.35*eo(p));x.save();x.globalCompositeOperation='screen';x.strokeStyle=`rgba(${col},${1-p})`;x.lineWidth=W*.012;x.shadowColor=`rgb(${col})`;x.shadowBlur=W*.03;const kd=kind==='mix'?['circle','square','tri','diamond'][Math.floor(lt/P)%4]:kind;if(kd==='circle'){x.beginPath();x.arc(cx,cy,r,0,7)}else if(kd==='square')poly(x,cx,cy,r,4,Math.PI/4+lt*.5);else if(kd==='tri')poly(x,cx,cy,r,3,-Math.PI/2+lt*.5);else if(kd==='hex')poly(x,cx,cy,r,6,lt*.3);else if(kd==='star')starP(x,cx,cy,r);else poly(x,cx,cy,r,4,0);x.stroke();x.restore()});
const Ring=(col='80,220,255',grow=1,sp=1)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,P=1/sp,p=(lt%P)/P,r=Math.min(W,H)*(grow?.1+.5*eo(p):.32+.02*Math.sin(lt*4));x.save();x.globalCompositeOperation='screen';x.strokeStyle=`rgba(${col},${grow?1-p:.9})`;x.lineWidth=W*.02;x.shadowColor=`rgb(${col})`;x.shadowBlur=W*.05;x.beginPath();x.arc(W/2,H*.45,r,0,7);x.stroke();x.restore()});
const Burn=(col='255,120,30')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='screen';const a=(.55+.25*Math.sin(lt*5))*Math.min(1,k),g=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},${a})`);x.fillStyle=g;x.fillRect(0,0,W,H);x.restore()});
const CenterBurn=()=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='screen';glowDot(x,W/2,H/2,Math.min(W,H)*(.45+.08*Math.sin(lt*3)),'255,140,40',.6*Math.min(1,k));x.restore();vign(.55)});
const Iris=(e='o1')=>{e=EV(e);return poP((lt,L)=>{const m=clamp(e(lt,L),0,1);if(m<=0)return;const x=G.x,W=G.W,H=G.H,r=Math.hypot(W,H)*.6*(1-m);x.save();x.fillStyle='#000';x.beginPath();x.rect(0,0,W,H);x.moveTo(W/2+Math.max(0,r),H*.45);x.arc(W/2,H*.45,Math.max(0,r),0,Math.PI*2,true);x.fill('evenodd');x.restore()})};
const Brackets=()=>poP(lt=>{const x=G.x,W=G.W,H=G.H,s=Math.min(W,H)*(.28+.03*Math.sin(lt*6)),l=s*.25,cx=W/2,cy=H*.45;x.save();x.strokeStyle='#fff';x.lineWidth=W*.008;x.shadowColor='#000';x.shadowBlur=4;x.beginPath();[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{x.moveTo(cx+a*s,cy+b*s+(-b)*l);x.lineTo(cx+a*s,cy+b*s);x.lineTo(cx+a*s+(-a)*l,cy+b*s)});x.stroke();x.beginPath();x.arc(cx,cy,W*.01,0,7);x.fillStyle='#ff3b3b';x.fill();x.restore()});
const Streaks=(col='255,210,120',dir='fall')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='lighter';parts(10,31,(a,b,c,i)=>{const p=fr(b+lt*(.3+.4*c));let x0,y0,x1,y1;if(dir==='fall'){x0=a*W;y0=p*H*1.4-H*.3;x1=x0;y1=y0+H*.25}else{x0=p*W*1.6-W*.3;y0=a*H;x1=x0+W*.4;y1=y0-W*.15}const g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(1,`rgba(${col},.9)`);x.strokeStyle=g;x.lineWidth=W*.006*(1+c);x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke()});x.restore()});
const Echo=(e='c',n=3,dx=.02,dy=0,ds=.04,a=.35,mode='screen',tint)=>{e=EV(e);return poP((lt,L,k)=>{const m=e(lt,L);if(m<=0)return;const s=snap('ec'),x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation=mode;for(let i=1;i<=n;i++){const sc=1+ds*i*m*k,ox=(dx*i*Math.sin(lt*2+i)*m*k)*W,oy=dy*i*m*k*H;x.globalAlpha=a*(1-(i-1)/n)*Math.min(1,m);x.drawImage(s,W/2-W*sc/2+ox,H/2-H*sc/2+oy,W*sc,H*sc)}x.restore();if(tint)ov(tint,'soft-light',.3*m)})};
const Aurora=()=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='screen';x.globalAlpha=Math.min(1,.8*k);for(let j=0;j<3;j++){const g=x.createLinearGradient(0,0,0,H*.5);const c=['80,255,180','120,140,255','200,90,255'][j];g.addColorStop(0,`rgba(${c},0)`);g.addColorStop(.5,`rgba(${c},.45)`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.beginPath();x.moveTo(0,H*.1);for(let i=0;i<=20;i++){const X=W*i/20;x.lineTo(X,H*(.12+j*.07)+Math.sin(i*.7+lt*(1+j*.3))*H*.05)}for(let i=20;i>=0;i--){const X=W*i/20;x.lineTo(X,H*(.32+j*.07)+Math.sin(i*.6+lt*(1.2+j*.2))*H*.05)}x.fill()}x.restore()});
const Lens=(mode='center',mag=1.6)=>poP((lt,L,k)=>{const s=snap('ln'),x=G.x,W=G.W,H=G.H;let cx=W/2,cy=H*.45;if(mode==='swipe'){const p=fr(lt/2.4);cx=W*(-.25+1.5*p);cy=H*(.5+.12*Math.sin(lt*2))}else if(mode==='region'){cx=W*(.5+.25*Math.sin(lt*.9));cy=H*(.45+.2*Math.cos(lt*.6))}const r=Math.min(W,H)*.26,mg=1+(mag-1)*Math.min(k,1.5);x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.translate(cx,cy);x.scale(mg,mg);x.drawImage(s,-cx,-cy);x.restore();x.save();x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=Math.max(1,W*.008);x.shadowColor='#9ff';x.shadowBlur=W*.03;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();x.restore()});
const RBlur=(a=.9,rad=.3)=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,s=small(x.canvas,9,'rb1'),m=scr('rb'),mx=m.getContext('2d');mx.globalCompositeOperation='copy';mx.imageSmoothingEnabled=true;mx.drawImage(s,0,0,W,H);mx.globalCompositeOperation='destination-in';const g=mx.createRadialGradient(W/2,H*.45,Math.min(W,H)*rad,W/2,H*.45,Math.min(W,H)*(rad+.35));g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${clamp(a*k,0,1)})`);mx.fillStyle=g;mx.fillRect(0,0,W,H);mx.globalCompositeOperation='source-over';x.drawImage(m,0,0)});
const BwSlide=(dir='v',sp=.4)=>poP(lt=>{const x=G.x,W=G.W,H=G.H,p=.5+.45*Math.sin(lt*sp*Math.PI);x.save();x.beginPath();if(dir==='v')x.rect(0,0,W*p,H);else if(dir==='u')x.rect(0,0,W,H*p);else{x.moveTo(0,0);x.lineTo(W*p*2,0);x.lineTo(0,H*p*2);x.closePath()}x.clip();x.globalCompositeOperation='saturation';x.fillStyle='#808080';x.fillRect(0,0,W,H);x.restore();x.save();x.strokeStyle='#fff';x.lineWidth=W*.006;x.beginPath();if(dir==='v'){x.moveTo(W*p,0);x.lineTo(W*p,H)}else if(dir==='u'){x.moveTo(0,H*p);x.lineTo(W,H*p)}else{x.moveTo(W*p*2,0);x.lineTo(0,H*p*2)}x.stroke();x.restore()});
const Laser=(c1='255,40,80',c2='60,220,255')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='lighter';[[c1,0],[c2,1.3]].forEach(([c,o])=>{const y=H*(.5+.42*Math.sin(lt*2+o));x.strokeStyle=`rgba(${c},.95)`;x.shadowColor=`rgb(${c})`;x.shadowBlur=W*.03;x.lineWidth=W*.006;x.beginPath();x.moveTo(0,y-W*.2*Math.sin(o+lt));x.lineTo(W,y+W*.2*Math.sin(o+lt));x.stroke()});x.restore()});
const Band=(col='255,255,255',sp=1.5)=>poP((lt,L,k)=>{const a=Math.exp(-(lt%(1/sp))*sp*6);const x=G.x,W=G.W,H=G.H;x.save();x.globalCompositeOperation='screen';const g=x.createLinearGradient(0,H*.35,0,H*.65);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.5,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(0,H*.35,W,H*.3);x.restore()});
const Window=()=>poP(()=>{const x=G.x,W=G.W,H=G.H,b=W*.04;x.fillStyle='#2a2a2a';x.fillRect(0,0,W,b);x.fillRect(0,H-b,W,b);x.fillRect(0,0,b,H);x.fillRect(W-b,0,b,H);x.fillRect(W/2-b/2,0,b,H);x.fillRect(0,H/2-b/2,W,b);vign(.5)});
const Border=(col='255,255,255')=>poP((lt,L,k)=>{const x=G.x,W=G.W,H=G.H,m=W*.04,p=eo(lt/1.2),per=2*(W+H-4*m);x.save();x.strokeStyle=`rgb(${col})`;x.lineWidth=W*.012;x.shadowColor=`rgb(${col})`;x.shadowBlur=W*.02;x.setLineDash([per*p,per]);x.strokeRect(m,m,W-2*m,H-2*m);x.restore()});
const Paper=()=>poP(()=>ov('#f4e8d0','multiply',.35));

/* ===== layout draws (use G.FB) ===== */
function revPath(x,type,p,lt){const W=G.W,H=G.H,hy=Math.hypot(W,H);
 switch(type){
  case'circle':x.arc(W/2,H/2,hy*.62*p,0,7);break;
  case'ink':{const R=hy*.62*p;for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,r=R*(1+.16*Math.sin(a*5+lt*4)+.09*Math.sin(a*11-lt*3));i?x.lineTo(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r):x.moveTo(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r)}x.closePath();break}
  case'wipeL':x.rect(0,0,W*p,H);break;case'wipeR':x.rect(W*(1-p),0,W*p,H);break;case'wipeU':x.rect(0,H*(1-p),W,H*p);break;case'wipeD':x.rect(0,0,W,H*p);break;
  case'diag':{const s=2*p*Math.max(W,H)*1.05;x.moveTo(0,0);x.lineTo(s,0);x.lineTo(0,s);x.closePath();break}
  case'slash':x.save();x.translate(W/2,H/2);x.rotate(-.6);x.rect(-hy,-hy*.55*p,2*hy,2*hy*.55*p);x.restore();break;
  case'blinds':for(let i=0;i<8;i++)x.rect(0,H*i/8+H/16*(1-p),W,H/8*p);break;
  case'vblinds':for(let i=0;i<6;i++)x.rect(W*i/6+W/12*(1-p),0,W/6*p,H);break;
  case'door':case'vopen':x.rect(W/2*(1-p),0,W*p,H);break;
  case'hopen':x.rect(0,H/2*(1-p),W,H*p);break;
  case'diamond':{const r=(W+H)*.55*p;x.moveTo(W/2,H/2-r);x.lineTo(W/2+r,H/2);x.lineTo(W/2,H/2+r);x.lineTo(W/2-r,H/2);x.closePath();break}
  case'xblade':x.save();x.translate(W/2,H/2);x.rotate(.6);x.rect(-hy,-hy*.3*p,2*hy,2*hy*.3*p);x.rotate(-1.2);x.rect(-hy,-hy*.3*p,2*hy,2*hy*.3*p);x.restore();break;
  case'arc':x.arc(-W*.2,H*1.1,hy*1.35*p,0,7);break;
  case'brush':for(let i=0;i<6;i++){const q=clamp(p*1.8-i*.15,0,1);if(q>0){const y=H*i/6;rrx(x,-W*.05,y-H*.01,W*1.1*q,H/6+H*.02,H*.04)}}break;
  case'star':starP(x,W/2,H/2,hy*.75*p,5,.5,-Math.PI/2+lt);break;
  case'heart':x.save();x.translate(W/2,H/2);x.scale(p*3.2,p*3.2);x.moveTo(0,W*.18);x.bezierCurveTo(-W*.3,-W*.02,-W*.15,-W*.28,0,-W*.1);x.bezierCurveTo(W*.15,-W*.28,W*.3,-W*.02,0,W*.18);x.restore();break;
  case'tearUp':{const y0=H*(1-p*1.08);x.moveTo(0,H);x.lineTo(0,y0);for(let i=0;i<=24;i++){x.lineTo(W*i/24,y0+(rnd(i)-.5)*H*.04)}x.lineTo(W,H);x.closePath();break}
 }}
function revEdge(type,p){const x=G.x,W=G.W,H=G.H;if(p>=1)return;x.save();x.strokeStyle='rgba(255,255,255,.85)';x.shadowColor='#fff';x.shadowBlur=W*.02;x.lineWidth=W*.006;x.beginPath();
 if(type==='door'||type==='vopen'){x.moveTo(W/2*(1-p),0);x.lineTo(W/2*(1-p),H);x.moveTo(W/2*(1+p),0);x.lineTo(W/2*(1+p),H)}
 else if(type==='hopen'){x.moveTo(0,H/2*(1-p));x.lineTo(W,H/2*(1-p));x.moveTo(0,H/2*(1+p));x.lineTo(W,H/2*(1+p))}
 else if(type==='wipeL'){x.moveTo(W*p,0);x.lineTo(W*p,H)}else if(type==='wipeR'){x.moveTo(W*(1-p),0);x.lineTo(W*(1-p),H)}
 else if(type==='slash'){const hy=Math.hypot(W,H);x.translate(W/2,H/2);x.rotate(-.6);x.moveTo(-hy,-hy*.55*p);x.lineTo(hy,-hy*.55*p);x.moveTo(-hy,hy*.55*p);x.lineTo(hy,hy*.55*p)}
 x.stroke();x.restore()}
const Rev=(type,d=.8,out=false,edgeCol)=>drP((T,lt,L)=>{const x=G.x,W=G.W,H=G.H;let p=out?1-clamp((lt-(L-d))/d,0,1):eo(lt/d);if(p>=1){full();return}if(p<=0)return;x.save();x.beginPath();revPath(x,type,p,lt);x.clip();full();x.restore();revEdge(type,p)});
const Card=(o={})=>drP((T,lt,L,k)=>{bgBlur(.45);const W=G.W,H=G.H;let rot=o.rot||0,sc=o.sc||.82,ox=0,oy=0,a=1;
 if(o.intro==='slide'){const p=eo(lt/.7);ox=(1-p)*W*.9;rot+=(1-p)*.15}else if(o.intro==='pop'){sc*=Math.max(.01,easeBack(clamp(lt/.5,0,1)))}else if(o.intro==='push'){ox=(1-eo(lt/.6))*W}else if(o.intro==='loop'){ox=(fr(lt*.3)-.5)*W*.2}
 if(o.float)oy=Math.sin(lt*1.5)*H*.012;if(o.zoom)sc*=1+.06*Math.sin(lt*2);
 cardAt(W/2+ox,H/2+oy,W*sc,H*sc,rot,{neon:o.neon,lt,a,r:o.square?0:undefined})});
const Matte=(o={})=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;if(o.blur)bgBlur(.3);else{x.fillStyle='#e9e4da';x.fillRect(0,0,W,H)}const p=eo(lt/.6);let cx=W/2;if(o.sweep)cx=W*(1.3-fr(lt*.35)*1.6);if(o.flash)ov('#fff','source-over',1-eo(lt/.5));polaroidAt(cx,H/2,Math.min(W*.8,H*.62),-.045+.012*Math.sin(lt*1.2),Math.min(1,p*2));if(o.flash)ov('#fff','source-over',(1-eo(lt/.4))*.8)});
const Polas=(n=3,mode='pop')=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;bgBlur(.35);for(let i=0;i<n;i++){const d=i*.25,p=mode==='merge'?1:eo((lt-d)/.5);if(p<=0)continue;let cx=W*(.5+(i-(n-1)/2)*.22),cy=H*(.5+(i%2?.06:-.06)),rot=(i-(n-1)/2)*.12;if(mode==='pile'){cy-= (1-p)*H;cx=W*(.5+(rnd(i)-.5)*.2);rot=(rnd(i+3)-.5)*.4}if(mode==='merge'){const m=eo(lt/1.2);cx=W/2+(cx-W/2)*(1-m)*1.6;rot*=1-m}if(mode==='shift'){cx+=Math.sin(lt*2+i)*W*.03}polaroidAt(cx,cy,Math.min(W*.5,H*.36),rot,mode==='pop'?p:1)}});
const Fan=(n=5,mode='spread')=>drP((T,lt,L)=>{const W=G.W,H=G.H;bgBlur(.4);let p=mode==='gather'?1-eo(lt/.9):mode==='out'?clamp((lt-(L-.9))/.9,0,1):eo(lt/.9);for(let i=0;i<n;i++){const a=(i-(n-1)/2)*.22*p*(mode==='out'?2:1);const cx=W/2+Math.sin(a)*H*.5,cy=H*.55+H*.5-Math.cos(a)*H*.5;cardAt(cx,cy,W*.55,H*.55,a,{a:mode==='out'?1-p*.5:1})}});
const Panels=(n=3,dir='c',mode='slide')=>drP((T,lt,L,k)=>{const x=G.x,W=G.W,H=G.H,g=W*.012;x.fillStyle=mode==='fold'?'#111':'#000';x.fillRect(0,0,W,H);for(let i=0;i<n;i++){const d=i*.12,p=mode==='gap'?1:eo((lt-d)/.55);if(p<=0)continue;let sx,sy,sw,sh;if(dir==='c'){sw=W/n;sh=H;sx=sw*i;sy=0}else{sw=W;sh=H/n;sx=0;sy=sh*i}x.save();let ox=0,oy=0,sc=1;if(mode==='slide'){if(dir==='c')oy=(1-p)*H*(i%2?1:-1);else ox=(1-p)*W*(i%2?1:-1)}if(mode==='unfold'){sc=Math.max(.01,p)}if(mode==='flash'){const on=Math.floor(lt*4)%n===i;x.globalAlpha=on?1:.55}x.translate(sx+sw/2+ox,sy+sh/2+oy);if(dir==='c')x.scale(1,sc);else x.scale(sc,1);x.drawImage(G.FB,sx,sy,sw,sh,-sw/2+g/2,-sh/2+g/2,sw-g,sh-g);x.restore()}});
const Clones=(n=3,diag=false)=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;x.fillStyle='#000';x.fillRect(0,0,W,H);for(let i=0;i<n;i++){const p=eo((lt-i*.15)/.4);if(p<=0)continue;if(diag){const s=.6,cx=W*(.25+.25*i),cy=H*(.25+.25*i);cardAt(cx,cy,W*s,H*s,0,{a:p,r:W*.02})}else{const sw=W/n;x.save();x.globalAlpha=p;x.drawImage(G.FB,W/2-sw/2,0,sw,H,sw*i,(1-p)*H*.2,sw,H);x.restore()}}});
const Orbit=(n=3)=>drP((T,lt)=>{const W=G.W,H=G.H;bgBlur(.5);const items=[];for(let i=0;i<n;i++){const a=lt*.9+i/n*Math.PI*2;items.push({a,z:Math.cos(a)})}items.sort((p,q)=>p.z-q.z).forEach(o=>{const s=.42+.2*(o.z+1)/2;cardAt(W/2+Math.sin(o.a)*W*.28,H/2,W*s,H*s,Math.sin(o.a)*.1,{a:.55+.45*(o.z+1)/2})})});
const Wall=()=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;x.fillStyle='#111';x.fillRect(0,0,W,H);const p=eo(lt/1.4);x.save();x.translate(W/2,H/2);x.rotate((1-p)*.6);const sc=.38+.62*p;x.scale(sc,sc);for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++){const g=W*.03;x.save();x.globalAlpha=r===0&&c===0?1:1-p*.7;x.drawImage(G.FB,c*(W+g)-W/2,r*(H+g)-H/2,W,H);x.restore()}x.restore()});
const Hex=()=>drP((T,lt,L,k)=>{const x=G.x,W=G.W,H=G.H;full();const R=W/7,hw=R*Math.sqrt(3),cx=W/2,cy=H/2,maxD=Math.hypot(W,H)/2,wave=fr(lt*.6)*maxD*1.4;for(let row=-1,yy=0;yy<H+R*2;row++,yy=row*R*1.5){for(let col=-1;col*hw<W+hw;col++){const px=col*hw+(row%2?hw/2:0),py=row*R*1.5;const d=Math.hypot(px-cx,py-cy),rv=clamp((lt*1.6-d/maxD*.9)/.35,0,1);x.save();poly(x,px,py,R*.96,6,Math.PI/6);if(rv<1){x.fillStyle=`rgba(0,0,0,${1-rv})`;x.fill()}const w=Math.max(0,1-Math.abs(d-wave)/(R*1.5));if(w>0){x.globalCompositeOperation='screen';x.fillStyle=`rgba(90,220,255,${w*.35*Math.min(1,k)})`;x.fill();x.globalCompositeOperation='source-over'}x.strokeStyle=`rgba(120,230,255,${.25+.5*w+(1-rv)*.5})`;x.lineWidth=Math.max(1,W*.003);x.stroke();x.restore()}}});
const Atomic=()=>drP((T,lt,L,k)=>{const x=G.x,W=G.W,H=G.H;full();const cw=W/24,cols=24,rows=Math.ceil(H/cw),p=clamp(lt/Math.max(L,.1)*1.15,0,1.2);x.save();x.globalCompositeOperation='destination-out';for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const th=c/cols*.75+rnd(r*31+c)*.25;if(th<p)x.fillRect(c*cw,r*cw,cw+1,cw+1)}x.restore();x.save();for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const th=c/cols*.75+rnd(r*31+c)*.25,q=(p-th)/.18;if(q>0&&q<1){const dx=q*W*.25*(1+rnd(c+r)),dy=-q*H*.1*(rnd(r*c+1)+.3);x.globalAlpha=1-q;x.drawImage(G.FB,c*cw,r*cw,cw,cw,c*cw+dx,r*cw+dy,cw*(1-q*.5),cw*(1-q*.5));x.fillStyle=`rgba(120,230,255,${.6*(1-q)})`;x.fillRect(c*cw+dx,r*cw+dy,cw*.3,cw*.3)}}x.restore()});
const Phone=(n=1,mode='drift')=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;bgBlur(.55);for(let i=0;i<n;i++){let s=n===1?.72:.46,cx=n===1?W/2:W*(.27+.46*i),cy=H/2,rot=0;if(mode==='drift'){cy+=Math.sin(lt*1.4+i)*H*.02;rot=Math.sin(lt*.9+i)*.05}if(mode==='zoom'){s*=.7+.3*eo(lt/1)}const w=W*s,h=H*s,b=w*.04;x.save();x.translate(cx,cy);x.rotate(rot);x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=W*.05;rrx(x,-w/2-b,-h/2-b,w+2*b,h+2*b,w*.12);x.fillStyle='#111';x.fill();x.shadowBlur=0;rrx(x,-w/2,-h/2,w,h,w*.09);x.save();x.clip();x.drawImage(G.FB,-w/2,-h/2,w,h);x.restore();x.fillStyle='#111';rrx(x,-w*.15,-h/2+b*.4,w*.3,b*1.3,b);x.fill();x.restore()}});
const SlashCut=()=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H,P=1.2,p=(lt%P)/P,off=Math.sin(Math.min(1,p*2.5)*Math.PI)*W*.06;x.fillStyle='#000';x.fillRect(0,0,W,H);for(const s of[-1,1]){x.save();x.beginPath();if(s<0){x.moveTo(0,0);x.lineTo(W,0);x.lineTo(0,H)}else{x.moveTo(W,0);x.lineTo(W,H);x.lineTo(0,H)}x.closePath();x.clip();x.drawImage(G.FB,s*off,-s*off*.6);x.restore()}if(off>1){x.save();x.strokeStyle='#fff';x.lineWidth=W*.006;x.shadowColor='#fff';x.shadowBlur=W*.03;x.beginPath();x.moveTo(W,0);x.lineTo(0,H);x.stroke();x.restore()}});
const GeoCut=()=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H;x.fillStyle='#000';x.fillRect(0,0,W,H);const pts=[[0,0],[W,0],[W,H],[0,H]],c=[W*.45,H*.55];for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4],m=Math.sin(lt*2+i*1.6)*W*.025;const nx=((a[0]+b[0])/2-c[0]),ny=((a[1]+b[1])/2-c[1]),nl=Math.hypot(nx,ny)||1;x.save();x.beginPath();x.moveTo(c[0],c[1]);x.lineTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.closePath();x.clip();x.drawImage(G.FB,nx/nl*m,ny/nl*m);x.restore()}});
const CrossSplit=()=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H,p=eo(lt/.8),off=(1-p)*W*.35;x.fillStyle='#000';x.fillRect(0,0,W,H);const c=[W/2,H/2],P=[[0,0],[W,0],[W,H],[0,H]];for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4],nx=(a[0]+b[0])/2-c[0],ny=(a[1]+b[1])/2-c[1],nl=Math.hypot(nx,ny);x.save();x.beginPath();x.moveTo(c[0],c[1]);x.lineTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.closePath();x.clip();x.drawImage(G.FB,nx/nl*off,ny/nl*off);x.restore()}x.save();x.strokeStyle=`rgba(255,255,255,${.9*(1-p)+.2})`;x.lineWidth=W*.006;x.beginPath();x.moveTo(0,0);x.lineTo(W,H);x.moveTo(W,0);x.lineTo(0,H);x.stroke();x.restore()});
const BgFit=(sc=.8)=>drP(()=>{bgBlur(.25);const W=G.W,H=G.H;G.x.drawImage(G.FB,W*(1-sc)/2,H*(1-sc)/2,W*sc,H*sc)});
const MotionBg=()=>drP(lt=>{const x=G.x,W=G.W,H=G.H,s=small(G.FB,10,'mbg'),o=fr(lt*.15)*W;x.save();x.imageSmoothingEnabled=true;x.drawImage(s,-o,0,W*1.2,H);x.drawImage(s,W*1.2-o,0,W*1.2,H);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(0,0,W,H);x.restore();cardAt(W/2,H/2,W*.8,H*.8,0,{})});
const StripPop=(n=6)=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H,sh=H/n;x.fillStyle='#000';x.fillRect(0,0,W,H);for(let i=0;i<n;i++){const p=eo((lt-i*.08)/.4);if(p<=0)continue;x.save();x.translate(W/2,sh*i+sh/2);x.scale(1,Math.max(.01,p));x.globalAlpha=p;x.drawImage(G.FB,0,sh*i,W,sh,-W/2+(1-p)*W*.3*(i%2?1:-1),-sh/2,W,sh);x.restore()}});
const CardGrid=(n=3)=>drP((T,lt)=>{const x=G.x,W=G.W,H=G.H,g=W*.015,cw=(W-g*(n+1))/n,ch=(H-g*(n+1))/n;x.fillStyle='#111';x.fillRect(0,0,W,H);for(let r=0;r<n;r++)for(let c=0;c<n;c++){const i=r*n+c,p=eo((lt-i*.06)/.35);if(p<=0)continue;const sx=c*W/n,sy=r*H/n;cardAt(g+c*(cw+g)+cw/2,g+r*(ch+g)+ch/2,cw*p,ch*p,0,{src:[sx,sy,W/n,H/n],r:W*.015,shadow:false})}});
const Tv=(on=true,d=.5)=>tfP((T,lt,L)=>{if(on){const p=clamp(lt/d,0,1);if(p<1){T.sy*=Math.max(.006,eo(p*1.3));if(p<.3)T.sx*=Math.max(.01,p/.3)}}else{const p=clamp((lt-(L-d))/d,0,1);if(p>0){T.sy*=Math.max(.006,1-eo(p*1.4));if(p>.7)T.sx*=Math.max(.01,1-(p-.7)/.3)}}});

/* ===== effect list ===== */
const FX=[],FXM={};
function E(n,c,...ps){const id=n.toLowerCase().replace(/[^a-z0-9]+/g,'-');if(FXM[id])return;const e={id,n,c};for(const p of ps){if(!p)continue;if(p.pv!=null){e.pv=p.pv;continue}for(const k of['tf','gl','post']){if(p[k]){const prev=e[k],f=p[k];e[k]=prev?(...a)=>{prev(...a);f(...a)}:f}}if(p.draw)e.draw=p.draw}FX.push(e);FXM[id]=e}
const tfC=f=>tfP(f);
/* -- CapCut Hits (aapke pehle screenshot wale) -- */
E('Shake','Shake',Sk('c',.012,45));
E('Pull in','Zoom',Zm('e',.25),PV(2.6));
E('Black Fade','Light',Dk('x.6',1),PV(.25));
E('Pull Out','Zoom',Zm('!e',.25),PV(.2));
E('Hexagon System','Frame',Hex(),PV(.5));
E('Split Rotation','Shake',tfC((T,lt)=>{const p=eo(lt/.7);T.r+=(1-p)*Math.PI/2;T.s*=1+(1-p)*.5}),Rgb('i.7',10),PV(.25));
E('Ink Spread','Open',Rev('ink',1.1),PV(.3));
E('Flashback','Retro',Bw('c'),Blm('c',.35),Gr('c',.2),Fl('n12',.12),poP((lt,L,k)=>vign(.85*k,'255,255,255')));
E('Gallery Slide','Frame',Card({intro:'slide'}),PV(.35));
E('Bounce Left','Shake',Bo(-.85,0,.8),PV(.25));
E('Atomic Shedding','Glitch',Atomic(),PV(1.6));
E('Matte Snapshots','Frame',Matte(),PV(.8));
E('Swiping Lens','Blur',Lens('swipe'),PV(1.2));
E('Distorted Swirl','Twist',Swl('w2.2',3.5),Bul('p4',.4),Rch('p3',.6),PV(.7));
E('Lumin Flash','Light',Fl('b1.2',.7),Blm('b1.2',.8),PV(1.25));
E('Godly Hands','Light',Godly(),Blm('c',.3),Tint('c','#ffd27a',.25));
/* -- Trending -- */
E('Halo Blur','Blur',Blur('p2.5',.55),Blm('p2.5',.6),PV(1.2));
E('Diamond Zoom','Zoom',Zm('b.6',.15),PART('diamonds',30),Blm('b.6',.3));
E('Slash Reveal','Open',Rev('slash',.7),PV(.25));
E('Black Flash 2','Light',Dk('b.5',1),PV(1.02));
E('Jitter Beat','Shake',Jt('b.5',.03,20),Zm('b.5',.08));
E('Leak 1','Light',Leak());
E('Cross Split','Split',CrossSplit(),PV(.3));
E('TV On','Retro',Tv(true,.5),Fl('i.45',.6),PV(.15));
E('Damaged Tape','Glitch',Rgb('c',5),Glt('n8',.6),Scn('c',.25),Tint('c','#ff3040',.25),Gr('c',.3),Slices('n6',5,.04,'j'));
E('Mini Zoom','Zoom',Zm('b.8',.06),PV(1.62));
E('Flash Merge','Light',Fl('b.8',.6),Zm('b.8',.1),Blur('b.8',.3),PV(1.65));
E('Error Quake','Glitch',Sk('n12',.02,60),Glt('n12',.7),Rgb('n12',8),PV(.05));
E('Chromatic','Glitch',Rgb('p3',7),Rch('p3',.6));
E('Landscape Close-up','Zoom',Zm('e',.18),Bars('i.6'));
E('Earthquake Echo','Shake',Sk('b1',.025,70),Echo('b1',3,.03,0,.03,.35),PV(1.05));
E('Butterfly Dream','Party',PART('butterflies',12),Tint('c','#ff9ad0',.25),Blm('c',.35));
E('Fade In','Light',Dk('i1',1),PV(.3));
E('Heat Imprint','Color',Therm('p2',1),PV(1.4));
E('Zoom Lens','Blur',Lens('center',1.7));
E('Butterfly','Party',PART('butterflies',8));
E('Light-up Zoom','Zoom',Zm('e',.2),Fl('p2',.2),Blm('c',.4));
E('Scene Cut','Zoom',Zm('s2',.25),PV(.6));
E('Frame Swirl','Twist',Swl('i.8',6),Zm('i.8',.3),PV(.3));
E('Slanted Slice','Glitch',DiagSlices(5,.04));
E('Flash Distortion','Twist',Fl('b.7',.5),Bul('b.7',.8),PV(1.42));
E('Panel Combo','Split',Panels(3,'c','slide'),PV(.6));
E('Wobbly Flash','Twist',Wav('c',1),Fl('b.9',.4));
E('Vintage Film','Retro',Sep('c',.6),Gr('c',.35),Vg('c',.4),Fl('n10',.1),poP(lt=>{const s=Math.floor(lt*14);for(let i=0;i<3;i++){if(rnd(s*3+i)<.5)continue;const x=G.x,W=G.W,px=rnd(s*7+i)*W;x.save();x.strokeStyle='rgba(255,255,240,.35)';x.lineWidth=Math.max(1,W*.002);x.beginPath();x.moveTo(px,0);x.lineTo(px,G.H);x.stroke();x.restore()}}));
E('Vignette','Retro',Vg('c',.7));
E('Horizontal Open','Open',Rev('hopen',.8),PV(.3));
E('Vignette Shot','Zoom',Vg('p2',.8),Zm('p2',.06),PV(1.5));
E('Feverish Imprint','Color',Therm('c',.7),Echo('c',2,.02,0,.03,.3));
E('Scratched Film','Retro',Bw('c',.5),Gr('c',.35),poP(lt=>{const s=Math.floor(lt*14),x=G.x,W=G.W;x.save();x.strokeStyle='rgba(255,255,240,.45)';x.lineWidth=Math.max(1,W*.002);for(let i=0;i<5;i++){if(rnd(s*3+i)<.4)continue;const px=rnd(s*7+i)*W;x.beginPath();x.moveTo(px,0);x.lineTo(px+(rnd(s+i)-.5)*W*.02,G.H);x.stroke()}x.restore()}));
E('Dust Scratches','Retro',Gr('c',.2),PART('dust',30),poP(lt=>{const s=Math.floor(lt*12),x=G.x,W=G.W,H=G.H;x.save();parts(14,s*9,(a,b,c,i)=>{x.fillStyle=i%2?'rgba(0,0,0,.6)':'rgba(255,255,240,.6)';x.beginPath();x.arc(a*W,b*H,W*.002+c*W*.004,0,7);x.fill()});x.restore()}));
E('Wreath Blur','Blur',RBlur(.95,.25));
E('White Flash','Light',Fl('i.45',1),PV(.15));
E('Technicolor Flash','Color',Hue('r',360),Fl('b.5',.3),Sat('c',.5));
E('Muted Shake','Shake',Sk('c',.008,30),Sat('c',-.6));
E('Leak 2','Light',Leak('255,200,80','255,90,40',.9,1.6));
E('Flip Echo','Shake',Fx('b1'),Echo('b1',2,.03,0,.02,.3),PV(1.1));
E('Discoloring Flash','Color',Bw('s4'),Fl('b.5',.3),PV(.3));
E('Paranoid Zoom','Zoom',Zm('w5',.08),Rgb('p5',4),Vg('c',.4));
E('Camera Focus','Blur',Blur('i1',.9),Zm('i1',.1),PV(.25));
E('Blur Dash','Blur',MBx('b.6',1),Mv('b.6',.05,0),PV(1.22));
E('On & Off','Light',Dk('s3',.85),PV(.4));
E('Slow Zooms','Zoom',Zm('p1.2',.12),PV(2.6));
E('Chrome Blur','Blur',Blur('p2',.5),Rch('c',.8),Sat('c',-.4),PV(1.5));
E('Golden Bigbang','Light',Fl('b1.5',.5),Rays('255,200,90',.9,'center'),PART('burst',40,{col:'255,210,100'}),Zm('b1.5',.15));
E('Snowman Blur','Party',Blur('c',.4),PART('snow',70));
E('Scanner Sweep','Light',Sweep('h','120,230,255',.04,.6,.9),Scn('c',.15));
E('Wiggle Flicker','Shake',Sq('c',.04,12),Dk('n14',.3));
E('Hot Phase','Color',Tint('c','#ff3060',.5),Rgb('p4',5),Blm('c',.3));
E('3 Bars','Split',Spl(1,3),poP(()=>{const x=G.x,W=G.W,H=G.H;x.fillStyle='#000';for(let i=1;i<3;i++)x.fillRect(W*i/3-W*.006,0,W*.012,H)}));
E('Effect Mashup','Glitch',Zm('b.5',.1),Rgb('n10',6),Fl('b1',.3),Glt('n10',.4));
E('Retro Flicker','Retro',Sep('c',.4),Dk('n14',.25),Gr('c',.3));
E('Pulsing Blur','Blur',Blur('p4',.6),PV(.8));
E('Slice By Slice','Split',StripPop(8),PV(.5));
E('Dynamic Shape','Frame',Shape('mix','255,120,220'),PV(.4));
E('I Love You','Party',Label('I Love You','love'),PART('hearts',14),PV(1));
E('Camera Shake','Shake',Sk('c',.018,25));
E('Edge Glow','Color',Edge('p3',1),PV(1));
E('Lightning Crack','Light',Lightning(),Cracks('c'),PV(.05));
E('Color Echo Blur','Blur',Rch('c',1.2),Blur('c',.25),Echo('c',2,.02,0,.03,.3,'screen','#ff40c0'));
E('Circle Opening','Open',Rev('circle',.9),PV(.3));
E('Zoom Cursor','Zoom',Zm('b1',.15),Brackets());
E('Rebound Swing','Shake',tfC((T,lt,L,k)=>{T.r+=Math.sin(lt*6)*Math.exp(-(lt%1.2)*3)*.18*k;T.s*=1.1}),PV(.2));
E('Elastic Ghost','Twist',Sq('c',.05,6),Echo('c',3,.02,0,.02,.3));
E('Ramdom Shake','Shake',Jt('c',.02,8));
E('Teleport In','Glitch',Glt('i.8',1),Rgb('i.8',15),Sxy('i.6',-.9,.6),Fl('i.5',.5),PV(.2));
E('Cam Swing','Shake',Sw('c',4,1.5),Mv('w1.5',.03,0));
E('Whip Pull Lens','Blur',MBx('b1',1.5),Mv('b1',.1,0),Bul('b1',.5),PV(1.03));
E('Ribbon Sweep','Light',Sweep('d','255,120,200',.09,.6,.8));
E('Fixed Rhythm','Zoom',Zm('s2',.1),PV(.6));
E('Glass Breaking','Glitch',Cracks('i.4'),Fl('b2',.3),Sk('b2',.02),PV(.6));
E('RGB Blink','Glitch',Rgb('s6',10),PV(.2));
E('BW Bruchs','Open',Bw('c'),Rev('brush',1),PV(.45));
E('BW Zoom Shot','Zoom',Bw('c'),Zm('b1',.2),PV(1.05));
E('Astral Projection','Light',Echo('c',2,0,0,.08,.45),Blm('c',.4),Tint('c','#7fe7ff',.2));
E('Photo Merge','Frame',Polas(3,'merge'),PV(.5));
E('Panic Catalyst','Glitch',Sk('c',.02,70),Rgb('c',6),Dk('n10',.3),Vg('c',.5));
E('The End','Retro',Iris('o2'),Label('The End','end'),Sep('c',.3),PV(1.2));
E('Dynamic Focus','Blur',Zm('p2',.08),RBlur(.8,.28));
E('Phone Drift','Frame',Phone(1,'drift'));
E('Rolling Film','Retro',Film(2),Sep('c',.3));
E('Sunset 2','Color',Tint('c','#ff7a30',.45),Leak('255,140,60','255,80,40',.6),Vg('c',.3));
E('Triple Frame Slide','Split',Panels(3,'r','slide'),PV(.6));
E('Background Fit','Frame',BgFit(.8));
E('Zoom Pulse','Zoom',Zm('p4',.08),PV(.8));
E('Alarm Glitch','Glitch',Tint('s4','#ff2020',.6),Glt('n10',.5),Rgb('s4',6),PV(.3));
E('Glitch Sway','Glitch',Sw('c',3,3),Glt('n8',.4),Rgb('p3',4));
E('Video Cam','Frame',Cam(),Gr('c',.15));
E('Astral','Light',Blm('c',.5),Tint('c','#7fe7ff',.25),Echo('c',2,0,0,.06,.35));
E('Smoky Focus','Blur',PART('smoke',8),RBlur(.7,.3));
E('Vignette Noir','Retro',Bw('c'),Vg('c',.8),Con('c',.3));
E('Portrait Open','Open',Rev('vopen',.8),PV(.3));
E('Jitter Flash','Shake',Jt('b.5',.02,20),Fl('b.5',.5),PV(1.02));
E('Opening Arc','Open',Rev('arc',.9),PV(.35));
E('Dreamy Light','Light',Blm('c',.6),Leak('255,220,200','200,180,255',.5),Blur('c',.15));
E('Heat Print','Color',Therm('c',.85));
E('Jelly Movement','Twist',Sq('c',.07,7),PV(.2));
E('Ghost Blast','Light',Echo('b1',3,0,0,.1,.5),Fl('b1',.4),Zm('b1',.2),PV(1.05));
E('Darkness Lift','Light',Dk('i1.5',.9),PV(.4));
E('Silent','Retro',Bw('c'),Gr('c',.4),Dk('n12',.2),Vg('c',.6),tfC((T,lt)=>{T.y+=(rnd(Math.floor(lt*12))-.5)*.006}));
E('Explosion','Party',Fl('b1.5',.7),Zm('b1.5',.25),PART('burst',50),Sk('b1.5',.03),PV(1.55));
E('Upward Tear','Open',Rev('tearUp',.9),PV(.45));
E('Distort','Twist',Wav('c',1.5),WavY('c',1));
E('Negative Chaos','Color',Neg('s6'),Sk('c',.01),Glt('n10',.4),PV(.2));
E('Twin Ink Bloom','Open',Rev('ink',1.4),Blm('i1.4',.6),PV(.4));
E('Frame Breathe','Zoom',Zm('p2',.06),Vg('p2',.3),PV(1.5));
E('Zoom Echo','Zoom',Zm('b1',.12),Echo('b1',3,0,0,.05,.35),PV(1.05));
E('Four Way Fold','Split',Mir(3),Zm('p1.5',.1));
E('To Color','Color',Bw('!e'),PV(.4));
E('Rose Light Leak','Light',Leak('255,90,140','255,170,200'));
E('Cycle Flash','Color',Fl('b.6',.5),Hue('r',360),PV(1.25));
E('Blurry Focus','Blur',Blur('p1.5',.7),PV(2));
E('Insert Zoom','Zoom',Zm('i.5',-.3),PV(.15));
E('Warm Flash','Light',Fl('b.8',.4),Tint('b.8','#ffa040',.6),PV(1.65));
E('Repeated Zoom','Zoom',Zm('b.4',.1),PV(.82));
E('Dynamic Blur','Blur',MBx('w2',.8),Mv('w2',.02,0),PV(.8));
E('Back Off','Zoom',Zm('i.6',.4),PV(.15));
E('Smart Sharpen','Color',Shp('c',.7),Con('c',.08));
E('Diagonal Slice','Glitch',DiagSlices(6,.06));
E('Unstable Preset','Shake',Jt('c',.012,10),Rgb('n8',4),Dk('n12',.2));
E('Soft','Blur',Blur('c',.25),Blm('c',.35),Con('c',-.1));
E('Impact Lift','Zoom',Zm('b1',.2),Sk('b1',.03),Fl('b1',.3),PV(1.03));
E('RGB Grid Pulse','Glitch',Grid('255,80,220',6,1),Rgb('b.5',6),PV(1.02));
E('Card Fan Spread','Frame',Fan(5,'spread'),PV(.9));
E('Sun Flare','Light',Flare());
E('Glass Bar','Split',Spl(1,4),Sweep('d','255,255,255',.05,.4,.5),poP(()=>{const x=G.x,W=G.W,H=G.H;x.save();for(let i=0;i<4;i++){const g=x.createLinearGradient(W*i/4,0,W*(i+1)/4,0);g.addColorStop(0,'rgba(255,255,255,.18)');g.addColorStop(.5,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.18)');x.fillStyle=g;x.fillRect(W*i/4,0,W/4,H)}x.restore()}));
E('Ink Bloom','Open',Rev('ink',1),Blm('c',.4),PV(.35));
E('Radiant Zoom','Zoom',Zm('b1',.15),Rays('255,240,200',.8,'center'));
E('Shadow Fan Spread','Frame',Fan(4,'spread'),Dk('c',.15),PV(.9));
E('Card Gather','Frame',Fan(5,'gather'),PV(.3));
E('Slightly Shaky','Shake',Sk('c',.006,20));
E('Archaic Disruption','Retro',Sep('c',.7),Glt('n8',.4),Gr('c',.3));
E('Light Sweep','Light',Sweep('d','255,255,255',.1,.5,.85));
E('Forward Zoom','Zoom',Zm('e',.4),ZB('c',.6),PV(1.5));
E('Old Film Tear','Retro',Sep('c',.8),Gr('c',.35),Slices('n8',4,.05,'j'),Dk('n12',.2));
E('Gentle Sway','Shake',Sw('c',2,1.5));
E('3D Card Flip','Frame',tfC((T,lt)=>{T.sx*=Math.max(.02,Math.abs(Math.cos(lt*1.6)));T.s*=.85}),PV(.5));
E('Radiant Pulse','Light',Blm('p3',.6),Fl('p3',.15),Zm('p3',.04),PV(1));
E('Move Cloud','Party',PART('clouds',6),Blm('c',.2));
E('Flashy Dance','Color',Hue('s4',90),Fl('b.5',.3),Zm('b.5',.06));
E('BW Noise Pulse','Retro',Bw('c'),Gr('p4',.5),Zm('p4',.04));
E('Jittery Motion','Shake',Jt('c',.015,15));
E('Cut Shift','Shake',tfC((T,lt,L,k)=>{T.x+=(Math.floor(lt*3)%2?.05:-.05)*k;T.s*=1.1}));
E('Dark Fade','Light',Dk('o1',1),PV(2.6));
E('Negative','Color',Neg('c'));
E('Hologram Glow','Color',Tint('c','#40e0ff',.55),Scn('c',.3),Blm('c',.4),Dk('n12',.2),Rgb('c',3));
E('Regional Zoom','Zoom',Lens('region',1.8));
E('Canvas Flip','Shake',tfC((T,lt)=>{const c=Math.cos(Math.PI*eo(lt/.9));T.sx*=Math.abs(c)<.02?.02*Math.sign(c||1):c}),PV(.35));
E('Tremor Scan','Shake',Jt('c',.008,20),Sweep('h','255,255,255',.03,.7,.6));
E('Wide Angle','Twist',Fish('c',.6));
E('Laser Fragment','Glitch',Laser(),Glt('n10',.3));
E('Neon Pulse','Color',Edge('p3',1),Tint('p3','#ff00e0',.4),Blm('c',.4),PV(1));
E('Gray Scanlines','Retro',Bw('c',.8),Scn('c',.4));
E('BW Slider','Color',BwSlide('v',.4));
E('Section Zoom','Zoom',tfC((T,lt,L,k)=>{const s=Math.floor(lt*1.5)%4;T.s*=1+.6*k;T.x+=[.12,-.12,.12,-.12][s];T.y+=[.15,.15,-.15,-.15][s]}));
E('Muted Glide','Color',Sat('c',-.6),Mv('w1',.03,0),Zm('c',.05));
E('Golden Glare','Light',Flare('255,200,100'),Tint('c','#ffc861',.25));
E('Butterfly Flutter','Party',PART('butterflies',16,{seed:5}));
E('Soul Echo','Light',Echo('c',3,0,0,.07,.4),Blm('c',.3));
E('Angled Sunbeam','Light',Rays('255,230,170',.9,'corner'));
E('Dust Spread','Party',PART('dustspread',60));
E('Octagon Scatter','Party',PART('octagons',18));
E('Gold Light Wipe','Light',Sweep('d','255,200,90',.12,.45,.9),Tint('c','#ffcf70',.15));
E('Focus Leap','Blur',Zm('b1',.2),Blur('b1',.5),PV(1.05));
E('Old TV 2','Retro',TVF(),Scn('c',.35),Gr('c',.35),Bw('c',.5),Fish('c',.3));
E('Warped Beats','Twist',Bul('b.5',.8),Zm('b.5',.05),PV(1.02));
E('Color Ripple','Twist',Rip('c',1.5),Hue('w2',40));
E('Diagonal Open','Open',Rev('slash',.8),PV(.3));
E('Noir Sheen','Retro',Bw('c'),Con('c',.4),Sweep('d','255,255,255',.08,.5,.6));
E('Circle Zoom','Zoom',Iris(lt=>.25+.2*Math.sin(lt*3)),Zm('p3',.1));
E('Image Turn','Shake',Ro('i.8',-90),Zm('i.8',-.3),PV(.3));
E('Black Noise','Retro',Bw('c'),Gr('c',.6),Dk('c',.25));
E('Level Glitch','Glitch',Glt('n10',.8),MBx('n10',.6),PV(.05));
E('Color Pulse Blur','Blur',Blur('p3',.5),Hue('w1',60),PV(1));
E('Cam Refocus','Blur',Blur('p1',.7),PV(3));
E('Retro Print','Retro',Half(6),Tint('c','#ffb070',.3));
E('Motion Blur','Blur',MBx('c',.6));
E('Focus Pulse','Blur',Blur('b1',.6),Zm('b1',.05),PV(1.05));
E('Moving Vignette','Retro',Spot(.85,1.2));
E('Horizontal Close','Open',Rev('hopen',.8,true),PV(2.6));
E('Aggresive Buzz','Glitch',Jt('c',.02,30),Rgb('c',5),Glt('n15',.3));
E('Curved Wipe','Open',Rev('arc',.8),PV(.3));
E('Subtle Flame','Light',Leak('255,120,30','255,60,20',.45),PART('sparks',14));
E('Low Exposure','Light',Dk('c',.4),Con('c',.15));
E('Heartbeat Echo','Zoom',tfC((T,lt,L,k)=>{const p=lt%1;T.s*=1+.08*k*(Math.exp(-p*12)+(p>.25?.6*Math.exp(-(p-.25)*12):0))}),Echo('b1',2,0,0,.05,.35),PV(1.03));
E('Vignette Flash','Light',Vg('b.6',.9),Fl('b.6',.25),PV(1.22));
E('Black Flash','Light',Dk('b.8',1),PV(1.62));
E('Roll Zoom','Zoom',Ro('i.8',360),Zm('i.8',-.5),PV(.3));
E('Flash Beats','Light',Fl('b.5',.6),PV(1.02));
E('Glow Sway','Light',Sw('c',3,2),Blm('c',.45));
E('Glow Sweep','Light',Sweep('d','255,250,220',.14,.5,.8),Blm('c',.3));
E('Flash Zooming','Zoom',Fl('b.7',.5),Zm('b.7',.2),PV(1.42));
E('Diagonal Sweep','Light',Sweep('d','255,255,255',.18,.6,.7));
E('Jitter','Shake',Jt('c',.015,12));
E('Strobe Glow','Light',Fl('s8',.35),Blm('c',.4),PV(.15));
E('Gift Blur','Blur',Blur('i1',.8),PART('glitter',40),PV(.3));
E('Periodic Buzz','Glitch',Jt('b1',.02,30),Rgb('b1',8),PV(1.03));
E('Glitch Sweep','Glitch',Sweep('h','255,255,255',.03,.8,.6),Glt('c',.5),PV(.3));
E('Strip Pop In','Split',StripPop(6),PV(.4));
E('Ripples','Twist',Rip('c',2));
E('Slice Jitter','Glitch',Slices('c',8,.05,'j'));
E('RGB Panel Spin','Split',Spl(1,3),Rgb('c',6),Ro('w2',6));
E('Adjust Brightness','Color',Brt('c',.35));
E('Fisheye Bend','Twist',Fish('p2',1),PV(1.5));
E('BW Echo Zoom','Zoom',Bw('c'),Zm('b1',.12),Echo('b1',3,0,0,.05,.35),PV(1.05));
E('Colors Off','Color',Bw('p2'),PV(1.5));
E('Kinetic Shots','Zoom',tfC((T,lt,L,k)=>{const s=Math.floor(lt*2.5);T.s*=1+[0,.2,.1,.3][s%4]*k;T.r+=[0,.05,-.05,0][s%4]*k}));
E('Desert Sunflare','Light',Tint('c','#ff9a40',.35),Flare('255,190,110'));
E('Triple Photo Pop','Frame',Polas(3,'pop'),PV(.9));
E('Panel Fan','Frame',Fan(3,'spread'),PV(.9));
E('Scene Cuts','Split',Spl(2,2,1),Grid('255,255,255',2,0));
E('Damaged Vignette','Retro',Vg('c',.7),Gr('c',.4),Sep('c',.3),Slices('n10',3,.03,'j'));
E('Blue Scan Wave','Light',Sweep('h','80,160,255',.05,.5,.9),WavY('c',.8));
E('RGB VHS Glitch','Glitch',Rgb('c',6),Scn('c',.25),Gr('c',.3),Glt('n8',.5),Label('PLAY ▶','play'));
E('Anxious Heat','Color',Therm('s3',.8),Sk('c',.01),PV(.4));
E('Color Glitch 2','Glitch',Hue('n10',120),Glt('n10',.6),Rgb('n10',8),PV(.05));
E('Petal Path','Party',PART('petals',30));
E('Color Ghosting','Glitch',Rch('c',1),Echo('c',2,.025,0,.02,.35,'screen','#40ffd0'));
E('Old TV','Retro',TVF(),Bw('c',.6),Scn('c',.35),Gr('c',.4),Fish('c',.3));
E('Film Panel Fold','Split',Panels(3,'c','unfold'),Sep('c',.3),PV(.6));
E('Clear Panels','Split',Panels(3,'r','gap'));
E('Narrow Focus','Blur',RBlur(1,.18),Vg('c',.4));
E('BW Daze','Retro',Bw('c'),Blur('p2',.4),Blm('c',.3));
E('Gloom Grain','Retro',Dk('c',.25),Gr('c',.45),Sat('c',-.4));
E('Camera Burst','Light',Fl('b.4',.6),Zm('s5',.15),Dk('n12',.2),PV(.82));
E('Halftone Flash','Retro',Half(5),Fl('b.6',.4),PV(1.25));
E('Zoom Flash','Zoom',Zm('b.8',.15),Fl('b.8',.5),PV(1.62));
E('Chromatic Dust','Glitch',Rch('c',.8),PART('dust',50));
E('Phantom Blur','Blur',Echo('c',3,.03,0,.03,.35),Blur('c',.3),Blm('c',.3));
E('Offset Unfold','Split',Panels(4,'r','unfold'),PV(.6));
E('Jump','Shake',tfC((T,lt,L,k)=>{const p=fr(lt*1.5),h=Math.sin(p*Math.PI);T.y-=h*.06*k;T.sy*=1+(p<.1||p>.9?-.04:.02)*k}));
E('Blue Ring Pulse','Light',Ring('80,160,255',1,1.2),Blm('c',.3));
E('Pink Film Heat','Color',Tint('c','#ff6fae',.45),Leak('255,110,180','255,160,200',.6),Gr('c',.25));
E('Mask Transform','Open',Rev('diamond',.9),PV(.35));
E('Twin Frame Open','Open',Rev('door',.9),PV(.35));
E('Card Grid','Split',CardGrid(3),PV(.8));
E('Retro Pump','Retro',Zm('b.5',.1),Sep('c',.4),Gr('c',.3));
E('Dripping Blur','Blur',MBy('c',.8),WavY('c',.4));
E('Noise 2','Retro',Gr('c',.7));
E('Cyan Neon Flash','Color',Edge('b.6',1.2),Tint('c','#30e0ff',.35),Fl('b.6',.3),PV(1.22));
E('Glitch Strips','Glitch',Slices('n10',9,.06,'j'),Rgb('n10',6),PV(.05));
E('Anime Shock','Shake',Speed('b.8'),Sk('b.8',.02),Fl('b.8',.25),PV(1.62));
E('Liquid Sway','Twist',Wav('c',1.2),WavY('c',.6));
E('Horizontal Whip','Blur',MBx('b1',1.5),Mv('b1',.15,0),PV(1.03));
E('Oblique Blur','Blur',MBx('c',.5),MBy('c',.5));
E('White Out','Light',Fl('o1',1),PV(2.6));
E('Diamond Frame','Frame',Rev('diamond',.8),Shape('diamond','255,255,255'),PV(.6));
E('Electric Bloom','Light',Edge('c',.8),Tint('c','#40a0ff',.4),Blm('c',.5),Lightning());
E('Shutter Burst','Light',Dk('n14',.6),Zm('s3',.12),PV(.3));
E('Dot Silkscreen','Retro',Half(7),Tint('c','#ff8a5c',.3));
E('Energy Zoom','Zoom',Zm('b.6',.18),ZB('b.6',.8),Blm('b.6',.4),PV(1.22));
E('Chalk Scribble','Color',Sketch('c',1),Neg('c'),Sat('c',-1),Tint('c','#2f6b4f',.5));
E('Cross Shift','Split',GeoCut());
E('Slash Wipe','Open',Rev('slash',.6),PV(.2));
E('Cyan Halo Grow','Light',Ring('80,230,255',1,1),Blm('c',.35));
E('RGB Zigzag Glitch','Glitch',Wav('n10',2),Rgb('n10',8),PV(.05));
E('Spot Blur','Blur',RBlur(.9,.22),Spot(.4,.6));
E('Sunbeam Pass','Light',Rays('255,235,180',.9,'top',2));
E('Energy Glow','Light',Blm('p3',.7),Tint('p3','#ff40c0',.3),PV(1));
E('Plank Flash','Light',Band('255,255,255',1.5),Fl('b.67',.25));
E('Light Fall','Light',Streaks('255,240,200','fall'),Blm('c',.2));
E('Game Over','Retro',Label('GAME OVER','pixel'),Pix('c',8),Tint('c','#ff3030',.35),PV(1));
E('Fault Light','Light',Fl('n10',.4),Glt('n10',.3),PV(.05));
E('Install Border','Frame',Border('255,255,255'),PV(.8));
E('Negative Flash','Color',Neg('b.6'),PV(1.21));
E('Grainy Vignette','Retro',Gr('c',.45),Vg('c',.6));
E('Middle Flash','Light',Band('255,255,255',1));
E('Laser Sweep','Light',Laser('255,40,60','255,40,60'));
E('K-pop Mix','Party',Hue('s4',60),Zm('b.5',.08),PART('stars',30),Blm('c',.3));
E('Old Movie Grain','Retro',Bw('c'),Gr('c',.5),Dk('n12',.2),Vg('c',.5),Slices('n10',2,.02,'j'));
E('White Hearts','Party',PART('hearts',16,{col:'rgba(255,255,255,.95)'}));
E('Corner Wave','Twist',Wav('c',1),Vg('c',.3));
E('Twin Frame Close','Open',Rev('door',.9,true),PV(2.6));
E('Frost Leaf Wipe','Open',Rev('wipeL',1),Tint('c','#bfe6ff',.3),PART('leaves',10),PV(.5));
E('Grainy Crackle','Retro',Gr('c',.5),Cracks('c'));
E('Glitter Halo','Party',PART('glitter',60),Ring('255,240,200',0),Blm('c',.3));
E('Blinds Opening','Open',Rev('blinds',1),PV(.4));
E('Bling Ring','Party',Ring('255,255,255',0),PART('glitter',30),Blm('c',.25));
E('Comet Clash','Party',PART('comets',6));
E('Echo Swipe','Shake',Mv('i.6',.3,0),Echo('i.8',3,.05,0,0,.35),PV(.25));
E('Ripple','Twist',Rip('c',1.2));
E('Noise 1','Retro',Gr('c',.5));
E('Focus Reveal 2','Open',Blur('i1.2',1),Rev('circle',1.2),PV(.4));
E('Hologram Warp','Twist',Tint('c','#40e0ff',.5),Scn('c',.3),Wav('c',.8),Rgb('c',4));
E('Photo Fan','Frame',Fan(3,'spread'),PV(.9));
E('Polaroid Sweep','Frame',Matte({sweep:1,blur:1}),PV(1));
E('Blinds Sweep','Light',poP(lt=>{const x=G.x,W=G.W,H=G.H,n=8,o=fr(lt*.5)*H/n;x.save();x.fillStyle='rgba(0,0,0,.45)';for(let i=-1;i<n;i++)x.fillRect(0,i*H/n+o,W,H/n*.35);x.restore()}));
E('Hazy','Blur',Blur('c',.3),Blm('c',.4),Con('c',-.15),Fl('c',.1));
E('Cross Blade Wipe','Open',Rev('xblade',.9),PV(.35));
E('Negative Strobe','Color',Neg('s6'),PV(.2));
E('Split Flash','Split',Spl(1,2),Fl('b.5',.4));
E('Fuzzy Star','Party',PART('stars',30),Blur('c',.2));
E('Interdimensional','Twist',Kal(6),Hue('r',180),Blm('c',.3));
E('Mono Grain','Retro',Bw('c'),Gr('c',.4));
E('Door Panel Open','Open',Rev('door',.9),PV(.3));
E('Concrete Window','Frame',Window());
E('Bright Shots','Light',Fl('b.5',.35),Con('c',.2),PV(1.02));
E('Bokeh Sharpen','Party',PART('bokeh',18),Shp('c',.6));
E('Triple Panel','Split',Panels(3,'c','gap'));
E('Collision Sparks','Party',PART('burst',60,{col:'255,170,60'}),PV(.4));
E('Retro Cinema','Retro',Bars('c'),Sep('c',.5),Gr('c',.3),Vg('c',.4));
E('Highlight Dance','Party',PART('lights',10),Blm('c',.3));
E('Exploding Love','Party',PART('heartburst',24),PV(.5));
E('Mirrored Split','Split',Mir(1));
E('RGB Ghost Swipe','Glitch',Rgb('c',8),Mv('w2',.04,0),Echo('c',2,.04,0,0,.3));
E('Panic Flash','Light',Fl('n10',.6),Sk('c',.015),PV(.05));
E('Vertical Buzz','Shake',Jt('c',.02,25,0,1));
E('Random Zoom','Zoom',Zm('n4',.25));
E('Reel Burn','Retro',Burn('255,110,30'),Leak('255,140,40','255,60,20',.5),Film(1));
E('Elastic Zoom','Zoom',Zm('k1.2',.15),PV(.1));
E('Sunlight Glow','Light',Leak('255,220,140','255,170,80',.7),Blm('c',.4),Tint('c','#ffcf80',.2));
E('BW Slide','Color',BwSlide('u',.3));
E('Basic Flash','Light',Fl('i.4',.9),PV(.12));
E('Sound Wave','Party',SoundBars());
E('Ink Prism Bloom','Open',Rev('ink',1.1),Rch('c',.8),Blm('c',.35),PV(.4));
E('Unreal 2','Color',Hue('p1',40),Blm('c',.5),Echo('c',2,0,0,.05,.3),Tint('c','#a060ff',.25));
E('Noisy Snow','Party',PART('snow',90),Gr('c',.3));
E('Neon Star Open','Open',Rev('star',1),Shape('star','255,80,220'),PV(.5));
E('Zoom Trails','Zoom',Echo('c',4,0,0,.06,.3),Zm('b1',.12));
E('Phone 2x','Frame',Phone(2,'drift'));
E('Paint Sweep','Open',Rev('brush',1),PV(.45));
E('Instant Photo','Frame',Matte({flash:1}),PV(.6));
E('Pile Together','Frame',Polas(4,'pile'),PV(1.2));
E('Prism Light','Light',Rch('c',1.2),Leak('255,80,200','80,200,255',.6));
E('Color Rise','Color',poP(lt=>{const x=G.x,W=G.W,H=G.H,p=eo(lt/1.5);x.save();x.beginPath();x.rect(0,0,W,H*(1-p));x.clip();x.globalCompositeOperation='saturation';x.fillStyle='#808080';x.fillRect(0,0,W,H);x.restore()}),PV(.6));
E('Card Orbit','Frame',Orbit(3));
E('Phone Zoom','Frame',Phone(1,'zoom'),PV(.4));
E('Elastic Warp','Twist',Bul('w3',.8),PV(.5));
E('Diagonal Wipe','Open',Rev('diag',.8),PV(.35));
E('Mirror Split','Split',Mir(2));
E('Chromatic Quirk','Glitch',Rgb('n6',10),Rch('n6',1),PV(.05));
E('Firefly Flicker','Party',PART('fireflies',24));
E('Winter Lights','Party',PART('bokeh',20,{col:['200,230,255','255,255,255','160,200,255']}),PART('snow',40));
E('Clone Squad','Split',Clones(3),PV(.8));
E('Dramatic Zoom','Zoom',Zm('e',.35),Vg('c',.4),Con('c',.2),PV(2.5));
E('Clumsy Pan','Shake',Mv('w1.3',.06,0),Ro('w1.1',3),Zm('c',.08));
E('Drum Flash','Light',Fl('b.5',.5),Zm('b.5',.05),PV(1.02));
E('Swing Zoom','Shake',Sw('c',6,2),Zm('p2',.1));
E('Shadow Beats','Light',Dk('b.5',.7),Zm('b.5',.06),PV(1.02));
E('Film Stretch','Twist',Sxy('p2',.15,-.05),Sep('c',.3));
E('Motion BG','Frame',MotionBg());
E('Jittery Sharpen','Shake',Jt('c',.01,12),Shp('c',.6));
E('Panel Flash','Split',Panels(3,'c','flash'));
E('Sepia Film','Retro',Sep('c'),Gr('c',.25));
E('Decolor Wipe','Color',BwSlide('d',.5));
E('Classic Noise','Retro',Gr('c',.45),Scn('c',.15));
E('Bokeh Rays','Light',PART('bokeh',16),Rays('255,235,190',.6));
E('Heart Fleet','Party',PART('heartfly',14));
E('Photo Wall Spin','Frame',Wall(),PV(.7));
E('Retro Strobe','Retro',Sep('c',.4),Fl('s6',.3),PV(.2));
E('Dazzling Burn','Light',Leak('255,150,40','255,60,30',1),Fl('b1',.3),Burn());
E('Butterfly Swarm','Party',PART('butterflies',30,{seed:9}));
E('Soul Shift','Light',Echo('c',2,.05,0,.03,.4),Blm('c',.3));
E('Vertical Blur','Blur',MBy('c',.7));
E('Dim Glitch','Glitch',Dk('c',.3),Glt('n8',.4));
E('B&W Comic 2','Retro',Bw('c'),Post(3),Sketch('c',.45),Con('c',.2));
E('Diagonal Clone','Split',Clones(3,true),PV(.8));
E('Bright Valentine','Party',Tint('c','#ff6fa8',.35),PART('hearts',14),Blm('c',.3));
E('Square Pulse','Frame',Shape('square','255,255,255'));
E('Frame Slide','Frame',Card({intro:'loop',sc:.86}));
E('Prism Glitch','Glitch',Rch('n8',1.5),Glt('n8',.5),PV(.05));
E('Film Frame','Retro',Film(0),Sep('c',.2));
E('Swaying Light','Light',Leak('255,230,180','255,200,140',.6,2),Rays('255,240,210',.4,'top',1.5));
E('Photo Shift','Frame',Polas(2,'shift'));
E('Multi Polaroid','Frame',Polas(3,'pop'),PV(.9));
E('Panel Stretch','Split',Spl(1,2),Sxy('b1',.2,0));
E('Pink Glow Dots','Party',PART('dots',22));
E('Cards Fan Out','Frame',Fan(5,'out'),PV(2.7));
E('Center Burn','Light',CenterBurn());
E('Sunset 1','Color',Tint('c','#ff8a3d',.4),Leak('255,150,70','255,90,60',.55));
E('Mirror Dimension','Twist',Kal(4),Zm('p1',.1));
E('Slick Actions','Shake',Jt('b.5',.02,20),MBx('b.5',.6),PV(1.02));
E('Gold Rays Close','Light',Rays('255,200,90',.9,'center'),Iris('o1.5'),PV(2.4));
E('Red Edge Wipe','Open',Rev('wipeL',.9),poP((lt)=>{const p=eo(lt/.9);if(p>=1)return;const x=G.x;x.save();x.strokeStyle='#ff2040';x.lineWidth=G.W*.012;x.shadowColor='#ff2040';x.shadowBlur=G.W*.04;x.beginPath();x.moveTo(G.W*p,0);x.lineTo(G.W*p,G.H);x.stroke();x.restore()}),PV(.35));
E('Blue Beam Sweep','Light',Sweep('v','80,160,255',.06,.5,.95));
E('Solarize Flash','Color',Sol('b.6',1),PV(1.21));
E('RGB Wave Shift','Glitch',Wav('c',1),Rgb('w3',8));
E('RGB Glitch Slice','Glitch',Slices('c',7,.05,'j'),Rgb('c',6));
E('Manga Shock','Retro',Bw('c'),Post(3),Speed('b1'),Sk('b1',.02),PV(1.05));
E('Tension Zoom','Zoom',Zm('e',.3),Sk('e',.01),Vg('e',.5),PV(2.5));
E('Sway Zoom','Zoom',Sw('c',3,1.5),Zm('p1.5',.08));
E('Jittery View','Shake',Jt('c',.02,8),Zm('c',.05));
E('Slash Cut','Split',SlashCut(),PV(.3));
E('Frantic Shots','Zoom',Zm('n8',.3),Ro('n8',8),Fl('b.4',.2));
E('Sun Flashes','Light',Fl('b.7',.4),Tint('c','#ffb050',.25),Flare());
E('Cyan Beam Scan','Light',Sweep('v','60,230,255',.04,.7,.95));
E('Beat Zoom','Zoom',Zm('b.5',.12),PV(1.02));
E('Pulse Warp','Twist',Bul('p4',.6),PV(.8));
E('Glitch','Glitch',Glt('n12',.6),Rgb('n12',8),Slices('n12',6,.05,'j'),PV(.05));
E('Sway Queue','Shake',Sw('c',4,2),Mv('w2',.04,0));
E('Dance Beats','Zoom',Zm('b.5',.08),Ro('w4',3),Fl('b1',.2));
E('Rapid Approach','Zoom',Zm('r',.5),ZB('c',.6),PV(2.5));
E('Vertical Open','Open',Rev('vopen',.8),PV(.3));
E('Club Mood','Party',Hue('r',360),Fl('s4',.25),Blm('c',.3),PART('lights',8));
E('Slide Down','Shake',Mv('i.6',0,-1),PV(.2));
E('Neon Photo Pop','Frame',Card({intro:'pop',neon:1}),PV(.6));
E('Neon Sweep','Light',Sweep('d','255,60,230',.08,.6,.9),Edge('c',.5));
E('Blur Open','Open',Blur('i1',1),Rev('hopen',1),PV(.4));
E('Panel Turn','Split',Spl(1,2),Fx('i.8'),PV(.3));
E('Angel','Light',Blm('c',.6),Fl('c',.15),Rays('255,255,255',.5),PART('glitter',30));
E('Golden Streak','Light',Streaks('255,200,90','side'),Tint('c','#ffc861',.15));
E('Macro Focus','Blur',Zm('c',.3),RBlur(.9,.22));
E('Paper Twist','Twist',Swl('i1',4),Sep('c',.2),Paper(),PV(.4));
E('BW Scanner','Color',BwSlide('u',.6),Sweep('h','255,255,255',.02,.3,.6));
E('Grain Sweep','Retro',Gr('c',.35),Sweep('d','255,255,255',.1,.5,.4));
E('Dual Panel Open','Open',Rev('door',.8),PV(.3));
E('Leaked Heat','Color',Therm('c',.5),Leak('255,120,40','255,60,140',.5));
E('Neon Frame Pop','Frame',Neon(),Zm('b.6',.05));
E('Dual Windows','Split',Panels(2,'r','gap'));
E('Laser Beam Wipe','Open',Rev('wipeL',.9),poP(lt=>{const p=eo(lt/.9);if(p>=1)return;const x=G.x;x.save();x.globalCompositeOperation='lighter';x.strokeStyle='#40e0ff';x.lineWidth=G.W*.01;x.shadowColor='#40e0ff';x.shadowBlur=G.W*.05;x.beginPath();x.moveTo(G.W*p,0);x.lineTo(G.W*p,G.H);x.stroke();x.restore()}),PV(.35));
E('Snow Strobe','Party',PART('snow',60),Fl('s6',.2));
E('Pushing Card','Frame',Card({intro:'push'}),PV(.3));
E('Maple Bloom','Party',PART('leaves',22),Leak('255,140,50','255,90,40',.4));
E('Basic Mono','Color',Bw('c'));
E('Neo Fuzz','Retro',Rgb('c',3),Blur('c',.2),Tint('c','#a060ff',.3),Gr('c',.3));
E('Purple Butterfly','Party',PART('butterflies',14,{col:['#c792ff','#a46bff','#e0b3ff']}),Tint('c','#a060ff',.3));
E('Pale Noise','Retro',Sat('c',-.5),Gr('c',.35),Fl('c',.1));
E('Subject Zoom','Zoom',Zm('e',.25),RBlur(.6,.3),PV(2));
E('Cyan Glow Wave','Light',Tint('c','#40e0ff',.3),Blm('c',.4),Wav('c',.6));
E('Spark Pulse','Party',PART('sparks',30),Zm('b.6',.05));
E('Pink Beam Glitch','Glitch',Glt('n8',.4),Sweep('v','255,80,200',.05,.8,.9),PV(.3));
E('Blood Red Tint','Color',Tint('c','#d01020',.7),Con('c',.15));
E('Realistic Snow','Party',PART('realsnow',90));
E('Play Pendulum','Shake',Sw('c',10,2));
E('Gold Starburst','Light',Rays('255,200,90',.8,'center'),PART('stars',30,{col:'#ffd27a'}));
E('Geometric Cut','Split',GeoCut());
E('Fever Haze','Color',Leak('255,90,60','255,140,60',.5),Blur('c',.2),Tint('c','#ff5040',.2),Wav('c',.3));
E('Aurora Glide','Light',Aurora(),Mv('w.8',.02,0));
/* -- InShot style + extras -- */
E('Multi','Split',Spl(2,2,1));
E('Leap','Zoom',Zm('b.8',.2),Mv('b.8',0,-.03),PV(1.62));
E('Node','Shake',tfC((T,lt,L,k)=>{T.y+=Math.abs(Math.sin(lt*6))*.025*k;T.s*=1.05}));
E('Whirl','Twist',Swl('w1.5',2.5));
E('Left','Shake',Mv('b.6',-.06,0),PV(.62));
E('VHS','Glitch',Rgb('c',6),Scn('c',.2),Gr('c',.25),Sat('c',-.3),Label('PLAY ▶','play'),Slices('c',1,.02));
E('Pixelate','Glitch',Pix('c',18));
E('Kaleidoscope','Twist',Kal(8),Ro('r',90));
E('Swirl','Twist',Swl('c',2.5));
E('Wave','Twist',Wav('c',1.5));
E('Fisheye','Twist',Fish('c',1));
E('Tilt Shift','Blur',poP(()=>{const x=G.x,W=G.W,H=G.H,s=small(x.canvas,7,'ts1'),m=scr('ts'),mx=m.getContext('2d');mx.globalCompositeOperation='copy';mx.drawImage(s,0,0,W,H);mx.globalCompositeOperation='destination-in';const g=mx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#000');g.addColorStop(.32,'rgba(0,0,0,0)');g.addColorStop(.68,'rgba(0,0,0,0)');g.addColorStop(1,'#000');mx.fillStyle=g;mx.fillRect(0,0,W,H);mx.globalCompositeOperation='source-over';x.drawImage(m,0,0)}),Sat('c',.3));
E('Spotlight','Light',Spot(.8,1));
E('Confetti','Party',PART('confetti',60));
E('Snow','Party',PART('snow',80));
E('Rain','Party',PART('rain',90));
E('Hearts','Party',PART('hearts',16));
E('Sparks','Party',PART('sparks',50));
E('Bubbles','Party',PART('bubbles',22));
E('Cinema Bars','Frame',Bars('i.6'),PV(.8));
E('Film Strip','Frame',Film(1));
E('Neon Border','Frame',Neon());
E('Vintage Frame','Frame',VFrame());
E('Rounded Card','Frame',Card({float:1}));
E('Spin In','Shake',tfC((T,lt,L,k)=>{const p=eo(lt/.8);T.r+=(1-p)*Math.PI*2*k;T.s*=.3+.7*p}),PV(.3));
E('TV Off','Retro',Tv(false,.5),PV(2.85));
E('Heartbeat','Zoom',tfC((T,lt,L,k)=>{const p=lt%1;T.s*=1+.08*k*(Math.exp(-p*12)+(p>.25?.6*Math.exp(-(p-.25)*12):0))}),PV(1.03));
E('Earthquake','Shake',tfC((T,lt,L,k)=>{const p=lt%1,a=p<.45?1-p/.45:0;T.s*=1.06+.05*a*k;T.x+=Math.sin(lt*90)*.03*a*k;T.y+=Math.cos(lt*77)*.03*a*k}));
E('Zoom Blur','Blur',ZB('p3',1),PV(1));
E('Lens Flare','Light',Flare());
E('Godly Rays','Light',Rays());
E('Static Noise','Glitch',Gr('c',.9),Fl('n12',.1));
const FXCATS=['Hits','Trending','Sab','Zoom','Shake','Blur','Light','Glitch','Retro','Color','Twist','Split','Open','Party','Frame'];
const HITS=['shake','pull-in','black-fade','pull-out','hexagon-system','split-rotation','ink-spread','flashback','gallery-slide','bounce-left','atomic-shedding','matte-snapshots','swiping-lens','distorted-swirl','lumin-flash','godly-hands'];
const CATCOL={Zoom:'#4fd8d0',Shake:'#7bd66a',Blur:'#8fb4ff',Light:'#ffd166',Glitch:'#ff6b8b',Retro:'#e0a46a',Color:'#c792ff',Twist:'#5ad1ff',Split:'#ff9f5a',Open:'#9be36b',Party:'#ff7ab6',Frame:'#b0b8c8'};

/* ===== filters (grade presets) ===== */
const FILTERS=[
 ['Original','Sab',{}],
 ['Natural','Portrait',{e:.05,c:1.05,s:1.05,v:.15,t:.05}],
 ['Clear','Portrait',{e:.08,c:1.12,s:1.08,v:.2,h:-.1,sh:.12}],
 ['Glow Skin','Portrait',{e:.12,c:.95,s:1.02,t:.12,bl:.35,h:-.05,sh:.15}],
 ['Fair','Portrait',{e:.2,c:.95,s:.92,t:-.02,g:.04,sh:.2}],
 ['Soft Pink','Portrait',{e:.08,c:.95,s:1.05,t:.05,g:.18,f:.12,sp:['#ffb0c8','#ffe6f0',.5]}],
 ['Peach','Portrait',{e:.06,s:1.1,t:.18,g:.08,f:.08}],
 ['Milk','Portrait',{e:.15,c:.88,s:.85,f:.2,t:.02}],
 ['Korean','Portrait',{e:.12,c:.92,s:.95,t:-.05,f:.1,h:-.15,sh:.2,bl:.15}],
 ['Clean Girl','Portrait',{e:.1,c:1.02,v:.1,t:.08,f:.05,bl:.12}],
 ['Teal Orange','Cinematic',{c:1.15,s:1.15,sh:-.05,sp:['#008ca0','#ff9a40',.9]}],
 ['Moody','Cinematic',{e:-.15,c:1.15,s:.75,t:-.08,f:.15,vg:.35,sp:['#203050','#c0a080',.5]}],
 ['Dark Cinema','Cinematic',{e:-.2,c:1.25,s:.85,vg:.5,sp:['#0a2a3a','#e0b080',.6]}],
 ['Blockbuster','Cinematic',{c:1.25,s:1.1,vg:.25,sp:['#005f7a','#ffb060',1]}],
 ['Night','Cinematic',{e:-.1,c:1.2,s:1.2,t:-.25,sp:['#2a1060','#40c0ff',.6]}],
 ['Matte Film','Cinematic',{c:.95,f:.3,s:.9,gr:.25,sp:['#304040','#f0d0a0',.4]}],
 ['Kodak Gold','Vintage',{e:.05,c:1.08,s:1.15,t:.25,g:-.05,f:.08,gr:.2,sp:['#603020','#ffd070',.5]}],
 ['Fuji','Vintage',{c:1.05,s:1.05,t:-.08,g:-.1,gr:.15,sp:['#205040','#f0f0d0',.45]}],
 ['Polaroid','Vintage',{e:.08,c:.92,s:.9,t:.12,f:.25,sp:['#40507a','#ffe0b0',.4]}],
 ['Retro 90s','Vintage',{c:1.1,s:1.2,t:.15,g:.08,f:.12,gr:.3,vg:.3}],
 ['Y2K','Vintage',{e:.1,c:1.15,s:1.3,g:.15,bl:.3,sp:['#6020a0','#ff80c0',.4]}],
 ['Faded','Vintage',{c:.85,f:.35,s:.8}],
 ['Golden Hour','Aesthetic',{e:.06,s:1.2,t:.35,bl:.2,sp:['#803010','#ffc060',.6]}],
 ['Pastel','Aesthetic',{e:.15,c:.85,s:.75,f:.25,g:.05}],
 ['Dreamy','Aesthetic',{e:.15,c:.9,s:1.1,g:.1,bl:.45,f:.1}],
 ['Brown Aesthetic','Aesthetic',{c:1.05,s:.8,t:.3,f:.15,sp:['#4a2a1a','#e0c0a0',.6]}],
 ['Cyberpunk','Aesthetic',{c:1.2,s:1.4,t:-.1,sp:['#2000a0','#ff30c0',1]}],
 ['Neon Night','Aesthetic',{e:-.05,c:1.25,s:1.5,g:.15,bl:.3,sp:['#3010a0','#00e0ff',.8]}],
 ['Pink Sky','Aesthetic',{e:.05,s:1.2,g:.25,t:.08,sp:['#8040a0','#ffb0d0',.6]}],
 ['Blue Hour','Aesthetic',{e:-.05,c:1.1,s:1.05,t:-.35,sp:['#102060','#a0c0ff',.5]}],
 ['Vivid','Vivid',{c:1.15,s:1.45,v:.3}],
 ['Fresh','Vivid',{e:.08,s:1.25,t:-.05,g:-.08,v:.2}],
 ['Tropical','Vivid',{c:1.1,s:1.4,t:.1,g:-.12}],
 ['Desert','Vivid',{c:1.1,s:1.05,t:.3,sp:['#704020','#ffd090',.5]}],
 ['Food','Vivid',{e:.08,c:1.1,s:1.3,t:.15,v:.2}],
 ['Mono','B&W',{bw:1,c:1.1}],
 ['Noir','B&W',{bw:1,c:1.45,e:-.1,vg:.4}],
 ['Silver','B&W',{bw:1,c:.9,e:.12,f:.15}],
 ['Classic BW','B&W',{bw:1,c:1.2,gr:.3}]
].map(([n,cat,p])=>({id:n.toLowerCase().replace(/[^a-z0-9]+/g,'-'),n,cat,p}));
const FILTM=Object.fromEntries(FILTERS.map(f=>[f.id,f]));
const FCATS=['Sab','Portrait','Cinematic','Vintage','Aesthetic','Vivid','B&W'];
function applyFilterU(U,fid,amt){const f=FILTM[fid];if(!f||fid==='original'||amt<=0)return;const p=f.p;U.GM=amt;U.G1=[p.e||0,p.c||1,p.s??1,p.v||0];U.G2=[p.t||0,p.g||0,p.f||0,p.h||0];U.G3=[p.sh||0,p.sp?p.sp[2]:0,p.gr||0,p.vg||0];if(p.sp){U.GS=h2r(p.sp[0]);U.GH=h2r(p.sp[1])}U.GX=[p.bw||0,p.bl||0]}

/* ---------- shared with editor.js ---------- */
window.GCFX={GLX,newU,clamp,eo,easeBack,bo,rnd,h2r,G,scr,snap,small,rrx,full,FX,FXM,FXCATS,HITS,CATCOL,FILTERS,FCATS,applyFilterU};
}
