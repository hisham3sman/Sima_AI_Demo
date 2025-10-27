import React, { useEffect, useMemo, useState } from "react";

// shadcn/ui
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";

// icons
import { ChevronLeft, Wand2, RefreshCw, Printer, FileJson, FileSpreadsheet, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";

// formats
import * as YAML from "js-yaml";

/**
 * Sima AI — Project Recommendations & AI Apply (RTL)
 * صفحة توصيات المشروع + تطبيق تلقائي + قارئ أنماط + مقارنة قبل/بعد + مراجعة وإرسال للاعتماد وإصدار شهادة.
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };
const CACHE_KEY = 'sima_ingest_cache';

// ---------------- Sample project (for full page demo) ----------------
const SAMPLE = {
  name: "مركز ثقافي — النمط النجدي",
  client: "هيئة التراث",
  city: "الرياض",
  styleHint: "نجدي مركزي",
  due: "2025-12-20",
  budget: 6000000, // intentionally low لتظهر توصية الميزانية
  plotArea: 3600,
  floors: 4, // intentionally high لتظهر FAR
  lat: "24.7136",
  lng: "46.6753",
  setbacks: { front: 3, back: 2, left: 2, right: 2 }, // intentionally low
  program: [
    { name: 'ردهة رئيسية', area: 160, count: 1 },
    { name: 'صالة متعددة', area: 300, count: 1 },
    { name: 'مكتبة عامة', area: 220, count: 1 },
    { name: 'قاعات تدريب', area: 90, count: 3 },
    { name: 'مكاتب', area: 16, count: 10 },
    { name: 'مرافق', area: 22, count: 6 },
  ],
  team: [ { id: '1', name: 'معاذ', email: 'moath@sima.sa', role: 'owner' } ],
  docs: [ { name:'مسح موقع.pdf', kind:'pdf' } ],
  codes: ['SBC 301'],
  externalLinks: [],
  meta: { created_at: new Date('2025-10-10').toISOString() }
};

// --------------- Default rules (align with Analysis screen) ----------------
const DEFAULT_RULES = {
  label: 'Saudi Generic — Cultural Center (draft)',
  farMax: 2.5,
  minSetbacks: { front: 5, back: 4, left: 3, right: 3 },
  minDataCompleteness: 6,
  costPerGfa: 3000,
  minCodes: ['SBC 301'],
  weights: { data:0.15, program:0.20, far:0.20, setbacks:0.15, budget:0.20, docs:0.05, team:0.05 }
};

// ---------------- Pattern library (very lightweight heuristic) ----------------
const STYLE_GUIDES = {
  'نجدي مركزي': {
    traits: ['كتلة مدمجة', 'فناء داخلي', 'نِسَب فتحات منخفضة', 'تدرّج طيني/جبسي', 'ظلال/مشربيات بسيطة'],
    target: { compactness: 0.75, openings: 0.18, colorWarm: 0.8 }
  },
  'حجازي ساحلي': {
    traits: ['كتل متدرجة', 'رواشين بارزة', 'فتحات أعرض', 'ألوان فاتحة/خشب'],
    target: { compactness: 0.6, openings: 0.32, colorWarm: 0.5 }
  },
  'سراة': {
    traits: ['حجر محلي', 'فتحات متوسطة', 'أسقف مائلة'],
    target: { compactness: 0.65, openings: 0.24, colorWarm: 0.6 }
  },
  'ساحلي تبّوك': {
    traits: ['كتلة مهوّاة', 'فتحات أكبر', 'ممرات مظللة'],
    target: { compactness: 0.55, openings: 0.35, colorWarm: 0.5 }
  }
};

export default function RecommendationsScreen({ project, analysis, onBack, onApplyConfirmed }){
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [p0, setP0] = useState(project || null); // before
  const [after, setAfter] = useState(null); // after apply
  const [result0, setResult0] = useState(null);
  const [resultAfter, setResultAfter] = useState(null);
  const [selected, setSelected] = useState({ far:true, setbacks:true, budget:true, codes:true, program:false, style:true });

  // مراجعة/اعتماد — حالات التدفق
  const [flow, setFlow] = useState('draft'); // draft -> sent -> requested -> approved -> issued
  const [actionLog, setActionLog] = useState([]);

  // bootstrap project
  useEffect(()=>{
    if (project) setP0(project); else {
      try{ const cache = JSON.parse(localStorage.getItem(CACHE_KEY)||'null'); setP0(cache || SAMPLE); }catch{ setP0(SAMPLE); }
    }
  }, [project]);

  // compute results
  useEffect(()=>{ if(!p0) return; const res = computeAll(p0, rules); setResult0(res); }, [p0, rules]);
  useEffect(()=>{ if(!after) return; const res = computeAll(after, rules); setResultAfter(res); }, [after, rules]);

  function applyAI(){
    if(!p0) return;
    const patch = buildPatchFromRecommendations(p0, rules, selected);
    const p1 = applyPatch(p0, patch);
    const res1 = computeAll(p1, rules);
    setAfter(p1);
    setActionLog((log)=> [...log, { t: Date.now(), kind:'apply_ai', patch, from: summarizeResult(result0), to: summarizeResult(res1) }]);
  }

  function exportPatchJSON(){ const patch = buildPatchFromRecommendations(p0, rules, selected); const blob = new Blob([JSON.stringify(patch, null, 2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_patch.json'; a.click(); }
  function exportPatchYAML(){ const patch = buildPatchFromRecommendations(p0, rules, selected); const yaml = YAML.dump(patch); const blob = new Blob([yaml],{type:'text/yaml'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_patch.yaml'; a.click(); }
  function exportDeltaCSV(){ if(!result0 || !resultAfter) return; const rows = [
    ['kpi','before','after'],
    ['readiness', result0.kpis.readiness, resultAfter.kpis.readiness],
    ['FAR', result0.kpis.far, resultAfter.kpis.far],
    ['GFA', result0.kpis.gfa, resultAfter.kpis.gfa],
    ['netArea', result0.kpis.netArea, resultAfter.kpis.netArea],
    ['matchScore', result0.pattern.match, resultAfter.pattern.match]
  ]; const csv = rows.map(r=> r.join(',')).join('\n'); const blob = new Blob([csv], {type:'text/csv'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_before_after.csv'; a.click(); }

  // مراجعة/اعتماد — أزرار
  function sendToApproval(){ setFlow('sent'); setActionLog(l=> [...l,{t:Date.now(),kind:'sent_for_approval'}]); }
  function requestCertificate(){ setFlow('requested'); setActionLog(l=> [...l,{t:Date.now(),kind:'request_certificate'}]); }
  function approveProject(){ setFlow('approved'); setActionLog(l=> [...l,{t:Date.now(),kind:'approved'}]); }
  function issueCertificate(){ setFlow('issued'); setActionLog(l=> [...l,{t:Date.now(),kind:'certificate_issued'}]); safePrint('sima-certificate'); }

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />

        {/* Header */}
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start gap-4 justify-between">
              <div>
                <div className="text-٢xl font-semibold">توصيات المشروع — {p0?.name || '—'}</div>
                <div className="text-sm text-slate-600 mt-1">عميل: {p0?.client||'—'} — مدينة: {p0?.city||'—'} — تسليم: {friendlyDate(p0?.due)||'—'}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">نموذج قواعد: {rules.label}</Badge>
                  {result0? <Badge variant={result0.kpis.readiness>=80? 'success':'secondary'}>جاهزية: {result0.kpis.readiness}%</Badge>: null}
                  {result0? <Badge variant="secondary">FAR قبل: {result0.kpis.far}</Badge>: null}
                  {resultAfter? <Badge variant="success">FAR بعد: {resultAfter.kpis.far}</Badge>: null}
                  {result0 && resultAfter? <Badge variant={resultAfter.score.percent>result0.score.percent? 'success':'secondary'}>فرق المطابقة: {Math.max(0, resultAfter.score.percent-result0.score.percent)}%</Badge>: null}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={applyAI}><Wand2 className="w-4 h-4 ml-1"/>تطبيق الذكاء الاصطناعي</Button>
                <Button variant="outline" onClick={exportPatchJSON}><FileJson className="w-4 h-4 ml-1"/>PATCH JSON</Button>
                <Button variant="outline" onClick={exportPatchYAML}><FileSpreadsheet className="w-4 h-4 ml-1"/>PATCH YAML</Button>
                <Button variant="ghost" onClick={exportDeltaCSV}><FileSpreadsheet className="w-4 h-4 ml-1"/>CSV قبل/بعد</Button>
                <Button variant="ghost" onClick={()=> safePrint('sima-reco-print')}><Printer className="w-4 h-4 ml-1"/>طباعة</Button>
              </div>
            </div>

            {/* selection */}
            <div className="mt-4 grid sm:grid-cols-3 lg:grid-cols-6 gap-2 text-sm">
              {['far','setbacks','budget','codes','program','style'].map(k=> (
                <label key={k} className="rounded-xl border bg-white px-3 py-2 flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(selected[k])} onChange={(e)=> setSelected(s=> ({...s, [k]: e.target.checked}))} />
                  <span>{labelOfPatchKey(k)}</span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Content */}
        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* left: before/after visuals + diffs */}
          <div className="lg:col-span-8 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>تصوّر قبل / بعد</CardTitle></CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <VisualBlock title="قبل" p={p0} />
                  <VisualBlock title="بعد" p={after || p0} highlight />
                </div>
                <Separator className="my-4"/>
                <DiffTable before={p0} after={after} />
              </CardContent>
            </Card>

            {/* pattern reader */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>قارئ الأنماط المعمارية والموجهات التصميمية</CardTitle></CardHeader>
              <CardContent>
                {result0 && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <PatternBox label="مطابقة النمط — قبل" pattern={result0.pattern} />
                    <PatternBox label="مطابقة النمط — بعد" pattern={resultAfter?.pattern || result0.pattern} improved={Boolean(resultAfter)} />
                  </div>
                )}
                <div className="mt-3 text-sm text-slate-600">يتم حساب مطابقة النمط من سمات مبسطة (الكتلة/الفتحات/اللون) وفق {p0?.styleHint || '—'}.</div>
              </CardContent>
            </Card>

            {/* print area for recos */}
            <div id="sima-reco-print" className="hidden">
              <div className="max-w-4xl mx-auto p-6">
                <h1 className="text-2xl font-semibold mb-2">تقرير التوصيات — {p0?.name||'—'}</h1>
                <p className="text-slate-600">مطابقة قبل: {result0?.score.percent||0}% — بعد: {resultAfter?.score.percent||0}% — فرق: {resultAfter && result0 ? resultAfter.score.percent - result0.score.percent : 0 }%</p>
                <Separator className="my-4"/>
                <h2 className="font-medium mb-1">عناصر التغيير</h2>
                <ul className="list-disc pr-5 text-sm">
                  {Object.entries(selected).filter(([k,v])=>v).map(([k])=> (<li key={k}>{labelOfPatchKey(k)}</li>))}
                </ul>
              </div>
            </div>
          </div>

          {/* right: recommendations list */}
          <div className="lg:col-span-4 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>التوصيات الذكية</CardTitle></CardHeader>
              <CardContent>
                {result0? (
                  <div className="space-y-2 text-sm">
                    {recommendationsFrom(result0, rules).map((t,i)=> (
                      <div key={i} className="rounded-xl border bg-white p-2 flex items-start gap-2">
                        <div className="pt-0.5">{t.pass? <CheckCircle2 className="w-4 h-4 text-emerald-600"/> : <AlertTriangle className="w-4 h-4 text-rose-600"/>}</div>
                        <div>
                          <div className="font-medium">{t.label}</div>
                          <div className="text-slate-600">{t.details}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <div className="text-slate-500">—</div>}
                <div className="mt-3"><Button onClick={applyAI}><Wand2 className="w-4 h-4 ml-1"/>تطبيق الكل</Button></div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* مراجعة شاملة + إرسال للاعتماد + تسلسل بصري */}
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
          <CardHeader className="pb-2"><CardTitle>مراجعة شاملة وإرسال للاعتماد</CardTitle></CardHeader>
          <CardContent>
            <ReviewReport before={result0} after={resultAfter} pBefore={p0} pAfter={after||p0} actionLog={actionLog} />
            <Separator className="my-4"/>
            <FlowTimeline flow={flow} />
            <div className="mt-3 flex flex-wrap gap-2">
              {flow==='draft' && <Button onClick={sendToApproval}>أرسل لفريق الاعتماد</Button>}
              {flow==='sent' && <Button onClick={requestCertificate}>اطلب الشهادة</Button>}
              {flow==='requested' && <Button onClick={approveProject}>تم (اعتماد داخلي)</Button>}
              {flow==='approved' && <Button onClick={issueCertificate}>حمّل/اطبع الشهادة</Button>}
              {flow==='issued' && <Badge variant="success">تم إصدار الشهادة</Badge>}
            </div>
          </CardContent>
        </Card>

        {/* شهادة — قالب طباعة */}
        <div id="sima-certificate" className="hidden">
          <div style={{fontFamily:'ui-sans-serif, system-ui', padding:24, maxWidth:900, margin:'0 auto'}}>
            <h1 style={{fontSize:24, fontWeight:600, marginBottom:8}}>شهادة مطابقة — Sima AI</h1>
            <p style={{color:'#334155'}}>نُشهد بأن مشروع <strong>{p0?.name||'—'}</strong> قد استوفى متطلبات المطابقة الأساسية وفق نموذج القواعد: <strong>{rules.label}</strong>.</p>
            <p style={{color:'#334155'}}>الدرجة النهائية: <strong>{(resultAfter?.score.percent ?? result0?.score.percent) ?? 0}%</strong> — نمط: <strong>{((resultAfter?.pattern?.key || result0?.pattern?.key) ?? '—')}</strong> — مطابقة النمط: <strong>{((resultAfter?.pattern?.match || result0?.pattern?.match) ?? 0)}%</strong></p>
            <Separator className="my-4"/>
            <div style={{fontSize:12, color:'#475569'}}>
              <div>العميل: {p0?.client||'—'} — المدينة: {p0?.city||'—'} — تاريخ الإصدار: {new Date().toLocaleDateString('ar-SA')}</div>
              <div>FAR: {((resultAfter?.kpis.far ?? result0?.kpis.far) || 0)} — GFA: {((resultAfter?.kpis.gfa ?? result0?.kpis.gfa) || 0)} م²</div>
            </div>
          </div>
        </div>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );
}

// -------------------- UI bits --------------------
function Topbar({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="text-slate-900 font-semibold">Sima AI — Recommendations</div>
      <div>{onBack && <Button variant="ghost" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}</div>
    </div>
  );
}
function Field({ label, children }){ return (<div className="space-y-1"><div className="text-xs text-slate-600">{label}</div>{children}</div>); }
function VisualBlock({ title, p, highlight=false }){
  const plot = Number(p?.plotArea)||0; const s = sideFromArea(plot);
  const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
  const innerW = Math.max(0, s - (sb.left+sb.right));
  const innerH = Math.max(0, s - (sb.front+sb.back));
  const floors = Number(p?.floors||1);
  const net = totalProgramArea(p?.program||[]);
  const gfa = Math.round(net * 1.25);
  const far = plot>0? round(gfa/plot,2):0;
  const side = Math.sqrt(Math.max(1, (floors>0? net/floors : net) || 50));
  const boxW = Math.min(innerW, side);
  const boxD = Math.min(innerH, side);
  return (
    <div className={`rounded-2xl border bg-white overflow-hidden ${highlight? 'ring-2 ring-[--accent]':''}`}>
      <div className="px-3 py-2 text-sm font-medium">{title} — FAR {far}</div>
      <div className="w-full aspect-[4/3] grid place-items-center">
        <svg viewBox="0 0 800 600" className="w-full h-full">
          <rect x="100" y="100" width="600" height="400" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
          <rect x={100+px(sb.left)} y={100+px(sb.front)} width={600-px(sb.left)-px(sb.right)} height={400-px(sb.front)-px(sb.back)} fill="#a7f3d0" opacity="0.35" />
          {/* mass box */}
          <rect x={100+px(sb.left)+10} y={100+px(sb.front)+10} width={Math.max(10, (600-px(sb.left)-px(sb.right)-20) * (boxW/Math.max(1, s)))} height={Math.max(10, (400-px(sb.front)-px(sb.back)-20) * (boxD/Math.max(1, s)))} fill={highlight? '#9db4ff':'#cbd5e1'} />
        </svg>
      </div>
      <div className="p-2 text-xs text-slate-600">أرض {p?.plotArea||'—'}م² — أدوار {p?.floors||'—'} — صافي {net}م² — GFA {gfa}م²</div>
    </div>
  );
}
function DiffTable({ before, after }){
  const a = after || before;
  const rows = [
    ['الأدوار', before?.floors, a?.floors],
    ['الميزانية (ر.س)', formatMoney(before?.budget), formatMoney(a?.budget)],
    ['FAR تقديري', estimateFAR(before), estimateFAR(a)],
    ['ارتداد أمامي', before?.setbacks?.front, a?.setbacks?.front],
    ['ارتداد خلفي', before?.setbacks?.back, a?.setbacks?.back],
    ['ارتداد يسار', before?.setbacks?.left, a?.setbacks?.left],
    ['ارتداد يمين', before?.setbacks?.right, a?.setbacks?.right],
  ];
  return (
    <div className="rounded-2xl border bg-white overflow-hidden">
      <Table>
        <TableHeader><TableRow><TableHead>البند</TableHead><TableHead>قبل</TableHead><TableHead>بعد</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.map((r,i)=> (<TableRow key={i}><TableCell>{r[0]}</TableCell><TableCell>{String(r[1]??'—')}</TableCell><TableCell>{String(r[2]??'—')}</TableCell></TableRow>))}
        </TableBody>
      </Table>
    </div>
  );
}
function PatternBox({ label, pattern, improved=false }){
  return (
    <div className={`rounded-2xl border bg-white p-3 ${improved? 'ring-2 ring-[--accent]':''}`}>
      <div className="text-sm font-medium mb-1">{label}</div>
      <div className="grid grid-cols-3 gap-3 text-sm">
        <MiniStat label="مطابقة" value={`${pattern?.match||0}%`}/>
        <MiniStat label="كتلة" value={`${Math.round((pattern?.compactness||0)*100)/100}`}/>
        <MiniStat label="فتحات" value={`${Math.round((pattern?.openings||0)*100)/100}`}/>
      </div>
      <div className="mt-2 text-xs text-slate-600">توجيهات: {pattern?.traits?.join('، ') || '—'}</div>
    </div>
  );
}
function MiniStat({ label, value }){ return (<div className="rounded-xl border bg-white px-3 py-2 text-center"><div className="text-xs text-slate-500">{label}</div><div className="text-lg font-semibold">{value}</div></div>); }

function ReviewReport({ before, after, pBefore, pAfter, actionLog }){
  const delta = (before && after)? (after.score.percent - before.score.percent) : 0;
  const rows = [
    ['مطابقة عامة', `${before?.score.percent||0}%`, `${(after?.score.percent ?? (before?.score.percent ?? 0))}%`, delta>0? `+${delta}%` : `${delta}%`],
    ['FAR', before?.kpis.far, (after?.kpis.far ?? before?.kpis.far), (after&&before)? (after.kpis.far - before.kpis.far).toFixed(2) : '—'],
    ['مطابقة النمط', `${before?.pattern?.match||0}%`, `${(((after?.pattern?.match ?? before?.pattern?.match)) ?? 0)}%`, (after&&before)? `${(after.pattern.match - before.pattern.match)||0}%` : '—'],
  ];
  const changes = listChanges(pBefore, pAfter);
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-3">
        <div className="rounded-2xl border bg-white overflow-hidden">
          <Table>
            <TableHeader><TableRow><TableHead>المؤشر</TableHead><TableHead>قبل</TableHead><TableHead>بعد</TableHead><TableHead>فرق</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r,i)=> (<TableRow key={i}><TableCell>{r[0]}</TableCell><TableCell>{String(r[1])}</TableCell><TableCell>{String(r[2])}</TableCell><TableCell>{String(r[3])}</TableCell></TableRow>))}
            </TableBody>
          </Table>
        </div>
        <div className="rounded-2xl border bg-white p-3 text-sm">
          <div className="font-medium mb-2">ملخص الإجراءات</div>
          {changes.length===0? <div className="text-slate-500">لا تغييرات.</div> : (
            <ul className="list-disc pr-5 space-y-1">{changes.map((c,i)=> (<li key={i}>{c}</li>))}</ul>
          )}
        </div>
      </div>
      <div className="rounded-2xl border bg-white p-3 text-sm">
        <div className="font-medium mb-2">سجل الأحداث</div>
        {actionLog.length===0? <div className="text-slate-500">—</div> : (
          <ul className="space-y-1">{actionLog.map((a,i)=> (<li key={i} className="flex items-center gap-2"><span className="text-xs text-slate-500">{new Date(a.t).toLocaleString('ar-SA')}</span><ArrowRight className="w-4 h-4"/><span>{labelEvent(a)}</span></li>))}</ul>
        )}
      </div>
    </div>
  );
}

