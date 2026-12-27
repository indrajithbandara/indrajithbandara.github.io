"use strict";
const $=id=>document.getElementById(id);
const samples={fm:"Y%S ,xld m%Yakh fld<U",dl:"Y%S ,xld",toDl:"ශ්‍රී ලංකා ප්‍රශ්නය කොළඹ",singlish:"aayuboowan, mama sinhala kathaa karanawaa",phonetic:"aayuboowan",fmToDl:"Y%S ,xld",dlToFm:"Y%S ,xld"};
function convert(){const m=$("mode").value,t=$("input").value;let o="";
try{o=m==="fm"?SinhalaConverter.fmToUnicode(t):m==="dl"?SinhalaConverter.dlToUnicode(t):m==="toDl"?SinhalaConverter.unicodeToDlManel(t):m==="fmToDl"?SinhalaConverter.unicodeToDlManel(SinhalaConverter.fmToUnicode(t)):m==="dlToFm"?SinhalaConverter.unicodeToDlManel(SinhalaConverter.dlToUnicode(t)):SinhalaConverter.singlish(t);}catch(e){o="";}
$("output").value=o;$("status").textContent=o?o.length+" characters":"";}
$("input").addEventListener("input",convert);$("mode").addEventListener("change",convert);
$("sample").addEventListener("click",()=>{$("input").value=samples[$("mode").value];convert();});
$("swap").addEventListener("click",()=>{$("input").value=$("output").value;convert();});
$("copy").addEventListener("click",async()=>{await navigator.clipboard.writeText($("output").value);$("status").textContent="Copied";});
$("download").addEventListener("click",()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([$("output").value],{type:"text/plain;charset=utf-8"}));a.download="sinhala-converted.txt";a.click();URL.revokeObjectURL(a.href);});
$("file").addEventListener("change",async e=>{const f=e.target.files[0];if(f){$("input").value=await f.text();convert();}});
