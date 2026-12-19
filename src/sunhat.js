// A braided straw summer hat. The origin is the centre of the brim at brow
// level. Local +Z looks forward and the grosgrain knot sits at the nape.
export function makeSunhat(T) {
  const root=new T.Group()
  root.name='Summer straw'
  const {sin,cos,PI,abs,max,min,pow}=Math
  const tau=PI*2
  const color=n=>new T.Color(n)
  const clip=x=>max(0,min(x,1))
  const ease=x=>clip(x)**2*(3-2*clip(x))

  // Eight rows of plait. A straw passes alternately over and under its
  // neighbour. Mipmaps turn the fine ridges into a soft tone at a distance.
  const size=192
  const data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const row=j/24, x=i/24, y=row%1-.5
    const phase=x+abs(y)*.86+.5*(Math.floor(row)%2)
    const ridge=pow(.5+.5*cos(tau*phase),.36)
    const reed=pow(.5+.5*cos(tau*row),.28)
    const lint=sin(tau*(x*3-row*8))*sin(tau*(row*3+x*5))
    const grain=clip(.32+.20*ridge+.36*reed+.038*lint+.065*cos(tau*(phase*5))+.07*sin(tau*(i+3*j)/size))
    const k=(j*size+i)*4
    data[k]=255*grain
    data[k+1]=255*grain*(.89+.11*ridge)
    data[k+2]=255*grain*(.67+.33*reed)
    data[k+3]=255
  }
  const weave=new T.DataTexture(data,size,size)
  weave.wrapS=weave.wrapT=T.RepeatWrapping
  weave.magFilter=T.LinearFilter
  weave.minFilter=T.LinearMipmapLinearFilter
  weave.generateMipmaps=true
  weave.anisotropy=4
  weave.needsUpdate=true
  const straw=new T.MeshStandardMaterial({map:weave,bumpMap:weave,bumpScale:.00067,
    roughness:.91,vertexColors:true,side:T.DoubleSide})
  const silk=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69})

  // All the woven pieces share one draw call and all the silk shares another.
  function fabric(material){
    const pos=[],uv=[],rgb=[],indices=[]
    function grid(cols,rows,sample){
      const start=pos.length/3
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const [x,y,z,c,u=0,v=0]=sample(i/cols,j/rows,j)
        const k=pos.length/3
        pos.push(x,y,z);uv.push(u,v);rgb.push(c.r,c.g,c.b)
        if(i<cols&&j<rows)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
      }
      return start
    }
    function finish(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setIndex(indices)
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,material)
      mesh.receiveShadow=true
      root.add(mesh)
      return g
    }
    return {grid,finish}
  }
  const braid=fabric(straw),ribbon=fabric(silk)
  const wheat=color(0xf4d398),rust=color(0xbf3b21)

  // A low crown, rounded softly where the top turns into the sides.
  const profile=[
    [0,.099],[.027,.100],[.055,.103],[.074,.104],[.081,.103],
    [.086,.101],[.089,.097],[.091,.092],[.092,.086],[.093,.071],
    [.0945,.050],[.096,.037],[.097,.016],[.098,.008],[.099,0]
  ]
  let arc=0
  for(let i=0;i<profile.length;i++){
    const a=profile[i],b=profile[i-1]
    if(i)arc+=Math.hypot(a[0]-b[0],a[1]-b[1])
    a.push(arc)
  }
  braid.grid(88,profile.length-1,(u,v,row)=>{
    const [r,h,d]=profile[row],a=u*tau
    const form=(.00076*sin(a*3+.2)+.00058*sin(5*a-.6))*r/.098
    const shade=(.58+.42*ease(h/.055))*(.97+.055*sin(a*2+2)*r/.098)
    return [(r+form)*sin(a),h+form*.8,(r*1.145+form)*cos(a),
      wheat.clone().multiplyScalar(shade),u*22,d/.029]
  })
  // A shallow dip over the eyes and a slightly upturned left side.
  function brim(a,t) {
    const wave=.013*sin(a*2-.93)+.006*cos(a*3+.42)-.009*sin(a+.8)
    const extra=.004*sin(a*3+.28)+.005*cos(a*2-.7)
    return [(.098+(.119+extra)*t)*sin(a),.001+.007*sin(t*PI)-.014*t*t+wave*t*t,
      (.112+(.106+extra)*t)*cos(a)]
  }
  braid.grid(104,17,(u,v)=>{
    const a=u*tau, [x,y,z]=brim(a,v)
    const shade=(.61+.39*ease(v*3.2))*(1-.095*ease((v-.92)*13))
    return [x,y,z,wheat.clone().multiplyScalar(shade),u*39,(v*.115+arc)/.029]
  })
  // Rolled binding catches a slender bright edge in the low sun.
  braid.grid(104,8,(u,v)=>{
    const a=u*tau,[x,y,z]=brim(a,1),r=.0026*cos(v*tau)
    return [x+r*sin(a),y+.0026*sin(v*tau),z+r*cos(a),color(0xeac480),u*42,v*.5]
  })
  braid.finish()

  ribbon.grid(84,9,(u,v)=>{
    const a=u*tau
    const r=.1016-.0019*v+.0006*cos(v*tau)
    const y=.006+.028*v+.0016*cos(a*2+.5)
    const shade=(.73+.26*v)*(v===0||v===1?1.26:1)
    return [r*sin(a),y,1.143*r*cos(a),rust.clone().multiplyScalar(shade)]
  })
  // Fold the two loops back into a gathered centre. The edges and the
  // pinched folds are part of the surface, so the bow also reads in profile.
  for(const side of [-1,1]){
    ribbon.grid(6,22,(u,v)=>{
      const a=v*PI,w=2*u-1, f=sin(a)
      const x=side*(.006+(.055+.004*side)*f)
      const y=.022+(.007+.005*side)*f+w*(.007+.011*f)
      const z=-.126+.012*f+.009*cos(a)+.003*sin(w*4+a)*f
      return [x,y,z,rust.clone().multiplyScalar((.61+.42*v+.19*f)*(1-.15*cos(w*6)))]
    })
  }
  ribbon.grid(18,6,(u,v)=>{
    const a=u*tau, r=.011+.0021*cos(v*tau)
    return [(v-.5)*.024,.022+r*sin(a),-.127+r*cos(a),color(0xb5311c)]
  })

  const tails=[]
  for(const side of [-1,1]){
    const start=ribbon.grid(4,32,(u,v)=>{
      const edge=u===0||u===1
      return [0,0,0,rust.clone().multiplyScalar((edge?1.14:.92)*(.80+.19*sin(2+8*v+side)))]
    })
    tails.push({start,side})
  }
  const cloth=ribbon.finish()
  const xyz=cloth.attributes.position
  xyz.setUsage(T.DynamicDrawUsage)
  let time=0,speed=0
  function update(dt,walking=0) {
    time+=dt
    speed+=(clip(Number(walking))-speed)*(1-Math.exp(-dt*4))
    for(const {start,side} of tails){
      for(let j=0;j<=32;j++){
        const t=min(1,j/13), f=max(0,(j-13)/19)
        const a=PI-side*t*(.179+.041*side)
        const [bx,by,bz]=brim(a,.125+.875*t)
        const base=by+.005+.016*(1-t)*(1-t)
        const wind=sin(time*1.95+side*.54-f*2.5)
        const flutter=sin(time*(3.4+speed*2.6)+side-f*5)
        const length=.163+side*.022
        const sway=f*f*(.018*wind+.008*flutter+.023*speed*sin(time*3.1-3*f))
        const lift=f*(.019+.059*speed+.013*wind)
        const x=bx+side*.024*f+sway
        const y=base-f*(length-speed*.02)+.007*flutter*f*f
        const z=bz-.006*t**4-lift-.023*sin(PI*f)
        const twist=.28*side*t+.54*flutter*f
        for(let i=0;i<=4;i++){
          const w=(i-2)*.5
          const width=w*(.008+.004*t)
          const notch=j===32?.013*(1-abs(w)):0
          xyz.setXYZ(start+j*5+i,
            x+width*cos(twist),
            y+width*.27*side*t+notch+.0015*w*w,
            z+width*sin(twist))
        }
      }
    }
    xyz.needsUpdate=true
    cloth.computeVertexNormals()
  }
  update(0)
  cloth.computeBoundingSphere()
  cloth.boundingSphere.radius+=.10
  return {root,update}
}