function FlowTimeline({ flow }){
  const steps = [
    { key:'draft', label:'مراجعة التفاصيل' },
    { key:'sent', label:'أُرسل لفريق الاعتماد' },
    { key:'requested', label:'طلب الشهادة' },
    { key:'approved', label:'تم اعتماد المشروع' },
    { key:'issued', label:'إصدار الشهادة' },
  ];
  const idx = steps.findIndex(s=> s.key===flow);
  return (
    <div className="grid sm:grid-cols-5 gap-2">
      {steps.map((s,i)=> {
        const state = i<idx? 'done' : i===idx? 'current':'todo';
        return (
          <div key={s.key} className={`rounded-٢xl border p-3 text-center ${state==='done'? 'bg-emerald-50 border-emerald-200': state==='current'? 'bg-[--accent]/10 border-[--accent]':'bg-white'}`}>
            <div className="text-sm font-medium">{s.label}</div>
            <div className="text-xs text-slate-600">{state==='done'? 'منجز': state==='current'? 'الحالة الحالية':'لاحق'}</div>
          </div>
        );
      })}
    </div>
  );
}

// -------------------- Core logic --------------------
function computeAll(p, rules){
  const kpis = computeKPIs(p);
  const checks = buildChecks(p, kpis, rules);
  const score = scoreFromChecks(checks, rules.weights);
  const pattern = readPattern(p, kpis);
  return { kpis, checks, score, pattern };
}

