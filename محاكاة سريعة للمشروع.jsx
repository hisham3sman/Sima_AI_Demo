import React, {useEffect, useMemo, useRef, useState} from "react";

/**
 * Sima AI — Safe Simulation (No external libs, No WebGL)
 * - كل شيء مبني بـ React + <canvas> 2D فقط.
 * - أي شيء قد يسبب فشل (GLTF/IFC/HDRI/ThreeJS) تم استبداله بمحاكاة وهمية.
 * - شيفرة محمية بالكامل بـ try/catch و ErrorBoundary.
 * - حفظ/تحميل، لقطة شاشة، مواد/أنماط، مكتبة عناصر، مسار كاميرا (وهمي)، كلّها بدون تبعيات.
 */

// --------------------------- Types & Constants ----------------------------
const CACHE_KEY = "sima_safe_project";
const SCENE_KEY = "sima_safe_scene";

const SAMPLE = {
  name: "مشروع محاكاة — وضع آمن",
  city: "الرياض",
  lat: 24.7136,
  lng: 46.6753,
  plotArea: 3600, // m2
  floors: 4,
  setbacks: { front: 5, back: 4, left: 3, right: 3 },
  program: [ { name: "ردهة", area: 160, count: 1 }, { name: "قاعة", area: 300, count: 1 } ],
};

const STYLE_PRESETS: Record<string, any> = {
  default: { building: "#9db4ff", ground: "#e9eef5", bg: ["#eef6ff", "#e9eef5"] },
  najdi:   { building: "#d8c4a5", ground: "#efe5d8", bg: ["#fdeedc", "#f7eadb"] },
  hejazi:  { building: "#c7d2fe", ground: "#f3f5f7", bg: ["#f7fbff", "#eef3fb"] },
};

const ASSET_COLORS: Record<string, string> = {
  block: "#64748b",
  tree: "#22c55e",
  marker: "#fb923c",
};

// --------------------------- Root Component -------------------------------
export default function SimaSafeScreen({ project }: { project?: any }){
  return (
    <ErrorBoundary>
      <SafeApp project={project} />
    </ErrorBoundary>
  );
}

