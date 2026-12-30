import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const V=T.Vector3, rubber=0x17191d, trim=0x292e34, chrome=0xb8bfc7, lamp=0xffefcc;
const paint=[0xb71d29,0x243848,0xdcdedb,0x393b42,0x868d95,0x196079,0x212328];
type Piece={geo:T.BufferGeometry,mat:T.Material};
type Model={body:Piece,glass:Piece,wheel:Piece,axles:number[],radius:number,track:number};

function model(bike:boolean,id:number):Model{
  const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.29});
  const glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.48,
    depthWrite:false,side:T.DoubleSide,roughness:.17,metalness:.32});
  const color=paint[id%paint.length];
  let parts:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry,c:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    if(rx)g.rotateX(rx);
    if(ry)g.rotateY(ry);
    if(rz)g.rotateZ(rz);
    g.translate(x,y,z);
    const geo=g.index?g.toNonIndexed():g;
    geo.deleteAttribute('uv');
    const n=geo.attributes.position.count,colors=new Float32Array(n*3),rgb=new T.Color(c);
    for(let i=0;i<n;i++)rgb.toArray(colors,i*3);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(geo);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.012,rx=0,ry=0,rz=0){
    add(r>=.036?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  }
  function bar(c:number,a:number[],b:number[],r:number){
    const p=new V(...a),q=new V(...b),mid=p.clone().lerp(q,.5);
    const g=new T.CylinderGeometry(r,r,p.distanceTo(q),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),q.sub(p).normalize()));
    add(g,c,mid.x,mid.y,mid.z);
  }
  function finish(mat=shell){
    const geo=mergeGeometries(parts);
    parts.forEach(g=>g.dispose());parts=[];
    return {geo,mat};
  }
  const radius=bike?.223:.314,track=bike?0:.745;
  const axles=bike?[-.58,.63]:[-1.21,1.22];
  const thickness=bike?.116:.193;
  add(new T.TorusGeometry(radius-thickness*.33,thickness*.33,6,16),rubber,0,0,0,0,Math.PI/2);
  bar(trim,[-thickness*.39,0,0],[thickness*.39,0,0],radius*.705);
  for(const s of [-1,1]){
    add(new T.TorusGeometry(radius*.66,.012,4,12),chrome,s*thickness*.4,0,0,0,Math.PI/2);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,x=s*thickness*.41;
      bar(chrome,[x,0,0],[x,Math.cos(a)*radius*.65,Math.sin(a)*radius*.65],bike?.012:.021);
    }
  }
  bar(chrome,[-thickness/2,0,0],[thickness/2,0,0],.052);
  const wheel=finish();
  const motorcycle=bike&&(id===2||id===4||id===6);
  if(motorcycle){
    // Raised fuel tank, tubular forks, exposed engine and rear suspension.
    box(trim,0,.733,-.397,.358,.132,.92,.063,.13);
    box(color,0,.683,-.56,.364,.146,.655,.071,.164);
    box(color,0,.781,.199,.402,.337,.525,.157,-.18);
    box(chrome,0,.375,.024,.298,.279,.413,.08);
    box(rubber,0,.46,-.287,.243,.25,.24,.041);
    for(let i=0;i<6;i++)box(trim,0,.463+i*.028,.12,.354,.016,.236,0);
    bar(trim,[-.339,1.04,.37],[.339,1.04,.37],.023);
    for(const s of [-1,1]){
      bar(chrome,[s*.089,.22,.64],[s*.089,1.052,.38],.022);
      bar(trim,[s*.131,.31,.03],[s*.084,.219,-.59],.033);
      bar(chrome,[s*.141,.254,-.568],[s*.141,.674,-.392],.025);
      bar(trim,[s*.238,1.04,.37],[s*.318,1.236,.42],.01);
      box(trim,s*.325,1.243,.42,.125,.085,.045,.021);
      box(0xff981b,s*.156,.837,.501,.072,.051,.088,.023);
    }
    bar(chrome,[0,.887,.388],[0,.887,.557],.132);
    bar(lamp,[0,.887,.557],[0,.887,.566],.113);
    bar(chrome,[.18,.256,-.04],[.18,.41,-.842],.056);
    box(color,0,.455,.678,.162,.061,.44,.03);
    box(0xb11111,0,.717,-.896,.204,.074,.083,.03);
    box(0xeeeeee,0,.58,-.875,.216,.115,.015,0);
  }else if(bike){
    // Step-through chassis, tapered fairing, pillion seat and grab rail.
    box(trim,0,.286,.128,.41,.096,.81,.04);
    box(color,0,.54,-.382,.455,.405,.953,.148,-.105);
    box(trim,0,.738,-.37,.45,.134,.936,.066,.106);
    box(color,0,.66,.49,.42,.816,.228,.104,-.225);
    box(color,0,.992,.43,.464,.21,.211,.087);
    box(lamp,0,1.004,.534,.261,.12,.038,.034,-.25);
    box(trim,0,.675,.619,.199,.22,.035,.016,-.225);
    box(color,0,.458,.664,.196,.091,.43,.045);
    box(0xb71b1a,0,.69,-.855,.324,.091,.062,.028);
    box(rubber,0,.443,-.841,.186,.409,.039,.01,.27);
    box(0xeeeeea,0,.485,-.86,.201,.118,.018,.006,.27);
    box(trim,.197,.289,-.56,.128,.145,.625,.062,.21);
    box(chrome,.258,.29,-.58,.023,.076,.45,.01,.21);
    bar(trim,[-.36,1.048,.367],[.36,1.048,.367],.026);
    for(const s of [-1,1]){
      bar(chrome,[s*.09,.213,.63],[s*.09,.656,.512],.025);
      bar(chrome,[s*.19,1.05,.407],[s*.31,1.258,.436],.01);
      box(trim,s*.321,1.263,.445,.133,.093,.047,.023,0,s*.24);
      box(chrome,s*.321,1.263,.421,.111,.073,.01,.005,0,s*.24);
      box(0xff941c,s*.163,.849,.56,.049,.128,.039,.019,-.2);
      bar(chrome,[s*.155,.72,-.68],[s*.181,.823,-.883],.015);
      box(trim,s*.225,.568,-.383,.02,.072,.58,.01,.195);
      box(chrome,s*.235,.59,-.43,.01,.024,.32,0,.195);
    }
    bar(chrome,[-.18,.823,-.883],[.18,.823,-.883],.016);
  }else{
    const suv=id%3===0, roof=suv?1.626:1.482, back=id%3===1?-1.04:-1.42;
    box(trim,0,.35,0,1.47,.25,3.84,.091);
    box(color,0,.737,0,1.726,.438,3.94,.172);
    box(color,0,.417,0,1.71,.316,1.71,.062);
    for(const s of [-1,1]){
      box(color,0,.443,s*1.79,1.706,.35,.43,.114);
      box(trim,0,.351,s*1.985,1.44,.144,.046,.02);
      box(0xe4e6de,0,.505,s*2.007,.452,.113,.017,0);
      for(let j=-3;j<=3;j++)box(inkColor,s*j*.05,.505,s*2.018,.022,.059,.004,0);
      for(const z of axles){
        add(new T.TorusGeometry(.355,.029,6,20,Math.PI),suv?trim:color,s*.842,.314,z,0,Math.PI/2);
        box(trim,s*.828,.541,z,.064,.194,.513,.04);
      }
      box(lamp,s*.585,.755,1.94,.409,.126,.067,.03,0,s*.17,s*.12);
      box(0xae1520,s*.642,.792,-1.919,.364,.167,.098,.041,0,-s*.22);
      box(0xfda444,s*.742,.784,-1.92,.116,.049,.094,.02);
      box(color,s*.939,.973,.698,.183,.113,.19,.052);
      box(chrome,s*.939,.974,.602,.14,.077,.013,.006);
      for(const z of [-.876,.18]){
        box(chrome,s*.864,.823,z,.029,.034,.181,.014);
        box(trim,s*.863,.67,z-.164,.004,.46,.008,0);
      }
      box(trim,s*.86,.343,0,.038,.08,1.67,.017);
      bar(color,[s*.79,.896,1.138],[s*.665,roof,.385],.056);
      bar(color,[s*.803,.896,-1.681],[s*.66,roof,back],.105);
      bar(trim,[s*.807,.894,-.33],[s*.675,roof,-.35],.046);
      for(const z of [-.97,.024]){
        box(trim,s*.392,.937,z,.493,.52,.15,.07,-.16);
        box(trim,s*.392,1.25,z-.05,.262,.236,.133,.056);
      }
    }
    box(trim,0,.862,.927,1.51,.182,.438,.065);
    box(color,0,roof,(back+.39)/2,1.416,.102,.53-back,.05);
    box(trim,0,.734,1.98,.752,.219,.037,.018);
    for(let i=0;i<4;i++)box(chrome,0,.66+.045*i,2.002,.707,.012,.009,0);
    add(new T.TorusGeometry(.154,.018,6,20),inkColor,.384,.998,.642,-.58);
    if(suv)for(const s of [-1,1])box(trim,s*.57,roof+.061,-.479,.055,.052,1.587,.02);
  }
  const body=finish();
  if(!bike){
    const roof=id%3===0?1.626:1.482,back=id%3===1?-1.04:-1.42;
    // Glass follows the pillar corners so the driver remains visible.
    const rings=[[[.8,.905,1.14],[-.8,.905,1.14],[-.8,.905,-1.68],[.8,.905,-1.68]],
      [[.66,roof,.385],[-.66,roof,.385],[-.66,roof,back],[.66,roof,back]]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4,g=new T.BufferGeometry();
      const coords=[rings[0][i],rings[0][j],rings[1][i],rings[1][i],rings[0][j],rings[1][j]];
      g.setAttribute('position',new T.Float32BufferAttribute(coords.flat(),3));g.computeVertexNormals();
      add(g,0x354955,0,0,0);
    }
  }else box(0x597789,0,1.083,.396,.178,.023,.099,.01);
  return {body,glass:finish(glass),wheel,axles,radius,track};
}
const inkColor=0x131821;