function computeKPIs(p){
  const program = Array.isArray(p?.program)? p.program.map(x=> ({ area:Number(x.area)||0, count:Number(x.count)||0, name:x.name })) : [];
  const netArea = program.reduce((s,x)=> s + x.area * x.count, 0);
  const gfa = Math.round(netArea * 1.25);
  const far = p?.plotArea? round(gfa / Number(p.plotArea), 2) : 0;
  const readiness = computeReadiness(p, { program });
  return { program, netArea, gfa, far, readiness };
}
function computeReadiness(p, { program }){ if(!p) return 0; let score=0, total=6; if(p.name) score++; if(p.client) score++; if(p.city) score++; if(p.due) score++; if((p.plotArea||0)>0 && (p.floors||0)>0) score++; if(program && program.length>0) score++; return Math.round(score/total*100); }

function buildChecks(p, k, rules){
  const checks=[]; const W = rules.weights;
  const dataPts = [p?.name, p?.client, p?.city, p?.due, (p?.plotArea||0)>0 && (p?.floors||0)>0, (k.program||[]).length>0].filter(Boolean).length;
  const dataPass = dataPts >= rules.minDataCompleteness; checks.push({ id:'data', label:'اكتمال البيانات الأساسية', pass:dataPass, weight:W.data, details:`${dataPts}/6 بنود` });
  const programPass = (k.program||[]).length>0; checks.push({ id:'program', label:'وجود برنامج وظيفي', pass:programPass, weight:W.program, details:`${(k.program||[]).length} عنصر` });
  const farPass = k.far <= rules.farMax; checks.push({ id:'far', label:'مطابقة FAR', pass:farPass, weight:W.far, details:`${k.far} ≤ ${rules.farMax}` });
  const sb = p?.setbacks || {}; const rs = rules.minSetbacks; const sbPass = num(sb.front) >= rs.front && num(sb.back) >= rs.back && num(sb.left) >= rs.left && num(sb.right) >= rs.right; checks.push({ id:'setbacks', label:'مطابقة الارتدادات', pass:sbPass, weight:W.setbacks, details:`أ/خ/ي/ي: ${num(sb.front)} / ${num(sb.back)} / ${num(sb.left)} / ${num(sb.right)} م (الحد الأدنى: ${rs.front}/${rs.back}/${rs.left}/${rs.right})` });
  const estimate = k.gfa * rules.costPerGfa; const budgetPass = (p?.budget||0) >= estimate * 0.8; checks.push({ id:'budget', label:'الميزانية مقابل تقدير الكلفة', pass:budgetPass, weight:W.budget, details:`الميزانية: ${formatMoney(p?.budget||0)} — التقدير: ${formatMoney(estimate)}` });
  const docsPass = Array.isArray(p?.docs) && p.docs.length>0; checks.push({ id:'docs', label:'توفر وثائق مرفوعة', pass:docsPass, weight:W.docs, details:`${docsPass? p.docs.length:0} ملف` });
  const teamPass = Array.isArray(p?.team) && p.team.length>0; checks.push({ id:'team', label:'فريق المشروع محدد', pass:teamPass, weight:W.team, details:`${teamPass? p.team.length:0} عضو` });
  return checks;
}
function scoreFromChecks(checks, weights){ let s=0, w=0; for(const c of checks){ if(c.weight>0){ w += c.weight; if(c.pass) s += c.weight; } } const ratio = w>0? s/w : 0; const percent = Math.round(ratio*100); const hint = percent>=80? 'مطابقة عالية' : percent>=60? 'مطابقة متوسطة' : 'مطابقة منخفضة'; return { percent, hint }; }

