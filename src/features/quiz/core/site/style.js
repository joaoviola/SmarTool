// Scoped to .qz so it can sit in any page. Colours come from the quiz theme.
export const QUIZ_CSS = `
.qz{--r:calc(var(--qz-radius)*1px);position:relative;min-height:100%;display:flex;flex-direction:column;background:var(--qz-bg);color:var(--qz-text);font:400 17px/1.5 var(--qz-font);-webkit-text-size-adjust:100%;container-type:inline-size}
.qz *,.qz *::before{box-sizing:border-box;min-width:0}
.qz p,.qz h1,.qz h2,.qz h3{margin:0;text-wrap:balance;overflow-wrap:anywhere}.qz p{text-wrap:pretty}
.qz button,.qz input,.qz textarea{font:inherit;color:inherit}
.qz button{cursor:pointer}.qz :focus-visible{outline:3px solid color-mix(in srgb,var(--qz-primary) 45%,transparent);outline-offset:2px}
.qz-top{width:100%;max-width:calc(var(--qz-width)*1px);margin:0 auto;padding:16px 16px 0;display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:0 4px}
.qz-back{width:44px;height:44px;border:0;background:none;border-radius:99px;display:grid;place-items:center;padding:0}.qz-back:hover{background:color-mix(in srgb,var(--qz-text) 8%,transparent)}
.qz-logo{grid-column:2;justify-self:center;max-width:100%;object-fit:contain}
.qz-bar{grid-column:1/-1;height:6px;border-radius:9px;background:color-mix(in srgb,var(--qz-primary) 16%,var(--qz-bg));overflow:hidden;margin-top:8px}
.qz-bar i{display:block;height:100%;background:var(--qz-primary);border-radius:9px;transition:width .4s ease}
.qz-main{flex:1;width:100%;max-width:calc(var(--qz-width)*1px);margin:0 auto;padding:24px 16px 40px;display:flex;flex-wrap:wrap;align-content:flex-start;gap:16px}
.qz-main:focus{outline:0}.qz-in{animation:qz-in .32s ease both}@keyframes qz-in{from{opacity:0;transform:translateY(10px)}}
.qz-b{flex:0 0 100%}.qz-b[data-w="50"]{flex:0 0 calc(50% - 8px)}.qz-b[hidden]{display:none}
.qz-h{font-weight:750;line-height:1.15;letter-spacing:-.015em}.qz-h[data-s=m]{font-size:21px}.qz-h[data-s=l]{font-size:27px}.qz-h[data-s=xl]{font-size:34px}
.qz-t[data-s=s]{font-size:14px;opacity:.75}.qz-t[data-s=l]{font-size:20px}.qz mark{background:color-mix(in srgb,var(--qz-primary) 20%,transparent);color:inherit;padding:0 .18em;border-radius:4px}
.qz-q{font-weight:700;font-size:22px;line-height:1.22;text-align:center;margin-bottom:6px!important}.qz-help{text-align:center;opacity:.7;font-size:15px}
.qz-opts{display:grid;gap:10px;margin-top:14px}.qz-opts[data-l=grid],.qz-opts[data-l=cards]{grid-template-columns:1fr 1fr}
.qz-o{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;text-align:start;background:var(--qz-surface);border:1.5px solid color-mix(in srgb,var(--qz-text) 16%,transparent);border-radius:var(--r);transition:border-color .15s,background .15s,transform .1s}
.qz-o:hover{border-color:var(--qz-primary)}.qz-o:active{transform:scale(.985)}
.qz-o[aria-checked=true]{border-color:var(--qz-primary);background:color-mix(in srgb,var(--qz-primary) 11%,var(--qz-surface));box-shadow:inset 0 0 0 1px var(--qz-primary)}
.qz-o em{font-style:normal;font-size:28px;line-height:1;flex:none}.qz-o span{flex:1;overflow-wrap:anywhere}
.qz-o i{flex:none;width:22px;height:22px;border:1.5px solid color-mix(in srgb,var(--qz-text) 32%,transparent);border-radius:99px;display:grid;place-items:center;font:700 13px/1 system-ui;color:transparent}.qz-o[role=checkbox] i{border-radius:6px}
.qz-o[aria-checked=true] i{background:var(--qz-primary);border-color:var(--qz-primary);color:var(--qz-on)}
.qz-o img{width:52px;height:52px;object-fit:cover;border-radius:calc(var(--r)*.6);flex:none}
[data-l=grid] .qz-o{flex-direction:column;justify-content:center;text-align:center;padding:16px 10px}[data-l=grid] .qz-o span{flex:none;width:100%}
[data-l=cards] .qz-o{flex-wrap:wrap;padding:0;overflow:hidden;gap:0;align-content:flex-start}[data-l=cards] .qz-o .qz-pic{flex:0 0 100%;width:100%;height:auto;aspect-ratio:1;border-radius:0;object-fit:cover}
[data-l=cards] .qz-o .qz-pic.no{display:grid;place-items:center;font-size:64px;background:color-mix(in srgb,var(--qz-primary) 12%,var(--qz-surface))}[data-l=cards] .qz-o i{margin:12px 0 12px 12px}[data-l=cards] .qz-o span{padding:12px}
.qz .qz-btn{display:block;width:100%;min-height:56px;padding:14px 18px;border:0;border-radius:var(--r);background:var(--qz-primary);color:var(--qz-on);font-weight:700;font-size:18px;line-height:1.2;transition:filter .15s,opacity .15s}.qz-btn:hover{filter:brightness(1.08)}.qz-btn[aria-disabled=true]{opacity:.5}
.qz-btn.pulse{animation:qz-p 1.8s infinite}@keyframes qz-p{50%{box-shadow:0 0 0 9px color-mix(in srgb,var(--qz-primary) 22%,transparent)}}
.qz-live .qz-b.sticky{position:sticky;bottom:12px;z-index:2}
.qz-err{color:#c22222;font-size:14px;margin-top:6px!important;text-align:start}.qz-err:empty{display:none}
.qz-f{display:grid;gap:12px}.qz-f label{display:grid;gap:5px;font-size:15px;font-weight:600}.qz-f input:not([type=checkbox]),.qz-f textarea{width:100%;min-height:52px;padding:12px 14px;font-weight:400;font-size:17px;background:var(--qz-surface);border:1.5px solid color-mix(in srgb,var(--qz-text) 22%,transparent);border-radius:var(--r)}
.qz-f .qz-c{display:flex;gap:10px;font-weight:400;font-size:14px;align-items:flex-start}.qz-c input{width:20px;height:20px;flex:none;margin:0;accent-color:var(--qz-primary)}
.qz-sc{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}.qz-sc button{flex:1 1 44px;max-width:72px;min-height:50px;background:var(--qz-surface);border:1.5px solid color-mix(in srgb,var(--qz-text) 18%,transparent);border-radius:var(--r);font-weight:700;padding:0}.qz-sc button[aria-checked=true]{background:var(--qz-primary);color:var(--qz-on);border-color:var(--qz-primary)}
.qz-sc.stars button{border:0;background:none;font-size:34px;color:color-mix(in srgb,var(--qz-text) 24%,transparent)}.qz-sc.stars button.on{color:#e8a400;background:none}
.qz-ends{display:flex;justify-content:space-between;gap:12px;font-size:13px;opacity:.7;margin-top:6px}
.qz-r output{display:block;text-align:center;font-weight:800;font-size:38px;line-height:1.1;margin:10px 0}.qz-r input{width:100%;height:36px;accent-color:var(--qz-primary)}
.qz-m{width:100%;display:block;border-radius:var(--r);object-fit:cover}.qz-ph{display:grid;place-items:center;gap:6px;min-height:150px;padding:16px;text-align:center;font-size:14px;border:1.5px dashed color-mix(in srgb,var(--qz-text) 30%,transparent);border-radius:var(--r);color:color-mix(in srgb,var(--qz-text) 65%,transparent)}
.qz-v{position:relative;aspect-ratio:16/9;background:#000;border-radius:var(--r);overflow:hidden}.qz-v.tall{aspect-ratio:9/16;max-height:70vh;margin:0 auto}.qz-v iframe,.qz-v video{position:absolute;inset:0;width:100%;height:100%;border:0}
.qz-a{display:flex;gap:10px;padding:14px 16px;border-radius:var(--r);background:color-mix(in srgb,var(--k) 12%,var(--qz-bg));border:1px solid color-mix(in srgb,var(--k) 40%,transparent)}
.qz-car{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:var(--r)}.qz-car figure{flex:0 0 88%;margin:0;scroll-snap-align:center}.qz-car figcaption{padding:8px 2px;font-size:15px;text-align:center}
.qz-li{display:grid;gap:10px;margin:0;padding:0;list-style:none}.qz-li li{display:flex;gap:10px}.qz-li b{color:var(--qz-primary);flex:none}
.qz-card{padding:16px;background:var(--qz-surface);border:1px solid color-mix(in srgb,var(--qz-text) 14%,transparent);border-radius:var(--r)}.qz-card+.qz-card{margin-top:10px}.qz-who{display:flex;align-items:center;gap:10px;font-weight:700;margin-bottom:8px}.qz-who img{width:44px;height:44px;border-radius:99px;object-fit:cover}.qz-who small{display:block;color:#c98a00;letter-spacing:2px}
.qz-ba{position:relative;border-radius:var(--r);overflow:hidden;aspect-ratio:4/3}.qz-ba img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.qz-ba img+img{clip-path:inset(0 0 0 var(--x,50%))}.qz-ba::after{content:"";position:absolute;top:0;bottom:0;left:var(--x,50%);width:3px;margin-left:-1px;background:#fff}.qz-ba span{position:absolute;bottom:10px;left:10px;padding:3px 10px;font-size:13px;background:rgba(0,0,0,.65);color:#fff;border-radius:99px}.qz-ba span+span{left:auto;right:10px}.qz-ba input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;z-index:2}
.qz-price{text-align:center;overflow:hidden;padding:0}.qz-price.hi{border:2px solid var(--qz-primary)}.qz-price header{background:var(--qz-primary);color:var(--qz-on);font-weight:700;font-size:14px;padding:7px}.qz-price div{padding:18px 16px}.qz-price s{opacity:.6}.qz-price strong{display:block;font-size:42px;line-height:1.1;letter-spacing:-.02em;font-weight:800}.qz-price strong small{font-size:.5em;margin-inline-end:.25em}
.qz-tm{text-align:center}.qz-tm div{display:flex;justify-content:center;gap:8px;margin-top:8px}.qz-tm b{display:grid;min-width:62px;padding:8px;font-size:28px;line-height:1;font-variant-numeric:tabular-nums;background:var(--qz-text);color:var(--qz-bg);border-radius:calc(var(--r)*.7)}.qz-tm small{font-size:12px;font-weight:400;margin-top:4px}
.qz-faq{border-bottom:1px solid color-mix(in srgb,var(--qz-text) 16%,transparent);padding:12px 0}.qz-faq summary{font-weight:700;cursor:pointer;min-height:28px}.qz-faq p{margin-top:8px}
.qz-ld{display:grid;gap:12px}.qz-ld header{display:flex;justify-content:space-between;font-weight:700}.qz-ld li{opacity:.35;transition:opacity .3s}.qz-ld li.ok{opacity:1}.qz-ld .qz-bar{height:12px;margin:0}.qz-ld .qz-bar i{transition:none}
.qz-ch svg{display:block;width:100%;height:auto;overflow:visible}.qz-ch text{font:600 13px var(--qz-font);fill:var(--qz-text)}
.qz-br{display:grid;gap:10px}.qz-br div{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:15px}.qz-br .qz-bar{height:14px;margin:0}
.qz-lv{display:grid;gap:8px}.qz-lv .qz-track{position:relative;height:14px;border-radius:99px;background:linear-gradient(90deg,#d43a2f,#e8b100,#1f9d55)}.qz-lv .qz-track i{position:absolute;top:50%;width:26px;height:26px;border-radius:99px;background:#fff;border:6px solid #14161c;transform:translate(-50%,-50%);box-shadow:0 2px 6px rgba(0,0,0,.3)}
.qz-mt{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px}.qz-mt div{text-align:center;padding:14px 8px;background:color-mix(in srgb,var(--qz-primary) 9%,var(--qz-bg));border-radius:var(--r);font-size:14px}.qz-mt b{display:block;font-size:28px;line-height:1.15}
.qz-foot{padding:14px 16px 18px;text-align:center;font-size:13px;opacity:.7}.qz-foot a{color:inherit}
.qz-ck{position:sticky;bottom:0;z-index:5;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;padding:14px 16px;background:var(--qz-text);color:var(--qz-bg);font-size:15px}.qz-ck button{min-height:44px;padding:0 18px;border-radius:99px;border:1.5px solid currentColor;background:none;font-weight:700}
.qz-toast{position:sticky;bottom:12px;margin:0 16px 12px;padding:12px 14px;background:var(--qz-text);color:var(--qz-bg);border-radius:12px;font-size:14px;overflow-wrap:anywhere;z-index:6}
@media(prefers-reduced-motion:reduce){.qz *{animation:none!important;transition:none!important}}
`;
