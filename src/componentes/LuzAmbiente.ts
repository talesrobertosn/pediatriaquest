// A luz só ocupa a cena ilustrada. Texto, links e controles ficam em HTML.
import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Scene,
  OrthographicCamera, WebGLRenderer, PlaneGeometry, Mesh, Vector2, AdditiveBlending } from 'three'

export function iluminar(alvo: HTMLElement) {
  const tela = document.createElement('canvas')
  tela.setAttribute('aria-hidden', 'true')
  tela.className = 'oq-luz'
  tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;border-radius:inherit;mix-blend-mode:screen'
  const gl = tela.getContext('webgl2', {alpha:true, antialias:false, powerPreference:'low-power'})
  if (!gl) return
  const motor = new WebGLRenderer({canvas:tela,context:gl,alpha:true})
  const cena = new Scene()
  const camera = new OrthographicCamera(-1,1,1,-1,0,2)
  camera.position.z = 1
  const foco = alvo.matches('.cem-heroi__mundo') ? .66 : .74
  const destino = new Vector2(foco,.57)
  const u = { t:{value:0}, luz:{value:new Vector2(foco,.57)}, proporcao:{value:1}, pulso:{value:0} }
  const feixe = new ShaderMaterial({
    uniforms:u, transparent:true, depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v; uniform float t,proporcao,pulso; uniform vec2 luz;
      void main(){
        float x=(v.x-luz.x)*proporcao;
        float d=x-(v.y-.6)*.52;
        float f=sin(9.*d+.33*t)*.18+sin(17.*d-.21*t)*.12+.64;
        float ray=exp(-3.*d*d)*smoothstep(.05,1.,v.y)*f*f;
        float brilho=exp(-10.*dot(vec2(x,v.y-luz.y),vec2(x,v.y-luz.y)));
        gl_FragColor=vec4(1.,.65,.26, (.13*ray+.09*brilho)*(1.+pulso));
      }`
  })
  const plano = new Mesh(new PlaneGeometry(2,2),feixe)
  cena.add(plano)
  const geo = new BufferGeometry()
  const sementes = Array.from({length:alvo.matches('.cem-heroi__mundo')?42:76},()=>[Math.random(),Math.random(),Math.random()])
  geo.setAttribute('position',new Float32BufferAttribute(sementes.flat(),3))
  const faisca = new ShaderMaterial({
    uniforms:u, transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      uniform float t,pulso,proporcao; uniform vec2 luz; varying float a;
      void main(){
        float z=position.z; float y=fract(position.y+t*(.024+z*.063));
        float x=position.x+(.035*sin(y*6.+position.x*27.+t*.43)+.1*z*(luz.x-.5))/proporcao;
        a=sin(y*3.14159)*(.55+.45*sin(t*2.+z*68.))*smoothstep(.1,.65,x);
        gl_Position=vec4(x*2.-1.,y*2.-1.,-.1,1.);
        gl_PointSize=(3.+z*z*9.)*(1.+pulso*.55);
      }`,
    fragmentShader:`
      varying float a;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(1.,.75,.34,a*(exp(-r*115.)+.18*exp(-r*16.)));
      }`
  })
  const pontos = new Points(geo,faisca)
  pontos.frustumCulled=false
  pontos.renderOrder=1
  cena.add(pontos)
  alvo.append(tela)
  let visivel=false, quadro=0, anterior=0
  function pintar(agora:number) {
    quadro=requestAnimationFrame(pintar)
    if (agora-anterior<32) return
    u.t.value+=Math.min(70,agora-anterior)/1000
    anterior=agora
    u.luz.value.lerp(destino,.065)
    u.pulso.value*=.89
    motor.render(cena,camera)
  }
  function atualizar() {
    cancelAnimationFrame(quadro)
    if (visivel && !document.hidden) quadro=requestAnimationFrame(pintar)
  }
  const vista=new IntersectionObserver(([e])=>{visivel=e.isIntersecting;atualizar()})
  vista.observe(alvo)
  const tamanho=new ResizeObserver(()=>{
    const w=alvo.clientWidth, h=alvo.clientHeight
    if (!w||!h) return
    motor.setPixelRatio(Math.min(devicePixelRatio,1.5,1450/w))
    motor.setSize(w,h,false)
    u.proporcao.value=w/h
  })
  tamanho.observe(alvo)
  const mover=(e:PointerEvent)=>{
    const r=alvo.getBoundingClientRect()
    destino.set(foco+(e.clientX-r.left-r.width/2)/Math.max(1,r.width)*.18,.65-(e.clientY-r.top)/Math.max(1,r.height)*.15)
  }
  const eco=()=>{u.pulso.value=.92}
  const area=alvo.parentElement ?? alvo
  area.addEventListener('pointermove',mover)
  area.addEventListener('pointerdown',eco)
  document.addEventListener('visibilitychange',atualizar)
  return ()=>{
    area.removeEventListener('pointermove',mover)
    area.removeEventListener('pointerdown',eco)
    document.removeEventListener('visibilitychange',atualizar)
    cancelAnimationFrame(quadro)
    tamanho.disconnect();vista.disconnect()
    tela.remove();geo.dispose();plano.geometry.dispose();faisca.dispose();feixe.dispose();motor.dispose()
  }
}
