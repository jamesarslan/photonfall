#version 300 es
precision highp float;
precision highp sampler2D;

in vec2 uv;
out vec4 frag;
uniform sampler2D paths, sky, grain;
uniform vec2 size;
uniform float angle, roll, scale, phase, outerEdge, innerEdge, beaming, turbulence, stars;
uniform vec3 pigment[3];
uniform bool gas;
const float PI=3.14159265359;
const float bc=5.19615242271;

float noiseAt(vec2 p){return texture(grain,p/256.).r;}
float smoothNoise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  return noiseAt(i+f*f*(3.-2.*f)+.5);
}
// Manual bilinear sampling also works on devices without float filtering.
float ray(float x, float phi){
 ivec2 extent=textureSize(paths,0);
 vec2 p=vec2(x, phi < 0. ? float(extent.y-1):float(extent.y-2)*phi/(3.*PI));
 ivec2 q=min(ivec2(p),extent-2);
 vec2 d=p-vec2(q);
 return mix(mix(texelFetch(paths,q,0).r,texelFetch(paths,q+ivec2(1,0),0).r,d.x),
            mix(texelFetch(paths,q+ivec2(0,1),0).r,texelFetch(paths,q+1,0).r,d.x),d.y);
}

vec3 cosmos(vec3 dir){
 vec2 st=vec2(.5+atan(dir.x, -dir.y)/(2.*PI),.5-asin(clamp(dir.z,-1.,1.))/PI);
 vec3 s=textureLod(sky,st,0.).rgb;
 vec2 p=vec2(dir.x*7.+dir.y*3.,dir.z*8.-dir.x*2.);
 float clumps=.5*smoothNoise(p)+.25*smoothNoise(p*2.7)+.15*smoothNoise(p*6.2)+.1*noiseAt(p*20.);
 float nebula=pow(max(0.,clumps-.25),2.6);
 return stars*(s*s*.65 + nebula*mix(vec3(.026,.05,.115),vec3(.17,.067,.034),clumps));
}

// The circular flow turns as r^-3/2. Nested rings carry sheared,
// azimuthally coherent filaments; emissivity is an illustration.
vec4 disk(float r, float theta, float xi, float order){
 if(r<innerEdge||r>outerEdge)return vec4(0);
 float dist=r-innerEdge;
 float heat=innerEdge/r;
 float omega=inversesqrt(r*r*r);
 float a=theta-phase*omega*14.69693846;
 float spin=theta+dist*.86-phase*.48;
 float wave=smoothNoise(vec2(sin(a)*2.+r*1.1,cos(a)*2.+.22*r));
 float radius=r+.17*wave+.045*sin(spin*2.)+.07*sin(3.*theta+dist*.7+phase*.31);
 vec2 t=vec2(cos(spin),sin(spin));

 float corr=smoothNoise(t*1.8+radius*2.8);
 float knots=smoothNoise(t*4.8+vec2(radius*6.1,radius*1.3));
 float ribbons=.43*corr+.30*knots+.16*smoothNoise(t*7.+radius*14.)+.11*noiseAt(t*15.+radius*34.);
 float seams=noiseAt(vec2(radius*22.,t.y*1.7+t.x));
 float wisps=noiseAt(vec2(radius*52.,t.x*4.+t.y));
 float pattern=4.4*(ribbons-.5)+.78*(seams-.5)+.43*(wisps-.5)+1.55*(wave-.5);
 float clouds=exp(turbulence*pattern*1.55);
 float rim=smoothstep(0.,.42,dist);
 float end=1.-smoothstep(outerEdge*.66+innerEdge*.34,outerEdge,r);
 // g = nu_observer / nu_emitter for a distant observer of
 // circular Schwarzschild orbits. g^4 sets the bolometric transfer.
 float g=sqrt(1.-3./r)/(1.-xi*omega*beaming);
 float glow=(.74+1.3*exp(-dist*.7))*pow(heat,3.3)*pow(g,4.)*rim*end;
 float temp=clamp(.19+heat*.75+(wave-.5)*.24+.38*(g-.75)-dist*.046,0.,1.1);
 vec3 color=mix(pigment[0],pigment[1],smoothstep(.05,.81,temp));
 color=mix(color,pigment[2],.84*smoothstep(.70,1.08,temp));
 float intensity=2.1*glow*clouds;
 // Partial opacity leaves higher-order crossings visible.
 return vec4(color*intensity*order,clamp((.55+.48*heat)*rim*end,.0,.98));
}
void main(){
 vec2 screen=(uv-.5)*size/scale;
 float cr=cos(roll),sr=sin(roll);
 vec2 p=mat2(cr,-sr,sr,cr)*screen;
 float b=max(.00001,length(p));
 vec2 t=p/b;
 float si=sin(angle),ci=cos(angle);
 float x=(1.+(b<bc?-sqrt((bc-b)/bc):sqrt((b-bc)/96.)))*.5*float(textureSize(paths,0).x-1);
 x=clamp(x,0.,float(textureSize(paths,0).x-1));
 float exitPhi=ray(x,-1.);
 vec3 skyLight=vec3(0);
 if(b>bc&&exitPhi>0.){
   vec3 tangent=vec3(t.x,t.y*ci,t.y*si);
   vec3 observer=vec3(0.,-si,ci);
   float view=exitPhi-atan(b*.036);
   skyLight=cosmos(observer*cos(view)+tangent*sin(view));
 }
 vec3 radiance=vec3(0);
 float transmittance=1.;
 if(gas){
  float phi=atan(ci,-si*t.y);
  float theta=atan(-si*cos(phi)+ci*t.y*sin(phi),t.x*sin(phi));
  for(int j=0;j<3;j++){
    float u=ray(x,phi+float(j)*PI);
    if(u>0.&&u<.2){
      vec4 c=disk(1./u, theta+float(j)*PI,-b*t.x*si, j==0?1.:j==1?.88:.75);
      radiance+=transmittance*c.rgb;
      transmittance*=1.-c.a;
    }
  }
  // An artistic, finite-width accent around the numerically thin critical curve.
  float width=max(.021, .74/scale);
  float ring=exp(-abs(b-bc)/width);
  float asym=exp(-t.x*si*beaming*1.3);
  radiance+=pigment[1]*(.87*ring+.028*exp(-abs(b-bc)*4.))*asym*transmittance;
 }
 radiance+=skyLight*transmittance;
 frag=vec4(sqrt(clamp(radiance/12.,0.,1.)),1.);
}
