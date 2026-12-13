import * as T from "three";

// Spherical textures in object space keep the generated GLB independent of UV maps.
export function surface(name, color) {
  return new T.ShaderMaterial({
    defines: { [name.toUpperCase()]: 1 },
    uniforms: { base: { value: color } },
    vertexShader: `
      varying vec3 p, n;
      void main(){
        p=normalize(position);
        n=normalMatrix*normalize(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 base;
      varying vec3 p,n;
      float hash(vec3 v) {
        v=fract(v*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec3 v){
        vec3 i=floor(v), f=fract(v);
        f=f*f*(3.-2.*f);
        vec3 e=vec3(1.,0.,0.);
        return mix(mix(mix(hash(i),hash(i+e.xyy),f.x),mix(hash(i+e.yxy),hash(i+e.xxy),f.x),f.y),
          mix(mix(hash(i+e.yyx),hash(i+e.xyx),f.x),mix(hash(i+e.yxx),hash(i+1.),f.x),f.y),f.z);
      }
      float terrain(vec3 v){
        return .52*noise(v)+.26*noise(v*2.1)+.14*noise(v*4.3)+.08*noise(v*9.);
      }
      void main(){
        vec3 pos=normalize(p), normal=normalize(n);
        float f=terrain(pos*5.);
        float y=pos.y+(f-.5)*.14;
        float rim=pow(1.-max(0.,normal.z),3.);
        vec3 col=base*(.58+f);
        #ifdef SUN
          col=mix(vec3(1.,.15,.008),vec3(1.,.93,.37),smoothstep(.2,.83,terrain(pos*12.)+.3*rim));
        #else
          #ifdef EARTH
            col=mix(vec3(.012,.1,.36),vec3(.16,.32,.11),smoothstep(.49,.52,f));
            col=mix(col,vec3(.68,.83,.95),smoothstep(.57,.72,terrain(pos*12.+f*2.)));
            col=mix(col,vec3(.88),smoothstep(.79,.95,abs(y)));
          #endif
          #ifdef MARS
            col=mix(vec3(.19,.044,.02),vec3(.97,.31,.075),smoothstep(.26,.66,f));
            col*=.67+.6*terrain(pos*31.);
            col=mix(col,vec3(.95,.82,.7),smoothstep(.9,.99,abs(y)));
          #endif
          #if defined(JUPITER) || defined(SATURN) || defined(NEPTUNE)
            float bands=.54+.22*sin(37.*y)+.14*sin(83.*y)+.08*sin(141.*y);
            col=base*(.65+bands*.75);
            #ifdef JUPITER
              col=mix(vec3(.38,.12,.043),vec3(.99,.83,.64),bands);
              float storm=length((pos.xy-vec2(.26,-.26))*vec2(4.3,8.8));
              if(pos.z>0.)col=mix(col,vec3(.7,.16,.055),1.-smoothstep(.65,1.,storm+f*.22));
            #endif
          #endif
          float diffuse=max(0.,dot(normal,normalize(vec3(-.65,.45,.66))));
          col*=.12+diffuse*1.23;
          col+=rim*(.1+base*.22);
        #endif
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function glow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d"),
    g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [t, c] of [
    [0, "#fffad7"],
    [0.31, "#ffc569"],
    [0.38, "#ff902a77"],
    [0.6, "#ff651c27"],
    [1, "#ff551000"],
  ])
    g.addColorStop(t, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(6.3);
  return sprite;
}
