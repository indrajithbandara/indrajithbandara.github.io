"use strict";let cat="all";
function render(){const q=document.getElementById("q").value.toLowerCase();
document.querySelectorAll(".tool-card").forEach(c=>{c.hidden=!((cat==="all"||c.dataset.cat===cat)&&c.textContent.toLowerCase().includes(q));});}
document.getElementById("q").addEventListener("input",render);
document.getElementById("chips").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;cat=b.dataset.c;document.querySelectorAll("#chips button").forEach(x=>x.setAttribute("aria-pressed",x===b));render();});