// Distant vehicles use a single opaque silhouette. The wheels are baked
// into the parked pose, so no moving parts or transparent passes are needed.
function silhouette(two:boolean,id:number){
  const parts:T.BufferGeometry[]=[];
  const color=paint[id],radius=two?.223:.314;
  function add(g:T.BufferGeometry,x:number,y:number,z:number,c:number){
    const geom=g.toNonIndexed().translate(x,y,z);
    const colors=new Float32Array(geom.attributes.position.count*3),rgb=new T.Color(c);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geom.setAttribute("color",new T.BufferAttribute(colors,3));parts.push(geom);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0){
    add(new T.BoxGeometry(w,h,d).rotateX(rx),x,y,z,c);
  }
  const wheels=two?[0]:[-.75,.75];
  for(const x of wheels)for(const z of two?[-.58,.63]:[-1.21,1.22]){
    const width=two?.115:.198;
    add(new T.CylinderGeometry(radius,radius,width,9).rotateZ(Math.PI/2),x,radius,z,rubber);
    add(new T.CylinderGeometry(radius*.58,radius*.58,width+.008,7).rotateZ(Math.PI/2),x,radius,z,chrome);
  }
  if(two){
    const sport=id===2||id===4||id===6;
    box(trim,0,.293,0,.39,.11,.99);
    box(color,0,.54,-.37,.42,.394,.94,-.1);
    box(rubber,0,.742,-.37,.43,.126,.94,.1);
    box(color,0,.642,.50,sport?.12:.37,.77,.17,-.23);
    if(sport)box(color,0,.72,.19,.389,.36,.49);
    box(trim,0,1.035,.411,.69,.051,.091);
    box(lamp,0,.969,.49,.241,.126,.12);
    box(0xd31c22,0,.67,-.853,.31,.082,.056);
    box(whitePlate,0,.51,-.853,.197,.098,.036);
    for(const s of [-1,1]){
      box(trim,s*.29,1.15,.42,.016,.19,.02);
      box(trim,s*.29,1.25,.42,.128,.085,.041);
    }
  }else{
    const roof=id%3===0?1.626:1.482;
    box(color,0,.725,0,1.721,.426,3.91);
    box(color,0,.411,0,1.68,.277,1.71);
    for(const side of [-1,1]){
      box(color,0,.447,1.741*side,1.66,.307,.408);
      box(lamp,.54*side,.761,1.966,.459,.126,.04);
      box(0xa61a26,.59*side,.782,-1.966,.389,.121,.038);
      box(trim,.753*side,1.184,-.3,.12,.55,.082);
    }
    const cab=new T.BoxGeometry(1.595,roof-.9,2.81);
    const pos=cab.attributes.position;
    for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){
      pos.setX(i,pos.getX(i)*.845);
      pos.setZ(i,pos.getZ(i)>0?.695:id%3===1?-.75:-1.124);
    }
    add(cab,0,(roof+.9)/2,-.297,0x263543);
    box(color,0,roof,id%3===1?-.33:-.51,1.406,.09,id%3===1?1.5:1.86);
    box(trim,0,.687,1.97,.692,.195,.039);
  }
  return mergeGeometries(parts);
}
const whitePlate=0xe8e7db;

