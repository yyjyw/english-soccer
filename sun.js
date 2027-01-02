// 지붕의 안쪽 테와 트러스가 가리는 직사광. 같은 월드 좌표를 사용해 공, 옷, 잔디 위로
// 한 줄의 그림자가 이어진다. 중계 카메라가 바뀌어도 추가 그림자 맵이 필요 없다.
import { ShaderChunk } from 'three';
export const canopy = `
uniform float daySun;
float roofLight(vec3 w){
  // 높이 34.5m의 지붕까지 광선을 따라간다. 모서리는 둥글게 이어진다.
  vec2 edge=abs(w.xz-vec2(22.,27.)*((34.5-w.y)/38.))-vec2(40.,27.);
  float gap=9.-length(max(edge,vec2(0.)))-min(0.,max(edge.x,edge.y));
  // 빛이 지붕에서 멀리 갈수록 그림자 테두리가 넓게 번진다.
  float penumbra=clamp(.011*(34.5-w.y),.06,.38);
  float shade=1.-smoothstep(-penumbra,penumbra,gap);
  if(gap>0. && gap<2.6){
    // 곡선에서도 가새가 끊기지 않도록 지붕을 따라 거리를 잰다.
    float a=edge.y<=0. ? 27.+edge.y : edge.x<=0. ? 39.56637-edge.x : 27.+8.*atan(edge.y,edge.x);
    float web=abs(abs(mod(a,4.)-2.)-gap);
    float band=.85*(1.-smoothstep(.04,.075+penumbra*.72,abs(gap-2.)));
    shade=max(shade,max(band,.70*(1.-smoothstep(.02,.07+penumbra*.65,web))*(1.-smoothstep(2.,2.25,gap))));
  }
  return 1.-.91*shade*daySun;
}
`;
const direct = ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
   #if UNROLLED_LOOP_INDEX == 0
     directLight.color *= roofLight(cameraPosition - vViewPosition * mat3(viewMatrix));
   #endif`);
export function underRoof(m, day) {
  const program = m.customProgramCacheKey(), setup = m.onBeforeCompile;
  m.customProgramCacheKey = () => program + '-roof';
  m.onBeforeCompile = function(s, r) {
    setup.call(this, s, r);
    s.uniforms.daySun = day;
    s.fragmentShader = canopy + s.fragmentShader.replace('#include <lights_fragment_begin>', direct);
  };
}