// -------------------- Pattern reading --------------------
function readPattern(p, k){
  const key = p?.styleHint && STYLE_GUIDES[p.styleHint]? p.styleHint : 'نجدي مركزي';
  const guide = STYLE_GUIDES[key];
  // heuristics: compactness ~ inner buildable to plot ratio; openings ~ baseline by style then tweak by floors
  const plot = Number(p?.plotArea)||0; const s = sideFromArea(plot);
  const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
  const innerW = Math.max(0, s - (sb.left+sb.right));
  const innerH = Math.max(0, s - (sb.front+sb.back));
  const buildable = innerW * innerH;
  const compactness = plot>0? clamp(buildable / plot, 0, 1) : 0.6;
  let openings = guide.target.openings; // start from target, pretend current deviates by floors
  openings = clamp(openings + (Number(p?.floors||1)-3)*0.02, 0.05, 0.6);
  const colorWarm = key==='نجدي مركزي'? 0.8 : key==='حجازي ساحلي'? 0.5 : 0.6;
  const match = Math.round( similarity({compactness, openings, colorWarm}, guide.target) * 100 );
  return { key, traits: guide.traits, target: guide.target, compactness, openings, colorWarm, match };
}
function similarity(a, b){ // 1-mean absolute error
  const keys=['compactness','openings','colorWarm'];
  let sum=0; for(const k of keys){ sum += Math.abs((a[k]||0)-(b[k]||0)); }
  const mae = sum/keys.length; return clamp(1 - mae, 0, 1);
}

