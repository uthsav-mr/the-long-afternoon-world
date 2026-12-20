import {routes} from './terrain.js'

const X=x=>432+11.8*x
const Y=z=>449+15.55*z
const paper='#f4edd9', ink='#514c32', green='#526039'
const tau=Math.PI*2
const {sin,cos}=Math
const charts=new WeakMap()

// Paint the permanent parts only once. The ink and pigment placement are
// deterministic, independent of the random stream used by the 3-D scene.
function paintGarden(sites) {
  const surface=document.createElement('canvas')
  surface.width=1200
  surface.height=1000
  const c=surface.getContext('2d')
  c.lineCap=c.lineJoin='round'
  let seed=712718
  function random(a=0,b=1) {
    seed=Math.imul(48271,seed)>>>0
    return a+(b-a)*seed/4294967296
  }
  function line(points,stroke=ink,width=1.8,fill=null) {
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function rect(x,y,w,h,fill,border=null) {
    c.fillStyle=fill
    c.fillRect(x,y,w,h)
    if(border){c.lineWidth=1.8;c.strokeStyle=border;c.strokeRect(x,y,w,h)}
  }
  function dot(x,y,r,color) {
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  function wash(x,y,w,h,color,edge=null,roughness=.15) {
    const points=[]
    const steps=w+h>130?61:27
    const a=random(0,tau)
    for(let i=0;i<steps;i++) {
      const t=i*tau/steps
      const r=1+roughness*(random(-.6,.6)+.34*sin(t*5+a)+.32*sin(t*3-a))
      points.push([x+w*cos(t)*r,y+h*sin(t)*r])
    }
    line(points,edge,1.4,color)
  }
  function sketch(x,z,scale,paint) {
    c.save()
    c.translate(X(x),Y(z))
    c.scale(scale,scale)
    paint()
    c.restore()
  }
  rect(0,0,1200,1000,paper)
  for(let i=0;i<550;i++) {
    const angle=random(0,tau),r=Math.sqrt(random())
    const x=597+498*r*cos(angle),y=493+405*r*sin(angle)
    wash(x,y,random(36,97),random(27,72),random()<.45?'#9aaa6920':'#bdad5220')
  }
  for(let i=0;i<550;i++) {
    const x=random(88,1100),y=random(96,887)
    if(((x-600)/535)**2+((y-492)/436)**2>1.12)continue
    const color=random()<.4?'#99874d71':'#70764274'
    for(let t=-1;t<=1;t++)line([[x+t*2,y],[x+t*4,y-random(2,8)]],color,1.22)
  }
  // Cubic equivalents of the game's Catmull-Rom walking trails.
  for(const [width,color] of [[20,'#a98a5199'],[16,'#ead29d'],[11,'#f3e4be']]) {
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    for(const route of routes) {
      const points=route.map(([x,z])=>[X(x),Y(z)])
      c.moveTo(...points[0])
      for(let j=1;j<points.length;j++) {
        const a=points[j-2]||points[0],b=points[j-1],d=points[j],e=points[j+1]||d
        c.bezierCurveTo(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,
          d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,...d)
      }
    }
    c.stroke()
  }

  function tree(type) {
    const red=type==='maple', tall=type==='cypress'
    const dark=tall?'#445936':red?'#943f2e':'#65723e'
    const mid=tall?'#788844':red?'#c56235':'#98a459'
    const pale=tall?'#a3aa58':red?'#ed9454':'#c6c77b'
    wash(9,1,24,5,'#4c583a35')
    line([[0,1],[-1,-19],[4,-39]],ink,3.3)
    if(tall) {
      wash(0,-53,12,48,dark,ink,.11)
      wash(-3,-61,8.5,40,mid)
      wash(-5,-64,4,25,pale)
      for(let j=0;j<6;j++)line([[4,-17-j*8],[8,-29-j*8]],ink,1)
      return
    }
    line([[-16,-33],[-1,-14],[13,-26]],ink,2.5)
    wash(2,-43,31,24,dark,ink,.23)
    wash(-8,-48,28,21,mid,'#555531',.24)
    wash(-4,-58,17,14,pale,null,.36)
    wash(-21,-47,12,10,pale)
    for(let j=0;j<14;j++) {
      const a=random(-.58,2.54),x=23*cos(a),y=-43+17*sin(a)
      line([[x-2,y],[x+2,y-random(2,6)]],ink,1.35)
    }
    for(let j=0;j<20;j++)dot(random(-23,9),random(-62,-40),random(.6,2),'#efe0a787')
  }
  // Wooded perimeter, with the open slope left free above Poppy Hill.
  const forest=[]
  for(let j=0;j<103;j++) {
    const a=tau*j/103
    const x=14+(45+random(-1.25,1.25))*cos(a),z=3.5+(26+random(-1.2,1.7))*sin(a)
    if((x<-22&&z<-10)||(x<-15&&z>10&&z<25)||(Math.abs(x)<2.8&&z>18))continue
    if(((x-39)/18.5)**2+((z+1)/18)**2<1)continue
    const size=Math.min(random(.6,.97),(Y(z)-22)/103)
    forest.push([x,z,size,random()<.32?'cypress':'oak'])
  }
  forest.push([-7,-13,1.17,'cypress'],[8,-14,1.06,'cypress'],[10,-16,1.19,'cypress'],
    [-12,-19,1.14],[-14,-10,.91],[-23,-8,1.1,'cypress'],[-16,-16,1,'cypress'],
    [-24,-12,1.03],[-12,-7,.8],[-27,-4,1.17],[-6,7,1.2,'cypress'],[-8,6,.77,'cypress'],
    [6,3,.82,'cypress'],[-6,-2,.91],[-10,18,.95],
    [-10,4,.74,'cypress'],[-5,19,1.04,'cypress'],[5,22,.78],[15,24,.84],
    [25,21,.84,'cypress'],[20,23,.87],[13,-11,.89],[-19,25,.93,'cypress'],
    [35,-17.3,.97],[43,-16.8,1.02,'cypress'],[46,-16.2,1.16,'cypress'],
    [54,-11,.95],[55,-8,.87],[58,-6,1.08,'cypress'],[57,5,1.09],[55,9,.88])

  function bloom(x,y,r,color) {
    for(let j=0;j<5;j++)dot(x+cos(j*tau/5)*r*.52,y+sin(j*tau/5)*r*.52,r*.54,color)
    dot(x,y,r*.34,color==='#fffbed'?'#cd8a36':'#7f421d')
  }
  function flowers(x,y,w,h,count,red=.62) {
    for(let i=0;i<count;i++) {
      const dx=x+random(-w,w),dy=y+random(-h,h)
      const r=random(2.2,5.4)
      line([[dx,dy+2*r],[dx-1,dy],[dx,dy+r],[dx+4,dy+1]],'#666e35',1.4)
      bloom(dx-1,dy,r,random()<red?'#be4625':'#fffbed')
    }
  }
  for(const side of [-1,1]) {
    for(const z of [2.8,5,10,12.3,15,18,20.5,25.2,27]) {
      const x=X(side*2.37)
      wash(x,Y(z),16,23,'#7b893a99')
      flowers(x,Y(z)-6,13,18,11,.43)
    }
  }
  for(let j=0;j<15;j++) {
    const x=random(115,281),y=random(594,751)
    wash(x,y,42,21,'#988c322b')
    flowers(x,y,40,20,12,.83)
  }
  for(let i=0;i<11;i++) {
    const x=27+i*2.7,z=25-((x-32)/9)**2
    flowers(X(x),Y(z),20,13,8,.24)
  }
  // Follow both connected shores, starting within the narrow channel.
  const shore=[]
  for(let j=0;j<240;j++) {
    const a=tau*j/240
    let lo=0,hi=34
    for(let k=0;k<12;k++) {
      const r=(lo+hi)/2, x=25+r*cos(a), z=-3+r*sin(a)
      if(Math.hypot(x-20,z+4)<8.13||Math.hypot((x-39)/17,(z+3)/15)<1)lo=r
      else hi=r
    }
    const r=lo+random(-.14,.14)
    shore.push([X(25+r*cos(a)),Y(-3+r*sin(a))])
  }
  c.save()
  line(shore,'#52674e',3,'#619191')
  c.clip()
  line(shore,'#84aa99',39)
  line(shore,'#a0bfa0',13)
  wash(X(39),Y(-4),158,151,'#437d818c',null,.076)
  wash(X(17),Y(-4),84,90,'#437d814a',null,.1)
  for(let j=0;j<219;j++) {
    const x=random(X(12),X(56)),y=random(Y(-18),Y(12))
    line([[x-7,y],[x,y-1],[x+random(5,22),y+1]],'#fff9db74',random(1,3))
  }
  for(const [x,z] of [[36,7],[49,-10],[49,4],[32,-13]]) {
    for(let i=0;i<9;i++) {
      const u=X(x)+random(-25,25),v=Y(z)+random(-12,12)
      wash(u,v,random(6,12),4,'#8f9c55','#436b4c')
      if(i%4===0)bloom(u,v-4,5,'#fffbed')
    }
  }
  c.restore()
  sketch(20,-4,1,()=>{
    for(let j=0;j<18;j++) {
      const a=random(2.72,4.65)
      wash(cos(a)*96,sin(a)*126,random(7,16),random(5,12),'#b3a879','#706948',.25)
    }
    for(let i=-3;i<=3;i++) {
      const x=i*22,y=-134+random(-12,14)
      wash(x,y,23,random(22,45),'#85875b',ink,.21)
      line([[x-12,y-15],[x-5,y+12],[x+2,y+16]],'#57492792',2)
    }
    for(let i=-8;i<8;i++) {
      const x=i*2.6
      line([[x,-152],[x+4,-131],[x+2,-92],[x*1.7,-72+random(-6,7)]],
        random()<.67?'#fff8dc':'#cddacf',3.8)
    }
    for(let i=0;i<19;i++)wash(random(-32,40),random(-81,-69),random(6,16),random(3,8),'#fbf8dcba')
    for(let i=0;i<4;i++)wash(0,-66+6*i,48+i*7,4,null,'#fdf6d99c',.06)
  })
  forest.push([25,-11,1.25,'maple'],[29,-13.5,1.03,'maple'])
  forest.sort((a,b)=>a[1]-b[1])
  for(const [x,z,scale,type] of forest)sketch(x,z,scale,()=>tree(type))

  sketch(0,-9.5,.88,()=>{
    wash(6,1,124,13,'#6e633e48')
    rect(-84,-98,168,92,'#e8bb7b',ink)
    rect(58,-98,26,92,'#ad774b')
    for(const x of [-67,45]) {
      rect(x,-139,14,31,'#d9ae76',ink)
      rect(x-3,-143,20,6,'#874929',ink)
    }
    line([[-97,-96],[-49,-128],[49,-128],[97,-96]],ink,2.4,'#bd5f34')
    for(let i=-8;i<=8;i++)line([[i*11,-98],[i*5.7,-126]],'#7d3f27a1',1.5)
    for(let i=0;i<4;i++)line([[-87+i*11,-102-i*7],[86-i*11,-102-i*7]],'#e68b57',1.4)
    for(const x of [-55,0,55])for(const y of [-85,-44]) {
      rect(x-9,y,18,26,'#563f2a',ink)
      rect(x-18,y,8,26,green,ink)
      rect(x+10,y,8,26,green,ink)
      line([[x,y],[x,y+25]],'#c0864e',1.9)
      line([[x-8,y+11],[x+8,y+11]],'#c0864e',1.9)
      if(y===-85)flowers(x,y+25,13,3,6)
    }
    rect(-16,-42,32,37,'#493323')
    for(const x of [-78,-25,25,78])rect(x,-46,5,41,'#83572e',ink)
    rect(-82,-52,168,7,'#975835',ink)
    for(const s of [-1,1]) {
      wash(78*s,-22,16,31,'#667637')
      flowers(78*s,-28,13,25,17,.33)
    }
  })
  sketch(-19,-6,.94,()=>{
    wash(4,-1,67,9,'#795f4038')
    for(const sign of [-1,1]) {
      rect(sign*37-11,-77,22,77,'#c2a172',ink)
      rect(sign*37-4,-73,8,66,'#f5d99c')
      rect(sign*37-14,-11,28,11,'#b89666',ink)
      rect(sign*37-14,-81,28,11,'#e6ca98',ink)
    }
    const arch=[]
    for(let i=0;i<=16;i++)arch.push([48*cos(i*Math.PI/16),-79-40*sin(i*Math.PI/16)])
    for(let i=16;i>=0;i--)arch.push([27*cos(i*Math.PI/16),-79-23*sin(i*Math.PI/16)])
    line(arch,ink,2,'#dcbd85')
    for(let i=1;i<9;i++) {
      const a=i*Math.PI/9
      line([[48*cos(a),-79-40*sin(a)],[27*cos(a),-79-23*sin(a)]],ink,1.2)
    }
    line([[0,-101],[0,-75]],ink,3)
    dot(0,-46,5,ink)
    line([[-18,-49],[-13,-54],[-9,-71],[0,-76],[9,-70],[13,-54],[18,-49]],ink,2,'#c99231')
    line([[-5,-72],[-9,-56]],'#f7db8b',3)
    for(const s of [-1,1])flowers(s*44,-13,16,14,10)
  })
  sketch(0,16,.84,()=>{
    for(const s of [-1,1]) {
      line([[s*40,-1],[s*40,-56],[s*31,-78],[0,-87]],green,8)
      for(let i=0;i<18;i++) {
        const t=i*Math.PI/34
        const x=s*42*cos(t),y=-51-38*sin(t)
        wash(x,y,12,10,random()>.5?'#758334':green)
        bloom(x+random(-6,6),y+random(-7,7),random(4,8),random()<.25?'#c75536':'#fffbed')
      }
      flowers(42*s,-30,12,27,23,.35)
    }
  })
  sketch(-18,15,1,()=>{
    for(const [x,y,scale] of [[-37,-45,.76],[26,-61,.82],[-8,-85,1.14]]) {
      line([[6,0],[x*.5,y*.61],[x,y]],green,4)
      line([[x*.5,y*.61],[x*.5-18,y*.61-9],[x*.5-24,y*.61-24],[x*.5-10,y*.61-17]],green,1.8,green)
      bloom(x,y,18*scale,'#c44021')
      dot(x+2,y+3,8*scale,'#602d1f')
      for(let i=0;i<9;i++)dot(x+2+cos(i*tau/9)*7,y+3+sin(i*tau/9)*7,1.5,'#f1be52')
    }
  })
  sketch(19,15,.78,()=>{
    for(const s of [-1,1]) {
      c.save()
      c.translate(s*52,-3)
      c.scale(1.13,1.37)
      tree('oak')
      c.restore()
    }
    line([[-54,-70],[-32,-62],[0,-58],[32,-62],[54,-70]],ink,2.4)
    for(const i of [-1,0,1]) {
      const x=i*30,y=-34-10*Math.abs(i)
      line([[x,-61],[x,y]],ink,2)
      dot(x,y,17,'#ffdc5995')
      line([[x-8,y-12],[x+8,y-12],[x+6,y+10],[x-6,y+10]],ink,2,'#edac39')
      line([[x,y-10],[x,y+7]],'#fff2a3',4)
      rect(x-10,y-15,20,5,ink)
    }
  })

  // Match the scalloped, striped awning and the fruit on the pantry counter.
  sketch(9,16,.87,()=>{
    wash(6,2,55,7,'#5a623634')
    for(const sign of [-1,1])rect(sign*40-3,-68,6,69,'#af7a45',ink)
    rect(-42,-30,84,30,'#aa7440',ink)
    for(let x=-36;x<=36;x+=9)line([[x,-22],[x,-3]],'#6945239e',1.5)
    for(let i=0;i<16;i++) {
      const x=random(-32,32),y=random(-38,-30)
      dot(x,y,5,ink)
      dot(x,y,4,random()<.47?'#fbc350':'#d94b24')
      dot(x-1,y-1,1.5,'#f9df82')
    }
    rect(-46,-30,92,7,'#d9a667',ink)
    for(let i=-4;i<=4;i++) {
      const color=i%2===0?'#b84829':'#fff5cd'
      const x=i*11
      line([[(i-.5)*8,-87],[(i+.5)*8,-87],[x+5.5,-66],[x+5.5,-58],
        [x+3,-54],[x-3,-54],[x-5.5,-58],[x-5.5,-66]],ink,1.4,color)
    }
    line([[-49,-66],[49,-66]],ink,1.4)
    rect(-37,-90,74,4,'#9e582e',ink)
  })
  sketch(46,10.5,1,()=>{
    wash(3,1,44,7,'#5a623642')
    line([[-8,1],[-1,-20],[-5,-46],[-24,-79],[-3,-60],[14,-88],
      [4,-54],[32,-69],[6,-43],[9,-19],[6,-5],[17,0]],ink,2,'#9e7439')
    for(const [x,y] of [[-26,-68],[21,-74],[-2,-87]]) {
      wash(x,y,30,27,'#80904c',ink,.2)
      for(let j=-6;j<=6;j++) {
        const start=x+j*4,end=y+random(30,61)
        const tint=random()<.47?'#596c35':'#9fac53'
        line([[start,y],[start-3,y+18],[start+1,end]],tint,3.3)
        for(let v=y-6;v<end;v+=7) {
          line([[start-3,v],[start-6,v+6]],'#e0d47a99',2.8)
        }
      }
      wash(x-4,y-12,24,13,'#b6ba5a',null,.31)
    }
  })
  for(const [x,z,scale] of [[29,11.4,.64],[39,14.6,1],[50,10.8,.64]]) {
    sketch(x,z,scale,()=>{
      wash(0,0,49,6,'#63613842')
      for(const side of [-1,1]) {
        line([[side*31,-37],[side*31,0]],ink,5)
        line([[side*27,-16],[side*23,-1]],ink,4)
      }
      for(const y of [-36,-25])rect(-39,y,78,8,'#cc8d50',ink)
      line([[-35,-17],[35,-17],[40,-11],[-40,-11]],ink,1.8,'#e8b879')
    })
  }

  sketch(-30.3,14,1,()=>{
    const points=[[10,-15],[1,-32],[9,-57],[-2,-68],[-5,-85]]
    line(points,ink,2)
    for(const [x,y] of points.slice(0,4)){
      line([[x-7,y-5],[x+7,y+5],[x+7,y-5],[x-7,y+5]],ink,1.3,'#ba4125')
    }
    line([[-5,-85],[-43,-129],[-20,-156],[15,-142]],ink,2.8,'#be4625')
    line([[-20,-156],[-43,-129],[-14,-135]],ink,1.4,paper)
    line([[-14,-135],[-5,-85],[15,-142]],ink,1.4,paper)
  })
  sketch(48,5.7,1,()=>{
    c.rotate(-.41)
    const shape=[[-64,0],[-38,14],[-9,19],[25,17],[43,12],[64,0],[40,-14],[4,-19],[-37,-14]]
    wash(5,8,64,15,'#3e6657a6')
    line(shape,ink,3,'#c27b3f')
    line(shape.map(([x,y])=>[x*.84,y*.72]),ink,1.5,'#784d2b')
    for(let i=-1;i<=1;i++)rect(i*25-4,-13,8,26,'#e1b06b',ink)
    line([[-28,22],[37,-22]],ink,4)
    line([[21,-12],[45,-27]],'#f5e4b5',7)
  })
  // Engraved compass in the empty corner.
  c.save()
  c.translate(112,132)
  c.strokeStyle=ink
  c.lineWidth=1.3
  c.beginPath()
  c.arc(0,0,32,0,tau)
  c.stroke()
  for(let i=0;i<8;i++) {
    const length=i%2===0?48:26
    line([[-7,-6],[0,-length],[7,-6]],ink,1.3,paper)
    line([[0,-length],[0,-6],[7,-6]],ink,1.2,i===0?'#b54d2c':green)
    c.rotate(tau/8)
  }
  dot(0,0,9,ink)
  dot(0,0,5,paper)
  c.textAlign='center'
  c.font='24px Georgia,serif'
  c.fillStyle=ink
  c.fillText('N',0,-59)
  c.restore()
  // Stagger the three neighbouring stops so their names remain legible.
  const offsets=[[ -36,37],[0,31],[0,33],[0,35],[-10,26],[17,47],[11,141],[49,55],[17,110],[91,-11]]
  const centers=sites.map((site,i)=>{
    const [dx,dy]=offsets[i]||[0,30]
    const x=X(site.x)+dx,y=Y(site.z)+dy
    if(dy>60) {
      line([[x,Y(site.z)+5],[x,y-15]],paper,7)
      line([[x,Y(site.z)+5],[x,y-15]],ink,2)
      dot(x,Y(site.z)+5,4.5,ink)
    }
    c.textAlign='center'
    c.font='italic 32px Georgia,serif'
    const width=c.measureText(site.name).width
    wash(x,y,width*.55+12,24,paper,null,.054)
    c.strokeStyle=paper
    c.lineWidth=8
    c.strokeText(site.name,x,y+10)
    c.fillStyle='#36361e'
    c.fillText(site.name,x,y+10)
    const reach=[85,126,108,93,194,85,83,51,149,147]
    return {x,y,hitWidth:width/2+16,hitHeight:dy+(reach[i]||45)}
  })
  // A tiled, transparent grain avoids reading the full map back from the GPU.
  const grain=document.createElement('canvas')
  grain.width=grain.height=187
  const g=grain.getContext('2d')
  const image=g.createImageData(187,187)
  const rgba=image.data
  for(let i=0;i<rgba.length;i+=4) {
    const fleck=random(-9,9)
    rgba[i]=rgba[i+1]=rgba[i+2]=fleck>0?255:0
    rgba[i+3]=Math.abs(fleck)
  }
  g.putImageData(image,0,0)
  c.fillStyle=c.createPattern(grain,'repeat')
  c.fillRect(0,0,1200,1000)
  return {surface,centers}
}

export function drawMap(canvas,sites,player,guests=[],animals=[],target=null) {
  if(!charts.has(canvas))charts.set(canvas,paintGarden(sites))
  const {surface,centers}=charts.get(canvas)
  const c=canvas.getContext('2d')
  c.drawImage(surface,0,0)
  if(Number.isInteger(target)){
    const {x,y,hitWidth}=centers[target]
    c.save()
    c.beginPath()
    c.ellipse(x,y,hitWidth+9,34,-.04,0,tau)
    c.lineWidth=10;c.strokeStyle=paper;c.stroke()
    c.lineWidth=5;c.strokeStyle='#ac4327';c.stroke()
    c.restore()
  }
  for(const a of animals) {
    c.save()
    const px=X(a.x),py=Y(a.z)
    let my=py
    for(const center of centers)if(Math.abs(px-center.x)<center.hitWidth+9&&Math.abs(my-center.y)<43)my=center.y-46
    c.translate(px,my)
    c.fillStyle='#fff6db'
    c.strokeStyle='#906240'
    c.lineWidth=1.9
    c.beginPath();c.arc(0,0,15,0,tau);c.fill();c.stroke()
    c.fillStyle='#7e432d'
    for(const [x,y,r] of [[0,3.7,6],[-8,-2,2.6],[-3,-7,2.6],[3,-7,2.6],[8,-2,2.6]]){
      c.beginPath();c.arc(x,y,r,0,tau);c.fill()
    }
    c.restore()
  }
  for(const guest of guests) {
    c.fillStyle=paper
    c.beginPath()
    c.arc(X(guest.x),Y(guest.z),14,0,tau)
    c.fill()
    c.fillStyle='#3d736d'
    c.beginPath()
    c.arc(X(guest.x),Y(guest.z),10,0,tau)
    c.fill()
  }
  c.save()
  let py=Y(player.z)
  for(const center of centers)if(Math.abs(X(player.x)-center.x)<center.hitWidth+7&&Math.abs(py-center.y)<39)py=center.y-41
  c.translate(X(player.x),py)
  c.rotate(-player.yaw)
  c.beginPath()
  c.moveTo(0,-23)
  c.lineTo(15,14)
  c.lineTo(0,8)
  c.lineTo(-15,14)
  c.closePath()
  c.lineJoin='round'
  c.lineWidth=10
  c.strokeStyle='#fff9e4'
  c.shadowColor='#3e271b8a'
  c.shadowBlur=8
  c.stroke()
  c.shadowBlur=0
  c.fillStyle='#ae341e'
  c.fill()
  c.restore()
  return centers
}
