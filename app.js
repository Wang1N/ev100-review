"use strict";
const $=id=>document.getElementById(id);
const demoKey="neuroreview-demo-01";
let hasChanges=()=>false;

function readCases(text){
  // Treat an inline EV100 export as text. Never mount the supplied HTML.
  const tag='id="dataset" type="application/json">';
  const at=text.indexOf(tag),end=text.indexOf("</script>",at);
  if(at>=0 && end<0)throw Error();
  const raw=at<0?JSON.parse(text):{
    dataset:text.slice(end).match(/\bdataset="([a-f0-9]{64})"/)?.[1],
    cases:JSON.parse(text.slice(at+tag.length,end))
  };
  const {dataset,cases}=raw;
  if(typeof dataset!=="string" || !/^[a-f0-9]{64}$/.test(dataset) ||
     !Array.isArray(cases)||!cases.length||cases.length>1000)throw Error();
  const seen=new Set();
  function check(ok){if(!ok)throw Error()}
  const str=s=>typeof s==="string";
  for(const c of cases){
    check(str(c.code)&&/^[A-Za-z0-9_-]{1,32}$/.test(c.code)&&!seen.has(c.code));
    seen.add(c.code);
    check([c.chief,c.groundTruth,c.finalRoute].every(str));
    check(!c.pathology||[c.pathology.source,c.pathology.text].every(str));
    check(Array.isArray(c.steps)&&c.steps.length&&Array.isArray(c.records)&&Array.isArray(c.imaging));
    for(const row of c.records)check(Array.isArray(row)&&row.length>=3&&row.slice(0,3).every(str));
    for(const s of c.steps){
      check(Number.isInteger(s.n)&&Array.isArray(s.actions));
      for(const a of s.actions){
        check(str(a.name)&&typeof a.test==="boolean"&&Array.isArray(a.facts));
        check(a.facts.every(f=>str(f.source)&&str(f.text)));
      }
    }
    for(const series of c.imaging){
      check(str(series.name)&&Array.isArray(series.images)&&Number.isInteger(series.total));
      for(const frame of series.images){
        check(Number.isInteger(frame.frame)&&str(frame.gray)&&atob(frame.gray).length===224*224);
      }
    }
  }
  return {cases,dataset};
}

$("openData").onclick=()=>$("datasetFile").click();
$("datasetFile").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";
  if(!file)return;
  let parsed;
  try{parsed=readCases(await file.text())}
  catch{alert("未载入。请选择完整的 EV100 评审 HTML 或病例 JSON 文件。");return}
  if(hasChanges()&&!confirm("切换病例库会清除当前未导出的评分。继续吗？"))return;
  start(parsed.cases,parsed.dataset);
};
$("reset").onclick=()=>{
  if(!hasChanges()||confirm("返回模拟病例会清除当前未导出的评分。继续吗？"))start(demoCases,demoKey);
};