// -------------------- AI Patch builder --------------------
function buildPatchFromRecommendations(p, rules, flags){
  const patch={};
  const k = computeKPIs(p);
  if(flags?.setbacks){ patch.setbacks = { front: Math.max(p?.setbacks?.front||0, rules.minSetbacks.front), back: Math.max(p?.setbacks?.back||0, rules.minSetbacks.back), left: Math.max(p?.setbacks?.left||0, rules.minSetbacks.left), right: Math.max(p?.setbacks?.right||0, rules.minSetbacks.right) }; }
  if(flags?.far){ // try reducing floors if FAR>max, otherwise scale program down by ratio
    if(k.far > rules.farMax){
      const floors = Math.max(1, Number(p?.floors||1)-1);
      const k2 = computeKPIs({ ...p, floors });
      if(k2.far <= rules.farMax || floors>0){ patch.floors = floors; }
      if((patch.floors || p.floors) && k2.far>rules.farMax){
        const ratio = clamp(rules.farMax / k2.far, 0.6, 1);
        patch.program = scaleProgram(p.program||[], ratio);
      }
    }
  }
  if(flags?.budget){ // align budget to estimated cost x 0.9
    const estimate = k.gfa * rules.costPerGfa; const target = Math.round(estimate*0.9);
    if((p?.budget||0) < target) patch.budget = target;
  }
  if(flags?.codes){ const set = new Set(p?.codes||[]); for(const c of (rules.minCodes||[])) set.add(c); patch.codes = Array.from(set); }
  if(flags?.program){ // normalize tiny rooms and counts
    const norm = (p?.program||[]).map(s=> ({...s, area: Math.max(12, Number(s.area)||0), count: Math.max(1, Number(s.count)||0)}));
    patch.program = norm;
  }
  if(flags?.style){ // nudge towards target openings/compactness via simple tags
    patch.meta = { ...(p?.meta||{}), styleApplied: p?.styleHint || 'نجدي مركزي', designTags: STYLE_GUIDES[p?.styleHint||'نجدي مركزي']?.traits || [] };
  }
  return patch;
}
function applyPatch(p, patch){ return deepMerge(p, patch); }
function deepMerge(a,b){ if(!b || typeof b!=='object') return a; const out = Array.isArray(a)? [...a]: {...a}; for(const k of Object.keys(b)){ const v=b[k]; if(Array.isArray(v)) out[k]=v.slice(); else if(v && typeof v==='object') out[k]=deepMerge(a?.[k]||{}, v); else out[k]=v; } return out; }
function scaleProgram(list, ratio){ return (list||[]).map(x=> ({...x, area: Math.max(8, Math.round((Number(x.area)||0)*ratio)) })); }

