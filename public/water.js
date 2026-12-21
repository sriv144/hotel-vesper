window.waterShader=`precision highp float;
uniform sampler2D scene;
uniform vec2 screenSize;
uniform float time,travel;

const vec2 size=vec2(1672.,941.);
vec3 readScene(vec2 p,float lod){return textureLod(scene,p/size,lod).rgb;}
float sat(float v){return clamp(v,0.,1.);}
float sq(float x){return x*x;}
float halo(vec2 p,vec2 pos,vec2 radius){
  vec2 d=(p-pos)/radius;return exp(-dot(d,d));
}
// Height gradients in metres. Dispersion depends on wavelength and gravity.
// Long crests on the main axis are broken up by short crossing wave trains.
vec2 wave(vec2 x,vec2 direction,float k,float a,float phase){
  vec2 d=normalize(direction);
  float w=sqrt(9.81*k*tanh(k*1.4));
  return d*a*cos(dot(x,d)*k-w*time*.66+phase);
}
vec2 slope(vec2 q){
  vec2 s=wave(q,vec2(.21,1.),6.75,.011,1.95);
  s+=wave(q,vec2(-.47,.9),10.1,.013,4.7);
  s+=wave(q,vec2(.83,.31),13.45,.008,1.5);
  s+=wave(q,vec2(-.1,-1.),18.9,.009,3.2);
  q+=s*1.35;
  s+=wave(q,vec2(-.35,1.),23.5,.008,1.1);
  s+=wave(q,vec2(.52,-.7),28.8,.006,2.4);
  s+=wave(q,vec2(-.87,.8),36.7,.005,2.8);
  return s;
}
vec3 water(vec2 p, vec3 base, float mask){
  const float f=1080.,h=1.25;
  vec2 eye=vec2(p.x-836.,p.y-385.);
  float z=f*h/eye.y;
  vec2 q=vec2(eye.x*z/f,z+travel*1.15);
  float nearField=sat((p.y-498.)/443.);
  vec2 s=slope(q), bend=s*mix(120.,515.,nearField);
  // Intersect the reflected view vector with the distant skyline.
  vec3 ray=normalize(vec3(eye.x,-eye.y,f));
  vec3 n=normalize(vec3(-s.x,1.,-s.y));
  vec3 reflected=reflect(ray,n);
  float fresnel=.023+.977*pow(1.-max(dot(n,-ray),0.),5.);
  vec2 mirror=vec2(836.,606.)+vec2(1.,-1.)*f*reflected.xy/max(.33,reflected.z);
  mirror.y=clamp(mirror.y,4.,495.);
  vec3 city=readScene(mirror,1.2+1.5*nearField);
  vec2 offset=vec2(.89*bend.x,bend.y)*mask;
  vec3 moving=readScene(p+offset,.32);
  vec3 soft=readScene(p+offset*.69,1.9);
  vec3 result=mix(moving,soft,.22);
  result=mix(result,city,clamp(.13+.42*fresnel,.12,.40));
  float bright=max(city.r,max(city.g,city.b));
  result+=pow(city,vec3(3.1))*.37*smoothstep(.51,.92,bright);
  // Refracted light focuses into moving caustics on the submerged tile.
  float net=sin(q.x*12.1+sin(q.y*16.+time)+s.x*53.)+
            sin(q.y*15.3+q.x*5.7-time*.93+s.y*44.);
  float caustic=pow(max(0.,1.-abs(net)*.65),5.);
  result+=vec3(.004,.18,.167)*caustic*nearField*nearField;
  result+=vec3(.005,.087,.079)*nearField;
  float shine=pow(max(0.,1.-abs(s.y-.012)*29.),6.);
  float warm=exp(-sq((p.x-1110.+s.x*1160.)/(28.+46.*nearField)));
  float blue=exp(-sq((p.x-730.+s.x*940.)/(13.+38.*nearField)));
  result+=shine*(vec3(.59,.36,.15)*warm+vec3(.06,.32,.42)*blue);
  return mix(base,result,mask);
}
vec3 terrace(vec2 uv){
  uv.y=1.-uv.y;
  // A slow approach keeps the spire in frame while the deck recedes.
  vec2 p=uv*size;
  vec2 pivot=vec2(1480.,45.);
  p=pivot+(p-pivot)/(1.+.102*travel);
  vec3 original=readScene(p,0.);
  float leftSide=p.x-(524.-(p.y-504.)*2.64);
  float rightSide=1153.+(p.y-504.)*2.603-p.x;
  float edge=min(p.y-498.,min(leftSide,rightSide)*.35);
  vec3 result=original;
  if(edge>0.)result=water(p,original,smoothstep(.0,11.,edge));
  float f1=.77+.16*sin(time*8.4)+.07*sin(time*17.1);
  float f2=.8+.12*sin(time*6.3+1.)+.08*sin(time*14.);
  float lamps=f1*(halo(p,vec2(84.,540.),vec2(49.,59.))+halo(p,vec2(1236.,489.),vec2(22.)))+
    f2*(halo(p,vec2(1605.,543.),vec2(64.,55.))+halo(p,vec2(359.,496.),vec2(30.)));
  result+=vec3(.30,.125,.024)*lamps;
  result+=vec3(.54,.38,.2)*halo(p,vec2(1111.,96.),vec2(4.,7.))*(.6+.38*sin(3.4*time));
  result+=vec3(.11,.078,.044)*halo(p,vec2(1109.,222.),vec2(71.,125.));
return result;}
`;