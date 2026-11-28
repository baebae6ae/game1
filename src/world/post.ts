import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** HD-2D look: tilt-shift blur on the top and bottom of the frame, vignette, and a cool-shadow / warm-light grade. */
const HD2D = {
  uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: .52 }, amount: { value: 1 }, sat: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 res; uniform float focus; uniform float amount; uniform float sat; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - focus);
      float b = smoothstep(.2, .52, d) * amount * 2.2;
      vec4 c = vec4(0.);
      for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) c += texture2D(tDiffuse, vUv + vec2(float(i), float(j)) * b / res);
      c /= 25.;
      float l = dot(c.rgb, vec3(.299,.587,.114));
      c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb = mix(c.rgb, c.rgb * vec3(.88, .96, 1.1), (1. - smoothstep(0., .5, l)) * .45);
      c.rgb = mix(c.rgb, c.rgb * vec3(1.06, 1.0, .92), smoothstep(.45, 1., l) * .4);
      float v = smoothstep(.9, .3, length((vUv - .5) * vec2(1.25, 1.)));
      c.rgb *= mix(.62, 1., v);
      gl_FragColor = c;
    }`,
};

export function buildPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .42, .5, .86);
  composer.addPass(bloom);
  const hd = new ShaderPass(HD2D);
  composer.addPass(hd);
  composer.addPass(new OutputPass());
  return {
    composer, bloom, hd,
    setSize(w: number, h: number, dpr: number) { composer.setPixelRatio(dpr); composer.setSize(w, h); hd.uniforms.res.value.set(w * dpr, h * dpr); },
    render() { composer.render(); },
  };
}