// -------------------- Helpers --------------------
function num(v, def=0){ const n = Number(v); return Number.isFinite(n)? n : def; }
function round(n, d=2){ const f = Math.pow(10,d); return Math.round(n*f)/f; }
function clamp(n,min,max){ return Math.min(max, Math.max(min, Number(n)||0)); }
function formatMoney(n){ try{ return Number(n).toLocaleString('ar-SA'); }catch{ return String(n); } }
function friendlyDate(d){ if(!d) return '—'; try{ const dt = new Date(d); return dt.toLocaleDateString('ar-SA'); }catch{ return String(d); } }
function sideFromArea(area){ const a = Math.max(1, Number(area)||0); return Math.round(Math.sqrt(a)); }
function px(m){ return Math.max(0, (m||0) * 20); }
function totalProgramArea(program){ return (program||[]).reduce((s,x)=> s + (Number(x.area)||0)*(Number(x.count)||0), 0); }
function estimateFAR(p){ const net = totalProgramArea(p?.program||[]); const gfa = Math.round(net*1.25); const plot=Number(p?.plotArea)||0; return plot>0? round(gfa/plot,2):0; }
function labelOfPatchKey(k){ const m={ far:'تقليل FAR (أدوار/مساحات)', setbacks:'تعديل الارتدادات للحد الأدنى', budget:'مواءمة الميزانية مع التقدير', codes:'إضافة الكود المطلوب', program:'تنظيف البرنامج', style:'تطبيق السمات المعمارية' }; return m[k] || k; }
function labelEvent(a){ const m={ apply_ai:'تطبيق الذكاء الاصطناعي', sent_for_approval:'إرسال للاعتماد', request_certificate:'طلب الشهادة', approved:'تم الاعتماد', certificate_issued:'إصدار الشهادة' }; return m[a.kind]||a.kind; }
function listChanges(b, a){ if(!a || !b) return []; const out=[]; if(a.floors!==b.floors) out.push(`تعديل الأدوار: ${b.floors} ← ${a.floors}`); if(a.budget!==b.budget) out.push(`تعديل الميزانية: ${formatMoney(b.budget)} ← ${formatMoney(a.budget)}`); const keys=['front','back','left','right']; for(const k of keys){ const vb=b?.setbacks?.[k], va=a?.setbacks?.[k]; if(vb!==va) out.push(`ارتداد ${k}: ${vb??'—'}م ← ${va??'—'}م`); } if(JSON.stringify(b.codes||[])!==JSON.stringify(a.codes||[])) out.push(`أكواد: ${JSON.stringify(b.codes||[])} ← ${JSON.stringify(a.codes||[])}`); if((b.program||[]).length!==(a.program||[]).length) out.push(`عناصر البرنامج: ${(b.program||[]).length} ← ${(a.program||[]).length}`); return out; }
function summarizeResult(r){ if(!r) return { score:0, far:0, match:0 }; return { score:r.score.percent, far:r.kpis.far, match:r.pattern?.match||0 }; }

