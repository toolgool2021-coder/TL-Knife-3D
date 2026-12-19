import * as T from "./vendor/three.js";
import {group,mesh,mat,plate} from "./models.js";
import {RELOAD} from "./deagle.js";

const smooth=T.MathUtils.smoothstep;
const envelope=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
const X=new T.Vector3(1,0,0), Z=new T.Vector3(0,0,1);
const rightGrip=new T.Quaternion().setFromAxisAngle(Z,-Math.PI/2);
const cradle=new T.Quaternion().setFromAxisAngle(X,Math.PI/2);
const metal=mat("#333e55",.27,.72), black=mat("#151926",.53,.49),
  rubber=mat("#20202a",.84), gold=mat("#f9c05d",.25,.78), edge=mat("#939caf",.27,.87);
const emitter=new T.MeshBasicMaterial({color:0x9bffea,toneMapped:false});
function box(parent,material,x,y,z,w,h,d,rot=0){
  const m=mesh(parent,new T.BoxGeometry(w,h,d),material);
  m.position.set(x,y,z);
  m.rotation.z=rot;
  return m;
}
function tube(parent,material,x,y,z,r,length,axis="x"){
  const m=mesh(parent,new T.CylinderGeometry(r,r,length,16),material);
  m.position.set(x,y,z);
  if(axis==="x")m.rotation.z=Math.PI/2;
  if(axis==="z")m.rotation.x=Math.PI/2;
  return m;
}
function build(scene,d){
  const prop=group(scene),mag=group(prop),bolt=group(prop);
  const t=d.type, paint=mat(d.color,.28,.54), stripe=mat(d.color,.36,.32);
  stripe.emissive.set(d.color).multiplyScalar(.26);
  const compact=t==="pulse"||t==="vortex", scoped=t==="lynx"||t==="ion", heavy=t==="atlas";
  const front=compact?.932:scoped?1.477:heavy?1.255:1.168;
  const tip=front+(scoped?.76:compact?.19:t==="ak"?.56:.425);
  const hand=compact?.71:scoped?.974:.851;
  // Body, fluted grip and shoulder pad. Local +X follows the long axis.
  plate(prop,[[-.11,.18],[-.143,-.185],[.026,-.193],[.085,.131],[.15,.169],[.11,.235]],.121,rubber);
  plate(prop,[[-.23,.202],[-.21,.371],[.39,.371],[.612,.318],[.564,.162],[.125,.119],[-.083,.155]],.174,black);
  plate(prop,[[-.207,.254],[-.149,.401],[.495,.401],[.592,.316],[.572,.262]],.19,paint);
  plate(prop,[[-.215,.218],[-.486,.15],[-.546,.016],[-.61,.024],[-.623,.334],[-.2,.329]],.155,compact?black:metal);
  box(prop,rubber,-.623,.169,0,.065,.37,.191,.03);
  box(prop,paint,-.405,.339,0,.34,.056,.181);
  box(prop,black,.145,.071,0,.141,.025,.064);
  box(prop,black,.224,.111,0,.024,.095,.064);
  box(prop,gold,.126,.122,0,.026,.076,.024,-.22);
  box(bolt,metal,.133,.326,0,.33,.102,.205);
  box(bolt,gold,.093,.326,-.12,.094,.023,.05);
  for(const side of [-1,1]){
    tube(prop,edge,-.099,.301,side*.104,.022,.017,"z");
    tube(prop,metal,.254,.198,side*.097,.022,.016,"z");
    for(let i=0;i<4;i++)box(prop,i===3?gold:metal,.37+i*.041,.324,side*.106,.021,.11,.009,-.32);
    box(prop,stripe,.207,.225,side*.099,.424,.012,.009);
  }
  const span=front-.54, mid=(front+.54)/2;
  box(prop,black,mid,.277,0,span,.199,.161);
  plate(prop,[[.565,.191],[front-.034,.191],[front,.246],[front-.024,.317],[.569,.32]],.18,t==="pulse"?black:paint);
  tube(prop,metal,(front+tip)/2,.302,0,t==="nova"?.077:.047,tip-front+.07);
  tube(prop,black,tip-.068,.302,0,.072,.192);
  tube(prop,paint,tip-.163,.302,0,.068,.038);
  tube(prop,gold,tip+.018,.302,0,.073,.012);
  for(let i=0;i<6;i++) box(prop,black,.604+(span-.1)*i/5,.276,0,.026,.063,.201,-.19);
  if(t==="ak"){
    tube(prop,metal,.162,.4,0,.087,.68);
    tube(prop,black,.94,.405,0,.048,.736);
    tube(prop,paint,.858,.405,0,.068,.524);
    box(prop,metal,1.32,.357,0,.075,.226,.107,-.41);
    box(prop,black,tip-.242,.386,0,.043,.228,.043);
    box(prop,emitter,tip-.266,.481,0,.007,.032,.022);
    plate(mag,[[.294,.17],[.56,.17],[.578,-.077],[.677,-.326],[.466,-.403],[.341,-.135]],.141,metal);
    for(let i=0;i<4;i++){
      const x=.347+i*.048;
      box(mag,black,x,.008,0,.022,.244,.159,.14);
      box(mag,i===3?paint:black,x+.066,-.22,0,.022,.23,.16,.41);
    }
    box(mag,paint,.555,-.327,0,.237,.057,.163,.35);
  }else{
    box(prop,metal,mid,.378,0,span,.048,.14);
    if(t==="vortex"){
      plate(prop,[[-.336,.311],[-.381,.035],[-.164,-.106],[.073,-.107],[.329,.154],[.415,.294]],.152,paint,[[.002,.022,.087]]);
      box(mag,paint,.236,.439,0,1.01,.072,.119);
      box(mag,black,.016,.453,0,.33,.057,.125);
    }else if(t==="pulse"){
      tube(mag,metal,.523,.121,0,.085,.55);
      for(let i=0;i<6;i++)tube(mag,paint,.296+i*.08,.121,0,.089,.026);
    }else if(heavy){
      box(mag,metal,.384,-.011,0,.377,.337,.39);
      box(mag,paint,.384,-.115,0,.401,.063,.399);
      for(let i=0;i<7;i++)tube(prop,gold,.26+i*.047,.242,-.148,.023,.187,"z");
      box(prop,metal,.314,.478,0,.49,.06,.099);
      for(const x of [.086,.52])box(prop,black,x,.435,0,.05,.116,.11);
    }else{
      const h=t==="lynx"?.194:t==="nova"?.255:.409;
      box(mag,metal,.404,.17-h/2,0,.211,h,.144,.074);
      box(mag,paint,.408,.18-h,0,.23,.052,.157,.074);
      for(let i=0;i<4;i++)box(mag,black,.343+.047*i,.165-h/2,0,.022,h*.68,.156,.074);
    }
    if(t==="nova"){
      tube(prop,black,1.13,.194,0,.068,.762);
      box(bolt,paint,.88,.19,0,.373,.122,.213);
    }
    if(t==="m4")tube(prop,rubber,tip-.052,.302,0,.082,.36);
    const railY=t==="vortex"?.506:heavy?.533:.424;
    box(prop,black,.208,railY,0,.773,.056,.127);
    for(let i=0;i<13;i++)box(prop,metal,-.144+i*.059,railY+.04,0,.028,.031,.121);
    if(scoped){
      const r=t==="lynx"?.111:.079;
      for(const x of [.031,.366])box(prop,black,x,.517,0,.063,.141,.091);
      tube(prop,metal,.164,.602,0,r*.74,.73);
      for(const x of [-.163,.495]){
        tube(prop,black,x,.602,0,r,.231);
        tube(prop,paint,x,.602,0,r+.005,.047);
      }
      tube(prop,paint,-.282,.602,0,r*.86,.012);
      tube(prop,mat("#092e42",.13,.65),-.291,.602,0,r*.78,.012);
      tube(prop,emitter,-.302,.637,-.022,r*.087,.01);
      tube(prop,metal,.17,.691,0,.066,.081,"y");
      tube(prop,gold,.17,.729,0,.067,.009,"y");
    }else{
      box(prop,black,.079,railY+.054,0,.205,.072,.18);
      for(const s of [-1,1])box(prop,metal,.079,railY+.127,s*.079,.093,.157,.023);
      box(prop,metal,.079,railY+.203,0,.1,.019,.174);
      box(prop,emitter,.077,railY+.127,0,.015,.014,.014);
    }
  }
  const flash=group(prop,tip+.042,.302,0);
  const glow=new T.MeshBasicMaterial({color:0xffd676,toneMapped:false});
  for(let i=0;i<6;i++){
    const m=mesh(flash,new T.OctahedronGeometry(),glow);
    m.scale.set(.21,.042,.048);
    m.rotation.set(i*1.25,0,i?.67:0);
  }
  return {prop,mag,bolt,flash,tip,hand};
}

