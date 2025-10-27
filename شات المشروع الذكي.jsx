import React, { useEffect, useRef, useState } from "react";

// shadcn/ui
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";

// icons
import { Send, Paperclip, Bot, User, Wand2, Database, FileUp, MessageSquare, Trash2, Settings2, Download } from "lucide-react";

// formats
import * as YAML from "js-yaml";

/**
 * Sima AI — Smart Chat (Analysis Assistant) — RTL
 * شاشة محادثة ذكية مرتبطة بسياق المشروع والتحليل — تدعم:
 * - أسئلة طبيعية + أوامر سلاش / (مثل /kpis, /far, /recommend, /apply, /export)
 * - إرفاق CSV/YAML لقواعد أو برنامج — مع معاينة وتطبيق جزئي
 * - ردود ذكية مبنية على مؤشرات ومطابقة الأنماط (مصغّرة محليًا)
 * - حفظ المحادثة لكل مشروع في localStorage
 */

const CACHE_KEY = 'sima_ingest_cache';
const CHAT_KEY = (id)=> `sima_chat_${id || 'default'}`;

// ---------------- Sample project snapshot ----------------
const SAMPLE = {
  id: 'demo-1',
  name: "مركز ثقافي — النمط النجدي",
  client: "هيئة التراث",
  city: "الرياض",
  styleHint: "نجدي مركزي",
  due: "2025-12-20",
  budget: 6000000,
  plotArea: 3600,
  floors: 4,
  setbacks: { front: 3, back: 2, left: 2, right: 2 },
  program: [
    { name: 'ردهة رئيسية', area: 160, count: 1 },
    { name: 'صالة متعددة', area: 300, count: 1 },
    { name: 'مكتبة عامة', area: 220, count: 1 },
    { name: 'قاعات تدريب', area: 90, count: 3 },
    { name: 'مكاتب', area: 16, count: 10 },
    { name: 'مرافق', area: 22, count: 6 },
  ],
  codes: ['SBC 301'],
};

const DEFAULT_RULES = {
  label: 'Saudi Generic — Cultural Center (draft)',
  farMax: 2.5,
  minSetbacks: { front: 5, back: 4, left: 3, right: 3 },
  costPerGfa: 3000,
  minCodes: ['SBC 301'],
};

