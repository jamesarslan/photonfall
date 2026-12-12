#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D scene;
uniform float exposure, bloom;
uniform vec2 size;
vec3 around(float level){
 vec2 offset=vec2(.62*exp2(level))/size;
 vec3 v=textureLod(scene,uv+offset.xy,level).rgb+textureLod(scene,uv-offset.xy,level).rgb;
 v+=textureLod(scene,uv+vec2(offset.x,-offset.y),level).rgb+textureLod(scene,uv+vec2(-offset.x,offset.y),level).rgb;
 return v*.25;
}
void main(){
 vec3 c=textureLod(scene,uv,0.).rgb;
 float l=max(1.,log2(size.y/150.));
 vec3 h=around(l)*.55+around(l+1.7)*.29+around(l+3.1)*.19+around(l+4.4)*.1;
 vec3 linear=(12.*c*c + bloom*(9.*h*h+vec3(.24,.16,.098)*h))*exposure;
 vec3 film=pow(1.-exp(-linear),vec3(.48));
 float vignette=1.-.49*dot(uv-.5,uv-.5);
 float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 frag=vec4((film+.006)*vignette+(dust-.5)*.022,1.);
}
