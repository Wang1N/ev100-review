"use strict";
// Mathematical phantom, generated locally. No source scans or patient data.
function phantom(frame,ct){
  const {sin,cos,exp,hypot,atan2,abs,min}=Math;
  let seed=frame;
  const noise=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296-.5);
  const bell=d=>exp(-d*d);
  const z=(frame-15)/14;
  let bytes="";
  for(let j=0;j<224;j++)for(let i=0;i<224;i++){
    const y=(j-110)/(99-11*z),x=(i-112+sin(y*4))/(83-9*z);
    const u=abs(x),a=atan2(y,u),r=hypot(u,y)+.025*cos(4*a)+.012*sin(7*a);
    let v=5;
    if(r<1.025)v=50+noise()*35;
    if(r<1)v=ct?238:153+noise()*47;
    if(r<.955)v=ct?240:23;
    if(r<.916)v=ct?60:178;
    const edge=.889+.012*cos(a*21+z)+.016*sin(11*a);
    if(r<edge){
      const fold=a*35+sin(a*13+2*z)*2+sin(13*r+5*a+z)*1.8;
      const groove=bell(sin(fold*.5)*5)*min(1,exp(10*(r-.78+.07*sin(a*19))));
      const wm=1/(1+exp(40*(r-.69-.08*sin(fold)-.06*cos(9*a))));
      v=ct?112-15*wm-36*groove:155-57*wm+55*groove;
      v+=12*sin(35*r+sin(6*a))*cos(a*8)*wm+16*bell((u-.32)*12)*bell(y*4);
      const horn=hypot((u-.115+.16*sin(6*y+z)*y)*10,(y+.15)*5.5);
      const body=hypot((u-.11-.39*y)*21,(y-.11)*3.05);
      if(min(horn,body)<1-z*.45)v=ct?42:222;
      if(u<.013+.004*sin(y*44)&&abs(y)>.29)v=ct?62:203;
      if(!ct&&x>.05)v+=67*bell(hypot(x-.48,(y+.25)*.83)*6);
      v+=noise()*22+noise()*10;
    }
    bytes+=String.fromCharCode(Math.round(Math.max(0,min(255,v))));
  }
  return {frame,gray:btoa(bytes)};
}

function example(id,chief,route,diagnosis,ct,report,other,otherReport,history){
  const name=ct?"头颅 CT 平扫":"脑结构 MRI",modality=ct?"头颅 CT":"脑 MRI";
  const test=(name,text,isTest=true)=>({name,test:isTest,facts:[{source:name,text}]});
  return {
    code:"DEMO-0"+id,chief,groundTruth:route,finalRoute:route,
    pathology:diagnosis?{text:diagnosis,source:"模拟病理报告"}:null,
    imaging:[{name:modality,series:ct?"轴位 · 平扫":"轴位 · T2WI",total:32,images:[phantom(14,ct),phantom(20,ct)]}],
    steps:[
      {n:1,actions:[test(name,report),test("入院记录",history,false)]},
      {n:2,actions:[test(other,otherReport)]},
      {n:3,actions:[]}
    ],
    records:[[name,report,"独立检查报告"],[other,otherReport,"独立检查报告"],["入院记录",history,"入院记录"]]
  };
}
const demoCases=[
  example(1,"反复头痛 2 个月，近 1 周加重。","神经外科 · 脑肿瘤","弥漫性胶质瘤",false,
    "左侧额叶见片状 T2 高信号影，边界欠清，邻近脑沟稍浅。中线结构未见明显移位。",
    "脑电图","左额区可见少量慢波活动，未见明确癫痫样放电。",
    "间断性额部胀痛，近一周发作次数增多，偶伴恶心。入院时意识清楚，四肢肌力正常。"),
  example(2,"头部外伤后头晕、恶心 3 小时。","神经外科 · 颅脑外伤",null,true,
    "颅骨连续性尚可，脑实质内未见明显高密度影，中线结构居中。",
    "凝血功能","凝血酶原时间 12.2 秒，活化部分凝血活酶时间 31 秒。",
    "跌倒后头部着地，随后出现头晕、恶心，否认意识丧失。查体双侧瞳孔等大等圆。"),
  example(3,"记忆力减退伴步态不稳 6 个月。","神经外科 · 脑积水",null,true,
    "双侧侧脑室及第三脑室增宽，脑沟局部变浅。颅内未见明显出血征象。",
    "认知功能评估","模拟量表总分 22 分，延迟回忆与注意力项目失分。",
    "近半年逐渐出现记忆力减退，伴小步行走和起步困难。查体神志清楚，回答稍慢。")
];
