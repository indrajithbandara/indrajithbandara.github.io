"use strict";
// Client-side only: files never leave the device.
const $=id=>document.getElementById(id);
$("files").addEventListener("change",async e=>{
 const mode=document.querySelector('input[name="mode"]:checked').value;
 $("results").innerHTML="";
 for(const f of e.target.files){
  const div=document.createElement("article");div.className="card";
  try{
   const buf=new Uint8Array(await f.arrayBuffer());
   const r=MetadataTool.clean(buf,mode);
   const verify=MetadataTool.clean(r.bytes,mode);
   const blob=new Blob([r.bytes],{type:f.type||"application/octet-stream"});
   const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=f.name.replace(/(\.[^.]+)$/,"-clean$1");a.textContent="Download cleaned "+f.name;a.className="btn btn--primary";
   div.innerHTML="<h3></h3><p>Format: "+r.format+" · "+buf.length+" → "+r.bytes.length+" bytes</p><p>Before: "+r.before.join(", ")+"</p><p>After (re-read): "+verify.before.join(", ")+"</p>";
   div.querySelector("h3").textContent=f.name;div.appendChild(a);
  }catch(err){div.textContent=f.name+": "+err.message;}
  $("results").appendChild(div);
 }
});