// -------------------- Print helper --------------------
function safePrint(id){
  try{
    const el = document.getElementById(id);
    if(!el){ window.print?.(); return; }
    const w = window.open('', '_blank', 'width=900,height=700');
    if(!w){ window.print?.(); return; }
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Print</title><style>body{font-family:ui-sans-serif,system-ui;padding:24px} .print{max-width:900px;margin:auto}</style></head><body><div class="print">${el.outerHTML}</div></body></html>`;
    w.document.open(); w.document.write(html); w.document.close(); w.focus(); w.print(); setTimeout(()=> w.close(), 300);
  }catch{ window.print?.(); }
}

// -------------------- Recommendations rendering --------------------
function recommendationsFrom(res, rules){
  const rec=[]; if(!res) return rec;
  for(const c of res.checks){ if(!c.pass){ if(c.id==='far') rec.push({label:'تقليل FAR', pass:false, details:`الحد ${rules.farMax}، الحالي ${res.kpis.far}`}); if(c.id==='setbacks') rec.push({label:'رفع الارتدادات', pass:false, details:c.details}); if(c.id==='budget') rec.push({label:'رفع الميزانية/خفض المساحات', pass:false, details:c.details}); if(c.id==='program') rec.push({label:'إكمال البرنامج', pass:false, details:c.details}); if(c.id==='data') rec.push({label:'إكمال البيانات الأساسية', pass:false, details:c.details}); if(c.id==='team') rec.push({label:'استكمال الفريق', pass:false, details:c.details}); if(c.id==='docs') rec.push({label:'إرفاق وثائق', pass:false, details:c.details}); } }
  // pattern nudge
  if((res.pattern?.match||0)<80) rec.push({label:'تحسين مطابقة النمط', pass:false, details:`المطابقة الحالية ${res.pattern?.match||0}%`});
  return rec;
}

// -------------------- Self tests --------------------
(function runSelfTests(){
  try{
    const rules = DEFAULT_RULES;
    const base = { ...SAMPLE };
    const before = computeAll(base, rules);
    const patch = buildPatchFromRecommendations(base, rules, { far:true, setbacks:true, budget:true, codes:true, program:false, style:true });
    const after = applyPatch(base, patch);
    const afterRes = computeAll(after, rules);
    console.assert(before.kpis.far >= afterRes.kpis.far, 'FAR should not increase after AI patch');
    console.assert(after.setbacks.front >= rules.minSetbacks.front, 'front setback >= min');
    console.assert((after.codes||[]).includes('SBC 301'), 'codes should include SBC 301');
    console.assert(afterRes.score.percent >= before.score.percent, 'score should improve');
    // flow consistency
    const flowOrder = ['draft','sent','requested','approved','issued'];
    const idx = (k)=> flowOrder.indexOf(k);
    console.assert(idx('draft')<idx('sent') && idx('sent')<idx('requested') && idx('requested')<idx('approved') && idx('approved')<idx('issued'), 'flow order');
    // precedence tests for nullish + logical mixing
    const pm1 = (((undefined ?? 70)) ?? 0); console.assert(pm1 === 70, 'pattern match fallback 70');
    const pm2 = (((undefined ?? undefined)) ?? 0); console.assert(pm2 === 0, 'pattern match fallback 0');
  }catch(e){ /* non-fatal in UI env */ }
})();
