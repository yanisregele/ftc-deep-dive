/** Original code-native pixel atlas; one set of symbols, reused by every prop. */
export function SoilSection() {
  return <svg data-soil aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <path id="soil-tunnel" data-tunnel />
      <mask id="soil-cutout"><rect width="100%" height="100%" fill="white"/><use href="#soil-tunnel" fill="black"/></mask>
      <linearGradient id="soil-depth" x2="0" y2="1"><stop stopColor="#82603d"/><stop offset=".38" stopColor="#59402d"/><stop offset="1" stopColor="#302116"/></linearGradient>
      <pattern id="soil-grain" width="264" height="228" patternUnits="userSpaceOnUse"><path d="M16 28h12v5H16zM94 140h16v6H94zM182 64h8v4h-8zM222 196h16v8h-16zM60 196h6v6h-6zM164 178h10v4h-10zM40 104h14v4H40z" fill="#c09b6a" opacity=".4"/><path d="M148 24h24v8h8v12h-8v4h-24v-8h-8V28h8zM12 160h16v8h8v8H12v-8H6v-8z" fill="#777365"/><path d="M148 24h24v6h-24zM12 160h16v4H12z" fill="#b3aa89"/><path d="M222 102h16v6h-16zM72 40h8v8h-8z" fill="#3b281b"/></pattern>
      <pattern id="soil-roots" width="640" height="680" patternUnits="userSpaceOnUse"><path d="M80 0v42h18v64H82v42h20v48H88v58h24v52h-12v52h20v46M98 108h48v24h36v46h34M88 240H54v30H28v42M406 0v60h-20v50h22v62h-14v38h22v58h-18v70h20v44M408 160h42v22h40v42h28M398 282h-42v38h-32v34" fill="none" stroke="#b39656" strokeWidth="9"/><path d="M80 0v42h18v64M406 0v60h-20v50" fill="none" stroke="#e1bc70" strokeWidth="4"/></pattern>
      <linearGradient id="shaft-light" x2="1" y2="0"><stop stopColor="#160f0d"/><stop offset=".5" stopColor="#352317"/><stop offset="1" stopColor="#160f0d"/></linearGradient>
    </defs>
    <g mask="url(#soil-cutout)"><rect width="100%" height="100%" fill="url(#soil-depth)"/><rect width="100%" height="100%" fill="url(#soil-grain)"/>
    <g fill="none" strokeLinecap="square">{Array.from({length:18},(_,i)=><path key={i} data-root-stem={i} stroke={i%3 ? "#a1854f" : "#d2ad64"} strokeWidth={i%3+5}/>)}</g>
    </g><use href="#soil-tunnel" fill="none" stroke="#916130" strokeWidth="16"/>
    <path data-sod fill="#567d36"/><path data-grass-line fill="none" stroke="#a0ae4f" strokeWidth="12"/>
  </svg>;
}
export function HiveScenery() {
  return <>
    <svg width="0" height="0" aria-hidden="true"><defs>
      <symbol id="hive-cloud" viewBox="0 0 120 48"><path d="M8 28h12V16h16V8h24V0h20v8h16v12h16v8h8v12H0V28z" fill="#fff0c8"/><path d="M0 36h120v8H0zM20 24h16v8H20zM80 12h16v12H80z" fill="#d5d9bb"/><path d="M36 8h20v8H36zM60 0h20v8H60z" fill="#fff9e2"/></symbol>
      <symbol id="hive-tree" viewBox="0 0 80 120"><path d="M34 42h12v78H34zM22 72h12v8H22zM46 64h12v8H46z" fill="#6c482a"/><path d="M18 10h12V0h26v12h12v12h12v38H68v16H52v10H22V76H8V60H0V32h10V20h8z" fill="#3d694b"/><path d="M18 10h12V0h26v12h12v12H52V14H32v14H14v26H0V32h10V20h8z" fill="#7e9c57"/><path d="M24 28h30v10H24zM12 48h20v12H12zM42 54h24v10H42z" fill="#568451"/><path d="M24 82h28v6H24z" fill="#294d3f"/></symbol>
      <symbol id="hive-bush" viewBox="0 0 96 48"><path d="M0 28h8V16h16V8h16V0h24v12h16v8h8v8h8v20H0z" fill="#456d37"/><path d="M16 16h16v-8h8V0h24v12H44v12H16zM72 20h8v8h-8z" fill="#9aa949"/><path d="M0 40h96v8H0z" fill="#345a30"/></symbol>
      <symbol id="hive-flowers" viewBox="0 0 64 72"><path d="M12 32h4v40h-4zM36 20h4v52h-4zM52 42h4v30h-4zM4 50h12v4H4zM40 42h10v4H40z" fill="#3e6e3f"/><path d="M4 24h8v-8h8v8h8v8h-8v8h-8v-8H4z" fill="#f2d896"/><path d="M28 12h8V4h8v8h8v8h-8v8h-8v-8h-8z" fill="#c493cf"/><path d="M44 34h8v-8h8v8h4v8h-4v8h-8v-8h-8z" fill="#91c1d0"/><path d="M12 24h8v8h-8zM36 12h8v8h-8zM52 34h8v8h-8z" fill="#d7a540"/></symbol>
      <symbol id="hive-grass" viewBox="0 0 64 40"><path d="M0 40V24h8v8h8V8h8v24h8V0h8v32h8V16h8v16h8v8z" fill="#64843b"/><path d="M16 8h8v16h-8zM32 0h8v16h-8zM48 16h8v12h-8z" fill="#c2b85b"/></symbol>
      <symbol id="hive-butterfly" viewBox="0 0 40 32"><path d="M0 0h12v8h8v16h-8v8H4V20H0zM40 0H28v8h-8v16h8v8h8V20h4z" fill="#e9b46b"/><path d="M16 8h8v24h-8z" fill="#573b3d"/><path d="M4 4h8v8H4zM28 4h8v8h-8z" fill="#f7dab4"/></symbol>
      <symbol id="hive-cell" viewBox="0 0 100 104"><path d="M24 0h52v8h12v16h12v56H88v16H76v8H24v-8H12V80H0V24h12V8h12z" fill="currentColor"/><path d="M28 8h44v8h12v16h8v40h-8v16H72v8H28v-8H16V72H8V32h8V16h12z" fill="#211615" fillOpacity=".66"/><path d="M28 8h44v8H28zM16 24h8v48h-8z" fill="#ffe3a2" fillOpacity=".28"/><path d="M36 76h40v8H36z" fill="#f3bb64" fillOpacity=".15"/></symbol>
      <symbol id="hive-rich-cell" viewBox="0 0 112 128"><path d="M28 0h56v8h8v16h8v16h8v16h4v16h-4v16h-8v16h-8v16h-8v8H28v-8h-8v-16h-8V88H4V72H0V56h4V40h8V24h8V8h8z" fill="#f5c064"/><path d="M32 10h48v10h8v16h8v20h6v16h-6v20h-8v16h-8v10H32v-10h-8V92h-8V72h-6V56h6V36h8V20h8z" fill="#754019"/><path d="M32 12h48v8H32zM20 36h8v32h-8z" fill="#ffe6aa"/><path d="M24 76h64v16h-8v16H32V92h-8z" fill="#e9a332"/><path d="M24 76h64v5H24zM32 86h12v5H32zM60 100h12v4H60z" fill="#ffe49a"/><path d="M28 118h10v22h-4v8h-6zM76 116h8v32h-8z" fill="#e2a53e"/></symbol>
    </defs></svg>
    <div data-landscape>
      {[0, 1, 2, 3].map(i => <svg key={i} data-terrain={i} preserveAspectRatio="none" aria-hidden="true"><path /></svg>)}
      {Array.from({ length: 60 }, (_, i) => <svg key={i} data-land-prop={i} aria-hidden="true"><use href={`#hive-${i < 12 ? "cloud" : i < 24 ? "tree" : i < 36 ? "bush" : i < 48 ? "flowers" : "grass"}`} /></svg>)}
      {Array.from({ length: 4 }, (_, i) => <svg key={i} data-butterfly={i} viewBox="0 0 40 32" aria-hidden="true"><use href="#hive-butterfly" /></svg>)}
    </div>
    {Array.from({length:10},(_,i)=><svg key={i} data-rich-cluster={i} viewBox="0 0 280 300" aria-hidden="true"><use href="#hive-rich-cell" x="12" y="8" width="112" height="128"/><use href="#hive-rich-cell" x="108" y="70" width="112" height="128"/><use href="#hive-rich-cell" x="12" y="138" width="112" height="128"/><use href="#hive-rich-cell" x="204" y="8" width="112" height="128"/><path d="M42 110h8v40h-8zM142 178h8v48h-8z" fill="#ffc65c"/><g data-cluster-shine fill="#fff0c1"><path d="M52 32h6v10h-6zM48 36h14v4H48zM152 100h4v12h-4zM148 104h12v4h-12z"/></g></svg>)}
    {Array.from({ length: 36 }, (_, i) => <svg key={i} data-hive-cell={i} viewBox="0 0 100 104" aria-hidden="true"><use href="#hive-cell" /><g data-cell-honey><path d="M22 68h56v16H22zM30 84h40v8H30z" fill="#d99a32"/><path d="M22 68h56v4H22zM30 76h8v4h-8z" fill="#ffdf8d"/></g><g data-cell-nursery><path d="M38 36h24v8h8v24h-8v8H38v-8h-8V44h8z" fill="#f2d6a5"/><path d="M42 44h16v6H42zM38 56h24v6H38zM44 68h14v4H44z" fill="#bda980"/></g></svg>)}
  </>;
}

