import React, { useEffect, useMemo, useRef, useState } from "react";

// shadcn/ui
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";

// icons
import { ChevronLeft, Play, RefreshCw, FileJson, FileSpreadsheet, Printer, Wand2, AlertTriangle, CheckCircle2, Link2, Send, Map as MapIcon, MessageSquare, Boxes, LayoutTemplate, Box as BoxIcon } from "lucide-react";

// formats
import * as YAML from "js-yaml";
// @ts-ignore optional
import PapaDefault from "papaparse";

/**
 * Sima AI — Analysis Screen (Pre-Cert) — v2 Tabs (Overview / Chat / Map / Rules / IFC / 3D)
 * - تبويب Chat تحليلي: محادثة سريعة مبنية على نتائج التحليل (قواعد محلية بدون API).
 * - استيراد قواعد من CSV/YAML: واجهة رفع وتحديث فوري.
 * - ويدجت خريطة (SVG) يعرض الارتدادات بصريًا بناءً على مساحة الأرض.
 * - دعم DXF/IFC (Ifc.js) — تحميل ملف ومحاولة عرضه أو التحليل المبدئي (مع Fallback).
 * - مشهد 3D (three.js) يُكوّن كتلة مبسطة بناءً على البرنامج والارتدادات.
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };
const CACHE_KEY = 'sima_ingest_cache';

const SAMPLE = {
  name: "مركز ثقافي — النمط النجدي",
  client: "هيئة التراث",
  city: "الرياض",
  styleHint: "نجدي مركزي",
  due: "2025-12-20",
  budget: 12500000,
  plotArea: 4800,
  floors: 3,
  lat: "24.7136",
  lng: "46.6753",
  setbacks: { front: 5, back: 4, left: 3, right: 3 },
  program: [
    { name: 'مدخل رئيسي', area: 100, count: 1 },
    { name: 'صالة متعددة', area: 250, count: 1 },
    { name: 'مكتبة', area: 180, count: 1 },
    { name: 'معرض دائم', area: 220, count: 1 },
    { name: 'معرض مؤقت', area: 200, count: 1 },
    { name: 'قاعات تدريب', area: 80, count: 3 },
    { name: 'مكاتب إدارية', area: 15, count: 12 },
    { name: 'مخزن', area: 40, count: 2 },
    { name: 'مرافق', area: 25, count: 6 },
  ],
  team: [
    { id: '1', name: 'غادة السبيعي', email: 'ghada@sima.sa', role: 'owner' },
    { id: '2', name: 'سالم العتيبي', email: 'salem@sima.sa', role: 'admin' },
    { id: '3', name: 'ريم المقبل', email: 'reem@sima.sa', role: 'architect' },
  ],
  docs: [ { name:'مسح موقع.pdf', kind:'pdf' } ],
  codes: ['SBC 301','كود البناء السعودي'],
  externalLinks: [],
  meta: { created_at: new Date('2025-10-10').toISOString() }
};

const DEFAULT_RULES = {
  label: 'Saudi Generic — Cultural Center (draft)',
  farMax: 2.5,
  minSetbacks: { front: 5, back: 4, left: 3, right: 3 },
  minDataCompleteness: 6, // name, client, city, due, plot+floors, program
  costPerGfa: 3000, // SAR/m2
  minCodes: ['SBC 301'],
  weights: {
    data: 0.15,
    program: 0.20,
    far: 0.20,
    setbacks: 0.15,
    budget: 0.20,
    docs: 0.05,
    team: 0.05
  }
};

export default function AnalysisScreen({ project, onBack }){
  const [p, setP] = useState(project || null);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [result, setResult] = useState(null); // {kpis, checks, violations, score}
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('overview'); // overview | chat | map | rules | ifc | scene3d

  // bootstrap
  useEffect(()=>{
    if (project) setP(project); else {
      try{ const cache = JSON.parse(localStorage.getItem(CACHE_KEY)||'null'); if(cache) setP(cache); else setP(SAMPLE); }catch{ setP(SAMPLE); }
    }
  }, [project]);

  // listen to global start event
  useEffect(()=>{
    function onStart(ev){ const payload = ev?.detail || null; if(payload) setP(payload); setTimeout(runAnalysis, 0); setTab('overview'); }
    window.addEventListener('SIMA_START_ANALYSIS', onStart);
    return ()=> window.removeEventListener('SIMA_START_ANALYSIS', onStart);
  }, []);

  const kpis = useMemo(()=> computeKPIs(p), [p]);

  function runAnalysis(){
    if(!p) return;
    setBusy(true);
    const checks = buildChecks(p, kpis, rules);
    const score = scoreFromChecks(checks, rules.weights);
    const violations = checks.filter(c=> c.pass===false);
    const res = { kpis, checks, violations, score };
    setResult(res);
    setBusy(false);
  }

  useEffect(()=>{ if(p) runAnalysis(); }, [p]);

  // Export/print
  function exportJSON(){ if(!result) return; const blob = new Blob([JSON.stringify({ project:p, rules, result }, null, 2)], {type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_analysis.json'; a.click(); }
  function exportYAML(){ if(!result) return; const yaml = YAML.dump({ project:p, rules, result }); const blob = new Blob([yaml], {type:'text/yaml'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_analysis.yaml'; a.click(); }
  function exportCSV(){ if(!result) return; const csv = toCSV(result.checks); const blob = new Blob([csv], {type:'text/csv'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_checks.csv'; a.click(); }
  function printReport(){ safePrint('sima-analysis-print'); }

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />

        {/* header */}
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start gap-4 justify-between">
              <div>
                <div className="text-2xl font-semibold">التحليل — {p?.name || '—'}</div>
                <div className="text-sm text-slate-600 mt-1">عميل: {p?.client||'—'} — مدينة: {p?.city||'—'} — تسليم: {friendlyDate(p?.due)||'—'}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">نموذج قواعد: {rules.label}</Badge>
                  <Badge variant={kpis.readiness>=80? 'success':'secondary'}>جاهزية: {kpis.readiness}%</Badge>
                  <Badge variant="secondary">FAR: {kpis.far}</Badge>
                  <Badge variant="secondary">GFA: {kpis.gfa} م²</Badge>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={runAnalysis} disabled={busy}><Play className="w-4 h-4 ml-1"/>تشغيل التحليل</Button>
                <Button variant="outline" onClick={exportCSV}><FileSpreadsheet className="w-4 h-4 ml-1"/>CSV</Button>
                <Button variant="ghost" onClick={exportJSON}><FileJson className="w-4 h-4 ml-1"/>JSON</Button>
                <Button variant="ghost" onClick={exportYAML}><Wand2 className="w-4 h-4 ml-1"/>YAML</Button>
                <Button variant="ghost" onClick={printReport}><Printer className="w-4 h-4 ml-1"/>طباعة</Button>
              </div>
            </div>

            {/* tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
              <TabBtn active={tab==='overview'} onClick={()=>setTab('overview')} icon={<LayoutTemplate className="w-4 h-4 ml-1"/>}>النتائج</TabBtn>
              <TabBtn active={tab==='chat'} onClick={()=>setTab('chat')} icon={<MessageSquare className="w-4 h-4 ml-1"/>}>المحادثة</TabBtn>
              <TabBtn active={tab==='map'} onClick={()=>setTab('map')} icon={<MapIcon className="w-4 h-4 ml-1"/>}>الخريطة/الارتدادات</TabBtn>
              <TabBtn active={tab==='rules'} onClick={()=>setTab('rules')} icon={<FileSpreadsheet className="w-4 h-4 ml-1"/>}>البيانات والقواعد</TabBtn>
              <TabBtn active={tab==='ifc'} onClick={()=>setTab('ifc')} icon={<Boxes className="w-4 h-4 ml-1"/>}>DXF/IFC</TabBtn>
              <TabBtn active={tab==='scene3d'} onClick={()=>setTab('scene3d')} icon={<BoxIcon className="w-4 h-4 ml-1"/>}>مشهد 3D</TabBtn>
            </div>
          </CardContent>
        </Card>

        {/* CONTENT */}
        {tab==='overview' && <OverviewTab p={p} result={result} />}
        {tab==='chat' && <ChatTab p={p} result={result} rules={rules} />}
        {tab==='map' && <MapTab p={p} rules={rules} />}
        {tab==='rules' && <RulesTab rules={rules} setRules={setRules} rerun={runAnalysis} />}
        {tab==='ifc' && <IFCTab />}
        {tab==='scene3d' && <Scene3DTab p={p} rules={rules} result={result} />}

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );
}

