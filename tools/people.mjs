// Original campus uniforms and jointed anatomy. Coordinates in metres, facing +Z.
// Run with node tools/people.mjs to regenerate the shared skin library.
import * as T from 'three';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
await MeshoptSimplifier.ready;
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {writeFile} from 'node:fs/promises';

const V=T.Vector3, ink=0x1a1b23, white=0xe9e9e6;
function character(name,id){
  const scarf=name.startsWith('scarf')||name==='lecturer';
  const staff=['professor','lecturer','staff'].includes(name);
  const guard=name==='guard', tie=!scarf&&!staff&&!guard&&id!==1;
  const bag=['student','casual','scarf','scholar'].includes(name);
  const rolled=id%2===1&&!scarf;
  const skin=[0xbb7954,0x995837,0xcc926b,0xa56444,0xcd8965][id%5];
  const hair=staff?0x4b4441:0x20191a;
  const cloth=({guard:0x507766,professor:0x95b3cd,staff:0xc6ac8e,lecturer:0x804052,scarf:0x242737,scarfGrey:0x3c424e})[name]??0xedeff2;
  const wrap=({lecturer:0xc69185,scarfGrey:0x9493a1})[name]??0x191b26;
  const trouser=[0x252831,0x3d4149,0x181b25,0x4a4c53][id%4];
  const accent=[0x354d65,0x753b35,0x425347,0x353349][id%4];
  const bones=[],positions=[],colors=[],indices=[],weights=[],faces=[];
  function joint(key,x,y,z,parent){
    const b=new T.Bone(); b.name=key;b.position.set(x,y,z);
    if(parent!==undefined)bones[parent].add(b);
    return bones.push(b)-1;
  }
  const hips=joint('Hips',0,.93,0), spine=joint('Spine',0,.1,0,hips);
  const head=joint('Head',0,.48,0,spine);
  const eyes=joint('Eyes',0,.116,.094,head);
  const mouth=joint('Mouth',0,.057,.104,head);
  const dark=(color,k)=>new T.Color(color).multiplyScalar(k).getHex();
  // Loft oval cross sections, with continuous skin weights across flexing joints.
  function loft(b,color,x,rings,n=14,blend,shape){
    const base=positions.length/3;
    for(const [i,[y,w,d,z=0,offset=0]] of rings.entries()){
      const [other,mix]=blend?.(y)??[b,0];
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n;
        const p=new V(x+offset+w*Math.sin(a),y,z+d*Math.cos(a));
        const factor=shape?.(p,a,i)??1;
        positions.push(...p.toArray());
        // Bake soft occlusion under the jaw, at the cuffs and inside the
        // trouser legs. This costs no extra texture samples or draw calls.
        const inward=Math.max(0,-Math.sign(x)*Math.sin(a));
        const legShade=color===trouser?inward*.25:0;
        const collarShade=color===cloth?.21*Math.exp(-((p.y-1.455)**2)/.002):0;
        const seamShade=color===cloth&&blend?.17*inward:0;
        const neckShade=color===skin&&b===spine?.3:0;
        const shade=1-legShade-collarShade-seamShade-neckShade;
        colors.push(...new T.Color(color).multiplyScalar(factor*shade).toArray());
        indices.push(b,other,0,0);weights.push(1-mix,mix,0,0);
        const u=base+i*n+j,v=base+i*n+(j+1)%n;
        if(i)faces.push(u-n,v-n,u,u,v-n,v);
        if(j>0&&j<n-1){
          if(!i)faces.push(base,v,u);
          if(i===rings.length-1)faces.push(base+i*n,u,v);
        }
      }
    }
  }
  function oval(b,color,x,y,z,w,h,d,tilt=0,n=10){
    const rows=Array.from({length:8},(_,i)=>{
      const a=(i/7-.5)*3.12;
      return [y+h*Math.sin(a),w*Math.cos(a),d*Math.cos(a),z];
    });
    loft(b,color,x,rows,n,null,p=>{
      p.sub(new V(x,y,z)).applyAxisAngle(new V(0,0,1),tilt).add(new V(x,y,z));
    });
  }
  const shirt=(p,a,i)=>{
    const fold=Math.sin(9*a+i*.4)*.003+Math.cos(17*a-i)*.002;
    p.z+=fold;return .95+fold*12;
  };
  loft(hips,trouser,0,[[.853,.136,.084],[.92,.17,.117],[1.02,.15,.104]]);
  loft(spine,cloth,0,[[.987,.146,.105],[1.025,.173,.128],[1.05,.161,.117],[1.082,.168,.115],[1.14,.16,.106],[1.24,.176,.115],[1.32,.195,.125],[1.39,.208,.11],[1.434,.184,.09],[1.472,.078,.073]],28,null,shirt);
  loft(spine,skin,0,[[1.44,.059,.06],[1.52,.054,.055],[1.57,.064,.055]]);
  if(scarf){
    loft(hips,cloth,0,[[.693,.224,.161],[.76,.212,.155],[.96,.178,.138],[1.09,.163,.118]],24,null,shirt);
    loft(spine,wrap,0,[[1.27,.109,.116,.03],[1.34,.161,.134,.014],[1.425,.197,.123],[1.495,.107,.095],[1.56,.09,.089]],24,null,shirt);
  }else{
    loft(hips,ink,0,[[.976,.16,.116],[1.014,.16,.116]]);
    oval(hips,0x989599,0,.996,.116,.036,.018,.005);
    loft(spine,cloth,0,[[1.445,.09,.086],[1.492,.071,.072]]);
    for(const s of [-1,1])oval(spine,dark(cloth,.88),s*.044,1.437,.091,.025,.055,.01,s*.46);
    for(let i=0;i<6;i++)oval(spine,0x909297,0,1.06+i*.06,.125,.005,.005,.004);
    if(tie){
      const knot=joint('Tie',0,.4,.115,spine);
      loft(knot,ink,0,[[1.04,.003,.005,.144],[1.08,.039,.008,.142],[1.35,.018,.006,.135],[1.398,.014,.008,.117],[1.43,.026,.017,.115]]);
    }
    if(guard)oval(spine,0xe8bb57,-.09,1.343,.113,.022,.028,.006);
  }
  if(!scarf){
    // Breast pocket and seam, anchored to the same chest bone as the fabric.
    const seam=dark(cloth,.69);
    loft(spine,dark(cloth,.924),-.098,[[1.224,.005,.005,.102],[1.242,.046,.009,.101],[1.329,.046,.012,.106]]);
    loft(spine,seam,-.098,[[1.323,.047,.009,.114],[1.328,.047,.009,.114]]);
    if(staff)loft(spine,ink,-.087,[[1.312,.006,.005,.12],[1.363,.006,.005,.12]]);
  }
  if(bag){
    loft(spine,ink,0,[[.965,.12,.063,-.176],[.996,.174,.097,-.187],[1.314,.172,.108,-.183],[1.392,.14,.086,-.179],[1.426,.086,.053,-.17]]);
    loft(spine,accent,0,[[1,.125,.04,-.26],[1.04,.153,.056,-.26],[1.2,.142,.052,-.26],[1.235,.123,.028,-.26]]);
    oval(spine,0xb1ae9b,0,1.159,-.315,.031,.018,.004);
  }
  // Face profile, cheek planes, eyelids and hairline.
  loft(head,skin,0,[[1.519,.029,.037,.059],[1.535,.055,.066,.031],[1.57,.071,.087,.015],[1.616,.08,.096,.006],[1.633,.08,.092,.003],[1.653,.081,.101,.002],[1.704,.079,.093],[1.738,.055,.076],[1.752,.019,.045]],24,null,(p,a,i)=>{
    if(i===3)p.z+=.006*Math.sin(2*a)**2;
    return i===4?.79:1;
  });
  loft(head,dark(skin,.95),0,[[1.586,.014,.01,.104],[1.596,.016,.016,.109],[1.636,.007,.011,.093]]);
  for(const s of [-1,1]){
    oval(head,skin,s*.079,1.603,.001,.012,.025,.014);
    oval(head,dark(skin,.59),s*.012,1.591,.115,.005,.002,.003);
    oval(eyes,0xc0ada1,s*.032,1.626,.092,.017,.006,.005,s*.09);
    oval(eyes,0x291e1b,s*.032,1.626,.096,.006,.006,.003);
    oval(head,hair,s*.033,1.645,.097,.025,.004,.005,-s*.114);
    oval(eyes,0xffefe3,s*.032+.002,1.628,.099,.0016,.0016,.001);
    if(staff||name==='scholar'){
      oval(head,ink,s*.034,1.626,.104,.03,.019,.003);
      oval(head,0x45505a,s*.034,1.626,.107,.028,.017,.002);
      oval(head,ink,0,1.63,.105,.01,.002,.002);
      oval(head,ink,s*.067,1.63,.054,.003,.003,.054);
    }
  }
  if(scarf){
    loft(head,wrap,0,[[1.476,.083,.082,-.014],[1.55,.095,.1,-.009],[1.65,.096,.105,-.008],[1.705,.091,.114],[1.756,.059,.083],[1.771,.019,.036]],24,null,(p,a,i)=>{
      if(i<3&&Math.cos(a)>.15)p.z-=.055*Math.cos(a);
    });
  }else{
    loft(head,hair,0,[[1.563,.075,.066,-.032],[1.65,.086,.109],[1.699,.092,.114],[1.74,.081,.101],[1.763,.046,.079],[1.77,.012,.034]],28,null,(p,a,i)=>{
      if(i<2)p.y+=Math.max(0,Math.cos(a)*1.6)*(i?.021:.084);
      p.y+=Math.sin(a*7)*.004;p.x+=i*.002*(id%3-1);
      return .84+.16*Math.sin(11*a);
    });
    if(!guard)for(let j=-4;j<=4;j++)oval(head,hair,j*.017,1.719+.013*Math.cos(j),.07-j*j*.002,.018,.042+id%3*.008,.036,-.65+id%3*.52);
    else{
      oval(head,cloth,0,1.736,0,.098,.056,.116);
      oval(head,ink,0,1.702,.101,.088,.007,.068);
    }
    if(id%3!==0||staff){
      loft(head,hair,0,[[1.504,.032,.042,.051],[1.527,.064,.079,.024],[1.554,.071,.089,.014],[1.582,.075,.083,.007]],20,null,(p,a,i)=>{
        p.y+=i*.017*(1-Math.max(0,Math.cos(a)));return .86+.14*Math.cos(a*13);
      });
      for(const s of [-1,1])oval(head,hair,s*.014,1.577,.104,.018,.005,.005,-s*.21);
    }
  }
  oval(mouth,0x713c32,0,1.567,.104,.024,.004,.004);
  for(const s of [-1,1]){
    const leg=joint('Hip'+s,s*.093,0,0,hips),knee=joint('Knee'+s,0,-.43,0,leg),foot=joint('Foot'+s,0,-.41,0,knee);
    loft(leg,trouser,s*.093,[[.079,.074,.078],[.113,.077,.079],[.143,.069,.063],[.175,.075,.074],[.23,.068,.063],[.36,.076,.079,-.013],[.461,.07,.075],[.5,.077,.084],[.54,.072,.082],[.71,.087,.1],[.873,.09,.111],[.968,.073,.098]],16,y=>[knee,T.MathUtils.smoothstep(.5-y,-.08,.08)],shirt);
    const shoe=id%3?0x222329:0xb8b9bb;
    loft(foot,shoe,s*.093,[[.026,.067,.145,.06],[.067,.064,.141,.057],[.093,.061,.098,.023],[.137,.055,.066]],16);
    loft(foot,id%3===1?ink:white,s*.093,[[.003,.064,.142,.06],[.012,.068,.15,.058],[.034,.067,.147,.058]]);
    for(let i=0;i<4;i++)oval(foot,white,s*.093,.103-.007*i,.074+i*.015,.039,.003,.003);
    if(bag)loft(spine,ink,s*.139,[[1.06,.016,.021,-.141],[1.12,.019,.021,0,s*.048],[1.23,.023,.015,.091,s*.012],[1.407,.026,.015,.097],[1.462,.025,.077,0],[1.446,.026,.071,-.113]],10);
    const arm=joint('Arm'+s,s*.202,.365,0,spine),elbow=joint('Elbow'+s,0,-.308,0,arm);
    const hand=joint('Hand'+s,0,-.253,0,elbow);
    const x=s*.202,cuff=rolled?1.05:.84;
    loft(arm,cloth,x,[[cuff,.047,.05],[cuff+.038,.05,.056],[cuff+.046,.056,.059],[1.098,.059,.06],[1.15,.056,.061],[1.29,.066,.072],[1.385,.067,.074],[1.427,.048,.054],[1.44,.025,.026]],14,y=>[elbow,T.MathUtils.smoothstep(1.087-y,-.05,.05)],shirt);
    if(rolled)loft(elbow,skin,x,[[.819,.029,.033],[.91,.04,.042],[1.016,.048,.052],[1.09,.044,.047]]);
    if(s===-1)loft(elbow,ink,x,[[.836,.04,.044],[.86,.04,.045]]);
    oval(hand,skin,x,.795,0,.027,.057,.041);
    for(let f=0;f<4;f++)oval(hand,skin,x,.738+.004*Math.abs(f-2),.026-.017*f,.013,.044-.004*Math.abs(f-2),.009,-s*.12);
    oval(hand,skin,x-s*.014,.787,.038,.014,.035,.014,s*.35);
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['skinIndex',indices,4],['skinWeight',weights,4]]){
    geo.setAttribute(key,key==='skinIndex'?new T.Uint16BufferAttribute(data,size):new T.Float32BufferAttribute(data,size));
  }
  geo.setIndex(faces);geo.computeVertexNormals();
  // Bake the detail levels offline. All four use the same joints and
  // vertex weights. The browser only switches the index buffer.
  const source=geo.index.array;
  const lod=[8800,2650,950,360].map(limit=>MeshoptSimplifier.simplify(
    source,geo.attributes.position.array,3,Math.min(source.length,limit*3),.05,['Prune'])[0]);
  // Compact the union to keep skinning data and GPU uploads small.
  const used=[...new Set(lod.flatMap(indices=>Array.from(indices)))];
  const remap=new Uint16Array(geo.attributes.position.count);
  used.forEach((old,i)=>remap[old]=i);
  for(const attribute of Object.values(geo.attributes)){
    const n=attribute.itemSize, packed=new attribute.array.constructor(used.length*n);
    used.forEach((old,i)=>packed.set(attribute.array.subarray(old*n,old*n+n),i*n));
    attribute.array=packed;attribute.count=used.length;
  }
  const levels=lod.map(indices=>indices.map(i=>remap[i]));
  geo.setIndex(new T.BufferAttribute(levels[0],1));
  const body=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.81}));
  body.userData.lod=levels.slice(1).map(indices=>Buffer.from(indices.buffer,indices.byteOffset,indices.byteLength).toString('base64'));
  body.name=name;body.add(bones[0]);body.bind(new T.Skeleton(bones));
  return body;
}
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const scene=new T.Scene();
['student','casual','scholar','uniform','scarf','scarfGrey','professor','lecturer','staff','guard'].forEach((name,id)=>scene.add(character(name,id)));
const glb=await new GLTFExporter().parseAsync(scene,{binary:true});
await writeFile(new URL('../public/models/campus.glb',import.meta.url),new Uint8Array(glb));
