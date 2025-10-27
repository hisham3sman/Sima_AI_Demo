import React, { useEffect, useMemo, useRef, useState } from "react"

/**
 * PURE REACT (no external libs) — Performance Monitor
 * Real‑time IoT (simulated) + 10‑year building simulation
 * RTL + Glass Light aesthetic (inline styles only)
 */

// ————————————————————————————————————————
// Small local SVG icons (avoid CDN)
// ————————————————————————————————————————

type SvgProps = React.SVGProps<SVGSVGElement>
const IconBase: React.FC<React.PropsWithChildren<SvgProps>> = ({ children, ...rest }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{children}</svg>
)
const IconBolt = (p:SvgProps)=> (<IconBase {...p}><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/></IconBase>)
const IconDroplet = (p:SvgProps)=> (<IconBase {...p}><path d="M12 2s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12Z"/></IconBase>)
const IconThermo = (p:SvgProps)=> (<IconBase {...p}><path d="M14 14.76V4a2 2 0 0 0-4 0v10.76a4 4 0 1 0 4 0Z"/></IconBase>)
const IconUsers = (p:SvgProps)=> (<IconBase {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></IconBase>)
const IconCloud = (p:SvgProps)=> (<IconBase {...p}><path d="M17.5 19H7a5 5 0 0 1 0-10 7 7 0 0 1 13.5 2 3.5 3.5 0 0 1-3 8Z"/></IconBase>)
const IconWifi = (p:SvgProps)=> (<IconBase {...p}><path d="M12 20h.01"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 13a9 9 0 0 1 14 0"/><path d="M2 9a13 13 0 0 1 20 0"/></IconBase>)
const IconAlert = (p:SvgProps)=> (<IconBase {...p}><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v5"/><path d="M12 17h.01"/></IconBase>)
const IconCheck = (p:SvgProps)=> (<IconBase {...p}><path d="M20 6 9 17l-5-5"/></IconBase>)
const IconX = (p:SvgProps)=> (<IconBase {...p}><path d="M18 6 6 18M6 6l12 12"/></IconBase>)
const IconDownload = (p:SvgProps)=> (<IconBase {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5-5 5 5"/><path d="M12 15V5"/></IconBase>)

// ————————————————————————————————————————
// Types & helpers
// ————————————————————————————————————————

interface Telemetry { ts:number; powerKw:number; waterLpm:number; tempC:number; rh:number; co2ppm:number; occupancy:number }
interface YearPoint { y:number; kwh:number }

const glass = {
  card: { background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16 },
  header: { padding:12, borderBottom:"1px solid #eee" },
  body: { padding:12 },
}

function fmt(n:number, u?:string){ const s = n.toLocaleString(undefined,{maximumFractionDigits:2}); return u? `${s} ${u}`: s }
function clamp(n:number, a:number, b:number){ return Math.max(a, Math.min(b, n)) }

// Simple sparkline component (no libs)
function Sparkline({ data, w=140, h=40 }: { data:number[]; w?:number; h?:number }){
  if(!data.length) return null
  const min = Math.min(...data), max = Math.max(...data)
  const norm = (v:number)=> h - ( (v - min) / (max - min || 1) ) * (h-6) - 3
  const step = (w-6)/Math.max(1, data.length-1)
  const d = data.map((v,i)=> `${i===0? 'M':'L'} ${3 + i*step} ${norm(v)}`).join(" ")
  return (
    <svg width={w} height={h} style={{display:'block'}}>
      <path d={d} fill="none" stroke="#226556" strokeWidth={1.5} />
    </svg>
  )
}

// Small line chart with axes
function MiniLine({ data, w=520, h=160, color="#226556" }: { data:number[]; w?:number; h?:number; color?:string }){
  if(!data.length) return null
  const min = Math.min(...data), max = Math.max(...data)
  const normY = (v:number)=> h - ( (v - min) / (max - min || 1) ) * (h-20) - 10
  const step = (w-40)/Math.max(1, data.length-1)
  const path = data.map((v,i)=> `${i===0? 'M':'L'} ${20 + i*step} ${normY(v)}`).join(" ")
  return (
    <svg width={w} height={h}>
      <rect x={0} y={0} width={w} height={h} fill="#fff" rx={12} />
      <g stroke="#eee">
        <line x1={20} y1={h-10} x2={w-20} y2={h-10} />
        <line x1={20} y1={10} x2={20} y2={h-10} />
      </g>
      <path d={path} fill="none" stroke={color} strokeWidth={1.8} />
    </svg>
  )
}

// Year bar strip
function YearBars({ points, w=520, h=140 }: { points:YearPoint[]; w?:number; h?:number }){
  if(!points.length) return null
  const vals = points.map(p=>p.kwh)
  const min = Math.min(...vals), max = Math.max(...vals)
  const barW = (w-40)/points.length
  return (
    <svg width={w} height={h}>
      <rect x={0} y={0} width={w} height={h} fill="#fff" rx={12} />
      {points.map((p,i)=>{
        const H = ((p.kwh - min) / (max - min || 1)) * (h-30)
        return (
          <g key={p.y}>
            <rect x={20+i*barW} y={h-10-H} width={barW*0.8} height={H} fill={i%2?"#9fb28e":"#b69252"} />
            <text x={20+i*barW+barW*0.4} y={h-12} fontSize={10} textAnchor="middle">{String(p.y).slice(2)}</text>
          </g>
        )
      })}
    </svg>
  )
}

// CSV helper
function toCSV(rows:(string|number)[][]){ return rows.map(r=> r.map(c=> typeof c==="string" && c.includes(',')? '"'+c+'"' : String(c)).join(',')).join('\n') }
function download(name:string, text:string){ const blob=new Blob([text],{type:'text/csv'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000) }

// ————————————————————————————————————————
// Simulation & IoT demo
// ————————————————————————————————————————

function makeTelemetrySample(prev?:Telemetry):Telemetry{
  const now = Date.now()
  const baseP = 420 + 80*Math.sin(now/3.6e6) // kW
  const powerKw = clamp((prev?.powerKw ?? baseP) + (Math.random()-0.5)*20, 280, 720)
  const waterLpm = clamp((prev?.waterLpm ?? 50) + (Math.random()-0.5)*6, 20, 120)
  const tempC = clamp((prev?.tempC ?? 23) + (Math.random()-0.5)*0.6, 20.5, 26.5)
  const rh = clamp((prev?.rh ?? 45) + (Math.random()-0.5)*2.5, 30, 70)
  const co2ppm = clamp((prev?.co2ppm ?? 700) + (Math.random()-0.5)*60, 450, 1600)
  const occupancy = clamp((prev?.occupancy ?? 350) + (Math.random()-0.5)*30, 0, 800)
  return { ts: now, powerKw, waterLpm, tempC, rh, co2ppm, occupancy }
}

function euiKwhPerM2PerYear(annualKWh:number, areaM2:number){ return (annualKWh/Math.max(1,areaM2)) }

type Scenarios = { envelope:boolean; hvac:boolean; lighting:boolean; pv:boolean }

function monthlySeries(baseEUI=180, areaM2=10000, growth=0.01){
  // 10 years = 120 months of kWh; baseline seasonality ±18%
  const out:number[] = []
  for(let i=0;i<120;i++){
    const year = Math.floor(i/12)
    const month = i%12
    const seasonal = 1 + 0.18*Math.sin((month/12)*2*Math.PI)
    const annualKWh = baseEUI * areaM2 * Math.pow(1+growth, year)
    const monthShare = (1/12) * seasonal
    out.push(annualKWh * monthShare)
  }
  return out
}

function applyScenarios(months:number[], s:Scenarios){
  let factor = 1
  if(s.envelope) factor *= 0.90 // -10%
  if(s.hvac) factor *= 0.85 // -15%
  if(s.lighting) factor *= 0.92 // -8%
  const afterECM = months.map(v=> v*factor)
  if(s.pv){ // subtract PV generation ~ 18% avg
    return afterECM.map(v=> Math.max(0, v*0.82))
  }
  return afterECM
}

function summarizeYears(months:number[], startYear:number){
  const out:YearPoint[]=[]
  for(let y=0;y<10;y++){
    const sum = months.slice(y*12, y*12+12).reduce((a,b)=>a+b,0)
    out.push({ y:startYear+y, kwh: sum })
  }
  return out
}

function parseTelemetryJSON(s:string){ try { return JSON.parse(s) } catch { return null } }

// ————————————————————————————————————————
// Dev tests
// ————————————————————————————————————————
interface TestCase { name:string; run:()=>boolean }
const DEV_TESTS: TestCase[] = [
  { name: "Forecast has 120 months", run: ()=> monthlySeries().length === 120 },
  { name: "PV reduces energy", run: ()=> {
      const base = monthlySeries(180, 1000)
      const withPv = applyScenarios(base, { envelope:false, hvac:false, lighting:false, pv:true })
      const sum = (a:number[])=> a.reduce((x,y)=>x+y,0)
      return sum(withPv) < sum(base)
    } },
  { name: "Valid JSON telemetry parses", run: ()=> !!parseTelemetryJSON('{"powerKw":500}') },
  { name: "EUI formula basic", run: ()=> Math.abs(euiKwhPerM2PerYear(1800000,10000)-180) < 1e-6 },
]

// ————————————————————————————————————————
// Main component
// ————————————————————————————————————————
export default function PerformanceMonitorIoT10y(){
  const [areaM2, setAreaM2] = useState(10000)
  const [baseEUI, setBaseEUI] = useState(180) // kWh/m2·y
  const [growth, setGrowth] = useState(0.01)
  const [tariff, setTariff] = useState(0.5) // cost per kWh (example)
  const [ef, setEf] = useState(0.5) // kgCO2e/kWh emission factor (editable)
  const [sc, setSc] = useState<Scenarios>({ envelope:true, hvac:true, lighting:true, pv:false })
  const [tele, setTele] = useState<Telemetry[]>([])
  const [simConnected, setSimConnected] = useState(false)
  const [tests, setTests] = useState<boolean[]>([])
  const startYear = new Date().getFullYear()

  // init tests
  useEffect(()=>{ setTests(DEV_TESTS.map(t=>{ try { return !!t.run() } catch { return false } })) }, [])

  // simulate IoT stream
  useEffect(()=>{
    if(!simConnected) return
    let t:Telemetry | undefined
    const id = setInterval(()=>{
      t = makeTelemetrySample(t)
      setTele(v=> [...v.slice(-287), t!]) // keep last 288 samples (~24h @ 5s demo)
    }, 2000)
    return ()=> clearInterval(id)
  }, [simConnected])

  const last = tele[tele.length-1]
  const powerSeries = tele.map(x=>x.powerKw)
  const tempSeries = tele.map(x=>x.tempC)
  const co2Series = tele.map(x=>x.co2ppm)

  // simulation
  const baseMonths = useMemo(()=> monthlySeries(baseEUI, areaM2, growth), [baseEUI, areaM2, growth])
  const scenMonths = useMemo(()=> applyScenarios(baseMonths, sc), [baseMonths, sc])
  const yearsBase = useMemo(()=> summarizeYears(baseMonths, startYear), [baseMonths, startYear])
  const yearsScen = useMemo(()=> summarizeYears(scenMonths, startYear), [scenMonths, startYear])

  const sum = (a:number[])=> a.reduce((x,y)=>x+y,0)
  const kwhBase = sum(baseMonths)
  const kwhScen = sum(scenMonths)
  const savingsKWh = kwhBase - kwhScen
  const savingsCO2 = savingsKWh * ef / 1000 // tCO2e
  const savingsCost = savingsKWh * tariff
  const euiBase = euiKwhPerM2PerYear(kwhBase/10, areaM2) // avg per year
  const euiScen = euiKwhPerM2PerYear(kwhScen/10, areaM2)

  function exportCSV(){
    const rows:(string|number)[][] = [["Year","Scenario","kWh"]]
    yearsBase.forEach(p=> rows.push([p.y,"Base", Math.round(p.kwh)]))
    yearsScen.forEach(p=> rows.push([p.y,"With ECMs", Math.round(p.kwh)]))
    download("simulation_10y.csv", toCSV(rows))
  }

  // Alerts (very simple rules)
  const alerts = [
    last && last.co2ppm>1000 ? { level:"high", text:`CO₂ مرتفع (${Math.round(last.co2ppm)} ppm)` } : null,
    last && (last.tempC<21 || last.tempC>26) ? { level:"med", text:`حرارة خارج النطاق (${last.tempC.toFixed(1)}°C)` } : null,
  ].filter(Boolean) as {level:'high'|'med', text:string}[]

  return (
    <main dir="rtl" style={{minHeight:"100dvh", background:"radial-gradient(70% 60% at 100% 0%, rgba(34,101,86,.08), transparent), radial-gradient(60% 50% at 0% 100%, rgba(206,120,132,.08), transparent)"}}>
      <div style={{maxWidth:1400, margin:"0 auto", padding:"16px"}}>

        {/* Header */}
        <header style={{...glass.card}}>
          <div style={{display:"flex", gap:8, alignItems:"center", padding:12, flexWrap:"wrap"}}>
            <div style={{display:"flex", gap:8, alignItems:"center"}}>
              <div style={{width:36, height:36, borderRadius:12, background:"rgba(16,122,84,.9)", color:"#fff", display:"grid", placeContent:"center", boxShadow:"0 1px 2px rgba(0,0,0,.15)"}}><IconWifi width={18} height={18}/></div>
              <div>
                <p style={{fontSize:12, color:"rgba(1,55,40,.8)", margin:0}}>Sima AI</p>
                <h1 style={{margin:0, fontWeight:600}}>لوحة مراقبة الأداء — محاكاة 10 سنوات + إنترنت الأشياء الفوري</h1>
              </div>
            </div>
            <div style={{marginInlineStart:"auto", display:"flex", gap:8, alignItems:"center", flexWrap:"wrap"}}>
              <button onClick={()=> setSimConnected(s=>!s)} style={{padding:"8px 12px", borderRadius:12, border:"1px solid #e5e7eb", background:"white"}}>
                {simConnected? "إيقاف المحاكاة الحية" : "تشغيل المحاكاة الحية"}
              </button>
              <button onClick={exportCSV} style={{padding:"8px 12px", borderRadius:12, border:"1px solid #e5e7eb", background:"white", display:"inline-flex", alignItems:"center", gap:6}}>
                <IconDownload width={16} height={16}/> تنزيل CSV
              </button>
            </div>
          </div>
        </header>

        {/* KPIs */}
        <section style={{marginTop:16, display:"grid", gridTemplateColumns:"repeat(4, minmax(0,1fr))", gap:12}}>
          {[{label:"الطاقة الآن", val: last? fmt(last.powerKw,'kW') : '—', icon:<IconBolt width={18} height={18}/>, series: powerSeries},
            {label:"المياه الآن", val: last? fmt(last.waterLpm,'L/min') : '—', icon:<IconDroplet width={18} height={18}/>, series: tele.map(x=>x.waterLpm)},
            {label:"الراحة الحرارية (°C)", val: last? `${last.tempC.toFixed(1)}°` : '—', icon:<IconThermo width={18} height={18}/>, series: tempSeries},
            {label:"الإشغال", val: last? fmt(last.occupancy,'شخص') : '—', icon:<IconUsers width={18} height={18}/>, series: tele.map(x=>x.occupancy)}].map((k,i)=> (
            <div key={i} style={{...glass.card}}>
              <div style={{...glass.header, display:'flex', alignItems:'center', gap:8}}>
                <div style={{width:26, height:26, borderRadius:10, background:'#fff', display:'grid', placeContent:'center', color:'#226556'}}>{k.icon}</div>
                <b style={{fontSize:13}}>{k.label}</b>
                <span style={{marginInlineStart:'auto', fontWeight:600}}>{k.val}</span>
              </div>
              <div style={{...glass.body}}>
                <Sparkline data={k.series.slice(-40)} />
              </div>
            </div>
          ))}
        </section>

        {/* Main grid */}
        <section style={{marginTop:16, display:"grid", gridTemplateColumns:"1fr 380px", gap:16}}>
          {/* Left: charts */}
          <div style={{display:'grid', gap:16}}>
            {/* 24h power */}
            <div style={{...glass.card}}>
              <div style={{...glass.header}}><b>طاقة (آخر 24 ساعة — محاكاة)</b><div style={{fontSize:12, color:'#6b7280'}}>قيمة كل نقطة ≈ 2s في هذا الديمو</div></div>
              <div style={{...glass.body}}>
                <MiniLine data={powerSeries} />
              </div>
            </div>

            {/* 10y simulation */}
            <div style={{...glass.card}}>
              <div style={{...glass.header}}><b>محاكاة 10 سنوات</b><div style={{fontSize:12, color:'#6b7280'}}>تحليل السيناريوهات (Envelope/HVAC/Lighting/PV)</div></div>
              <div style={{...glass.body, display:'grid', gap:12}}>
                <div style={{display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:8}}>
                  <label style={{display:'grid', gap:4, fontSize:12}}>المساحة (م²)<input type="number" value={areaM2} onChange={e=>setAreaM2(parseFloat(e.target.value||'0'))} style={{padding:8, border:'1px solid #e5e7eb', borderRadius:10}}/></label>
                  <label style={{display:'grid', gap:4, fontSize:12}}>EUI الأساس (kWh/m²·y)<input type="number" value={baseEUI} onChange={e=>setBaseEUI(parseFloat(e.target.value||'0'))} style={{padding:8, border:'1px solid #e5e7eb', borderRadius:10}}/></label>
                  <label style={{display:'grid', gap:4, fontSize:12}}>نمو سنوي<input type="number" step="0.001" value={growth} onChange={e=>setGrowth(parseFloat(e.target.value||'0'))} style={{padding:8, border:'1px solid #e5e7eb', borderRadius:10}}/></label>
                  <label style={{display:'grid', gap:4, fontSize:12}}>تعرفة (لكل kWh)<input type="number" step="0.01" value={tariff} onChange={e=>setTariff(parseFloat(e.target.value||'0'))} style={{padding:8, border:'1px solid #e5e7eb', borderRadius:10}}/></label>
                </div>
                <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
                  {[
                    {k:'envelope', label:'تحسين الغلاف الحراري (-10%)'},
                    {k:'hvac', label:'رفع كفاءة التكييف (-15%)'},
                    {k:'lighting', label:'إضاءة عالية الكفاءة (-8%)'},
                    {k:'pv', label:'طاقة شمسية على السطح (~-18% صافي)'}
                  ].map(o=> (
                    <label key={o.k} style={{display:'inline-flex', alignItems:'center', gap:8, background:'rgba(255,255,255,.8)', border:'1px solid #e5e7eb', padding:'8px 10px', borderRadius:12}}>
                      <input type="checkbox" checked={(sc as any)[o.k]} onChange={e=> setSc(v=> ({...v, [o.k]: e.target.checked}))} /> {o.label}
                    </label>
                  ))}
                </div>
                <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:12}}>
                  <div>
                    <div style={{display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:8, marginBottom:8}}>
                      <KPI label="EUI الأساس" value={`${euiBase.toFixed(0)} kWh/m²·y`} />
                      <KPI label="EUI بعد التحسين" value={`${euiScen.toFixed(0)} kWh/m²·y`} />
                      <KPI label="التخفيض" value={`${((1 - euiScen/euiBase)*100).toFixed(0)}%`} />
                    </div>
                    <YearBars points={yearsScen} />
                  </div>
                  <div style={{background:'#fff', borderRadius:12, padding:12, border:'1px solid #eee'}}>
                    <b style={{display:'block', marginBottom:8}}>الأثر البيئي والمالي</b>
                    <ul style={{margin:0, paddingInlineStart:18, lineHeight:1.8}}>
                      <li>وفر الطاقة: <b>{fmt(savingsKWh/1e6,'GWh')}</b> خلال 10 سنوات</li>
                      <li>خفض الكربون (اعتمادًا على عامل الانبعاث): <b>{fmt(savingsCO2, 'tCO₂e')}</b></li>
                      <li>خفض التكلفة (تقريبي): <b>{fmt(savingsCost,'')}</b></li>
                    </ul>
                    <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:8, fontSize:12}}>
                      <label>عامل الانبعاث (kgCO₂e/kWh)
                        <input type="number" step="0.01" value={ef} onChange={e=>setEf(parseFloat(e.target.value||'0'))} style={{padding:8, border:'1px solid #e5e7eb', borderRadius:10, width:'100%'}}/>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: IoT + Alerts + Tests */}
          <aside style={{display:'grid', gap:16}}>
            <div style={{...glass.card}}>
              <div style={{...glass.header}}><b>إنترنت الأشياء (محاكاة)</b><div style={{fontSize:12, color:'#6b7280'}}>تدفق فوري — يمكن الربط عبر MQTT/WebSockets في الإنتاج</div></div>
              <div style={{...glass.body, display:'grid', gap:8}}>
                <Row label="حالة الاتصال" value={<span style={{display:'inline-flex', alignItems:'center', gap:6}}>{simConnected? <IconCheck width={14} height={14}/> : <IconX width={14} height={14}/>} {simConnected? 'متصل (محاكاة)' : 'غير متصل'}</span>} />
                <Row label="CO₂" value={last? `${Math.round(last.co2ppm)} ppm` : '—'} />
                <Row label="حرارة/رطوبة" value={last? `${last.tempC.toFixed(1)}°C / ${Math.round(last.rh)}%` : '—'} />
                <Row label="إشغال" value={last? `${Math.round(last.occupancy)} شخص` : '—'} />
              </div>
            </div>

            <div style={{...glass.card}}>
              <div style={{...glass.header}}><b>التنبيهات</b><div style={{fontSize:12, color:'#6b7280'}}>قواعد مبسّطة للديمو</div></div>
              <div style={{...glass.body, display:'grid', gap:8}}>
                {alerts.length? alerts.map((a,i)=> (
                  <div key={i} style={{display:'flex', alignItems:'center', gap:8, border:'1px solid', borderColor: a.level==='high'? '#fecaca': '#bbf7d0', background: a.level==='high'? '#fef2f2':'#ecfdf5', padding:8, borderRadius:12}}>
                    <IconAlert width={16} height={16} />
                    <span style={{fontSize:14}}>{a.text}</span>
                  </div>
                )): <div style={{fontSize:14, color:'#6b7280'}}>لا توجد تنبيهات حاليًا.</div>}
              </div>
            </div>

            <div style={{...glass.card}}>
              <div style={{...glass.header}}><b>اختبارات Dev</b><div style={{fontSize:12, color:'#6b7280'}}>دقّة التنبؤ والمنطق</div></div>
              <div style={{...glass.body, display:'grid', gap:8}}>
                {tests.map((ok,i)=> (
                  <div key={i} style={{display:'flex', justifyContent:'space-between', alignItems:'center', border:'1px solid', borderColor: ok?"#bbf7d0":"#fecaca", background: ok?"#ecfdf5":"#fef2f2", padding:8, borderRadius:12}}>
                    <span style={{fontSize:14}}>{DEV_TESTS[i].name}</span>
                    <span style={{fontSize:12, color: ok?"#065f46":"#991b1b"}}>{ok?"✔" : "✖"}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>

        {/* Footer */}
        <footer style={{marginTop:16, ...glass.card, padding:12, fontSize:12, color:'#6b7280', display:'flex', justifyContent:'space-between'}}>
          <span>© Sima AI — Performance Monitor (Demo)</span>
          <span>IoT Stream • Scenario Simulation • CSV Export</span>
        </footer>
      </div>
    </main>
  )
}

// Small helper subcomponents
function KPI({label, value}:{label:string; value:string}){
  return (
    <div style={{background:'#fff', border:'1px solid #eee', borderRadius:12, padding:10, display:'grid', gap:4}}>
      <span style={{fontSize:12, color:'#6b7280'}}>{label}</span>
      <b style={{fontSize:14}}>{value}</b>
    </div>
  )
}
function Row({label, value}:{label:string; value:React.ReactNode}){
  return (
    <div style={{display:'grid', gridTemplateColumns:'140px 1fr', alignItems:'center', gap:8}}>
      <span style={{fontSize:12, color:'#6b7280'}}>{label}</span>
      <div>{value}</div>
    </div>
  )
}
