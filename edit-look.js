/* edit-look: creator pick 3 Dec 22:50 (style 4, monitor + dock). Loaded after brief-cards.js.
   Film = own clean area (tools left, notes column right, dock below: nothing overlaps it). Timeline = solid, gridded, readable.
   Only CSS + moving existing elements; every id and handler stays. */
(() => {
const work = document.querySelector('#v-edit .work');
if (!work || window.__NOPROJECT) return;
const dur = (typeof P !== 'undefined' && P.duration) || 30;
document.head.insertAdjacentHTML('beforeend', `<style>
#v-edit{--el-solid:#131216;--el-solid2:#18171C;--el-line:rgba(255,255,255,.13);--el-grid:rgba(255,255,255,.09);--el-ink:#EFEAE4;--el-sub:#B9B2AA}
#v-edit{grid-template-columns:minmax(0,1fr) 380px}
/* film area: tools column | stage, dock under the stage */
#v-edit .work{display:grid;grid-template-columns:150px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:10px 16px;padding:14px 16px 12px;
 background:radial-gradient(60% 70% at 50% 40%,rgba(255,106,43,.16),transparent 75%),#09090B}
#v-edit .ovl-row{grid-column:1;grid-row:1;align-self:start;flex-direction:column;align-items:stretch;gap:6px;padding:10px;border-radius:16px;background:var(--el-solid);border:1px solid var(--el-line);color:var(--el-sub);font-size:11px;letter-spacing:.12em;text-transform:uppercase}
#v-edit .ovl-row .chip{text-align:left;font-size:13px;letter-spacing:0;text-transform:none;padding:6px 10px;color:var(--el-ink)}
#v-edit .ovl-row .hint{margin:6px 0 0;font-size:12px;letter-spacing:0;text-transform:none;line-height:1.35;color:var(--el-sub)}
#v-edit .stagebox{grid-column:2;grid-row:1;min-width:0;min-height:0;overflow:hidden}
#v-edit .transport{grid-column:2;grid-row:2;justify-self:center;max-width:100%;justify-content:center;flex-wrap:wrap;padding:7px 12px;border-radius:999px;background:var(--el-solid);border:1px solid var(--el-line);box-shadow:0 8px 24px rgba(0,0,0,.45)}
#v-edit .transport #bname{color:var(--el-sub);font-size:13px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#v-edit .transport #time{font-size:16px;color:var(--el-ink)}
/* timeline: solid surface, ruler, lane grid */
#v-edit .splitter{background:#0E0E11;border-top:1px solid var(--el-line)}
#v-edit .tl{background:var(--el-solid);border-top:1px solid var(--el-line)}
#v-edit .tl-head{background:var(--el-solid2);border-bottom:1px solid var(--el-line);color:var(--el-ink)}
#v-edit .tl-head .muted,#v-edit .tl .fine{color:var(--el-sub)}
#v-edit .tl-body{border:0;background:var(--el-solid)}
#v-edit .tl-labels{background:var(--el-solid2);border-right:1px solid var(--el-line)}
#v-edit .tl-labels div{color:var(--el-ink);font-weight:600;border-bottom:1px solid var(--el-line)!important;padding-left:12px}
#v-edit .tl-labels div:first-child{background:#201F25;color:var(--el-sub)}
#v-edit .tl-scroll{background:var(--el-solid)}
#v-edit .tl-inner{background:linear-gradient(90deg,var(--el-grid) 1px,transparent 1px) 0 0/calc(100%/${Math.max(1, Math.round(dur / 2))}) 100%}
#v-edit .lane{border-bottom:1px solid var(--el-line)}
#v-edit .lane:nth-child(odd){background-color:rgba(255,255,255,.025)}
#v-edit .lane.grid{background:#201F25;border-bottom:1px solid rgba(255,255,255,.22)}
#v-edit .lane.grid span{color:var(--el-ink);font-size:12px}
#v-edit .lane.grid i{background:#8E877F}#v-edit .lane.grid i.b{background:#D8D2CA}
#v-edit .barlines i{background:rgba(255,255,255,.1)}
#v-edit .blk{background:#26242B;border:1px solid rgba(255,255,255,.22);color:var(--el-ink)}
#v-edit .blk.approved{background:#3A2518;border-color:rgba(255,138,76,.6)}
#v-edit .blk.needs{background:#3A3016;border-color:rgba(227,169,62,.75)}
#v-edit .blk.planned{background:#1C1B20;border-style:dashed}
#v-edit .blk.sel{box-shadow:0 0 0 2px #FF7A3D;background:#4A2A18}
#v-edit .lane.music .mt{background:#2A2830;color:var(--el-ink);border:1px solid rgba(255,255,255,.2)}
#v-edit .fx{border:1px solid rgba(255,255,255,.3)}
#v-edit .w{color:var(--el-ink)}
/* finish: one slim bar */
#v-edit .finish{background:var(--el-solid2);border-top:1px solid var(--el-line);padding:8px 14px;display:flex;align-items:center}
#v-edit .finish>summary{display:none}
#v-edit .finish[open]{display:flex;gap:12px;flex-wrap:nowrap}
#v-edit .finish .btn{white-space:nowrap}
#v-edit .finish p{margin:0;color:var(--el-sub);font-size:12px}
#v-edit .finish .row{display:flex;gap:10px;flex-wrap:wrap}
#v-edit .finish>p:first-of-type{flex:1 1 140px;min-width:140px}
/* notes column: its own fixed solid column */
#v-edit .panel{background:var(--el-solid);border-left:1px solid var(--el-line)}
#v-edit .ptabs,#v-edit .pfoot{background:var(--el-solid2);border-color:var(--el-line)}
#v-edit .pbody,#v-edit #claudePanel{background:var(--el-solid)}
</style>`);
const left = $('#v-edit .left'), fin = $('#v-edit .finish');
if (fin) fin.open = true;
})();
