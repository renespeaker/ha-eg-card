import {
  esc,
  normalizeConfig,
  projection,
  viewBox,
  floorLayers,
  markerState,
  markerType,
  tapAction,
  pinSvg,
  labelLayout,
  coneSvg,
  glowSvg,
  energyTiles,
  sunState,
  sunTile,
  sunSvg,
  sunWindowsSvg,
  pictureTime,
  pictureUrl,
  seasonOf,
  snowState,
  pictureSvg,
  lampOpacity,
  overview,
  coverPosition,
  valueText,
  scheduleState,
  isDark,
  padDigit,
  padMinutes,
  parseTime,
  formatTime,
  iconPath,
  iconName,
  ICONS,
} from './logic.js';

const VERSION = '0.4.3';
const DESIGN_W = 1280;
const DESIGN_H = 1024;

// ---------- Symbole (Material Design Icons, Pfade vereinfacht) ----------

const svg = (d, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const I = {
  home: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z',
  shield: 'M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5zm-2 16-4-4 1.4-1.4L10 14.2l6.6-6.6L18 9z',
  alert: 'M12 2 1 21h22zm1 15h-2v-2h2zm0-4h-2V9h2z',
  walk: 'M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2a5 5 0 0 1-4.3-2.4l-1-1.6a2 2 0 0 0-2.5-.8L6 8.3V13h2V9.6z',
  close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  up: 'M7 14l5-5 5 5z',
  down: 'M7 10l5 5 5-5z',
  stop: 'M7 7h10v10H7z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-1 3v6l5 3 1-1.7-4-2.3V7z',
  blinds: 'M3 3h18v2H3zm2 3h14v2.5H5zm0 3.5h14V12H5zm0 3.5h14v2.5H5zm0 3.5h14V19H5zM11 19.5h2V22h-2z',
  bulb: 'M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zM9 21a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9z',
  door: 'M8 3h8a2 2 0 0 1 2 2v16H6V5a2 2 0 0 1 2-2zm7 9a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM4 21h16v1H4z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.9 3.5l2.8 2.8-1.4 1.4-2.8-2.8zm12.8 12.8 2.8 2.8-1.4 1.4-2.8-2.8zM19.1 3.5l1.4 1.4-2.8 2.8-1.4-1.4zM6.3 16.3l1.4 1.4-2.8 2.8-1.4-1.4z',
  solar: 'M4 4h16l3 14H1zm1.6 2-.8 4H11V6zm7.4 0v4h6.2l-.8-4zM4.400 12l-.8 4H11v-4zm8.600 0v4h7.400l-.8-4zM11 19h2v3h-2z',
  battery: 'M9 2h6v2h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2zm4 6-4 6h2.500v4l3.500-6h-2z',
  house: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z',
  grid2: 'M8 2h8l1 5h4v2h-3.600l.8 4H21v2h-2.400L20 22h-2l-6-4.500L6 22H4l1.400-7H3v-2h2.800l.8-4H3V7h4zm1.700 2-.6 3h5.800l-.6-3zM8.700 9l-.8 4h8.200l-.8-4zm-1.200 6-.7 3.500 3.500-2.600L9.200 15zm7.300 0-1.100.9 3.500 2.600-.7-3.500z',
  grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  washer: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 2v2h2V4zm4 0v2h2V4zm2 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
};
const ICON_PATH = (m, type) => ICONS[iconName(m, type)];
const icon = (mdi, fallback) => {
  const own = iconPath(mdi);
  if (own) return svg(own);
  return mdi && String(mdi).startsWith('mdi:') ? `<ha-icon class="ic" icon="${esc(mdi)}"></ha-icon>` : svg(fallback);
};

// ---------- Aussehen: dieselben Farben, Schrift und Abstände wie die anderen Wall-Panel-Karten ----------

const DARK = `--bg:#0F1418;--card:#182028;--inner:#1F2933;--line:#26313B;--text:#E8EEF2;--muted:#9AA8B4;--border:#33414D;
  --good:#5FD4B1;--warn:#F2B544;--bad:#FF6B6B;--motion:#FF9F5A;--ring:#B49CFF;--light:#FFD43B;--off:#6B7682;--panel:#CFD6DD;
  --fl:#222B34;--wt:#E3E8ED;--wf:#4B5560;--ws:#5D6873;--gl:#56636F;--fut:#55616D;--fuf:#3A4450;--stt:#4A5560;--stf:#2F3842;--hole:#2F3842;--sh:rgba(0,0,0,.35);
  --lawn:#1C2420;--bed:#1F2823;--pave:#1E262E;--street:#141A20;--obt:#2A333C;--obf:#222A32`;

const STYLE = `
:host{display:block;position:relative;overflow:hidden;box-sizing:border-box;font-family:Inter,Roboto,system-ui,sans-serif;background:var(--bg);
  --bg:#F2F4F6;--card:#FFFFFF;--inner:#EEF1F4;--line:#D9DFE5;--text:#16202A;--muted:#55626E;--border:#B5C0CA;
  --accent:#F2B544;--good:#1E9E7A;--warn:#C98A00;--bad:#D64545;--motion:#E07B39;--ring:#7C4DDB;
  --light:#E0A800;--off:#9AA3AD;--panel:#4A525C;
  --fl:#F4F6F8;--wt:#2A3038;--wf:#8A939D;--ws:#A9B1BA;--gl:#9AA4AE;--fut:#D6DBE0;--fuf:#B8BFC6;--stt:#E9ECEF;--stf:#D5D9DE;--hole:#D5D9DE;--sh:rgba(20,30,40,.10);
  --lawn:#EAEEE8;--bed:#E1E7DE;--pave:#ECEEF0;--street:#E2E5E8;--obt:#E6E9EC;--obf:#CBD1D7;--sun:#F2B544}
:host([data-theme="dark"]),.fcard.night{${DARK}}
.fcard.night{color:var(--text);--lawn:#121A16;--bed:#151D18;--pave:#161D23;--street:#0F1419;--obt:#202830;--obf:#1A2128}
*{box-sizing:border-box}
.stage{position:absolute;left:0;top:0;width:${DESIGN_W}px;height:${DESIGN_H}px;transform-origin:0 0;padding:16px;display:grid;gap:12px;
  grid-template-rows:112px minmax(0,1fr);background:var(--bg);color:var(--text);font-size:13px;line-height:1.3}
.card{background:var(--card);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0;overflow:hidden;position:relative}
h2{margin:0;font-size:11.5px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:8px}
.hd{display:flex;align-items:center;gap:10px;min-height:22px}
.hd .r{margin-left:auto;white-space:nowrap;font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:6px}
.ic{width:20px;height:20px;fill:currentColor;flex:none;--mdc-icon-size:20px}
h2 .ic{width:16px;height:16px;--mdc-icon-size:16px}
.num{font-variant-numeric:tabular-nums}
.pill{font-size:12px;font-weight:600;padding:3px 9px;border-radius:20px;background:var(--inner);color:var(--muted);display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.pill .ic{width:14px;height:14px;--mdc-icon-size:14px}
.pill.light{background:color-mix(in srgb,var(--light) 20%,transparent);color:var(--text)}
.pill.light .ic{color:var(--light)}
.pill.motion{background:color-mix(in srgb,var(--motion) 18%,transparent);color:var(--motion)}
.pill.good{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.pill.bad{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.pill.ring{background:color-mix(in srgb,var(--ring) 16%,transparent);color:var(--ring)}
button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.btn{height:44px;border:1.5px solid var(--border);border-radius:10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 16px;font-size:14px;font-weight:600;color:var(--text);background:var(--card);white-space:nowrap}
.btn.on{background:var(--text);color:var(--card);border-color:var(--text)}
.btn.done{border-color:var(--good);background:var(--good);color:#fff}
.btn.fail{border-color:var(--bad);background:var(--bad);color:#fff}

/* Kopf: gleich aufgebaut wie bei den anderen Karten */
.head{grid-column:1 / -1;flex-direction:row;align-items:center;gap:22px;padding:18px 24px}
.badge{width:64px;height:64px;border-radius:16px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--good) 15%,transparent);color:var(--good)}
.badge .ic{width:38px;height:38px}
.head[data-level="motion"] .badge{background:color-mix(in srgb,var(--motion) 18%,transparent);color:var(--motion)}
.head[data-level="bad"] .badge{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}
.ttl{font-size:30px;font-weight:800;letter-spacing:-.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.head[data-level="bad"] .ttl{color:var(--bad)}
.sub{font-size:14px;color:var(--muted);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.htxt{min-width:0;flex:1}
.acts{display:flex;gap:8px;flex:none}
.today{width:470px;flex:none;background:var(--inner);border-radius:10px;padding:10px 14px;align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:8px}
.today h2{font-size:11px}
.pills{display:flex;gap:6px;flex-wrap:wrap}

/* Energie und Sonne */
.stage.has-strip{grid-template-rows:112px 58px minmax(0,1fr)}
.strip{grid-column:1 / -1;flex-direction:row;align-items:stretch;gap:0;padding:0 8px}
.et{flex:1;min-width:0;display:flex;align-items:center;gap:11px;padding:0 14px;border-left:1px solid var(--line)}
.et:first-child{border-left:0}
.et.link{cursor:pointer}
.et .ic{width:26px;height:26px;color:var(--off)}
.et.on .ic{color:var(--text)}
.et.on[data-k="sun"] .ic,.et.on[data-k="solar"] .ic{color:var(--sun)}
.et div{min-width:0;display:flex;flex-direction:column;line-height:1.25}
.et b{font-size:15.5px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.et b i{font-style:normal;font-weight:600;color:var(--muted);margin-right:6px}
.et div span{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}

/* Grundriss */
.floors{display:grid;gap:12px;min-height:0;grid-column:1 / -1}
.fcard{padding:14px 10px 10px}
.fcard .hd{padding:0 4px}
.tabs{display:flex;gap:5px}
button.tab{height:28px;padding:0 11px;border-radius:999px;border:1.5px solid var(--border);background:transparent;font-size:12px;font-weight:600;color:var(--text);white-space:nowrap}
button.tab.on{background:var(--text);color:var(--card);border-color:var(--text)}
.pw{flex:1;min-height:0;width:100%;position:relative}
.pw>svg{position:absolute;inset:0;width:100%;height:100%}
/* Bilder liegen in einem eigenen SVG hinter den Nadeln, damit deren Pulsieren sie nicht neu zeichnet */
.pic{pointer-events:none;opacity:0;transition:opacity .6s;will-change:transform}
.pic .pics{isolation:isolate}
.pic .ph,.pic .lp{opacity:0;transition:opacity 1.2s}.pic .ph.on{opacity:1}
.pic .lp{mix-blend-mode:screen}
.pw.photo .pic{opacity:1}
.pw.photo .drawn,.pw.photo .sunw,.pw.photo .sunw0{display:none}
.pw.photo .rms{fill:var(--text)}
.pw.photo .plan text{stroke-width:.09px}
.plan{display:block;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.plan text{paint-order:stroke;stroke:var(--card);stroke-width:.07px;stroke-linejoin:round;font-family:Inter,Roboto,system-ui,sans-serif}
.sh{fill:var(--sh)}.fl{fill:var(--fl)}.hole{fill:var(--hole)}.stl{fill:none;stroke:var(--wf);stroke-width:.015}
.wt{fill:var(--wt)}.wf{fill:var(--wf)}.ws{fill:var(--ws)}
.gt,.gf,.gs{fill:var(--gl);opacity:.55}
.fut{fill:var(--fut);stroke:var(--wf);stroke-width:.01}.fuf,.fus{fill:var(--fuf);stroke:var(--wf);stroke-width:.008}
.stt{fill:var(--stt);stroke:var(--wf);stroke-width:.01}.stf,.sts{fill:var(--stf);stroke:var(--wf);stroke-width:.008}
.gd{stroke:none}
.gd-lawn{fill:var(--lawn)}.gd-bed{fill:var(--bed)}.gd-paving{fill:var(--pave)}.gd-terrace{fill:var(--pave);stroke:var(--line);stroke-width:.015}.gd-street{fill:var(--street)}
.obt{fill:var(--obt);stroke:var(--line);stroke-width:.012}.obf,.obs{fill:var(--obf)}
.mk{fill:none;stroke:var(--wf);stroke-width:.02}.mkf{fill:var(--stf);stroke:var(--wf);stroke-width:.015}
.rm{fill:var(--text);font-weight:650;text-anchor:middle}
.rms{fill:var(--muted);font-weight:500;text-anchor:middle;letter-spacing:.02em}
.cone{fill:var(--motion);fill-opacity:.16;stroke:var(--motion);stroke-opacity:.5;stroke-width:.02}
.cone.idle{fill:var(--off);fill-opacity:.07;stroke:var(--off);stroke-opacity:.25;stroke-dasharray:.08 .06}
.gl0{stop-color:var(--light);stop-opacity:.34}.gl1{stop-color:var(--light);stop-opacity:.04}
.night .gl0{stop-opacity:.72}.night .gl1{stop-opacity:.2}
.sunw{fill:var(--sun);opacity:.95}
.sunw0{fill:none;stroke:var(--sun);stroke-width:.3;stroke-linejoin:round;opacity:.28}
.sunh{fill:var(--sun);opacity:.2}.sunc{fill:var(--sun)}.sunr{fill:none;stroke:var(--sun);stroke-width:.06;stroke-linecap:round}
.sun.dim{opacity:.45}.sun.dim .sunh{display:none}

/* Nadeln */
.pin{--c:var(--off);cursor:pointer}
.pin.t-light{--c:var(--light)}.pin.t-motion{--c:var(--motion)}.pin.t-good{--c:var(--good)}.pin.t-bad{--c:var(--bad)}
.pin.t-warn{--c:var(--warn)}.pin.t-run{--c:var(--text)}.pin.t-ring{--c:var(--ring)}.pin.t-panel{--c:var(--panel)}
.psh{fill:var(--sh)}
.pst{stroke:var(--c);stroke-width:.022}
.phd{fill:var(--card);stroke:var(--c);stroke-width:.04}
.pic{fill:var(--c)}
.pin.on .phd{fill:var(--c)}
.pin.on .pic{fill:var(--card)}
.phalo{fill:var(--c);opacity:.22}
.ppu{fill:none;stroke:var(--c);stroke-width:.035;transform-box:fill-box;transform-origin:center;animation:pu 1.6s ease-out infinite}
@keyframes pu{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.3);opacity:0}}
.prt{fill:none;stroke:var(--c);stroke-width:.045;opacity:.25}
.prg{fill:none;stroke:var(--c);stroke-width:.055;stroke-linecap:round}
.pbo{fill:none;stroke:var(--c);stroke-width:.016}
.pbf{fill:var(--c)}
.pnm{fill:var(--text);font-weight:650}
.psb{fill:var(--c);font-weight:650}
.pin.t-run .psb,.pin.t-off .psb{fill:var(--muted)}
.pin.miss .phd{stroke-dasharray:.06 .05}
.phit{fill:transparent}
.pin.press .phd{stroke-width:.08}

/* Zentrales Steuermenü */
.ctlbtn{background:var(--text);color:var(--card);border-color:var(--text)}
.ctl{width:1220px;height:880px;background:var(--card);border-radius:16px;padding:22px 24px;display:flex;flex-direction:column;gap:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.ctl .mhd .tabs{margin-left:auto}
.ctl .mhd .tabs + .x{margin-left:12px}
.ctl button.tab{height:36px;padding:0 16px;font-size:14px}
.quick2{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.qk{height:46px}
.qk[disabled]{opacity:.45}
.qg{display:flex;align-items:center;gap:6px;background:var(--inner);border-radius:12px;padding:4px 4px 4px 14px}
.qg > span{font-size:14px;font-weight:600;margin-right:4px}
.btn.sm{height:38px;padding:0 10px;font-size:13px;gap:4px}
.btn.sm .ic{width:20px;height:20px}
.crow{gap:8px}
.scheds{display:flex;gap:10px;flex-wrap:wrap}
.sch{flex:1;min-width:480px;display:flex;align-items:center;gap:10px;background:var(--inner);border-radius:12px;padding:8px 14px}
.sch>.ic{width:24px;height:24px;color:var(--muted);flex:none}
.sch .sn{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.sch .sn b{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sch .sn span{font-size:12.5px;color:var(--muted)}
.sch .sn .err{color:var(--bad);font-weight:600}
.sch .tm{width:88px;height:44px;border:1.5px solid var(--border);border-radius:10px;background:var(--card);color:var(--text);font:700 18px Inter,Roboto,system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:center;padding:0;cursor:pointer}
.sch .btn{width:48px;padding:0;font-size:20px}
.sch.off .tm{opacity:.5}
.sch button.tg{border:0;padding:0;cursor:pointer}
.sch button.tg::after{content:'';position:absolute;inset:-10px}
.sch .tg.on{background:var(--good)}.sch .tg.fail{background:var(--bad)}
/* Ziffernblatt für die Uhrzeit: das Wall Panel hat keine eigene Tastatur */
.padbg{position:absolute;inset:0;background:rgba(10,14,18,.5);display:grid;place-items:center;z-index:2}
.pad{width:380px;background:var(--card);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none;touch-action:manipulation}
.pad:focus{outline:none}
.pad .pt{display:flex;justify-content:space-between;align-items:baseline;font-size:17px;font-weight:700}
.pad .pt span{font-size:13px;font-weight:500;color:var(--muted)}
.pad .pv{height:76px;border-radius:12px;background:var(--inner);display:flex;align-items:center;justify-content:center;font-size:46px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.pad .pv i{font-style:normal;color:var(--off)}
.pad .keys{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.pad .btn{height:66px;font-size:26px;font-weight:700;background:var(--inner);padding:0}
.pad .btn:active{border-color:var(--text)}
.pad .btn[disabled]{opacity:.35}
.pad .btn.w{font-size:16px}
.pad .btn.ok{background:var(--text);color:var(--card);border-color:var(--text)}
.pad .keys2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.crow .btn.sm{width:34px;padding:0}
.cols{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:12px}
.col{background:var(--inner);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;min-height:0}
.col h2 .cnt{margin-left:auto;font-variant-numeric:tabular-nums}
.rows{display:flex;flex-direction:column;gap:8px;overflow:auto;min-height:0}
.none{color:var(--muted);font-size:13px;padding:6px 2px}
.crow{--c:var(--off);display:flex;align-items:center;gap:10px;background:var(--card);border-radius:10px;padding:8px 10px;min-height:58px;cursor:pointer;user-select:none;-webkit-user-select:none;border:1.5px solid transparent}
.crow.t-light{--c:var(--light)}.crow.t-motion{--c:var(--motion)}.crow.t-good{--c:var(--good)}.crow.t-bad{--c:var(--bad)}
.crow.t-warn{--c:var(--warn)}.crow.t-run{--c:var(--text)}.crow.t-ring{--c:var(--ring)}.crow.t-panel{--c:var(--panel)}
.crow.on{border-color:color-mix(in srgb,var(--c) 55%,transparent)}
.crow.t-light.on{background:color-mix(in srgb,var(--light) 14%,var(--card))}
.cic{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;border:2px solid var(--c);color:var(--c)}
.crow.on .cic{background:var(--c);color:var(--card)}
.crow.miss .cic{border-style:dashed}
.cic .ic{width:20px;height:20px}
.cn{flex:1;min-width:0;display:flex;flex-direction:column}
.cn b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cn span{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crow.on .cn span,.crow.t-bad .cn span,.crow.t-motion .cn span{color:var(--c);font-weight:600}
.crow.t-run .cn span{color:var(--muted)}
.cn i{font-style:normal;font-weight:700;color:var(--muted);margin-right:6px}
.tg{width:46px;height:28px;border-radius:14px;background:var(--line);position:relative;flex:none}
.tg b{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}
.tg.on{background:var(--light)}
.tg.on b{left:21px}
.cbar{width:8px;height:34px;border-radius:3px;border:1.5px solid var(--c);position:relative;flex:none;overflow:hidden}
.cbar i{position:absolute;left:0;right:0;top:0;background:var(--c)}
.pct{font-weight:700;font-size:14px}

/* Rollo-Menü */
.over{position:absolute;inset:0;background:rgba(10,14,18,.45);display:grid;place-items:center;z-index:5}
.over[hidden]{display:none}
.menu{width:560px;background:var(--card);border-radius:16px;padding:22px 24px;display:flex;flex-direction:column;gap:16px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.mhd{display:flex;align-items:center;gap:14px}
.mhd .mi{width:48px;height:48px;border-radius:12px;background:var(--inner);display:grid;place-items:center;flex:none}
.mhd .mi .ic{width:28px;height:28px}
.mhd b{font-size:22px;font-weight:800;display:block}
.mhd span{font-size:14px;color:var(--muted)}
.mhd .x{margin-left:auto;width:44px;height:44px;border-radius:10px;border:1.5px solid var(--border);background:var(--card);display:grid;place-items:center}
.mrow{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.mrow .btn{height:56px;font-size:16px}
.mrow .btn .ic{width:26px;height:26px}
.slide{display:flex;flex-direction:column;gap:8px}
.slide .l{display:flex;justify-content:space-between;font-size:13px;color:var(--muted)}
.slide .l b{color:var(--text);font-size:15px}
.slide input{flex:1;min-width:0;height:44px;accent-color:var(--text)}
.srow{display:flex;align-items:center;gap:10px}
.btn.step{width:56px;height:48px;padding:0;font-size:17px;font-variant-numeric:tabular-nums}
.slide input::-webkit-slider-thumb{width:30px;height:30px}
.slide input::-moz-range-thumb{width:30px;height:30px}
.quick{display:flex;gap:8px}
.quick .btn{flex:1;height:40px;font-size:13px}
.sched{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);background:var(--inner);border-radius:10px;padding:10px 12px}
.sched b{color:var(--text)}
.grp{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:14px}
.grp h2{margin-bottom:2px}
.grow{display:flex;align-items:center;gap:8px}
.grow span{flex:1;font-size:14px;font-weight:600}
.grow .btn{height:40px;padding:0 14px;font-size:13px}
`;

class HaEgCard extends HTMLElement {
  setConfig(config) {
    this._config = normalizeConfig(config);
    this._sched = {};
    this._teardown();
    this._started = false;
    if (this._hass && this.isConnected) this._start();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (this.isConnected && !this._started) this._start();
    if (!old || !this._watch || this._watch.some((id) => old.states[id] !== hass.states[id]) || (old.themes && hass.themes && old.themes.darkMode !== hass.themes.darkMode)) this._queue();
  }

  getCardSize() {
    return 12;
  }

  connectedCallback() {
    if (this._hass && this._config && !this._started) this._start();
  }

  disconnectedCallback() {
    this._teardown();
    this._started = false;
  }

  _start() {
    this._started = true;
    const c = this._config;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    this.style.height = String(c.height || 'calc(100vh - var(--header-height, 56px))');
    const floors = c.floors;
    const side = floors.length <= 2 && c.layout !== 'tabs';
    this._floor = 0;
    this._vb = viewBox(floors, c.view);
    this._hasStrip = Boolean(c.energy || c.sun);
    this._pr = floors.map((fl) => projection(fl.w, fl.d, c.view, fl.level));
    const layers = floors.map((fl) => floorLayers(fl, c.view));
    const pic = (i) => (floors[i].picture ? `<svg class="pic" viewBox="${this._vb.join(' ')}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${pictureSvg(floors[i], i)}</svg>` : '');
    const plan = (i) => `<div class="pw" data-floor="${i}">${pic(i)}<svg class="plan" data-floor="${i}" viewBox="${this._vb.join(' ')}" preserveAspectRatio="xMidYMid meet">
        <g class="drawn">${layers[i].under}</g><g data-fx="${i}"></g><g class="drawn">${layers[i].scene}</g><g data-sun="${i}"></g><g>${layers[i].labels}</g><g data-pins="${i}"></g></svg></div>`;
    const tabs = floors.map((fl, i) => `<button class="tab${i ? '' : ' on'}" data-tab="${i}">${esc(fl.name)}</button>`).join('');
    const cards = side
      ? floors.map((fl, i) => `<div class="card fcard"><div class="hd"><h2>${esc(fl.title)}</h2><span class="r" data-fsum="${i}"></span></div>${plan(i)}</div>`).join('')
      : `<div class="card fcard"><div class="hd"><div class="tabs">${tabs}</div><span class="r" data-fsum="all"></span></div>${floors.map((_, i) => plan(i)).join('')}</div>`;
    const ctl = c.control === false ? '' : `<button class="btn ctlbtn" id="ctlbtn">${svg(I.grid)}Alles steuern</button>`;
    const acts = ctl + (c.actions || []).map((a, i) => `<button class="btn" data-act="${i}">${icon(a.icon, I.blinds)}${esc(a.name || '')}</button>`).join('');

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="stage${this._hasStrip ? ' has-strip' : ''}">
      <div class="card head" id="head"><div class="badge" id="badge"></div><div class="htxt"><div class="ttl" id="ttl"></div><div class="sub" id="sub"></div></div>
        ${acts ? `<div class="acts">${acts}</div>` : ''}
        <div class="today"><h2>${esc(c.title)} · jetzt</h2><div class="pills" id="pills"></div></div>
      </div>
      ${this._hasStrip ? '<div class="card strip" id="strip"></div>' : ''}
      <div class="floors" style="grid-template-columns:${side ? `repeat(${floors.length},minmax(0,1fr))` : '1fr'}">${cards}</div>
      <div class="over" id="over" hidden></div>
    </div>`;

    const $ = (s) => this.shadowRoot.querySelector(s);
    this._el = { stage: $('.stage'), head: $('#head'), badge: $('#badge'), ttl: $('#ttl'), sub: $('#sub'), pills: $('#pills'), strip: $('#strip'), over: $('#over') };
    this._plans = [...this.shadowRoot.querySelectorAll('svg.plan')];
    this._side = side;
    this.shadowRoot.querySelectorAll('.pic image').forEach((im) => {
      im.addEventListener('load', () => {
        im.dataset.ok = im.getAttribute('href');
        delete im.dataset.failed;
        this._queue();
      });
      im.addEventListener('error', () => {
        if (!im.dataset.failed) console.warn('ha-eg-card: Bild nicht geladen, neuer Versuch alle 30 Sekunden:', im.getAttribute('href'));
        im.dataset.failed = String(performance.now());
      });
    });
    if (!side) this._showFloor(0);

    // Welche Entitäten verändern das Bild?
    const ids = new Set();
    for (const fl of floors) {
      for (const m of fl.markers) for (const k of ['entity', 'value', 'status', 'operation', 'progress', 'finish', 'schedule', 'power']) if (m[k]) ids.add(m[k]);
    }
    if (c.energy) for (const k of ['solar', 'soc', 'battery', 'house', 'grid_import', 'grid_export']) if (c.energy[k]) ids.add(c.energy[k]);
    if (c.sun) ids.add(c.sun.entity || 'sun.sun');
    for (const s of c.schedules) for (const k of ['automation', 'time']) if (s[k]) ids.add(s[k]);
    if (c.sun && c.sun.weather) ids.add(c.sun.weather);
    if (c.snow && c.snow.entity) ids.add(c.snow.entity);
    this._watch = [...ids];

    this._wirePins();
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this._showFloor(Number(b.dataset.tab))));
    this.shadowRoot.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => this._action(b, c.actions[Number(b.dataset.act)])));
    this._el.over.addEventListener('click', (e) => {
      if (e.target === this._el.over) this._closeMenu();
    });
    const cb = this.shadowRoot.querySelector('#ctlbtn');
    if (cb) cb.addEventListener('click', () => this._openControl());
    if (this._el.strip) this._el.strip.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('.et.link');
      if (t) this._navigate(c.energy.navigation_path);
    });

    this._timers = [setInterval(() => this._queue(), 30000)];
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._fit());
      this._ro.observe(this);
    }
    this._fit();
    this._queue();
  }

  /** Die Entwurfsfläche 1280 × 1024 als Ganzes auf die verfügbare Größe skalieren und mittig setzen. */
  _fit() {
    const stage = this._el && this._el.stage;
    if (!stage) return;
    const w = this.clientWidth;
    const h = this.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / DESIGN_W, h / DESIGN_H);
    stage.style.transform = `translate(${Math.max(0, (w - DESIGN_W * k) / 2)}px, ${Math.max(0, (h - DESIGN_H * k) / 2)}px) scale(${k})`;
  }

  _teardown() {
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    (this._timers || []).forEach(clearInterval);
    this._timers = [];
    clearTimeout(this._menuT);
    clearTimeout(this._holdT);
    cancelAnimationFrame(this._raf);
    // Sonst wartet _queue ewig auf das abgebrochene Bild und die Karte bliebe leer
    this._raf = 0;
    this._el = null;
  }

  _queue() {
    if (this._raf) return;
    const run = () => {
      this._raf = 0;
      this._render();
    };
    this._raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(run) : setTimeout(run, 0);
  }

  _showFloor(i) {
    this._floor = i;
    this._plans.map((p) => p.parentNode).forEach((p) => {
      p.style.display = Number(p.dataset.floor) === i ? '' : 'none';
    });
    this.shadowRoot.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', Number(b.dataset.tab) === i));
  }

  /** Jahreszeit fürs Bild. Merkt sich im Browser, wann es zuletzt geschneit hat, damit der Schnee liegen bleibt. */
  _season(now) {
    const c = this._config;
    if (c.season && c.season !== 'auto') return c.season;
    const key = 'ha-eg-card-schnee';
    let last = 0;
    try {
      last = Number(localStorage.getItem(key)) || 0;
    } catch (e) { /* ohne Speicher zählt nur das aktuelle Wetter */ }
    const s = snowState(c.snow, c.sun && c.sun.weather, this._hass.states, now, last);
    if (s.falling) {
      try {
        localStorage.setItem(key, String(now.getTime()));
      } catch (e) { /* siehe oben */ }
    }
    return s.snow ? 'snow' : seasonOf(now);
  }

  /** Bild und Lichtebenen eines Geschosses. Lädt nur, was gerade gebraucht wird. Liefert true, wenn ein Bild steht. */
  _picture(fi, season, time) {
    const fl = this._config.floors[fi];
    if (!fl.picture) return false;
    const wrap = this._plans[fi].parentNode;
    const ok = (im, url) => im.dataset.ok === url;
    const load = (im, url) => {
      if (im.getAttribute('href') !== url) {
        delete im.dataset.failed;
        im.setAttribute('href', url);
      } else if (im.dataset.failed && performance.now() - Number(im.dataset.failed) > 25000) {
        // Home Assistant war kurz nicht erreichbar (Neustart, WLAN): noch einmal laden, sonst bliebe das gezeichnete Haus stehen.
        im.dataset.failed = String(performance.now());
        im.removeAttribute('href');
        im.setAttribute('href', url);
      }
      return ok(im, url);
    };
    // Zwei Bilder übereinander: Das neue lädt verdeckt und wird erst dann übergeblendet.
    // Bis dahin (oder bei falscher Adresse) bleibt das alte bzw. das gezeichnete Haus stehen.
    const [low, top] = wrap.querySelectorAll('.ph');
    const url = pictureUrl(fl.picture, season, time);
    const shown = top.classList.contains('on') ? top : low;
    if (!ok(shown, url)) {
      const next = shown === low ? top : low;
      const first = !wrap.classList.contains('photo');
      if (load(first ? low : next, url)) {
        top.classList.toggle('on', !first && next === top);
        wrap.classList.add('photo');
      }
    } else wrap.classList.add('photo');
    fl.markers.forEach((m, mi) => {
      if (!m.light_picture) return;
      const o = lampOpacity(this._hass.states[m.entity], time);
      const lp = wrap.querySelector(`[data-lamp="${mi}"]`);
      if (o && !load(lp, m.light_picture)) return;
      lp.style.opacity = o;
    });
    return wrap.classList.contains('photo');
  }

  // ---------- Antippen und Halten ----------

  _marker(key) {
    const [fi, mi] = String(key).split('-').map(Number);
    const fl = this._config.floors[fi];
    return fl && fl.markers[mi];
  }

  _wirePins() {
    const hold = Number(this._config.hold_ms) || 500;
    for (const p of this._plans) {
      p.addEventListener('pointerdown', (e) => {
        const g = e.target.closest && e.target.closest('.pin');
        if (!g) return;
        this._press = { g, key: g.dataset.pin, held: false };
        g.classList.add('press');
        clearTimeout(this._holdT);
        this._holdT = setTimeout(() => {
          if (!this._press) return;
          this._press.held = true;
          g.classList.remove('press');
          const m = this._marker(this._press.key);
          if (m && m.entity) this._moreInfo(m.entity);
        }, hold);
      });
      const end = (fire) => () => {
        clearTimeout(this._holdT);
        const pr = this._press;
        this._press = null;
        if (!pr) return;
        pr.g.classList.remove('press');
        if (fire && !pr.held) this._tap(this._marker(pr.key));
      };
      p.addEventListener('pointerup', end(true));
      p.addEventListener('pointercancel', end(false));
      p.addEventListener('pointerleave', end(false));
    }
  }

  _tap(m) {
    if (!m) return;
    const st = m.entity ? this._hass.states[m.entity] : null;
    const type = markerType(m, st);
    const act = tapAction(m, type);
    if (act === 'toggle' && m.entity) {
      const domain = m.entity.split('.')[0];
      return this._call(['light', 'switch', 'fan', 'input_boolean'].includes(domain) ? domain : 'homeassistant', 'toggle', { entity_id: m.entity });
    }
    if (act === 'menu' && type === 'cover') return this._openMenu(m);
    if (act === 'navigate' && m.navigation_path) {
      return this._navigate(m.navigation_path);
    }
    if (act === 'more-info' && m.entity) this._moreInfo(m.entity);
    return null;
  }

  _navigate(path) {
    history.pushState(null, '', path);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    return null;
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  async _action(btn, a) {
    if (!a || !a.service) return;
    const [domain, service] = String(a.service).split('.');
    const ok = await this._call(domain, service, { ...(a.entity ? { entity_id: a.entity } : {}), ...(a.data || {}) });
    btn.classList.add(ok ? 'done' : 'fail');
    setTimeout(() => btn.classList.remove('done', 'fail'), 1500);
  }

  async _call(domain, service, data) {
    try {
      await this._hass.callService(domain, service, data);
      return true;
    } catch (e) {
      console.warn('ha-eg-card:', domain, service, e);
      return false;
    }
  }

  // ---------- Rollo-Menü ----------

  _openMenu(m) {
    this._menu = m;
    this._renderMenu(true);
    this._el.over.hidden = false;
    this._armMenuClose();
  }

  _armMenuClose(sec) {
    clearTimeout(this._menuT);
    const s = sec || Number(this._config.menu_close_s) || 20;
    this._menuT = setTimeout(() => this._closeMenu(), s * 1000);
  }

  _closeMenu() {
    clearTimeout(this._menuT);
    this._menu = null;
    this._ctl = null;
    this._pad = null;
    if (this._el) {
      this._el.over.hidden = true;
      this._el.over.innerHTML = '';
    }
  }

  _renderMenu(build) {
    const m = this._menu;
    const e = this._el;
    if (!m || !e) return;
    const h = this._hass;
    const st = h.states[m.entity];
    const pos = coverPosition(st);
    const moving = st && (st.state === 'opening' || st.state === 'closing');
    const stateText = !st ? 'fehlt' : st.state === 'unavailable' ? 'nicht erreichbar' : moving ? (st.state === 'opening' ? 'fährt hoch …' : 'fährt runter …') : pos === null ? st.state : pos === 100 ? 'ganz offen' : pos === 0 ? 'ganz zu' : `${Math.round(pos)} % offen`;
    if (!build) {
      const s = e.over.querySelector('#mstate');
      if (s) s.textContent = stateText;
      const v = e.over.querySelector('#mval');
      const r = e.over.querySelector('#mrange');
      if (v && r && pos !== null && !this._dragging) {
        r.value = String(Math.round(pos));
        v.textContent = `${Math.round(pos)} %`;
      }
      const sc = e.over.querySelector('#msched');
      if (sc && m.schedule) sc.textContent = valueText(h.states[m.schedule]) || 'kein Zeitplan';
      return;
    }
    const feat = Number(st && st.attributes && st.attributes.supported_features) || 0;
    const canPos = pos !== null && (feat & 4 || (st && st.attributes && st.attributes.current_position !== undefined));
    const groups = (m.groups || this._config.cover_groups || []).filter((g) => g && g.entity);
    e.over.innerHTML = `<div class="menu" role="dialog">
      <div class="mhd"><div class="mi">${svg(I.blinds)}</div><div><b>${esc(m.name || m.entity)}</b><span id="mstate">${esc(stateText)}</span></div><button class="x" data-m="close" aria-label="Schließen">${svg(I.close)}</button></div>
      <div class="mrow"><button class="btn" data-m="open">${svg(I.up)}Auf</button><button class="btn" data-m="stop">${svg(I.stop)}Stopp</button><button class="btn" data-m="close_cover">${svg(I.down)}Zu</button></div>
      ${canPos ? `<div class="slide"><div class="l"><span>Wie weit offen?</span><b class="num" id="mval">${Math.round(pos)} %</b></div><div class="srow"><button class="btn step" data-step="-1" aria-label="1 % weiter zu">−1</button><input type="range" min="0" max="100" step="1" value="${Math.round(pos)}" id="mrange"><button class="btn step" data-step="1" aria-label="1 % weiter auf">+1</button></div>
        <div class="quick">${[25, 50, 75].map((p) => `<button class="btn" data-pos="${p}">${p} % offen</button>`).join('')}</div></div>` : ''}
      ${m.schedule ? `<div class="sched">${svg(I.clock)}<span>Zeitplan: <b id="msched">${esc(valueText(h.states[m.schedule]) || 'kein Zeitplan')}</b></span></div>` : ''}
      ${groups.length ? `<div class="grp"><h2>Mehrere auf einmal</h2>${groups.map((g, i) => `<div class="grow"><span>${esc(g.name || g.entity)}</span><button class="btn" data-g="${i}" data-s="open_cover">${svg(I.up)}Auf</button><button class="btn" data-g="${i}" data-s="stop_cover">${svg(I.stop)}</button><button class="btn" data-g="${i}" data-s="close_cover">${svg(I.down)}Zu</button></div>`).join('')}</div>` : ''}
    </div>`;
    const id = { entity_id: m.entity };
    const flash = async (btn, p) => {
      this._armMenuClose();
      const ok = await p;
      btn.classList.add(ok ? 'done' : 'fail');
      setTimeout(() => btn.classList.remove('done', 'fail'), 1200);
    };
    e.over.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.m;
      if (k === 'close') return this._closeMenu();
      const svc = { open: 'open_cover', stop: 'stop_cover', close_cover: 'close_cover' }[k];
      return flash(b, this._call('cover', svc, id));
    }));
    e.over.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', 'set_cover_position', { ...id, position: Number(b.dataset.pos) }))));
    e.over.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', b.dataset.s, { entity_id: groups[Number(b.dataset.g)].entity }))));
    const r = e.over.querySelector('#mrange');
    if (r) {
      const v = e.over.querySelector('#mval');
      r.addEventListener('input', () => {
        this._dragging = true;
        v.textContent = `${r.value} %`;
        this._armMenuClose();
      });
      r.addEventListener('change', () => {
        this._dragging = false;
        this._call('cover', 'set_cover_position', { ...id, position: Number(r.value) });
      });
      // Feinschritte: jedes Tippen ±1 %, gefahren wird erst, wenn eine Weile nicht mehr getippt wurde
      e.over.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
        const nv = Math.max(0, Math.min(100, Number(r.value) + Number(b.dataset.step)));
        r.value = String(nv);
        v.textContent = `${nv} %`;
        this._dragging = true;
        this._armMenuClose();
        clearTimeout(this._stepT);
        this._stepT = setTimeout(() => {
          this._dragging = false;
          this._call('cover', 'set_cover_position', { ...id, position: nv });
        }, 900);
      }));
    }
  }

  // ---------- Zentrales Steuermenü: alles nach Art sortiert, ohne Suchen im Plan ----------

  _openControl() {
    this._menu = null;
    this._ctl = { floor: 'all' };
    this._el.over.hidden = false;
    this._renderControl();
    this._armMenuClose(Math.max(60, Number(this._config.menu_close_s) || 20));
  }

  _controlItems(now) {
    const h = this._hass;
    const c = this._config;
    const out = [];
    c.floors.forEach((fl, fi) => fl.markers.forEach((m, mi) => {
      if (!m.entity && !m.navigation_path) return;
      const s = markerState(m, h.states, now, { recent_s: c.recent_s });
      out.push({ m, s, fi, key: `${fi}-${mi}`, floor: fl.name });
    }));
    return out;
  }

  /** Eine Zeile je Zeitplan: Uhrzeit verstellen, Automation ein- und ausschalten. */
  _scheduleRow(s, i) {
    const st = scheduleState(s, this._hass.states);
    const p = this._sched[i] || {};
    const min = p.minutes === undefined ? st.minutes : p.minutes;
    const info = p.error || st.missing;
    const sub = info ? `<span class="err">${esc(info)}</span>` : `<span>${esc([s.days, st.on === false ? 'ausgeschaltet' : ''].filter(Boolean).join(' · ') || 'täglich')}</span>`;
    const time = s.time && min !== null
      ? `<button class="btn" data-sd="${i}" data-by="-5" aria-label="5 Minuten früher">−</button><button class="tm" data-st="${i}" data-min="${min}" aria-label="Uhrzeit ${esc(s.name)} eingeben">${formatTime(min)}</button><button class="btn" data-sd="${i}" data-by="5" aria-label="5 Minuten später">+</button>`
      : '';
    const sw = st.on !== null ? `<button class="tg${st.on ? ' on' : ''}" role="switch" aria-checked="${st.on}" aria-label="${esc(s.name)}" data-sw="${i}"><b></b></button>` : '';
    return `<div class="sch${st.on === false ? ' off' : ''}">${svg(I.clock)}<div class="sn"><b>${esc(s.name)}</b>${sub}</div>${time}${sw}</div>`;
  }

  /** Neue Uhrzeit sofort anzeigen und erst speichern, wenn kurz nicht mehr getippt wurde. */
  _setSchedule(i, minutes) {
    const old = this._sched[i];
    if (old) clearTimeout(old.timer);
    const p = { minutes: parseTime(formatTime(minutes)) };
    this._sched[i] = p;
    const done = (error) => {
      if (this._sched[i] !== p) return;
      if (error) this._sched[i] = { error };
      else delete this._sched[i];
      if (this._ctl) this._renderControl();
    };
    p.timer = setTimeout(async () => {
      const ok = await this._call('input_datetime', 'set_datetime', { entity_id: this._config.schedules[i].time, time: `${formatTime(p.minutes)}:00` });
      // Kurz warten, bis Home Assistant den neuen Wert meldet, sonst springt die Anzeige zurück
      if (ok) p.timer = setTimeout(done, 1500);
      else done('Nicht gespeichert');
    }, 800);
    this._renderControl();
  }

  /** Ziffernblatt über „Alles steuern“. Eine angeschlossene Tastatur geht ebenso (Ziffern, Rücktaste, Enter, Esc). */
  _openPad(i, old, keep) {
    const bg = document.createElement('div');
    const p = { digits: '' };
    this._pad = p;
    bg.className = 'padbg';
    bg.innerHTML = `<div class="pad" role="dialog" aria-label="Uhrzeit eingeben" tabindex="-1">
      <div class="pt">${esc(this._config.schedules[i].name)}<span>bisher ${formatTime(old)}</span></div>
      <div class="pv" aria-live="polite"></div>
      <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => `<button class="btn" data-d="${d}">${d}</button>`).join('')}<button class="btn w" data-d="clear">Leeren</button><button class="btn" data-d="0">0</button><button class="btn" data-d="back" aria-label="Letzte Ziffer löschen">⌫</button></div>
      <div class="keys2"><button class="btn w" data-d="cancel">Abbrechen</button><button class="btn w ok" data-d="ok">Übernehmen</button></div>
    </div>`;
    const draw = () => {
      const t = p.digits;
      const at = (n) => t[n] || '<i>–</i>';
      bg.querySelector('.pv').innerHTML = `<span>${at(0)}${at(1)}:${at(2)}${at(3)}</span>`;
      bg.querySelectorAll('[data-d]').forEach((b) => {
        const d = b.dataset.d;
        b.disabled = d === 'ok' ? padMinutes(t) === null : d === 'back' || d === 'clear' ? !t : d !== 'cancel' && padDigit(t, d) === null;
      });
    };
    const press = (d) => {
      keep();
      if (d === 'cancel' || d === 'ok') {
        const min = d === 'ok' ? padMinutes(p.digits) : null;
        if (d === 'ok' && min === null) return;
        this._pad = null;
        bg.remove();
        if (min !== null && min !== old) this._setSchedule(i, min);
        else this._renderControl();
        return;
      }
      if (d === 'clear') p.digits = '';
      else if (d === 'back') p.digits = p.digits.slice(0, -1);
      else p.digits = padDigit(p.digits, d) || p.digits;
      draw();
    };
    bg.addEventListener('click', (ev) => {
      if (ev.target === bg) return press('cancel');
      const b = ev.target.closest('[data-d]');
      if (!b) return;
      press(b.dataset.d);
      // Der Knopf kann jetzt gesperrt sein und nähme dann keine Tasten mehr an
      if (this._pad === p && ev.detail) bg.querySelector('.pad').focus({ preventScroll: true });
    });
    bg.addEventListener('keydown', (ev) => {
      const d = /^\d$/.test(ev.key) ? ev.key : { Backspace: 'back', Escape: 'cancel' }[ev.key] || (ev.key === 'Enter' && !ev.target.closest('button') ? 'ok' : null);
      // Sonst löst Home Assistant mit denselben Tasten eigene Kurzbefehle aus
      ev.stopPropagation();
      if (d) { ev.preventDefault(); press(d); }
    });
    this._el.over.appendChild(bg);
    draw();
    bg.querySelector('.pad').focus({ preventScroll: true });
  }

  _renderControl() {
    const e = this._el;
    const st = this._ctl;
    if (!e || !st) return;
    // Nicht neu zeichnen, solange jemand eine Uhrzeit eintippt
    if (this._pad) return;
    const c = this._config;
    const now = new Date();
    const all = this._controlItems(now);
    const items = all.filter((it) => st.floor === 'all' || String(it.fi) === st.floor);
    const groups = [
      ['Licht', I.bulb, items.filter((it) => it.s.type === 'light')],
      ['Rollos', I.blinds, items.filter((it) => it.s.type === 'cover')],
      ['Geräte', I.washer, items.filter((it) => ['appliance', 'switch', 'info'].includes(it.s.type))],
      ['Türen, Fenster, Bewegung', I.door, items.filter((it) => ['opening', 'motion', 'bell'].includes(it.s.type))],
    ];
    const multi = c.floors.length > 1;
    const row = (it) => {
      const { m, s } = it;
      // In der Spalte steht die Art schon in der Überschrift: „Rollo links“ → „links“, „Licht Clara“ → „Clara“.
      const raw = String(m.name || m.entity);
      const cut = { cover: /^(rollo|rollladen|rolladen|jalousie)\s+/i, light: /^(licht|lampe)\s+/i }[s.type];
      const short = cut ? raw.replace(cut, '') : raw;
      const name = esc(short ? short.charAt(0).toUpperCase() + short.slice(1) : raw);
      const where = multi ? `<i>${esc(it.floor)}</i>` : '';
      const state = s.sub || (['light', 'switch', 'appliance'].includes(s.type) ? 'aus' : s.type === 'cover' ? 'offen' : s.type === 'opening' ? 'zu' : s.type === 'motion' ? 'ruhig' : '');
      let ctl = '';
      if (s.type === 'light') ctl = `<span class="tg${s.active ? ' on' : ''}"><b></b></span>`;
      else if (s.type === 'cover') ctl = `<span class="cbar"><i style="height:${Math.round((s.bar || 0) * 100)}%"></i></span><button class="btn sm" data-cv="${it.key}" data-s="open_cover" aria-label="Auf">${svg(I.up)}</button><button class="btn sm" data-cv="${it.key}" data-s="close_cover" aria-label="Zu">${svg(I.down)}</button>`;
      else if (s.ring !== null && s.ring !== undefined) ctl = `<span class="pct num">${Math.round(s.ring * 100)} %</span>`;
      return `<div class="crow t-${s.tone}${s.active ? ' on' : ''}${s.missing ? ' miss' : ''}" data-ck="${it.key}"><span class="cic">${svg(ICON_PATH(m, s.type))}</span><span class="cn"><b>${name}</b><span>${where}${esc(state)}</span></span>${ctl}</div>`;
    };
    const lightsOn = all.filter((it) => it.s.type === 'light' && it.s.active);
    const quick = [
      `<button class="btn qk" data-q="lights"${lightsOn.length ? '' : ' disabled'}>${svg(I.bulb)}Alle Lichter aus${lightsOn.length ? ` (${lightsOn.length})` : ''}</button>`,
      ...(c.cover_groups || []).map((g, i) => `<span class="qg"><span>${esc(g.name || g.entity)}</span><button class="btn sm" data-qg="${i}" data-s="open_cover">${svg(I.up)}Auf</button><button class="btn sm" data-qg="${i}" data-s="close_cover">${svg(I.down)}Zu</button></span>`),
    ];
    const tabs = multi ? `<div class="tabs"><button class="tab${st.floor === 'all' ? ' on' : ''}" data-cf="all">Alle</button>${c.floors.map((fl, i) => `<button class="tab${st.floor === String(i) ? ' on' : ''}" data-cf="${i}">${esc(fl.name)}</button>`).join('')}</div>` : '';
    e.over.innerHTML = `<div class="ctl" role="dialog">
      <div class="mhd"><div class="mi">${svg(I.grid)}</div><div><b>Alles steuern</b><span>Antippen schaltet · halten zeigt Details</span></div>${tabs}<button class="x" data-m="close" aria-label="Schließen">${svg(I.close)}</button></div>
      <div class="quick2">${quick.join('')}</div>
      ${c.schedules.length ? `<div class="scheds">${c.schedules.map((s, i) => this._scheduleRow(s, i)).join('')}</div>` : ''}
      <div class="cols">${groups.map(([t, ic, list]) => `<div class="col"><h2>${svg(ic)}${esc(t)}<span class="cnt">${list.length}</span></h2><div class="rows">${list.length ? list.map(row).join('') : '<div class="none">nichts hier</div>'}</div></div>`).join('')}</div>
    </div>`;
    const keep = () => this._armMenuClose(Math.max(60, Number(c.menu_close_s) || 20));
    e.over.querySelector('[data-m="close"]').addEventListener('click', () => this._closeMenu());
    e.over.querySelectorAll('[data-cf]').forEach((b) => b.addEventListener('click', () => { st.floor = b.dataset.cf; keep(); this._renderControl(); }));
    const flash = async (b, p) => { keep(); const ok = await p; b.classList.add(ok ? 'done' : 'fail'); setTimeout(() => b.classList.remove('done', 'fail'), 1200); };
    e.over.querySelectorAll('[data-cv]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); flash(b, this._call('cover', b.dataset.s, { entity_id: this._marker(b.dataset.cv).entity })); }));
    e.over.querySelectorAll('[data-qg]').forEach((b) => b.addEventListener('click', () => flash(b, this._call('cover', b.dataset.s, { entity_id: c.cover_groups[Number(b.dataset.qg)].entity }))));
    e.over.querySelectorAll('[data-sd]').forEach((b) => b.addEventListener('click', () => {
      keep();
      const i = Number(b.dataset.sd);
      this._setSchedule(i, Number(e.over.querySelector(`[data-st="${i}"]`).dataset.min) + Number(b.dataset.by));
    }));
    e.over.querySelectorAll('[data-st]').forEach((f) => {
      f.addEventListener('click', () => { keep(); this._openPad(Number(f.dataset.st), Number(f.dataset.min), keep); });
    });
    e.over.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
      const s = c.schedules[Number(b.dataset.sw)];
      flash(b, this._call('automation', b.classList.contains('on') ? 'turn_off' : 'turn_on', { entity_id: s.automation }));
    }));
    const q = e.over.querySelector('[data-q="lights"]');
    if (q) q.addEventListener('click', () => flash(q, Promise.all(lightsOn.map((it) => { const d = it.m.entity.split('.')[0]; return this._call(['light', 'switch'].includes(d) ? d : 'homeassistant', 'turn_off', { entity_id: it.m.entity }); })).then((r) => r.every(Boolean))));
    const hold = Number(c.hold_ms) || 500;
    e.over.querySelectorAll('[data-ck]').forEach((r) => {
      let t = null;
      let held = false;
      r.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('button')) return;
        held = false;
        t = setTimeout(() => { held = true; const m = this._marker(r.dataset.ck); if (m && m.entity) this._moreInfo(m.entity); }, hold);
      });
      r.addEventListener('pointerup', (ev) => {
        if (ev.target.closest('button')) return;
        clearTimeout(t);
        if (held) return;
        keep();
        const m = this._marker(r.dataset.ck);
        const type = markerType(m, m.entity ? this._hass.states[m.entity] : null);
        if (type === 'cover') { this._ctl = null; this._openMenu(m); return; }
        this._tap(m);
      });
      r.addEventListener('pointerleave', () => clearTimeout(t));
    });
  }

  // ---------- Zeichnen ----------

  _render() {
    const h = this._hass;
    const c = this._config;
    const e = this._el;
    if (!h || !e) return;
    const now = new Date();
    this._dark = isDark(c.theme, h.themes, this._dark);
    this.setAttribute('data-theme', this._dark ? 'dark' : 'light');
    const opts = { recent_s: c.recent_s };

    const ov = overview(c.floors, h.states, now, opts);
    e.head.dataset.level = ov.level;
    e.badge.innerHTML = svg(ov.level === 'bad' ? I.alert : ov.level === 'motion' ? I.walk : I.shield);
    e.ttl.textContent = ov.headline;
    e.sub.textContent = ov.sub;
    const pills = [];
    pills.push(ov.lights.length ? `<span class="pill light">${svg(I.bulb)}${ov.lights.length} ${ov.lights.length === 1 ? 'Licht' : 'Lichter'} an</span>` : '<span class="pill">Alle Lichter aus</span>');
    pills.push(ov.open.length ? `<span class="pill bad">${svg(I.door)}${ov.open.length} offen</span>` : '<span class="pill good">Türen und Fenster zu</span>');
    if (ov.motion.length) pills.push(`<span class="pill motion">${svg(I.walk)}Bewegung</span>`);
    if (ov.ring.length) pills.push('<span class="pill ring">Klingel</span>');
    if (ov.covers) pills.push(`<span class="pill">${svg(I.blinds)}${ov.coversClosed ? `${ov.coversClosed} von ${ov.covers} Rollos unten` : ov.coversPartly ? 'Rollos teils unten' : 'Rollos oben'}</span>`);
    if (ov.running.length) pills.push(`<span class="pill">${svg(I.washer)}${ov.running.join(', ')} läuft</span>`);
    if (ov.missing) pills.push(`<span class="pill bad">${ov.missing} ohne Verbindung</span>`);
    e.pills.innerHTML = pills.join('');

    const sun = sunState(c.sun, h.states);
    // Nachtansicht: folgt der Sonne, mit night: false aus, mit night: true immer an
    const night = c.night === true || (c.night !== false && Boolean(sun && sun.night));
    this.shadowRoot.querySelectorAll('.fcard').forEach((k) => k.classList.toggle('night', night));
    if (e.strip) {
      const link = c.energy && c.energy.navigation_path;
      const tiles = [...energyTiles(c.energy, h.states), sunTile(sun, now)].filter(Boolean);
      const ic = { solar: I.solar, battery: I.battery, house: I.house, grid: I.grid2, sun: I.sun };
      e.strip.innerHTML = tiles.map((t) => `<div class="et${t.on ? ' on' : ''}${link && t.key !== 'sun' ? ' link' : ''}" data-k="${t.key}">${svg(ic[t.key])}<div><b><i>${esc(t.name)}</i>${esc(t.value)}</b><span>${esc(t.sub)}</span></div></div>`).join('');
    }

    const season = this._season(now);
    const time = pictureTime(sun, night);
    c.floors.forEach((fl, fi) => {
      const pr = this._pr[fi];
      const photo = this._picture(fi, season, time);
      const fx = [];
      const pins = [];
      let lights = 0;
      const st = fl.markers.map((m) => markerState(m, h.states, now, opts));
      const lay = labelLayout(fl, st, pr, c.view);
      fl.markers.forEach((m, mi) => {
        const s = st[mi];
        if (s.type === 'light' && s.active) lights++;
        if (m.glow && !(photo && m.light_picture) && s.active && s.type === 'light') fx.push(glowSvg(m, pr, `g${fi}-${mi}`));
        if (m.cone && (s.active || m.cone.always)) fx.push(coneSvg(m, pr, s.active ? '' : 'idle'));
        pins.push(pinSvg(m, s, pr, c.view, `${fi}-${mi}`, lay[mi]));
      });
      const plan = this._plans[fi];
      plan.querySelector(`[data-fx="${fi}"]`).innerHTML = fx.join('');
      plan.querySelector(`[data-sun="${fi}"]`).innerHTML = sun ? sunWindowsSvg(fl, sun, pr, c.view) + sunSvg(fl, sun, pr, this._vb) : '';
      plan.querySelector(`[data-pins="${fi}"]`).innerHTML = pins.join('');
      const sum = this.shadowRoot.querySelector(`[data-fsum="${fi}"]`);
      if (sum) sum.innerHTML = lights ? `<span class="pill light">${svg(I.bulb)}${lights} an</span>` : fi === 0 ? 'Antippen schaltet · halten zeigt Details' : '';
    });
    const all = this.shadowRoot.querySelector('[data-fsum="all"]');
    if (all) all.textContent = 'Antippen schaltet · halten zeigt Details';
    if (this._menu) this._renderMenu(false);
    if (this._ctl) this._renderControl();
  }

  static getStubConfig() {
    return {
      floors: [{
        name: 'EG',
        size: [8, 10],
        walls: [{ from: [0, 5], to: [8, 5.15], gaps: [[3.5, 4.5]] }],
        rooms: [{ name: 'Wohnen', pos: [4, 2.5] }, { name: 'Küche', pos: [4, 7.5] }],
        markers: [],
      }],
    };
  }
}

if (!customElements.get('ha-eg-card')) {
  customElements.define('ha-eg-card', HaEgCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: 'ha-eg-card',
    name: 'ha-eg-card',
    description: 'Grundriss als 3-D-Puppenhaus mit allen Lichtern, Rollos, Türen, Bewegungsmeldern und Geräten an ihrem Platz. Antippen schaltet, halten zeigt Details.',
  });
  console.info(`%c ha-eg-card ${VERSION} `, 'background:#F2B544;color:#0F1418;border-radius:3px');
}
