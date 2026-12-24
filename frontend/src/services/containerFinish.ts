import { CanvasTexture, InstancedBufferAttribute, type BufferGeometry, type Material, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';

const carriers = ['MAERSK', 'MSC', 'CMA CGM', 'COSCO', 'Hapag-Lloyd', 'EVERGREEN', 'ONE', 'HMM'];
export const carrierIndex = (id: number) => Math.abs(id * 5) % carriers.length;
export const carrierName = (id: number) => carriers[carrierIndex(id)];

// One alpha atlas for the whole port. Keep the dispatch ID across truck, crane and ship.
let atlas: CanvasTexture | undefined;
function lettering() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128 * carriers.length;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(.5,.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'white';
  ctx.font = '900 198px Arial, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'white';
  ctx.lineJoin = 'round';
  carriers.forEach((name,i) => {
    const y = i*256 + 135;
    ctx.strokeText(name,512,y,950);
    ctx.fillText(name,512,y,950);
  });
  atlas = new CanvasTexture(canvas);
  atlas.anisotropy = 4;
  return atlas;
}

export function labelInstances(geometry: BufferGeometry, ids: number[]) {
  geometry.setAttribute('carrierId', new InstancedBufferAttribute(Float32Array.from(ids,carrierIndex),1));
}

export function labelCargo(material: Material | Material[], id: number) {
  if (!Array.isArray(material)) material.userData.carrier.value = carrierIndex(id);
}

// Draw details in box UVs so the entire yard and ship can keep using instancing.
export function detailContainer<T extends MeshStandardMaterial | MeshBasicMaterial>(material: T, length = 12.2, id = 0): T {
  material.userData.carrier = {value:carrierIndex(id)};
  material.customProgramCacheKey = () => 'cargo-panel-' + length;
  material.onBeforeCompile = shader => {
    const varying = 'varying vec2 boxUV; varying vec3 boxFace; varying float boxLength; varying vec3 ribAxis;\n';
    shader.uniforms.carrierAtlas = {value:lettering()};
    shader.uniforms.singleCarrier = material.userData.carrier;
    shader.vertexShader = varying + `
      varying vec2 brandUV;
      #ifdef USE_INSTANCING
        attribute float carrierId;
      #else
        uniform float singleCarrier;
      #endif
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      boxFace = abs(normal);
      // Clipping against the hull drops UVs. Project from local coordinates.
      boxLength = ${length.toFixed(2)};
      boxUV = .5 + (boxFace.x > .5 ? position.zy / vec2(boxLength,2.59)
        : boxFace.y > .5 ? position.xz / vec2(2.44,boxLength) : position.xy / vec2(2.44,2.59));
      vec3 axisZ = vec3(0.,0.,1.);
      #ifdef USE_INSTANCING
        axisZ = instanceMatrix[2].xyz;
        float brand = carrierId;
      #else
        float brand = singleCarrier;
      #endif
      ribAxis = mat3(modelViewMatrix) * axisZ;
      boxLength *= length(ribAxis);
      ribAxis = normalize(ribAxis);
      // Each side reads left-to-right from outside the container.
      float u = boxFace.x > .5 ? -normal.x * (boxUV.x-.5) : normal.z * (boxUV.x-.5);
      float v = boxUV.y-.5;
      vec2 area = boxFace.x > .5 ? vec2(.79, min(.70,boxLength*.075)) : vec2(.66,.17);
      brandUV = vec2(.5 + u/area.x, 1.0 - (brand + .5 - v/area.y)/${carriers.length.toFixed(1)});
    `);
    shader.fragmentShader = varying + 'varying vec2 brandUV; uniform sampler2D carrierAtlas;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float baseLight = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec2 panelSize = vec2(boxFace.x > .5 ? boxLength : 2.44, boxFace.y > .5 ? boxLength : 2.59);
      vec2 seam = min(boxUV, 1.0 - boxUV) * panelSize;
      float rim = min(seam.x, seam.y);
      float pitch = (boxFace.y > .5 ? boxUV.y : boxUV.x) * floor(boxLength * 2.0 + .5);
      float ribFade = (1.0 - smoothstep(.33,.66,fwidth(pitch))) * smoothstep(.09,.17,rim);
      float angleRib = pitch * 6.283185;
      float wave = clamp(1.6*cos(angleRib), -1.0, 1.0) * ribFade;
      diffuseColor.rgb *= mix(.30, 1.0 + .42 * wave, smoothstep(.07,.14,rim));
      diffuseColor.rgb += vec3(.075) * (1.0 - smoothstep(.012,.04,abs(rim-.085)));
      if (boxFace.z > .5) {
        float u = min(boxUV.x,1.0-boxUV.x);
        float pixel = fwidth(boxUV.x);
        float rod = min(abs(u-.135), abs(u-.39));
        diffuseColor.rgb *= smoothstep(.0,.025,abs(boxUV.x-.5));
        float width = max(.018, .6 * pixel);
        float lock = (1.0-smoothstep(0.0,2.0*width,rod)) * (.018/width)
          * step(.04,boxUV.y)*step(boxUV.y,.96);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.52,.56,.59),lock*.76);
        if (u < .11 && abs(fract(boxUV.y*4.0)-.5)<.085) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.33),1.0-smoothstep(.03,.14,pixel));
      }
      if (max(seam.x,seam.y)<.17) diffuseColor.rgb = vec3(.09);
      float plateDetail = 1.0-smoothstep(.01,.06,fwidth(boxUV.y));
      if (boxFace.y<.5 && boxUV.y>.72 && boxUV.y<.91 && boxUV.x>.907 && boxUV.x<.963) {
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.94),.65*mix(.55,step(.35,fract(boxUV.y*16.0)),plateDetail));
      }
      float ink = texture2D(carrierAtlas,brandUV).a;
      float height = boxFace.x > .5 ? min(.70,boxLength*.075) : .17;
      if (boxFace.y < .5 && abs(boxUV.y-.5) < height*.5 && abs(brandUV.x-.5) < .5) {
        vec3 paint = baseLight > .32 ? vec3(.005,.018,.045) : vec3(.98);
        diffuseColor.rgb = mix(diffuseColor.rgb,paint*(1.0+.09*wave),ink);
      }
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (boxFace.z < .5) {
        normal = normalize(normal + ribAxis * (.52 * sin(angleRib) * ribFade));
      }
    `);
  };
  return material;
}