export class Longarm{
  constructor(scene,data){
    Object.assign(this,build(scene,data));
    this.data=data;
    this.prop.scale.setScalar(.86);
    this.reset();
  }
  reset(){
    this.t=0;
    this.action="";
    this.reverse=1;
  }
  ready(){
    if(["Trick","Inspect"].includes(this.action)){
      this.action="Recover";
      this.fromPos=this.prop.position.clone();
      this.fromRot=this.prop.quaternion.clone();
      this.t=0;
    }
    return this.action!=="Recover";
  }
  play(action){
    if(this.action && !["Fire","Reload"].includes(action))return false;
    this.t=0;
    this.action=action;
    if(action==="Trick") this.reverse*=-1;
    return true;
  }
  update(dt,right,left,{x,y,z,bank,pitch,display,clock}){
    const t=this.t+=dt, d=this.data;
    const trick=this.action==="Trick",inspect=this.action==="Inspect",fire=this.action==="Fire",reload=this.action==="Reload";
    const turn=trick?envelope(t,0,.62,1.96,2.78):0;
    const spin=trick?smooth(t,.51,2.04):0;
    const show=display?1:inspect?envelope(t,0,.74,2.56,3.46):0;
    const tilt=reload?envelope(t,0,.23,.97,RELOAD):0;
    const mag=reload?envelope(t,.17,.59,.62,.98):0;
    const snap=fire?Math.sin(Math.min(1,t/.21)*Math.PI)*Math.exp(-13*t)*2.45:0;
    const roll=show*(display?.12*Math.sin(clock*1.7):.54*Math.sin(2.56*t))+.29*tilt+.74*this.reverse*Math.sin(spin*2*Math.PI);
    const q=this.prop.quaternion, pos=this.prop.position;
    const scale=this.prop.scale.x;
    q.setFromEuler(new T.Euler(pitch*.33,1.775+show*.62+turn*.61+tilt*.25,0,"YXZ"));
    q.multiply(new T.Quaternion().setFromAxisAngle(X,bank-.088+roll));
    q.multiply(new T.Quaternion().setFromAxisAngle(Z,.027+.112*snap+.227*tilt+show*.095+.12*turn));
    pos.set(x+.382+show*.17+.12*turn+.089*tilt,y-.513+show*.121+turn*.235+tilt*.149+.023*snap,z-.222-show*.142-turn*.41+.091*snap);
    if(display) pos.set(display*.349,y-.27,z-.225);
    if(this.action==="Recover"){
      const ease=1-smooth(t,0,.16);
      q.slerp(this.fromRot,ease);
      pos.lerp(this.fromPos,ease);
      if(!ease)this.action="";
    }
    // Both palms follow sockets in model space, including during the roll.
    right.mount.quaternion.copy(q).multiply(rightGrip);
    right.mount.position.set(-.112,-.029,.076).applyQuaternion(q).add(pos);
    right.pose(0,false,true);
    const magOffset=d.type==="vortex"?.557:-.465;
    this.mag.position.set(.037*mag,magOffset*mag,0);
    this.bolt.position.x=-snap*(d.type==="nova"?.17:.064);
    this.flash.visible=fire && t<.05;
    left.mount.visible=true;
    const reach=reload?envelope(t,0,.225,1.012,RELOAD):0;
    const grip=new T.Vector3(this.hand,.265,0);
    grip.lerp(new T.Vector3(.414+.037*mag,(d.type==="vortex"?.45:-.127)+magOffset*mag,0),reach);
    grip.multiplyScalar(scale);
    left.mount.quaternion.copy(q).multiply(cradle);
    left.mount.position.set(0,-.093,-.126).applyQuaternion(q).add(pos).add(grip.applyQuaternion(q));
    left.pose(.137+.47*Math.sin(reach*Math.PI));
    if(t>(trick?2.78:inspect?3.46:reload?RELOAD:.21))this.action="";
  }
}