export function BeeArt() {
  return <svg viewBox="0 0 48 48" shapeRendering="crispEdges">
    <g data-bee-wings fill="#e9f2d5"><path d="M10 19H2V7h10v4h6v12zM24 20V8h8V2h10v14h-6v6z"/><path d="M4 8h6v5H4zM34 4h6v5h-6z" fill="#fff9de"/></g>
    <g data-bee-legs stroke="#543322" strokeWidth="2"><path d="M16 34v8m8-8v9m8-10v8"/></g>
    <g data-bee-pollen fill="#f7a932"><path d="M10 36h8v8h-8zM28 36h8v8h-8z"/><path d="M11 36h4v3h-4zM29 36h4v3h-4z" fill="#ffdf76"/></g>
    <path d="M9 22h7v-4h18v4h7v6h4v9h-5v5H14v-5H8V26H4v-3z" fill="#36291c"/>
    <path d="M12 24h26v12h-5v4H17v-4h-5z" fill="currentColor"/><path d="M19 24h5v16h-5zM30 24h4v14h-4z" fill="#59412b"/>
    <path data-bee-fluff d="M9 24h8v5H9zM12 35h8v5h-8zM33 35h6v4h-6z" fill="#f0e2b2"/>
    <g data-bee-face><path d="M38 26h8v8h-8z" fill="currentColor"/><path d="M42 25h3v3h-3z" fill="#291c19"/><path data-bee-mouth d="M43 32h5v2h-5z" fill="#9d5929"/></g>
    <path data-bee-helmet d="M34 22v-6h10v4h4v7H37v-5z" fill="#435c5d"/><path data-bee-sleep d="M39 26h7v2h-7z" fill="#422f2c"/>
    <path data-bee-meal d="M43 36h4v4h3v5h-8v-5z" fill="#ffcb58"/>
    <g data-bee-partner><path d="M0 4h7v4H0zM10 0h8v8h-8z" fill="#fff0c1"/><path d="M0 10h20v11H0z" fill="#efbb4e"/><path d="M5 10h4v11H5zM13 10h4v11h-4z" fill="#493422"/></g>
  </svg>;
}