export function fleet(parent:T.Group){
  const models=new Map<number,Model>();
  const proxies=new Map<number,T.BufferGeometry>();
  const proxyMat=new T.MeshLambertMaterial({vertexColors:true});
  const batches=new Map<number,{two:boolean,id:number,matrices:T.Matrix4[],positions:T.Vector3[],near:boolean[]}>();
  const instances:T.InstancedMesh[]=[];
  const refresh:((camera:T.Vector3,detail:number,radius:number)=>void)[]=[];
  function getModel(two:boolean,id:number){
    const key=id+(two?10:0);
    if(!models.has(key))models.set(key,model(two,id));
    return models.get(key)!;
  }
  function proxy(two:boolean,id:number){
    const key=id+(two?10:0);
    if(!proxies.has(key))proxies.set(key,silhouette(two,id));
    return proxies.get(key)!;
  }
  function park(two:boolean,index:number,p:T.Vector3,yaw:number){
    const id=index%paint.length,key=id+(two?10:0);
    if(!batches.has(key))batches.set(key,{two,id,matrices:[],positions:[],near:[]});
    const batch=batches.get(key)!;
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,yaw,two?.081:0));
    batch.matrices.push(m.setPosition(p));batch.positions.push(p);batch.near.push(false);
  }
  function build(bike:boolean,id:number){
    const m=getModel(bike,id);
    const root=new T.Group(),full=new T.Group(),far=new T.Mesh(proxy(bike,id),proxyMat);
    root.add(full,far);parent.add(root);
    const wheels:T.Mesh[]=[];
    function mount(piece:Piece,x=0,y=0,z=0){
      const mesh=new T.Mesh(piece.geo,piece.mat);
      mesh.position.set(x,y,z);mesh.receiveShadow=true;full.add(mesh);
      return mesh;
    }
    const body=mount(m.body),glass=mount(m.glass);
    for(const z of m.axles)for(const side of bike?[0]:[-1,1])
      wheels.push(mount(m.wheel,side*m.track,m.radius,z));
    return {root,detail(distance:number){
      full.visible=distance<(full.visible?24:21);
      far.visible=!full.visible;
    },advance(travel:number,steer:number,speed=0,acceleration=0){
      // Bounded suspension and weight transfer. Wheels stay on the road.
      const turn=steer*speed*speed;
      const lean=T.MathUtils.clamp(-turn*(bike?.052:.009),-.17,.17);
      if(bike)root.rotation.z=lean;
      else{
        body.rotation.z=glass.rotation.z=lean;
        body.rotation.x=glass.rotation.x=-acceleration*.003;
        body.position.y=glass.position.y=-.003*Math.abs(acceleration);
      }
      for(const wheel of wheels){
        wheel.rotation.order="YXZ";
        wheel.rotation.x+=travel/m.radius;
        if(wheel.position.z>0)wheel.rotation.y=steer;
      }

    }};
  }
  function instance(geo:T.BufferGeometry,material:T.Material,count:number){
    const mesh=new T.InstancedMesh(geo,material,count);
    mesh.receiveShadow=true;mesh.count=0;
    instances.push(mesh);parent.add(mesh);
    return mesh;
  }
  function batch(){
    for(const {two,id,positions,matrices,near} of batches.values()){
      const n=matrices.length;
      const far=instance(proxy(two,id),proxyMat,n);
      const m=getModel(two,id);
      const body=instance(m.body.geo,m.body.mat,n),glass=instance(m.glass.geo,m.glass.mat,n);
      const wheels=instance(m.wheel.geo,m.wheel.mat,n*(two?2:4));
      const axles=m.axles.flatMap(z=>(two?[0]:[-m.track,m.track]).map(x=>new T.Matrix4().makeTranslation(x,m.radius,z)));
      const temp=new T.Matrix4();
      const all=[body,glass,wheels,far];
      refresh.push((camera,detail,radius)=>{
        for(const mesh of all)mesh.count=0;
        for(let i=0;i<n;i++){
          const d=positions[i].distanceToSquared(camera);
          if(d>radius*radius)continue;
          near[i]=d<((near[i]?13:11)*detail)**2;
          const matrix=matrices[i];
          if(near[i]){
            body.setMatrixAt(body.count++,matrix);glass.setMatrixAt(glass.count++,matrix);
            for(const axle of axles)wheels.setMatrixAt(wheels.count++,temp.multiplyMatrices(matrix,axle));
          }else far.setMatrixAt(far.count++,matrix);
        }
        for(const mesh of all){
          mesh.visible=mesh.count>0;
          if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
        }
      });
    }
  }
  const last=new T.Vector3(Infinity,0,0);
  let prior=-1;
  return {build,park,batch,update(camera:T.Vector3,detail:number,radius:number){
    if(prior===detail&&last.distanceToSquared(camera)<.64)return;
    last.copy(camera);prior=detail;
    for(const update of refresh)update(camera,detail,radius);
  },dispose(){
    instances.forEach(mesh=>mesh.dispose());
    proxyMat.dispose();proxies.forEach(g=>g.dispose());
    for(const {body,glass,wheel} of models.values()){
      body.geo.dispose();wheel.geo.dispose();glass.geo.dispose();body.mat.dispose();glass.mat.dispose();
    }
  }};
}