// ---------- Tabs Components ----------
function OverviewTab({ p, result }){
  if (!result) return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6"><CardContent className="p-5 text-slate-500">شغّل التحليل لعرض النتائج.</CardContent></Card>
  );
  return (
    <div className="grid lg:grid-cols-12 gap-6 mt-6">
      <div className="lg:col-span-8 space-y-6">
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
          <CardHeader className="pb-2"><CardTitle>النتائج والمخالفات</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-56"><Progress value={result.score.percent} /></div>
                <Badge variant={result.score.percent>=80? 'success': result.score.percent>=60? 'secondary':'destructive'}>{result.score.percent}% درجة مطابقة</Badge>
                <div className="text-sm text-slate-600">{result.score.hint}</div>
              </div>
              <div className="rounded-2xl border bg-white overflow-hidden">
                <Table>
                  <TableHeader><TableRow><TableHead>البند</TableHead><TableHead>الوضع</TableHead><TableHead>الوزن</TableHead><TableHead>الملاحظة</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {result.checks.map((c)=> (
                      <TableRow key={c.id}>
                        <TableCell className="max-w-[260px] truncate" title={c.label}>{c.label}</TableCell>
                        <TableCell>{c.pass? <span className="text-emerald-600 inline-flex items-center gap-1"><CheckCircle2 className="w-4 h-4"/>مطابق</span>:<span className="text-rose-600 inline-flex items-center gap-1"><AlertTriangle className="w-4 h-4"/>غير مطابق</span>}</TableCell>
                        <TableCell>{(c.weight*100).toFixed(0)}%</TableCell>
                        <TableCell className="text-sm text-slate-600">{c.details}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div>
                <div className="text-sm font-medium mb-2">المخالفات ({result.violations.length})</div>
                {result.violations.length===0? <div className="text-slate-500">لا توجد مخالفات.</div> : (
                  <ul className="list-disc pr-5 space-y-1 text-sm">{result.violations.map(v=> (<li key={v.id}>{v.label} — <span className="text-slate-600">{v.details}</span></li>))}</ul>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* print template */}
        <div id="sima-analysis-print" className="hidden">
          <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-semibold mb-2">تقرير التحليل — {p?.name||'—'}</h1>
            <p className="text-slate-600">عميل: {p?.client||'—'} — مدينة: {p?.city||'—'} — تسليم: {friendlyDate(p?.due)||'—'}</p>
            <Separator className="my-4"/>
            <h2 className="font-medium mb-1">النتيجة</h2>
            {result? <p className="text-sm">درجة المطابقة: {result.score.percent}% — مخالفات: {result.violations.length}</p>: null}
          </div>
        </div>
      </div>
      <div className="lg:col-span-4 space-y-6">
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
          <CardHeader className="pb-2"><CardTitle>توصيات</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc pr-5 space-y-1 text-sm">
              {recommendationsFrom(result, DEFAULT_RULES).map((r,i)=> (<li key={i}>{r}</li>))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ChatTab({ p, result, rules }){
  const [messages, setMessages] = useState(()=> result? [
    { role:'system', content: `بدأنا تحليل مشروع ${p?.name||'—'}. FAR=${result.kpis.far}, GFA=${result.kpis.gfa}م², جاهزية=${result.kpis.readiness}%` },
  ]: []);
  const [q, setQ] = useState('كيف أحسّن درجة المطابقة إلى 85%؟');

  function send(){
    if(!q.trim()) return;
    const userMsg = { role:'user', content: q.trim() };
    setMessages(m=> [...m, userMsg]);
    const reply = generateChatReply(q.trim(), result, rules);
    setMessages(m=> [...m, { role:'assistant', content: reply }]);
    setQ('');
  }

  if (!result) return <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6"><CardContent className="p-5 text-slate-500">شغّل التحليل أولًا لبدء المحادثة.</CardContent></Card>;
  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
      <CardHeader className="pb-2"><CardTitle>Chat التحليلي</CardTitle></CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="rounded-xl border bg-white p-3 max-h-80 overflow-auto">
            {messages.length===0? <div className="text-slate-500 text-sm">— لا رسائل بعد.</div> : (
              <div className="space-y-2">
                {messages.map((m,i)=> (
                  <div key={i} className={m.role==='user'? 'text-right' : 'text-left'}>
                    <div className={`inline-block rounded-2xl px-3 py-2 text-sm ${m.role==='user'? 'bg-[--accent]/10':'bg-slate-100'}`}>{m.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="اكتب سؤالك…"/>
            <Button onClick={send}><Send className="w-4 h-4 ml-1"/>إرسال</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MapTab({ p, rules }){
  const plot = Number(p?.plotArea)||0; const s = sideFromArea(plot);
  const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
  const ok = evaluateSetbacks(sb, rules.minSetbacks);
  const inner = { w: Math.max(0, s - (sb.left+sb.right)), h: Math.max(0, s - (sb.front+sb.back)) };
  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
      <CardHeader className="pb-2"><CardTitle>الخريطة/الارتدادات (تصوّر SVG)</CardTitle></CardHeader>
      <CardContent>
        <div className="text-sm text-slate-600 mb-2">مساحة الأرض التقديرية مربّع: ضلع≈{s} م — الإحداثيات (اختياري): Lat {p?.lat||'—'}، Lng {p?.lng||'—'}</div>
        <div className="relative w-full max-w-2xl aspect-[4/3] border rounded-2xl bg-white grid place-items-center">
          <svg viewBox="0 0 800 600" className="w-full h-full">
            {/* حدود الأرض */}
            <rect x="100" y="100" width="600" height="400" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
            {/* ارتدادات */}
            <rect x={100+px(sb.left)} y={100+px(sb.front)} width={600-px(sb.left)-px(sb.right)} height={400-px(sb.front)-px(sb.back)} fill="#a7f3d0" opacity="0.35" />
            {/* تسميات */}
            <text x="400" y="90" textAnchor="middle" fontSize="12">أمامي {sb.front}م</text>
            <text x="400" y="520" textAnchor="middle" fontSize="12">خلفي {sb.back}م</text>
            <text x="80" y="310" textAnchor="middle" fontSize="12" transform="rotate(-90 80 310)">يسار {sb.left}م</text>
            <text x="720" y="310" textAnchor="middle" fontSize="12" transform="rotate(90 720 310)">يمين {sb.right}م</text>
          </svg>
        </div>
        <div className="mt-3 text-sm">الحجم القابل للبناء (تقريبي): {Math.round(inner.w*inner.h)} م²/طابق</div>
        <div className="mt-1">{ok? <Badge variant="success">مطابق للحد الأدنى</Badge> : <Badge variant="destructive">أقل من الحد الأدنى</Badge>}</div>
      </CardContent>
    </Card>
  );
}

function RulesTab({ rules, setRules, rerun }){
  const [note, setNote] = useState('');

  function onFiles(files){
    const list = Array.from(files||[]);
    list.forEach(async f=>{
      const ext = (f.name.split('.').pop()||'').toLowerCase();
      const text = await f.text();
      if(ext==='yaml' || ext==='yml'){
        try{ const y = YAML.load(text); mergeRules(y); setNote('تم استيراد YAML'); }catch(e){ setNote('خطأ YAML'); }
      } else if (ext==='csv'){
        try{ const rows = parseCSV(text); const y = rulesFromCSV(rows); mergeRules(y); setNote(`تم استيراد CSV (${rows.length} سطر)`); }catch(e){ setNote('خطأ CSV'); }
      } else {
        setNote('صيغة غير مدعومة');
      }
    });
  }
  function mergeRules(part){ if(!part || typeof part!=='object') return; setRules(r=> ({ ...r, ...part, minSetbacks:{...r.minSetbacks, ...(part.minSetbacks||{})}, weights:{...r.weights, ...(part.weights||{})} })); }

  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
      <CardHeader className="pb-2"><CardTitle>استيراد/تعديل القواعد</CardTitle></CardHeader>
      <CardContent>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="رفع CSV/YAML"><Input type="file" accept=".csv,.yml,.yaml" onChange={(e)=> onFiles(e.target.files)} /></Field>
          <Field label="ملاحظة"><Input value={note} onChange={(e)=>setNote(e.target.value)} placeholder="—"/></Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-2 mt-3">
          <Field label="FAR الأقصى"><Input type="number" step="0.1" value={rules.farMax} onChange={e=> setRules(r=> ({...r, farMax: num(e.target.value, r.farMax)}))}/></Field>
          <Field label="تكلفة/م² (GFA)"><Input type="number" value={rules.costPerGfa} onChange={e=> setRules(r=> ({...r, costPerGfa: num(e.target.value, r.costPerGfa)}))}/></Field>
        </div>
        <div className="grid grid-cols-4 gap-2 mt-2">
          <Field label="أمامي"><Input type="number" value={rules.minSetbacks.front} onChange={e=> setRules(r=> ({...r, minSetbacks:{...r.minSetbacks, front: num(e.target.value, r.minSetbacks.front)}}))}/></Field>
          <Field label="خلفي"><Input type="number" value={rules.minSetbacks.back} onChange={e=> setRules(r=> ({...r, minSetbacks:{...r.minSetbacks, back: num(e.target.value, r.minSetbacks.back)}}))}/></Field>
          <Field label="يسار"><Input type="number" value={rules.minSetbacks.left} onChange={e=> setRules(r=> ({...r, minSetbacks:{...r.minSetbacks, left: num(e.target.value, r.minSetbacks.left)}}))}/></Field>
          <Field label="يمين"><Input type="number" value={rules.minSetbacks.right} onChange={e=> setRules(r=> ({...r, minSetbacks:{...r.minSetbacks, right: num(e.target.value, r.minSetbacks.right)}}))}/></Field>
        </div>
        <div className="mt-3"><Button onClick={rerun}><RefreshCw className="w-4 h-4 ml-1"/>تحديث التحليل</Button></div>
      </CardContent>
    </Card>
  );
}

function IFCTab(){
  const [msg, setMsg] = useState('حمّل ملف IFC/DXF لاستخراج كتل/مساحات أولية.');
  const canvasRef = useRef(null);

  async function onFile(file){
    const ext = (file.name.split('.').pop()||'').toLowerCase();
    if(ext==='ifc' || ext==='ifczip'){
      try{
        const THREE = (await import(/* @vite-ignore */ 'three')).default || (await import('three'));
        const { IFCLoader } = await import(/* @vite-ignore */ 'three/examples/jsm/loaders/IFCLoader.js');
        const renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, antialias:true });
        renderer.setSize(640, 360);
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6f8fb);
        const camera = new THREE.PerspectiveCamera(60, 640/360, 0.1, 1000); camera.position.set(3,3,6);
        const light = new THREE.DirectionalLight(0xffffff, 1); light.position.set(5,10,7); scene.add(light); scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const loader = new IFCLoader();
        const data = await file.arrayBuffer();
        const model = await new Promise((res, rej)=> loader.parse( data, '', res, undefined, rej ));
        scene.add(model);
        function animate(){ requestAnimationFrame(animate); renderer.render(scene, camera); }
        animate();
        setMsg('تم تحميل IFC — عرض أولي');
      }catch(e){ setMsg('تعذّر تحميل Ifc.js/Three — عرض بديل فقط.'); }
    } else {
      setMsg('صيغة غير مدعومة حاليًا (جرّب IFC/IFCZIP).');
    }
  }

  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
      <CardHeader className="pb-2"><CardTitle>DXF/IFC — عرض/استخراج مبدئي</CardTitle></CardHeader>
      <CardContent>
        <div className="text-sm text-slate-600 mb-2">{msg}</div>
        <div className="flex items-center gap-2">
          <Input type="file" accept=".ifc,.ifczip" onChange={(e)=> e.target.files && onFile(e.target.files[0])} />
        </div>
        <div className="mt-3 rounded-2xl border bg-white overflow-hidden grid place-items-center">
          <canvas ref={canvasRef} width={640} height={360} />
        </div>
      </CardContent>
    </Card>
  );
}

function Scene3DTab({ p, rules, result }){
  const mount = useRef(null);

  useEffect(()=>{
    let renderer, scene, camera, animateId;
    let disposed=false;
    (async ()=>{
      try{
        const THREE = (await import(/* @vite-ignore */ 'three')).default || (await import('three'));
        const viewWidth = 720, viewHeight = 420; // renamed to avoid shadowing
        renderer = new THREE.WebGLRenderer({ antialias:true });
        renderer.setSize(viewWidth, viewHeight);
        renderer.setClearColor(0xf6f8fb);
        if(mount.current){ mount.current.innerHTML=''; mount.current.appendChild(renderer.domElement); }
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(60, viewWidth/viewHeight, 0.1, 1000);
        camera.position.set(6,5,8);
        const light = new THREE.DirectionalLight(0xffffff, 1); light.position.set(5,10,7); scene.add(light); scene.add(new THREE.AmbientLight(0xffffff, 0.6));

        // أرض وحدود الارتدادات (مستوى)
        const s = sideFromArea(Number(p?.plotArea||0));
        const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
        const innerW = Math.max(0, s - (sb.left+sb.right));
        const innerH = Math.max(0, s - (sb.front+sb.back));
        const planeG = new THREE.PlaneGeometry(s, s);
        const planeM = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const plane = new THREE.Mesh(planeG, planeM); plane.rotation.x = -Math.PI/2; scene.add(plane);
        // inner buildable area
        const buildG = new THREE.PlaneGeometry(innerW, innerH);
        const buildM = new THREE.MeshBasicMaterial({ color: 0x86efac });
        const build = new THREE.Mesh(buildG, buildM); build.rotation.x = -Math.PI/2; build.position.set((sb.right-sb.left)/2, 0.01, (sb.back-sb.front)/2); scene.add(build);

        // كتلة مبسطة وفق البرنامج وعدد الأدوار
        const net = (result?.kpis?.netArea) || totalProgramArea(p?.program||[]);
        const floors = Number(p?.floors||1);
        const floorplate = (floors>0? net / floors : net) || 50;
        const side = Math.sqrt(Math.max(1, floorplate));
        const boxW = Math.min(innerW, side);
        const boxD = Math.min(innerH, side);
        const blockHeight = Math.max(3, 3 * floors); // renamed from 'height'
        const geom = new THREE.BoxGeometry(boxW, blockHeight, boxD);
        const mat = new THREE.MeshLambertMaterial({ color: 0x9db4ff, transparent:true, opacity:0.9 });
        const mass = new THREE.Mesh(geom, mat);
        mass.position.set((sb.right-sb.left)/2, blockHeight/2, (sb.back-sb.front)/2);
        scene.add(mass);

        function animate(){ if(disposed) return; animateId = requestAnimationFrame(animate); renderer.render(scene, camera); }
        animate();
      }catch(e){ if(mount.current) mount.current.innerHTML = '<div class="p-6 text-sm text-slate-500">تعذّر تشغيل WebGL/Three — المعاينة غير متاحة في هذا السياق.</div>'; }
    })();
    return ()=>{ disposed=true; try{ cancelAnimationFrame(animateId); }catch{} try{ renderer?.dispose?.(); }catch{} };
  }, [p, rules, result]);

  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
      <CardHeader className="pb-2"><CardTitle>مشهد 3D — كتلة مبسطة مع الارتدادات</CardTitle></CardHeader>
      <CardContent>
        <div ref={mount} className="rounded-2xl border bg-white overflow-hidden grid place-items-center" style={{minHeight:420}} />
        <div className="text-sm text-slate-600 mt-2">يُعرض السطح القابل للبناء باللون الأخضر، والكتلة الزرقاء تمثّل مقترحًا مبسّطًا موزونًا على عدد الأدوار.</div>
      </CardContent>
    </Card>
  );
}

// ---------- UI bits ----------
function Topbar({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="text-slate-900 font-semibold">Sima AI — Analysis</div>
      <div>{onBack && <Button variant="ghost" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}</div>
    </div>
  );
}
function TabBtn({ active, onClick, children, icon }){ return (<Button variant={active? 'default':'outline'} onClick={onClick}>{icon}{children}</Button>); }
function Field({ label, children }){ return (<div className="space-y-1"><div className="text-xs text-slate-600">{label}</div>{children}</div>); }

// ---------- Logic / Helpers ----------
function computeKPIs(p){
  const program = Array.isArray(p?.program)? p.program.map(x=> ({ area:Number(x.area)||0, count:Number(x.count)||0, name:x.name })) : [];
  const netArea = program.reduce((s,x)=> s + x.area * x.count, 0);
  const gfa = Math.round(netArea * 1.25);
  const far = p?.plotArea? round(gfa / Number(p.plotArea), 2) : 0;
  const readiness = computeReadiness(p, { program });
  return { program, netArea, gfa, far, readiness };
}
function computeReadiness(p, { program }){ if(!p) return 0; let score=0, total=6; if(p.name) score++; if(p.client) score++; if(p.city) score++; if(p.due) score++; if((p.plotArea||0)>0 && (p.floors||0)>0) score++; if(program && program.length>0) score++; return Math.round(score/total*100); }
function buildChecks(p, k, rules){ const checks=[]; const W = rules.weights; const dataPts = [p?.name, p?.client, p?.city, p?.due, (p?.plotArea||0)>0 && (p?.floors||0)>0, (k.program||[]).length>0].filter(Boolean).length; const dataPass = dataPts >= rules.minDataCompleteness; checks.push({ id:'data', label:'اكتمال البيانات الأساسية', pass:dataPass, weight:W.data, details:`${dataPts}/6 بنود` }); const programPass = (k.program||[]).length>0; checks.push({ id:'program', label:'وجود برنامج وظيفي', pass:programPass, weight:W.program, details:`عدد العناصر: ${(k.program||[]).length}` }); const farPass = k.far <= rules.farMax; checks.push({ id:'far', label:'مطابقة FAR', pass:farPass, weight:W.far, details:`${k.far} ≤ ${rules.farMax}` }); const sb = p?.setbacks || {}; const rs = rules.minSetbacks; const sbPass = num(sb.front) >= rs.front && num(sb.back) >= rs.back && num(sb.left) >= rs.left && num(sb.right) >= rs.right; checks.push({ id:'setbacks', label:'مطابقة الارتدادات', pass:sbPass, weight:W.setbacks, details:`أ/خ/ي/ي: ${num(sb.front)} / ${num(sb.back)} / ${num(sb.left)} / ${num(sb.right)} م (الحد الأدنى: ${rs.front}/${rs.back}/${rs.left}/${rs.right})` }); const estimate = k.gfa * rules.costPerGfa; const budgetPass = (p?.budget||0) >= estimate * 0.8; checks.push({ id:'budget', label:'الميزانية مقابل تقدير الكلفة', pass:budgetPass, weight:W.budget, details:`الميزانية: ${formatMoney(p?.budget||0)} — التقدير: ${formatMoney(estimate)}` }); const docsPass = Array.isArray(p?.docs) && p.docs.length>0; checks.push({ id:'docs', label:'توفر وثائق مرفوعة', pass:docsPass, weight:W.docs, details:`${docsPass? p.docs.length:0} ملف` }); const teamPass = Array.isArray(p?.team) && p.team.length>0; checks.push({ id:'team', label:'فريق المشروع محدد', pass:teamPass, weight:W.team, details:`${teamPass? p.team.length:0} عضو` }); const codesOk = (p?.codes||[]).some(c=> rules.minCodes.includes(c)); checks.push({ id:'codes', label:'وجود الكود المطلوب (معلومة)', pass:codesOk, weight:0, details: codesOk? `موجود: ${rules.minCodes.join(', ')}`: `غير موجود: ${rules.minCodes.join(', ')}` }); return checks; }
function scoreFromChecks(checks, weights){ let s=0, w=0; for(const c of checks){ if(c.weight>0){ w += c.weight; if(c.pass) s += c.weight; } } const ratio = w>0? s/w : 0; const percent = Math.round(ratio*100); const hint = percent>=80? 'مطابقة عالية — يمكنك الانتقال لإصدار الشهادة.' : percent>=60? 'مطابقة متوسطة — عالج المخالفات للوصول إلى 80%.' : 'مطابقة منخفضة — راجع البيانات والقواعد.'; return { percent, hint }; }
function recommendationsFrom(result, rules){ if(!result) return []; const rec=[]; for(const v of result.violations){ if(v.id==='far') rec.push(`خفّض GFA أو عدّل عدد الأدوار لخفض FAR إلى ≤ ${rules.farMax}.`); if(v.id==='setbacks') rec.push(`راجع ارتدادات الأرض وفق الحد الأدنى (${rules.minSetbacks.front}/${rules.minSetbacks.back}/${rules.minSetbacks.left}/${rules.minSetbacks.right}م) — عدّل المخطط.`); if(v.id==='budget'){ rec.push(`زِد الميزانية أو خفّض المساحات — التقدير الحالي ${rules.costPerGfa} ر.س/م².`); } if(v.id==='program') rec.push('أضف برنامجًا وظيفيًا مبدئيًا (CSV/يدوي) قبل التحليل.'); if(v.id==='data') rec.push('أكمل البيانات الأساسية: الاسم/العميل/المدينة/التسليم/الأرض+الأدوار.'); if(v.id==='docs') rec.push('أرفِق ملفات مسح الموقع/المخططات لدعم التحليل.'); if(v.id==='team') rec.push('أضف أعضاء الفريق وتحديد المسؤوليات.'); } if(!result.checks.find(c=> c.id==='codes' && c.pass)) rec.push(`أضف الكود المطلوب: ${rules.minCodes.join(', ')}`); return Array.from(new Set(rec)); }
function toCSV(checks){ const header = ['id','label','pass','weight','details']; const rows = checks.map(c=> [c.id, c.label, c.pass? 'true':'false', c.weight, c.details]); return [header.join(','), ...rows.map(r=> r.map(s=> escapeCSV(String(s))).join(','))].join('\n'); }
function escapeCSV(s){ if(/[",\n]/.test(s)) return '"'+s.replace(/"/g,'""')+'"'; return s; }
function num(v, def=0){ const n = Number(v); return Number.isFinite(n)? n : def; }
function round(n, d=2){ const f = Math.pow(10,d); return Math.round(n*f)/f; }
function formatMoney(n){ try{ return Number(n).toLocaleString('ar-SA'); }catch{ return String(n); } }
function friendlyDate(d){ if(!d) return '—'; try{ const dt = new Date(d); return dt.toLocaleDateString('ar-SA'); }catch{ return String(d); } }
function sideFromArea(area){ const a = Math.max(1, Number(area)||0); return Math.round(Math.sqrt(a)); }
function px(m){ return Math.max(0, (m||0) * 20); } // scale setbacks to pixels
function evaluateSetbacks(got, min){ return num(got.front)>=num(min.front) && num(got.back)>=num(min.back) && num(got.left)>=num(min.left) && num(got.right)>=num(min.right); }
function parseCSV(text){ const Papa = PapaDefault || (typeof window!=="undefined"? window.Papa: undefined); if(Papa && Papa.parse){ const res=Papa.parse(text,{header:true}); return res.data||[]; } return naiveCSVParse(text); }
function naiveCSVParse(text){ const lines=text.replace(/\r\n/g,"\n").replace(/\r/g,"\n").split("\n").filter(Boolean); if(lines.length===0) return []; const header=splitCSVLine(lines[0]); const rows=[]; for(let i=1;i<lines.length;i++){ const cols=splitCSVLine(lines[i]); const obj={}; header.forEach((h,idx)=>{ obj[h]=cols[idx]??""; }); rows.push(obj);} return rows; }
function splitCSVLine(line){ const out=[]; let cur=""; let q=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(ch==='"'){ if(q && line[i+1]==='"'){ cur+='"'; i++; } else { q=!q; } } else if(ch==="," && !q){ out.push(cur); cur=""; } else { cur+=ch; } } out.push(cur); return out; }
function rulesFromCSV(rows){ const out={}; for(const r of rows){ const k=(r.key||r.K||r.Name||'').trim(); const v=(r.value||r.V||r.Val||'').trim(); if(!k) continue; if(k==='farMax') out.farMax=Number(v); if(k==='costPerGfa') out.costPerGfa=Number(v); if(k.startsWith('minSetbacks.')){ const sub=k.split('.')[1]; out.minSetbacks = {...(out.minSetbacks||{}), [sub]: Number(v)}; } if(k.startsWith('weights.')){ const sub=k.split('.')[1]; out.weights = {...(out.weights||{}), [sub]: Number(v)}; } } return out; }
function totalProgramArea(program){ return (program||[]).reduce((s,x)=> s + (Number(x.area)||0)*(Number(x.count)||0), 0); }
function generateChatReply(q, result, rules){ if(!result) return 'شغّل التحليل أولًا.'; const t=q.toLowerCase(); const tips=[]; if(/far|اف\s*اي\s*ار|نسبة|غطاء/.test(t)){ tips.push(`FAR الحالي ${result.kpis.far}، الحد ${rules.farMax}. خفّض GFA أو زِد مساحة الأرض/خفّض الأدوار.`); } if(/ميزانية|تكلفة|budget|cost/.test(t)){ const budgetChk = result.checks.find(c=> c.id==='budget'); tips.push(budgetChk? budgetChk.details : 'أدخل الميزانية للتحقق.'); } if(/ارتداد|setback/.test(t)){ const sb = result.checks.find(c=> c.id==='setbacks'); tips.push(sb? sb.details : 'أدخل الارتدادات للتحقق.'); } if(/برنامج|spaces|rooms/.test(t)){ tips.push(`عدد عناصر البرنامج: ${(result.kpis.program||[]).length}. ارفع CSV لزيادة الدقة.`); } if(tips.length===0){ tips.push(result.score.hint); } return tips.join(' \n• '); }

// extra helper for tests and 3D height
function calcBlockHeight(floors){ return Math.max(3, 3 * (Number(floors)||0)); }

// ---------- Self tests ----------
function runSelfTests(){ const out=[]; const k = computeKPIs(SAMPLE); out.push({ name:'FAR starts with 0.41', pass: String(k.far).startsWith('0.41'), message:`FAR=${k.far}` }); const checks = buildChecks(SAMPLE, k, DEFAULT_RULES); const s = scoreFromChecks(checks, DEFAULT_RULES.weights); out.push({ name:'Score >= 80%', pass: s.percent>=80, message:`${s.percent}%` }); out.push({ name:'rulesFromCSV parse', pass: (()=>{ const rows=[{key:'farMax', value:'3.0'},{key:'minSetbacks.front', value:'6'}]; const r=rulesFromCSV(rows); return r.farMax===3 && r.minSetbacks.front===6; })(), message:'ok' }); out.push({ name:'generateChatReply', pass: typeof generateChatReply('far?', {kpis:k, checks, score:s, violations:[]}, DEFAULT_RULES)==='string', message:'ok' }); out.push({ name:'calcBlockHeight floors', pass: calcBlockHeight(0)===3 && calcBlockHeight(1)===3 && calcBlockHeight(4)===12, message:'3m/floor min 3m' }); return out; }