export default function SmartChatScreen({ project, rules, onBack }){
  // STATE (single declaration) ---------------------------
  const [p, setP] = useState(project || loadCachedProject() || SAMPLE);
  const [r, setR] = useState(rules || DEFAULT_RULES);
  const [kpis, setKpis] = useState(computeKPIs(p));
  const [messages, setMessages] = useState(()=> loadChat(CHAT_KEY(p?.id)) || seedIntro(p));
  const [pendingFiles, setPendingFiles] = useState([]); // {name,type,content}
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [useLLM, setUseLLM] = useState(true);
  const [provider, setProvider] = useState('window'); // 'window' | 'builtin'
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(()=>{ setKpis(computeKPIs(p)); saveProjectCache(p); }, [p]);
  useEffect(()=>{ saveChat(CHAT_KEY(p?.id), messages); }, [messages, p?.id]);
  useEffect(()=>{ scrollBottom(); }, [messages]);

  // Hook: listen for SIMA_OPEN_CHAT custom event from dashboard
  useEffect(()=>{
    const handler = (e)=>{
      const prefill = e?.detail?.prefill || '';
      if (prefill) setDraft(prefill);
      inputRef.current?.focus();
      scrollBottom();
    };
    window.addEventListener('SIMA_OPEN_CHAT', handler);
    // provide a helper for dashboards: window.SIMA_OPEN_CHAT('...')
    if(!window.SIMA_OPEN_CHAT){
      window.SIMA_OPEN_CHAT = (prefill)=> window.dispatchEvent(new CustomEvent('SIMA_OPEN_CHAT', { detail:{ prefill } }));
    }
    return ()=> window.removeEventListener('SIMA_OPEN_CHAT', handler);
  }, []);

  function scrollBottom(){ try{ listRef.current?.lastElementChild?.scrollIntoView({ behavior:'smooth', block:'end' }); }catch{} }

  function onSend(){
    const text = (draft||'').trim();
    if(!text && pendingFiles.length===0) return;
    const userMsg = mkMsg('user', text, { files: pendingFiles });
    setMessages(m=> [...m, userMsg]);
    setDraft(''); setPendingFiles([]);
    // route
    handleMessage(userMsg);
  }

  async function handleMessage(msg){
    setBusy(true);
    try{
      // If command starts with '/'
      if(msg.text?.startsWith('/')){
        const res = handleSlash(msg.text, { p, r, kpis });
        if(res.apply){
          const np = applyPatch(p, res.apply);
          setP(np);
          setMessages(m=> [...m, mkMsg('assistant', res.text || 'تم تطبيق التعديل.', { patch: res.apply, kpis: computeKPIs(np) })]);
        } else if(res.download){
          exportText(res.download.content, res.download.filename, res.download.type);
          setMessages(m=> [...m, mkMsg('assistant', res.text || 'تم تجهيز التنزيل.', { download: res.download })]);
        } else {
          setMessages(m=> [...m, mkMsg('assistant', res.text, res.meta)]);
        }
        return;
      }

      // Natural language — LLM or heuristic with live patch
      let answered = false;
      if(useLLM && provider==='window' && window.SIMA_LLM?.generate){
        try{
          const resp = await window.SIMA_LLM.generate({ text: msg.text, project: p, kpis, rules: r });
          if(resp?.patch){
            const np = applyPatch(p, (typeof sanitizePatch==='function'? sanitizePatch(resp.patch): resp.patch));
            setP(np);
            setMessages(m=> [...m, mkMsg('assistant', resp.text || 'تم تطبيق التعديل.', { patch: resp.patch, kpis: computeKPIs(np) })]);
          }else{
            setMessages(m=> [...m, mkMsg('assistant', resp?.text || '...', resp?.meta)]);
          }
          answered = true;
        }catch(e){ /* fallback */ }
      }
      if(!answered){
        const applied = applyFromText(msg.text||'', p);
        if(applied){
          const np = applyPatch(p, applied);
          setP(np);
          setMessages(m=> [...m, mkMsg('assistant', 'تم تعديل المخطط حسب الطلب.', { patch: applied, kpis: computeKPIs(np) })]);
        } else {
          const answer = nlAnswer(msg.text||'', { p, r, kpis });
          setMessages(m=> [...m, mkMsg('assistant', answer.text, answer.meta)]);
        }
      }

      // Files attached (CSV/YAML)
      if((msg.files||[]).length>0){
        const previews = [];
        for(const f of msg.files){
          const { name, type, content } = f;
          if(/ya?ml$/i.test(name)){ const data = YAML.load(content); previews.push({ name, kind:'yaml', data }); }
          else if(/csv$/i.test(name)){ const data = parseCSV(content); previews.push({ name, kind:'csv', data }); }
          else previews.push({ name, kind:'raw', data: content.slice(0, 200) });
        }
        setMessages(m=> [...m, mkMsg('assistant', 'تمت قراءة الملفات. اختر تطبيقًا إن رغبت.', { previews })]);
      }
    } finally { setBusy(false); }
  }

  function onFiles(e){
    const files = Array.from(e.target.files||[]);
    const reads = files.map(f=> readFile(f));
    Promise.all(reads).then(all=> {
      setPendingFiles(prev=> [...prev, ...all]);
    });
    e.target.value = '';
  }

  // quick chips
  const chips = [
    { label:'الحالة العامة', text:'/kpis' },
    { label:'شرح FAR', text:'/far' },
    { label:'توصيات', text:'/recommend' },
    { label:'تطبيق آلي', text:'/apply' },
    { label:'تصدير تقرير', text:'/export' },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between">
          <div className="text-slate-900 font-semibold">Sima AI — Smart Chat</div>
          <div>{onBack && <Button variant="ghost" onClick={onBack}>رجوع</Button>}</div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* Chat */}
          <div className="lg:col-span-8">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>المحادثة</CardTitle></CardHeader>
              <CardContent>
                <div ref={listRef} className="space-y-3 max-h-[60vh] overflow-auto pr-1">
                  {messages.map((m,i)=> <MessageItem key={i} m={m} onApplyPreview={applyPreviewFromMessage} />)}
                </div>
                <Separator className="my-4"/>

                {/* attachments preview */}
                {pendingFiles.length>0 && (
                  <div className="mb-2 p-2 rounded-xl border bg-white text-xs">
                    <div className="font-medium mb-1">ملفات مرفقة</div>
                    <ul className="list-disc pr-4">{pendingFiles.map((f,i)=> (<li key={i}>{f.name} — {bytes(f.content?.length||0)} <Button variant="ghost" size="sm" onClick={()=> removePending(i)}><Trash2 className="w-4 h-4 ml-1"/>إزالة</Button></li>))}</ul>
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border bg-white cursor-pointer">
                    <FileUp className="w-4 h-4"/>
                    <span className="text-sm">إرفاق</span>
                    <input multiple type="file" className="hidden" onChange={onFiles}/>
                  </label>
                  <Textarea ref={inputRef} value={draft} onChange={(e)=> setDraft(e.target.value)} rows={2} placeholder="اكتب سؤالك أو استخدم أوامر / مثل /kpis أو /apply" className="flex-1"/>
                  <Button onClick={onSend} disabled={busy || (!draft && pendingFiles.length===0)}>
                    <Send className="w-4 h-4 ml-1"/> إرسال
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 mt-2">
                  {chips.map((c,i)=> (<Button key={i} size="sm" variant="outline" onClick={()=> setDraft(c.text)}>{c.label}</Button>))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Context */}
          <div className="lg:col-span-4 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>سياق المشروع</CardTitle></CardHeader>
              <CardContent>
                <div className="text-lg font-medium">{p?.name||'—'}</div>
                <div className="text-sm text-slate-600">عميل: {p?.client||'—'} — مدينة: {p?.city||'—'}</div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                  <MiniStat label="FAR" value={String(kpis.far)} />
                  <MiniStat label="GFA" value={`${kpis.gfa} م²`} />
                  <MiniStat label="صافي" value={`${kpis.netArea} م²`} />
                  <MiniStat label="أدوار" value={String(p?.floors||0)} />
                </div>
                <Separator className="my-3"/>
                <div className="text-xs text-slate-600">قواعد مختصرة: FAR≤{r.farMax} — ارتدادات {r.minSetbacks.front}/{r.minSetbacks.back}/{r.minSetbacks.left}/{r.minSetbacks.right}م — تكلفة/م² {r.costPerGfa}</div>
              </CardContent>
            </Card>

            {/* Live Viewer */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>عارض حي</CardTitle></CardHeader>
              <CardContent>
                <PlanViewer p={p} />
              </CardContent>
            </Card>

            {/* LLM settings */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>المحرّك الذكي</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-sm">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" checked={useLLM} onChange={(e)=> setUseLLM(e.target.checked)} /> تفعيل LLM
                  </label>
                  <select className="border rounded-md px-2 py-1" value={provider} onChange={(e)=> setProvider(e.target.value)}>
                    <option value="window">window.SIMA_LLM</option>
                    <option value="builtin">Heuristic</option>
                  </select>
                </div>
                <div className="text-xs text-slate-600 mt-2">لو عندك موفّر خارجي، وفّر دالة <code>window.SIMA_LLM.generate(payload)</code> وترجع {"{ text, patch?, meta? }"}.</div>
              </CardContent>
            </Card>

            {/* Quick actions */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>إجراءات سريعة</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <Button variant="outline" onClick={()=> quick('/kpis')}>الحالة العامة</Button>
                  <Button variant="outline" onClick={()=> quick('/recommend')}>توصيات</Button>
                  <Button variant="outline" onClick={()=> quick('/apply')}>تطبيق آلي</Button>
                  <Button variant="outline" onClick={()=> quick('/export')}>تصدير</Button>
                </div>
              </CardContent>
            </Card>

            {/* Program table (read-only) */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>البرنامج</CardTitle></CardHeader>
              <CardContent>
                <div className="rounded-2xl border bg-white overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>المسمى</TableHead>
                        <TableHead>المساحة</TableHead>
                        <TableHead>العدد</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(p?.program||[]).map((row,i)=> (
                        <TableRow key={i}><TableCell>{row.name}</TableCell><TableCell>{row.area}</TableCell><TableCell>{row.count}</TableCell></TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );

  function quick(cmd){ handleMessage(mkMsg('user', cmd)); }
  function removePending(i){ setPendingFiles(arr=> arr.filter((_,j)=> j!==i)); }

  // Apply preview (CSV/YAML → Patch → set project)
  function applyPreviewFromMessage(preview){
    const patch = patchFromPreview(preview);
    if(!patch){ setMessages(m=> [...m, mkMsg('assistant','تعذّر تحويل المعاينة إلى Patch.')]); return; }
    const np = applyPatch(p, patch);
    setP(np);
    setMessages(m=> [...m, mkMsg('assistant','تم تطبيق المعاينة على المشروع.', { patch, kpis: computeKPIs(np) })]);
  }

  function patchFromPreview(preview){
    try{
      if(preview.kind==='yaml'){
        const y = preview.data; const patch = (y && (y.patch || y)) || null; return sanitizePatch(patch);
      }
      if(preview.kind==='csv'){
        const rows = Array.isArray(preview.data)? preview.data : [];
        if(rows.length && ('name' in rows[0]) && ('area' in rows[0])){
          return { program: rows.map(r=> ({ name:String(r.name), area:Number(r.area)||0, count:Number(r.count)||1 })) };
        }
        if(rows.length && ('front' in rows[0]) && ('back' in rows[0])){
          const r0 = rows[0];
          return { setbacks: { front:Number(r0.front)||0, back:Number(r0.back)||0, left:Number(r0.left)||0, right:Number(r0.right)||0 } };
        }
      }
    }catch{}
    return null;
  }

  function sanitizePatch(x){
    const out={}; if(!x||typeof x!=='object') return null;
    if('floors' in x) out.floors = Math.max(1, Number(x.floors)||1);
    if('budget' in x) out.budget = Number(x.budget)||0;
    if('codes' in x && Array.isArray(x.codes)) out.codes = x.codes.map(String);
    if('styleHint' in x) out.styleHint = String(x.styleHint);
    if('program' in x && Array.isArray(x.program)) out.program = x.program.map(s=> ({ name:String(s.name), area:Number(s.area)||0, count:Number(s.count)||1 }));
    if('setbacks' in x) out.setbacks = { front:Number(x.setbacks.front)||0, back:Number(x.setbacks.back)||0, left:Number(x.setbacks.left)||0, right:Number(x.setbacks.right)||0 };
    return out;
  }
}

// -------------------- Message rendering --------------------
function MessageItem({ m, onApplyPreview }){
  return (
    <div className={`flex items-start gap-2 ${m.role==='user'? 'flex-row':'flex-row-reverse'}`}>
      <div className={`rounded-full p-2 ${m.role==='user'? 'bg-slate-100':'bg-indigo-100'}`}>{m.role==='user'? <User className="w-4 h-4"/> : <Bot className="w-4 h-4"/>}</div>
      <div className={`rounded-2xl border bg-white p-3 max-w-[85%]`}>
        <div className="whitespace-pre-wrap text-sm">{m.text}</div>
        {m.patch && (
          <div className="mt-2 text-xs text-emerald-700">
            <div className="font-medium">تم تطبيق تعديلات على المشروع</div>
            <pre className="bg-emerald-50 rounded-md p-2 overflow-auto max-h-40">{JSON.stringify(m.patch, null, 2)}</pre>
          </div>
        )}
        {m.files && m.files.length>0 && (
          <div className="mt-2 text-xs text-slate-600">
            <div className="font-medium mb-1">مرفقات:</div>
            <ul className="list-disc pr-4">{m.files.map((f,i)=> (<li key={i}>{f.name}</li>))}</ul>
          </div>
        )}
        {m.previews && (
          <div className="mt-2 text-xs">
            <div className="font-medium">معاينة ملفات:</div>
            {m.previews.map((p,i)=> (
              <div key={i} className="mt-1 p-2 rounded-xl border bg-slate-50">
                <div className="font-medium">{p.name} — {p.kind}</div>
                <pre className="overflow-auto text-[11px] leading-relaxed max-h-40">{typeof p.data==='string'? p.data : JSON.stringify(p.data, null, 2)}</pre>
                {p.kind!=='raw' && <Button size="sm" className="mt-1" onClick={()=> onApplyPreview?.(p)}>تطبيق على المشروع</Button>}
              </div>
            ))}
          </div>
        )}
        {m.kpis && (
          <div className="mt-2 grid grid-cols-4 gap-2 text-xs">
            <MiniStat label="FAR" value={String(m.kpis.far)} />
            <MiniStat label="GFA" value={`${m.kpis.gfa} م²`} />
            <MiniStat label="صافي" value={`${m.kpis.netArea} م²`} />
            <MiniStat label="أدوار" value={String(m.kpis.floors || 0)} />
          </div>
        )}
      </div>
    </div>
  );
}
function MiniStat({ label, value }){ return (<div className="rounded-xl border bg-white px-3 py-2 text-center"><div className="text-[11px] text-slate-500">{label}</div><div className="text-base font-semibold">{value}</div></div>); }

// Live plan viewer (simple massing)
function PlanViewer({ p }){
  const plot = Number(p?.plotArea)||0; const side = Math.sqrt(Math.max(1, plot));
  const sb = p?.setbacks||{front:0,back:0,left:0,right:0};
  const innerW = Math.max(0, side - (sb.left+sb.right));
  const innerH = Math.max(0, side - (sb.front+sb.back));
  // scale to canvas
  const W=600, H=400; const pad=40;
  const buildW = Math.max(10, (W-2*pad) * (innerW/Math.max(1,side)));
  const buildH = Math.max(10, (H-2*pad) * (innerH/Math.max(1,side)));
  return (
    <div className="w-full aspect-[3/2] grid place-items-center">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
        <rect x={pad} y={pad} width={W-2*pad} height={H-2*pad} fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
        <rect x={pad + (W-2*pad-buildW)/2} y={pad + (H-2*pad-buildH)/2} width={buildW} height={buildH} fill="#a7f3d0" opacity="0.5" />
        <text x={W/2} y={H-10} textAnchor="middle" fontSize="12" fill="#334155">أدوار: {String(p?.floors||0)} — ارتدادات: {sb.front}/{sb.back}/{sb.left}/{sb.right}م</text>
      </svg>
    </div>
  );
}

// -------------------- Core: KPIs & patch --------------------
function computeKPIs(p){
  const program = Array.isArray(p?.program)? p.program.map(x=> ({ area:Number(x.area)||0, count:Number(x.count)||0, name:x.name })) : [];
  const netArea = program.reduce((s,x)=> s + x.area * x.count, 0);
  const gfa = Math.round(netArea * 1.25);
  const floors = Number(p?.floors||0);
  const plot = Number(p?.plotArea)||0;
  const far = plot>0? round(gfa/plot,2):0;
  return { program, netArea, gfa, far, floors };
}
function buildPatchToMeetRules(p, r){
  const k = computeKPIs(p);
  const patch={};
  if(k.far > r.farMax){ patch.floors = Math.max(1, (p?.floors||1) - 1); }
  const sb = p?.setbacks||{}; const rs = r.minSetbacks||{};
  patch.setbacks = { front: Math.max(sb.front||0, rs.front||0), back: Math.max(sb.back||0, rs.back||0), left: Math.max(sb.left||0, rs.left||0), right: Math.max(sb.right||0, rs.right||0) };
  return patch;
}
function applyPatch(p, patch){ return deepMerge(p, patch); }
function deepMerge(a,b){ if(!b || typeof b!=="object") return a; const out = Array.isArray(a)? [...a]: {...a}; for(const k of Object.keys(b)){ const v=b[k]; if(Array.isArray(v)) out[k]=v.slice(); else if(v && typeof v==='object') out[k]=deepMerge(a?.[k]||{}, v); else out[k]=v; } return out; }

// -------------------- Slash commands --------------------
function handleSlash(text, { p, r, kpis }){
  const t = text.trim();
  const parts = t.split(/\s+/);
  const cmd = (parts[0]||'').toLowerCase();
  if(cmd==='/kpis'){
    return { text: `FAR: ${kpis.far} — GFA: ${kpis.gfa} م² — صافي: ${kpis.netArea} م² — أدوار: ${kpis.floors}`, meta:{ kpis } };
  }
  if(cmd==='/far'){
    const max = (r?.farMax ?? 0);
    const hint = kpis.far>max? `متجاوز (${kpis.far} > ${max})` : `ضمن الحد (${kpis.far} ≤ ${max})`;
    return { text: `شرح FAR\n- FAR الحالي: ${kpis.far}\n- الحد الأقصى: ${max}\n- الحالة: ${hint}` };
  }
  if(cmd==='/recommend'){
    const recs = [];
    if(kpis.far > (r?.farMax ?? 0)) recs.push('تقليل الأدوار/المساحات لتحقيق FAR ضمن الحد.');
    const sb = p?.setbacks||{}; const rs = r?.minSetbacks||{};
    const needs = ['front','back','left','right'].filter(k=> (sb?.[k]||0) < (rs?.[k]||0));
    if(needs.length>0) recs.push(`رفع الارتدادات الدنيا (${needs.join(', ')})`);
    if((p?.budget||0) < (kpis.gfa * (r?.costPerGfa ?? 0) * 0.8)) recs.push('رفع الميزانية أو إعادة توزيع البرنامج لتقليل المساحة المبنية.');
    return { text: recs.length? `توصيات:\n- ${recs.join('\n- ')}` : 'لا توجد مخالفات رئيسية ظاهرة.' };
  }
  if(cmd==='/apply'){
    const patch = buildPatchToMeetRules(p, r);
    return { text: 'تم تجهيز تعديل آلي للمواءمة مع القواعد. تم التطبيق على نسخة المشروع.', apply: patch };
  }
  if(cmd==='/export'){
    const payload = { project: p, rules: r, kpis };
    const content = JSON.stringify(payload, null, 2);
    return { text: 'تم تجهيز ملف JSON للتنزيل.', download: { filename:'sima_chat_export.json', type:'application/json', content } };
  }
  if(cmd==='/help'){
    return { text: `الأوامر المتاحة:\n/kpis — عرض المؤشرات\n/far — شرح FAR\n/recommend — توصيات\n/apply — تطبيق تلقائي\n/export — تصدير JSON` };
  }
  return { text: 'أمر غير معروف. استخدم /help لعرض الأوامر.' };
}

// -------------------- NL heuristics --------------------
function nlAnswer(text, ctx){
  const t = text.toLowerCase();
  if(t.includes('far')) return handleSlash('/far', ctx);
  if(t.includes('kpi') || t.includes('مؤشر') || t.includes('حال') ) return handleSlash('/kpis', ctx);
  if(t.includes('توص') || t.includes('recommend')) return handleSlash('/recommend', ctx);
  if(t.includes('طبق') || t.includes('apply')) return handleSlash('/apply', ctx);
  return { text: 'سأحتاج تفاصيل أكثر. يمكنك استخدام /kpis أو /recommend أو /apply.' };
}

// Parse light edit intents from text → patch
function applyFromText(text, p){
  const t = (text||'').toLowerCase();
  const nums = (s)=> (s.match(/[0-9]+/g)||[]).map(n=> Number(n));
  // floors
  if(/(ارفع|زود|خل|set|change).*(floor|floors|دور|أدوار)/.test(t)){
    const n = nums(t)[0];
    if(Number.isFinite(n) && n>0) return { floors: n };
  }
  // setbacks
  const map = { front: /(أمامي|front)/, back: /(خلفي|back)/, left: /(يسار|left)/, right: /(يمين|right)/ };
  for(const k of Object.keys(map)){
    if(map[k].test(t)){
      const n = nums(t)[0]; if(Number.isFinite(n)) return { setbacks: { ...p?.setbacks, [k]: n } };
    }
  }
  return null;
}

// -------------------- File helpers --------------------
function readFile(file){
  return new Promise((resolve)=>{
    const reader = new FileReader();
    reader.onload = ()=> resolve({ name:file.name, type:file.type, content: String(reader.result||'') });
    reader.readAsText(file);
  });
}
function parseCSV(text){
  const lines = text.split(/\r?\n/).filter(Boolean);
  if(lines.length===0) return [];
  const header = splitCSVLine(lines[0]);
  const rows = lines.slice(1).map(l=> splitCSVLine(l)).map(cols=> Object.fromEntries(cols.map((v,i)=> [header[i]||`c${i}`, castCSV(v)])) );
  return rows;
}
function splitCSVLine(line){
  const out=[]; let cur=''; let q=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(ch==='"'){ q=!q; } else if(ch===',' && !q){ out.push(cur); cur=''; } else { cur+=ch; } } out.push(cur); return out.map(s=> s.trim());
}
function castCSV(v){ const n = Number(v); if(Number.isFinite(n)) return n; return v; }

// -------------------- Utilities --------------------
function mkMsg(role, text, extra={}){ return { role, text, t: Date.now(), ...extra }; }
function saveChat(key, msgs){ try{ localStorage.setItem(key, JSON.stringify(msgs)); }catch{} }
function loadChat(key){ try{ const raw = localStorage.getItem(key); return raw? JSON.parse(raw): null; }catch{ return null; } }
function loadCachedProject(){ try{ const raw = localStorage.getItem(CACHE_KEY); return raw? JSON.parse(raw): null; }catch{ return null; } }
function saveProjectCache(p){ try{ localStorage.setItem(CACHE_KEY, JSON.stringify(p)); }catch{} }
function seedIntro(p){ return [ mkMsg('assistant', `مرحبًا! هذا الشات الذكي مرتبط بمشروع: ${p?.name||'—'}.\nاكتب سؤالك أو جرّب /help.`) ]; }
function exportText(content, filename, type){ try{ const blob = new Blob([content], {type}); const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; a.click(); }catch{} }
function bytes(n){ const x = Number(n)||0; if(x<1024) return `${x} B`; if(x<1024*1024) return `${(x/1024).toFixed(1)} KB`; return `${(x/1024/1024).toFixed(1)} MB`; }
function round(n,d=2){ const f=Math.pow(10,d); return Math.round((Number(n)||0)*f)/f; }

// -------------------- Self tests --------------------
(function runSelfTests(){
  try{
    // CSV parser
    const csv = 'name,area,count\nقاعة,100,2\nمكتب,15,10';
    const rows = parseCSV(csv); console.assert(rows.length===2 && rows[0].area===100 && rows[1].count===10, 'CSV parse ok');
    // nullish precedence samples (ensure parentheses)
    const a = (((undefined ?? 5)) ?? 0); console.assert(a===5, 'nullish precedence 5');
    const b = (((undefined ?? undefined)) ?? 0); console.assert(b===0, 'nullish precedence 0');
    // slash commands
    const p = SAMPLE; const r = DEFAULT_RULES; const kpis = computeKPIs(p);
    console.assert(handleSlash('/kpis', {p,r,kpis}).text.includes('FAR'), '/kpis ok');
    console.assert(handleSlash('/far', {p,r,kpis}).text.includes('الحد'), '/far ok');
    console.assert(handleSlash('/apply', {p,r,kpis}).apply, '/apply returns patch');
    // text → patch quick checks
    const pf = applyFromText('change floors to 2', SAMPLE);
    if(pf) { const np = applyPatch(SAMPLE, pf); console.assert(np.floors===2, 'apply floors from text'); }
    const psb = applyFromText('ارفع الارتداد الأمامي 5', SAMPLE);
    if(psb) { console.assert(psb.setbacks?.front===5, 'apply setback from text'); }
  }catch(e){ /* non-fatal in UI */ }
})();