export function ZoneRelics() {
  return <>{Array.from({length:12},(_,i)=><svg key={i} data-zone-relic={i} data-theme={i%6} viewBox="0 0 320 280" aria-hidden="true">
    {i%6===0&&<g><path d="M16 20h280v16H16zM24 28h16v232H24zM280 28h16v232h-16zM32 120h256v12H32z" fill="#71502b"/><path d="M40 36h12v220H40zM276 36h8v220h-8z" fill="#b18a45"/>{[0,1,2].map(n=><use key={n} href="#hive-rich-cell" x={50+n*74} y={45+n%2*65} width="84" height="100"/>)}</g>}
    {i%6===1&&<g><path d="M40 44h240v20h20v166h-20v20H40v-20H20V64h20z" fill="#7e431f" stroke="#e8b454" strokeWidth="8"/><path d="M34 128h252v100H34z" fill="#e2a533"/><path d="M34 128h252v10H34zM50 150h32v8H50zM230 206h30v6h-30z" fill="#ffe6a1"/><path d="M96 0h24v30h-8v62h-16zM214 0h18v75h-18z" fill="#ffc75b"/><path d="M112 92h9v16h-9zM218 80h8v12h-8z" fill="#ffe8a6"/></g>}
    {i%6===2&&<g>{[0,1,2,3,4,5].map(n=><g key={n} transform={`translate(${35+n%3*84} ${20+Math.floor(n/3)*130})`}><use href="#hive-rich-cell" width="84" height="100"/><path d="M28 34h22v8h8v20h-8v8H28v-8h-8V42h8z" fill="#f2e4bb"/><path d="M30 42h20v5H30zM28 52h24v4H28zM34 62h12v4H34z" fill="#c6b994"/><path d="M44 36h3v3h-3z" fill="#513d2b"/></g>)}</g>}
    {i%6===3&&<g><path d="M8 234h304v20H8zM16 112h288v12H16z" fill="#785437"/>{[0,1,2,3,4,5].map(n=><g key={n} transform={`translate(${24+n%3*94} ${Math.floor(n/3)*124})`}><path d="M8 24h48v10h8v66H0V34h8z" fill="#6b4932" stroke="#c58d50" strokeWidth="4"/><path d="M4 50h56v44H4z" fill={["#e6ac37","#ac88be","#d57741"][n%3]}/><path d="M8 46h8v8H8zM28 58h8v8h-8zM44 42h8v8h-8zM16 76h8v8h-8z" fill="#f5d485"/></g>)}</g>}
    {i%6===4&&<g><path d="M8 238h304v22H8z" fill="#243b35"/>{[0,1,2,3,4].map(n=><g key={n} transform={`translate(${n*62} ${150-n%3*28})`}><path d="M20 30h8v64h-8zM14 78h14v8H14z" fill="#6baf99"/><path d="M0 26h8V14h10V6h18v8h10v12h8v12H0z" fill="#74d5bc"/><path d="M8 26h36v6H8zM22 14h6v6h-6z" fill="#c2f6d5"/></g>)}<path d="M70 20h5v5h-5zM150 80h7v7h-7zM248 28h5v5h-5z" fill="#a5f4df"/></g>}
    {i%6===5&&<g><path d="M16 264V48h16V24h24V8h208v16h24v24h16v216h-28V60h-16V40H60v20H44v204z" fill="#c49136"/><path d="M56 48h12v208H56zM252 48h12v208h-12zM32 8h256v12H32z" fill="#ffe18f"/><path d="M104 88h16v22h20V78h40v32h20V88h16v60H104z" fill="#f7cb66"/><path d="M96 152h128v16H96zM80 240h160v24H80z" fill="#a5702c"/><path d="M140 112h40v20h-40z" fill="#fff0b0"/></g>}
  </svg>)}</>;
}