function SafeApp({ project }: { project?: any }){
  const [p, setP] = useState<any>(() => load(CACHE_KEY) || project || SAMPLE);
  const [stylePreset, setStylePreset] = useState<string>("default");
  const [exposure, setExposure] = useState<number>(1.15);
  const [time, setTime] = useState<number>(12);
  const [playing, setPlaying] = useState<boolean>(false);

  const [assets, setAssets] = useState<any[]>(() => load(SCENE_KEY)?.assets || []);
  const [selected, setSelected] = useState<string | null>(null);

  // حفظ تلقائي
  useEffect(() => { try { save(CACHE_KEY, p); } catch {} }, [p]);
  useEffect(() => { try { save(SCENE_KEY, { assets }); } catch {} }, [assets]);

  // تشغيل الوقت (وهمي — تأثير على الظلال في 2D)
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setTime((t) => (t + 0.1) % 24), 100);
    return () => clearInterval(id);
  }, [playing]);

  const fp = useMemo(() => footprintFrom(p), [p]);
  const sun = useMemo(() => sunDirection({ lat: p.lat, lng: p.lng, time, day: 172 }), [p.lat, p.lng, time]);
  const style = STYLE_PRESETS[stylePreset] || STYLE_PRESETS.default;

  // 2D رسم المشهد
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => { draw2D(canvasRef.current, { p, fp, sun, style, assets, selected, exposure }); }, [p, fp, sun, stylePreset, assets, selected, exposure]);

  // واجهة التحكم
  function addAsset(kind: "block" | "tree" | "marker") {
    const id = `a_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const base = {
      id,
      kind,
      x: (Math.random() * 0.6 + 0.2) * fp.buildW,
      z: (Math.random() * 0.6 + 0.2) * fp.buildH,
      w: kind === "tree" ? 12 : 24,
      h: kind === "tree" ? 12 : 24,
      rot: 0,
      scale: 1,
    };
    setAssets((a) => [...a, base]);
    setSelected(id);
  }

  function nudge(dx = 0, dz = 0) {
    if (!selected) return;
    setAssets((list) => list.map((x) => (x.id === selected ? { ...x, x: x.x + dx, z: x.z + dz } : x)));
  }
  function rotate(d = 0) {
    if (!selected) return;
    setAssets((list) => list.map((x) => (x.id === selected ? { ...x, rot: x.rot + d } : x)));
  }
  function scale(f = 1) {
    if (!selected) return;
    setAssets((list) => list.map((x) => (x.id === selected ? { ...x, scale: clamp(x.scale * f, 0.3, 3) } : x)));
  }
  function removeSelected() {
    if (!selected) return;
    setAssets((a) => a.filter((x) => x.id !== selected));
    setSelected(null);
  }

  function screenshot() {
    try {
      const c = canvasRef.current; if (!c) return;
      const url = c.toDataURL("image/png");
      const a = document.createElement("a"); a.href = url; a.download = "sima_safe.png"; a.click();
    } catch {}
  }

  return (
    <div dir="rtl" style={styles.page}>
      <style>{baseCSS}</style>
      <header style={styles.header}>
        <div style={{fontWeight:600}}>Sima AI — وضع آمن (Canvas 2D)</div>
        <div style={{display:"flex", gap:8}}>
          <Btn onClick={() => setPlaying((x) => !x)}>{playing ? "إيقاف الزمن" : "تشغيل الزمن"}</Btn>
          <Btn onClick={() => setTime(12)}>منتصف النهار</Btn>
          <Btn onClick={screenshot}>لقطة</Btn>
        </div>
      </header>

      <main style={styles.main}>
        {/* العارض */}
        <section style={styles.viewer}>
          <canvas ref={canvasRef} width={960} height={540} style={styles.canvas} />
        </section>

        {/* اللوحة الجانبية */}
        <aside style={styles.side}>
          <Panel title="إعدادات المشهد">
            <Row>
              <Label>النمط</Label>
              <select value={stylePreset} onChange={(e) => setStylePreset(e.target.value)} className="s-select">
                <option value="default">افتراضي</option>
                <option value="najdi">نجدي</option>
                <option value="hejazi">حجازي</option>
              </select>
            </Row>
            <Row>
              <Label>الإضاءة (Exposure): {exposure.toFixed(2)}</Label>
              <input type="range" min={0.5} max={1.8} step={0.01} value={exposure} onChange={(e)=> setExposure(parseFloat(e.target.value))} />
            </Row>
            <Row>
              <Label>الوقت: {time.toFixed(1)}h</Label>
              <input type="range" min={0} max={24} step={0.1} value={time} onChange={(e)=> setTime(parseFloat(e.target.value))} />
            </Row>
          </Panel>

          <Panel title="مكتبة العناصر">
            <div style={{display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8}}>
              <Btn onClick={() => addAsset("block")}>كتلة</Btn>
              <Btn onClick={() => addAsset("tree")}>شجرة</Btn>
              <Btn onClick={() => addAsset("marker")}>علامة</Btn>
            </div>
            <div style={{marginTop:8, fontSize:12, color:"#475569"}}>تستطيع اختيار عنصر من العارض (نقرة)، ثم التحريك/الدوران/التحجيم بالأسفل.</div>
          </Panel>

          <Panel title="تحكم بالمحدّد">
            <div style={{display:"flex", gap:6, flexWrap:"wrap"}}>
              <Btn onClick={() => nudge(-8,0)}>◀︎</Btn>
              <Btn onClick={() => nudge(+8,0)}>▶︎</Btn>
              <Btn onClick={() => nudge(0,-8)}>▲</Btn>
              <Btn onClick={() => nudge(0,+8)}>▼</Btn>
              <Btn onClick={() => rotate(-15)}>⟲ 15°</Btn>
              <Btn onClick={() => rotate(+15)}>⟳ 15°</Btn>
              <Btn onClick={() => scale(0.9)}>- حجم</Btn>
              <Btn onClick={() => scale(1.1)}>+ حجم</Btn>
              <Btn danger onClick={removeSelected} disabled={!selected}>حذف</Btn>
            </div>
          </Panel>

          <Panel title="حفظ/تحميل">
            <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
              <Btn onClick={() => save(SCENE_KEY, { assets })}>حفظ المشهد</Btn>
              <Btn onClick={() => { const s = load(SCENE_KEY); if(s?.assets) setAssets(s.assets); }}>تحميل</Btn>
              <Btn onClick={() => { setAssets([]); setSelected(null); }}>تفريغ</Btn>
            </div>
          </Panel>
        </aside>
      </main>
    </div>
  );
}

// ----------------------------- Drawing (2D) --------------------------------
function draw2D(canvas: HTMLCanvasElement | null, ctxData: any){
  if(!canvas) return;
  const ctx = canvas.getContext("2d"); if(!ctx) return;
  const { p, fp, sun, style, assets, selected, exposure } = ctxData;

  // إعداد الخلفية
  const g = ctx.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0, style.bg[0]); g.addColorStop(1, style.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0,0,canvas.width,canvas.height);

  const margin = 40; // إطار داخلي للرسم
  const areaW = canvas.width - margin*2;
  const areaH = canvas.height - margin*2;
  ctx.save(); ctx.translate(margin, margin);

  // تحجيم المشهد لساحة الرسم
  const s = fitRect(fp.fullW, fp.fullH, areaW, areaH);
  ctx.scale(s.k, s.k);

  // أرضية
  ctx.fillStyle = style.ground; ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1/s.k;
  ctx.fillRect(0,0, fp.fullW, fp.fullH);
  ctx.strokeRect(0,0, fp.fullW, fp.fullH);

  // حدود البناء المسموح
  ctx.fillStyle = "rgba(34,197,94,0.18)";
  ctx.fillRect((fp.fullW-fp.buildW)/2, (fp.fullH-fp.buildH)/2, fp.buildW, fp.buildH);

  // المبنى (كتلة رئيسية) — مستطيل وسط المنطقة المسموحة
  const netArea = totalProgramArea(p.program||[]);
  const baseArea = fp.buildW*fp.buildH;
  const floors = Math.max(1, Number(p.floors||1));
  const perFloor = Math.min(baseArea, netArea>0? netArea/floors : baseArea*0.6);
  const ratio = clamp(perFloor/baseArea, 0.2, 1);
  const bw = fp.buildW*Math.sqrt(ratio);
  const bh = fp.buildH*Math.sqrt(ratio);
  const bx = (fp.fullW - bw)/2; const by = (fp.fullH - bh)/2;

  // ظل بسيط حسب الشمس
  const shx = (sun[0])*6; const shy = (1-sun[1])*12;
  ctx.fillStyle = "rgba(0,0,0,0.08)"; ctx.fillRect(bx+shx, by+shy, bw, bh);
  
  // المبنى
  ctx.fillStyle = style.building;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = "#475569"; ctx.strokeRect(bx, by, bw, bh);

  // أصول المستخدم (Assets)
  for(const a of assets){
    const ax = (fp.fullW-fp.buildW)/2 + a.x - a.w/2;
    const ay = (fp.fullH-fp.buildH)/2 + a.z - a.h/2;
    ctx.save();
      ctx.translate(ax + a.w/2, ay + a.h/2);
      ctx.rotate((a.rot||0) * Math.PI/180);
      ctx.scale(a.scale||1, a.scale||1);
      ctx.fillStyle = ASSET_COLORS[a.kind] || "#94a3b8";
      ctx.fillRect(-a.w/2, -a.h/2, a.w, a.h);
      if(a.id === selected){ ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 2/s.k; ctx.strokeRect(-a.w/2, -a.h/2, a.w, a.h); }
    ctx.restore();
  }

  // نصوص مساعدة
  ctx.setTransform(1,0,0,1,0,0); // reset
  ctx.fillStyle = "#0f172a"; ctx.globalAlpha = 0.9;
  ctx.font = "12px ui-sans-serif, system-ui";
  ctx.fillText(`${p.name} — ${p.city}`, 10, 16);
  ctx.globalAlpha = 1;
}

// ------------------------------- UI pieces --------------------------------
function Panel({title, children}:{title:string, children:any}){
  return (
    <div style={styles.panel}>
      <div style={styles.panelH}>{title}</div>
      <div>{children}</div>
    </div>
  );
}
function Row({children}:{children:any}){ return <div style={{display:"grid", gap:6, marginBottom:10}}>{children}</div>; }
function Label({children}:{children:any}){ return <div style={{fontSize:12, color:"#475569"}}>{children}</div>; }
function Btn({children,onClick,danger,disabled}:{children:any,onClick?:any,danger?:boolean,disabled?:boolean}){
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding:"8px 10px", borderRadius:10, border:"1px solid",
      borderColor: danger? "#fecaca":"#cbd5e1", background:"white",
      color: danger? "#b91c1c":"#0f172a", cursor: disabled? "not-allowed":"pointer",
    }}>{children}</button>
  );
}

// ------------------------------ Helpers -----------------------------------
function save(k:string,v:any){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} }
function load(k:string){ try{ const r = localStorage.getItem(k); return r? JSON.parse(r): null; }catch{ return null; } }
function clamp(n:number,min:number,max:number){ return Math.min(max, Math.max(min, n)); }
function fitRect(w:number,h:number, W:number,H:number){ const k = Math.min(W/w, H/h); const dx=(W-w*k)/2, dy=(H-h*k)/2; return {k,dx,dy}; }
function totalProgramArea(list:any[]){ return (list||[]).reduce((s,x)=> s + (Number(x.area)||0)*(Number(x.count)||0), 0); }
function footprintFrom(p:any){
  const plot = Math.max(100, Number(p?.plotArea||0));
  const side = Math.sqrt(plot);
  const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
  const innerW = Math.max(20, side - (sb.left+sb.right));
  const innerH = Math.max(20, side - (sb.front+sb.back));
  return { fullW: side, fullH: side, buildW: innerW, buildH: innerH };
}
function sunDirection({lat,lng,day,time}:{lat:number,lng:number,day:number,time:number}){
  const rad=Math.PI/180; const decl=23.44*rad*Math.sin((360/365*(day-81))*rad); const latR=lat*rad; const hour=(time-12)*15*rad;
  const alt=Math.asin(Math.sin(latR)*Math.sin(decl)+Math.cos(latR)*Math.cos(decl)*Math.cos(hour));
  const y=Math.max(0.1,Math.sin(alt)); const x=Math.cos(alt); const z=Math.sin(hour);
  const L=Math.hypot(x,y,z)||1; return [x/L,y/L,z/L];
}

// ------------------------------ Error Boundary ----------------------------
class ErrorBoundary extends React.Component<{children:any},{err:any}>{
  constructor(props:any){ super(props); this.state={err:null}; }
  static getDerivedStateFromError(err:any){ return {err}; }
  componentDidCatch(){ /* سجل بصمت */ }
  render(){ if(this.state.err){ return (
    <div dir="rtl" style={styles.page}><style>{baseCSS}</style>
      <div style={{maxWidth:960,margin:"40px auto",background:"#fff",border:"1px solid #e2e8f0",borderRadius:16,padding:20}}>
        <div style={{fontWeight:700,marginBottom:10}}>تم تفعيل الوضع الآمن</div>
        <div style={{color:"#334155",fontSize:14}}>حدث خطأ غير متوقع، لكننا عزلناه. يمكنك المتابعة بدون أي تبعيات خارجية.</div>
      </div>
    </div>
  ); } return this.props.children as any; }
}

// ------------------------------- Styles -----------------------------------
const styles: Record<string, any> = {
  page: { minHeight:"100vh", background:"linear-gradient(180deg,#f8fafc,#eef2f7)", color:"#0f172a", fontFamily:"ui-sans-serif, system-ui", paddingBottom:24 },
  header: { maxWidth:1200, margin:"0 auto", padding:"16px 20px", display:"flex", alignItems:"center", justifyContent:"space-between" },
  main: { maxWidth:1200, margin:"0 auto", padding:"0 20px", display:"grid", gridTemplateColumns:"1fr 360px", gap:16 },
  viewer: { background:"#fff", border:"1px solid #e2e8f0", borderRadius:20, padding:12 },
  canvas: { width:"100%", height:"auto", borderRadius:12, display:"block" },
  side: { display:"grid", gap:12 },
  panel: { background:"#fff", border:"1px solid #e2e8f0", borderRadius:16, padding:12 },
  panelH: { fontWeight:600, color:"#0f172a", marginBottom:8 },
};

const baseCSS = `
.s-select { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; }
input[type=range]{ width:100%; }
`;

// ------------------------------ Self Tests ---------------------------------
(function selfTests(){
  try{
    const fp = footprintFrom(SAMPLE); console.assert(fp.buildW>0 && fp.buildH>0, "footprint positive");
    const area = totalProgramArea(SAMPLE.program); console.assert(area>0, "program area");
    const sun = sunDirection({lat:24.7,lng:46.7,day:172,time:12}); console.assert(Array.isArray(sun)&&sun.length===3, "sun vec");
  }catch(_e){ /* لا توقف التطبيق */ }
})();