function start(cases,dataset){
const demo=dataset===demoKey;
$("mode").textContent=demo?"模拟病例":"本地病例";
$("reset").hidden=demo;
$("notice").textContent=demo?"病例、影像与模型输出均为虚构示例，不用于临床。":"本地评审 · 仅限获授权人员。";
$("picker").replaceChildren();
$("reviewer").value="";
function el(p,tag,txt="",cls=""){const x=document.createElement(tag);x.textContent=txt;if(cls)x.className=cls;p.append(x);return x}
function pathology(parent,c){
  const box=el(parent,"div","","pathology");
  el(box,"small","病理诊断");
  if(!c.pathology){
    el(box,"div","现有资料未查到可核实的病理诊断","missing");
    return;
  }
  el(box,"div",c.pathology.text);
  el(box,"small",c.pathology.source,"path-source");
}
function details(p,title){const d=el(p,"details");el(d,"summary",title);return d}
function note(p,name,txt){const row=el(p,"div","","record");el(row,"small",name);el(row,"div",txt)}
function paint(canvas,frame){
  const pixels=atob(frame.gray);
  if(pixels.length!==224*224)throw Error("切片像素数量异常");
  canvas.width=canvas.height=224;
  const ctx=canvas.getContext("2d"),img=ctx.createImageData(224,224);
  for(let i=0;i<pixels.length;i++){
    const j=4*i;img.data[j]=img.data[j+1]=img.data[j+2]=pixels.charCodeAt(i);img.data[j+3]=255;
  }
  ctx.putImageData(img,0,0);
}
$("closeZoom").onclick=()=>$("zoom").close();
function film(parent,c,series,compact=false){
  const title=[series.name,series.series].filter(Boolean).join(" · ");
  const strip=el(parent,"div","","film"+(compact?" compact":""));
  for(const frame of series.images){
    const label="第 "+frame.frame+" / "+series.total+" 帧",desc=c.code+" · "+title+" · "+label;
    const btn=el(strip,"button");btn.title="放大查看";btn.setAttribute("aria-label","放大 "+desc);
    const thumb=el(btn,"canvas");paint(thumb,frame);el(btn,"small",frame.frame+" / "+series.total);
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const use=document.createElementNS(svg.namespaceURI,"use");
    use.setAttribute("href","#Maximize2");svg.append(use);btn.append(svg);
    btn.onclick=()=>{
      $("zoomLabel").textContent=desc;$("large").setAttribute("aria-label",desc);
      paint($("large"),frame);$("zoom").showModal();
    };
  }
}
function gallery(table,c){
  if(!c.imaging.length)return;
  const body=el(table,"tbody","","references"),row=el(body,"tr");
  const heading=el(row,"th","参考影像");heading.scope="row";heading.colSpan=2;
  const cell=el(row,"td");cell.colSpan=2;
  const area=el(cell,"div","","gallery");
  for(const series of c.imaging){
    const group=el(area,"figure");
    el(group,"figcaption",[series.name,series.series].filter(Boolean).join(" · "));
    film(group,c,series);
  }
  if(!demo)el(cell,"small","参考切片未确认与报告为同次检查。");
}
const brainStudy={"脑结构 MRI":"脑 MRI","头颅 CT 平扫":"头颅 CT"};
let pos=0;
const columns=["轮次","审核后请求","本轮返回的检查结果与证据","医生评价"];
const necessity=["必要","可选","不建议","信息不足"],timing=["合适","过早","过晚","重复且无新增价值","无法判断"],omissions=["无明显遗漏","有遗漏","无法判断"];
const format="EV100-reviewed-evidence-zh-v1",view=demo?"synthetic-demo":"local-pathology-v3";
let dirty=false;
hasChanges=()=>dirty;
const requestList=cases.flatMap(c=>c.steps.flatMap(s=>s.actions.map((a,i)=>({
  code:c.code,round:s.n,index:i+1,name:a.name,test:a.test,necessity:"",timing:"",comment:""
}))));
const checks=requestList.filter(r=>r.test);
const grouped=new Map(cases.map(c=>[c.code,requestList.filter(r=>r.code===c.code)]));
const summaries=cases.map(c=>({code:c.code,omissions:"",comment:""}));
const complete=r=>Boolean(r.necessity&&r.timing);
function counts(code){
  const list=grouped.get(code).filter(r=>r.test);
  return [list.filter(complete).length,list.length];
}
function update(){
  const done=checks.filter(complete).length;
  $("progress").max=checks.length;$("progress").value=done;
  $("count").textContent=done+" / "+checks.length;
  $("dirty").textContent=dirty?"尚未导出":"";
  cases.forEach((c,i)=>{
    const [n,total]=counts(c.code);
    const label=c.code+(n===total&&total?" ✓":"");
    if($("picker").options[i].text!==label)$("picker").options[i].text=label;
    if(pos===i)$("caseCount").textContent=total?"本例检查已评 "+n+" / "+total:"本例未提出辅助检查，仅评其他资料（选填）";
  });
}
function change(){dirty=true;update()}
function select(parent,text,choices,row,key,prefix=""){
  const label=el(parent,"label",text),control=el(label,"select");control.required=true;
  control.setAttribute("aria-label",prefix+text);control.add(new Option("待评",""));
  for(const value of choices)control.add(new Option(value,value));
  control.value=row[key];control.onchange=()=>{row[key]=control.value;change()};
}
function comment(parent,row,placeholder,prefix){
  const field=el(parent,"textarea");field.rows=2;field.maxLength=1000;
  field.setAttribute("aria-label",prefix+"评语");field.placeholder=placeholder;
  field.value=row.comment;
  field.oninput=()=>{row.comment=field.value;change()};
  return field;
}
function rating(td,row){
  const holder=row.test?td:details(td,"资料请求评价（选填）");
  if(!row.test)holder.className="optional";
  const panel=el(holder,"div","","rating");
  const prefix="第"+row.round+"轮 "+row.name+" ";
  select(panel,"必要性",necessity,row,"necessity",prefix);
  select(panel,"时机",timing,row,"timing",prefix);
  const d=details(panel,"添加评语");
  comment(d,row,"理由、冗余或替代建议",prefix);
  d.open=Boolean(row.comment);
  if(!row.test)holder.open=Boolean(row.comment||row.timing||row.necessity);
}
function returned(parent,a){
  parent.className="evidence";
  if(!a.facts.length)el(parent,"span",a.status,a.status==="库中未检出"?"none":"info");
  for(const f of a.facts){
    const line=el(parent,"p");
    el(line,"span",f.source+(f.translated?" · 译文":""),"source");
    line.append(f.text);
  }
  if(a.hasPrior)el(parent,"small","此前已返回相关资料");
}
function show(n){
  if($("zoom").open)$("zoom").close();
  pos=n;const c=cases[n],box=$("case");
  box.replaceChildren();$("picker").value=n;$("prev").disabled=n===0;$("next").disabled=n===cases.length-1;
  $("counter").textContent=(n+1)+" / "+cases.length+" 例";
  const header=el(box,"div","","case-head"),history=el(header,"div");
  el(history,"small","主诉"+(c.chiefTranslated?"（译文）":""));
  el(history,"h1",c.chief);
  const gt=el(header,"div","","truth");
  el(gt,"small","医院参考转诊类别 · Ground Truth");
  el(gt,"strong",c.groundTruth);
  pathology(header,c);
  const bar=el(box,"div","","bar heading");
  el(bar,"h2","逐轮检查评审");
  el(bar,"span","27B 审核后","model");
  el(bar,"span","","sub").id="caseCount";
  const tbl=el(box,"table"),head=el(el(tbl,"thead"),"tr");
  columns.forEach(t=>el(head,"th",t).scope="col");
  const used=new Set(c.steps.flatMap(s=>s.actions.map(a=>brainStudy[a.name])));
  gallery(tbl,{...c,imaging:c.imaging.filter(series=>!used.has(series.name))});
  let cursor=0;
  for(const s of c.steps){
    const body=el(tbl,"tbody");
    const first=el(body,"tr"),th=el(first,"th");
    el(th,"span",String(s.n).padStart(2,"0"),"round");
    th.scope="rowgroup";th.rowSpan=Math.max(1,s.actions.length);
    if(!s.actions.length){
      first.className="closing";
      const cell=el(first,"td");cell.colSpan=3;
      const comparison=el(cell,"div","","comparison");
      for(const [name,value,cls] of [["27B 审核后最终转诊方向",c.finalRoute,""],["医院参考转诊类别（Ground Truth）",c.groundTruth,"truth"]]){
        const side=el(comparison,"div","",cls);el(side,"small",name);el(side,"b",value);
        if(cls==="truth")pathology(side,c);
      }
      if(!demo)el(cell,"small","参考类别来自评估集转诊标签，不代表病理确诊。");
    }
    s.actions.forEach((a,i)=>{
      const tr=i?el(body,"tr"):first;
      const [request,results,grade]=columns.slice(1).map(label=>{
        const td=el(tr,"td");td.dataset.label=label;return td;
      });
      el(request,"div",a.name,a.test?"test":"info");
      el(request,"small",a.test?"辅助检查":"资料请求",a.test?"tag":"tag info");
      returned(results,a);
      const modality=brainStudy[a.name];
      if(modality){
        const series=c.imaging.filter(v=>v.name===modality);
        if(series.length){
          for(const item of series){
            film(results,c,item,true);
            el(results,"small",[item.series,demo?"模拟切片":"参考切片 · 未确认与报告为同次检查"].filter(Boolean).join(" · "));
          }
        }else el(results,"small","暂无已匹配的"+modality+"参考切片");
      }
      rating(grade,grouped.get(c.code)[cursor++]);
    });
  }
  const sources=el(box,"div");sources.id="sources";el(sources,"h2","原始记录对照");
  for(const group of ["独立检查报告","入院记录","其他记录"]){
    const rows=c.records.filter(r=>r[2]===group);if(!rows.length)continue;
    const d=details(sources,group==="入院记录"?group:group+" · "+rows.length+" 条摘录");
    if(group==="入院记录"){
      const para=el(d,"p","","text");
      for(const [src,txt,,translated] of rows){
        el(para,"span",txt+(translated?"〔译文〕":""));
        para.append(/[。！？；，、：:;,.!?]$/.test(txt)?" ":"； ");
      }
      para.lastChild.remove();
    }else for(const [src,txt,,translated] of rows)note(d,src+(translated?" · 译文":""),txt);
  }
  const review=el(box,"section","","review"),line=el(review,"div","","bar");
  el(line,"h2","病例总评（选填）");
  select(line,"是否遗漏关键检查？",omissions,summaries[n],"omissions");
  comment(review,summaries[n],"遗漏的检查、建议时点或其他意见","本例");
  if(n<cases.length-1)el(box,"button","下一例","primary last").onclick=()=>go(n+1);
  update();
}
cases.forEach((c,i)=>$("picker").add(new Option(c.code,i)));
function go(n){show(n);window.scrollTo(0,0)}
$("picker").onchange=e=>go(+e.target.value);
$("prev").onclick=()=>go(pos-1);
$("next").onclick=()=>go(pos+1);
function pending(start){
  for(let k=0;k<cases.length;k++){
    const i=(start+k)%cases.length,[n,total]=counts(cases[i].code);
    if(n<total)return i;
  }
  return -1;
}
$("pending").onclick=()=>{
  const next=pending(pos+1);
  if(next<0){alert("辅助检查已评完，请导出评分。");return}
  if(next===pos){$("case").querySelector("td > .rating select:invalid")?.focus();return}
  go(next);
};
const validID=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,24}$/.test(v);
$("reviewer").oninput=change;
$("save").onclick=()=>{
  const reviewer=$("reviewer").value.trim();
  if(!validID(reviewer)){alert("请填写评审代号，仅用字母、数字、短横线或下划线。");$("reviewer").focus();return}
  const output={format,dataset,reviewer,caseCode:cases[pos].code,requests:requestList,summaries,reviewView:view};
  const blob=new Blob([JSON.stringify(output,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=el(document.body,"a");
  a.href=url;a.download=(demo?"DEMO_reviewed_":"EV100_reviewed_")+reviewer+"_"+Date.now()+".json";a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);dirty=false;update();
};
$("restore").onclick=()=>$("file").click();
$("file").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value="";
  try{
    const v=JSON.parse(await f.text());
    if(v.format!==format){alert("评分口径不同，请使用对应版本的评审页载入旧评分。");return}
    const at=cases.findIndex(c=>c.code===v.caseCode);
    if(v.dataset!==dataset||v.format!==format||!validID(v.reviewer)||at<0)throw Error();
    function validate(rows,base,fields,options){
      if(!Array.isArray(rows)||rows.length!==base.length)throw Error();
      return rows.map((r,i)=>{
        if(fields.some(k=>r[k]!==base[i][k])||typeof r.comment!=="string"||r.comment.length>1000)throw Error();
        const values={comment:r.comment};
        for(const [k,allowed] of Object.entries(options)){
          if(r[k]!==""&&!allowed.includes(r[k]))throw Error();
          values[k]=r[k];
        }
        return values;
      });
    }
    const scores=validate(v.requests,requestList,["code","round","index","name","test"],{necessity,timing});
    const notes=validate(v.summaries,summaries,["code"],{omissions});
    if(dirty&&!confirm("载入会替换未导出的评分，是否继续？"))return;
    scores.forEach((r,i)=>Object.assign(requestList[i],r));
    notes.forEach((r,i)=>Object.assign(summaries[i],r));
    $("reviewer").value=v.reviewer;dirty=false;
    go(at);
  }catch{alert("评分文件不完整或与本批模型请求不匹配，未载入。")}
};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=""}};
go(0);
}
start(demoCases,demoKey);
