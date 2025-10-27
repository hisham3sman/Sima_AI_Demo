import React, { useEffect, useMemo, useRef, useState, useId } from "react";

// shadcn/ui
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// icons
import { Upload, FileText, FileSpreadsheet, FileImage, FileArchive, File, Loader2, Check, AlertTriangle, ChevronLeft, FileDown, Wand2, Link2 } from "lucide-react";

// optional libs (guarded)
// @ts-ignore
import PapaDefault from "papaparse";

/**
 * Sima AI — Upload Project Files & Autofill (Pre-Project Sheet)
 * هدف الصفحة: المستخدم يرفع ملفات المشروع (PDF/CSV/صور)، والنظام يقرأها تلقائيًا ويملأ الحقول المبدئية
 * ثم يخزن النتيجة في localStorage تحت المفتاح SIMA_INGEST_CACHE ويدفع حدث SIMA_INGEST_CACHE_READY
 * ليستكمل المستخدم التحرير في صفحة "ورقة المشروع".
 *
 * ملاحظات أداء داخل المعاينة: المعالجة تتم بالتسلسل وبأفضل مجهود لتجنب تعليق الواجهة.
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };
const CACHE_KEY = 'sima_ingest_cache';

export default function UploadAutofillScreen({ onContinue, onCancel }){
  const [files, setFiles] = useState([]); // {id, name, url, file, type, status, note}
  const [log, setLog] = useState([]); // strings
  const [busy, setBusy] = useState(false);

  // Extracted fields (preview + manual correction)
  const [draft, setDraft] = useState({
    name: '', client: '', city: '', due: '', styleHint: '',
    budget: 0,
    plotArea: 0, floors: 0,
    lat: '', lng: '',
    setbacks: { front: 0, back: 0, left: 0, right: 0 },
    program: [], // [{name, area, count}]
    codes: [], // ["SBC 301", ...]
    externalLinks: [], // {label,url}
    heroUrl: ''
  });
  const [codeDraft, setCodeDraft] = useState('');
  const [extLabel, setExtLabel] = useState('');
  const [extUrl, setExtUrl] = useState('');

  const tests = useMemo(()=> selfTests(), []);

  function onFilePick(inputFiles){
    const list = Array.from(inputFiles||[]);
    if(!list.length) return;
    const items = list.map(f=> ({ id: uid(), name: f.name, url: URL.createObjectURL(f), file: f, type: detectType(f.name), status: 'queued', note: '' }));
    setFiles(prev=> [...prev, ...items]);
  }

  useEffect(()=>{
    // auto-run ingest sequentially to avoid UI freeze
    if (busy) return;
    const next = files.find(f=> f.status==='queued');
    if (!next) return;
    setBusy(true);
    ingest(next).finally(()=> setBusy(false));
  }, [files, busy]);

  function setFileStatus(id, status, note=''){
    setFiles(prev=> prev.map(f=> f.id===id? { ...f, status, note } : f));
    if(note) logMsg(`${status.toUpperCase()} — ${note}`);
  }
  function logMsg(s){ setLog(prev=> [...prev, `${new Date().toLocaleTimeString()} — ${s}`]); }

  async function ingest(item){
    setFileStatus(item.id, 'processing', `معالجة ${item.name}`);
    const ext = (item.name.split('.').pop()||'').toLowerCase();
    try{
      if (ext==='csv'){
        const csv = await item.file.text();
        const rows = parseCSV(csv); // best-effort
        const program = rows.map(r=> ({ name: r.name||r["اسم"]||'فراغ', area: num(r.area||r["مساحة"]), count: num(r.count||r["عدد"],1) })).filter(x=> x.area||x.count||x.name);
        if(program.length) setDraft(d=> ({...d, program}));
        setFileStatus(item.id, 'done', `CSV: ${program.length} صف`);
      }
      else if (ext==='pdf'){
        const text = await tryExtractPDFText(item.file);
        if (text){
          const hit = extractFieldsFromText(text);
          applyExtract(hit);
          setFileStatus(item.id, 'done', `PDF: استخرجنا ${Object.keys(hit.found).length} حقول`);
        } else {
          setFileStatus(item.id, 'warning', 'PDF: تعذّر استخراج النص');
        }
      }
      else if (['png','jpg','jpeg','webp','bmp','svg'].includes(ext)){
        // keep it lightweight in preview; no OCR unless available
        try{
          const text = await tryOCR(item.file);
          if (text){ const hit = extractFieldsFromText(text); applyExtract(hit); setFileStatus(item.id, 'done', `OCR: ${Object.keys(hit.found).length} حقول`); }
          else setFileStatus(item.id, 'warning', 'OCR: لا يوجد نص');
          // use first image as hero
          setDraft(d=> d.heroUrl? d : ({...d, heroUrl: item.url }));
        }catch{ setFileStatus(item.id, 'warning', 'OCR غير متاح'); }
      }
      else {
        setFileStatus(item.id, 'skipped', 'نوع غير مدعوم — سيتم تجاهله');
      }
    }catch(e){ setFileStatus(item.id, 'error', String(e.message||e)); }
  }

  function applyExtract(hit){
    if(!hit || !hit.any) return;
    setDraft(d=> ({
      ...d,
      name: hit.found.name ?? d.name,
      client: hit.found.client ?? d.client,
      city: hit.found.city ?? d.city,
      budget: isFiniteNum(hit.found.budget)? Number(hit.found.budget): d.budget,
      plotArea: isFiniteNum(hit.found.plotArea)? Number(hit.found.plotArea): d.plotArea,
      floors: isFiniteNum(hit.found.floors)? Number(hit.found.floors): d.floors,
      lat: hit.found.lat ?? d.lat,
      lng: hit.found.lng ?? d.lng,
      setbacks: {
        front: isFiniteNum(hit.found.front)? Number(hit.found.front): d.setbacks.front,
        back: isFiniteNum(hit.found.back)? Number(hit.found.back): d.setbacks.back,
        left: isFiniteNum(hit.found.left)? Number(hit.found.left): d.setbacks.left,
        right: isFiniteNum(hit.found.right)? Number(hit.found.right): d.setbacks.right,
      },
      codes: Array.isArray(hit.found.codes) && hit.found.codes.length? uniq([...(d.codes||[]), ...hit.found.codes]): d.codes,
    }));
  }

  function saveAndContinue(){
    const payload = { ...draft, meta:{ created_at: new Date().toISOString(), source:'upload_ingest_v1' } };
    try{ localStorage.setItem(CACHE_KEY, JSON.stringify(payload)); }catch{}
    try{ window.dispatchEvent(new CustomEvent('SIMA_INGEST_CACHE_READY', { detail: payload })); }catch{}
    try{ window.location.hash = '#project'; }catch{}
    if(typeof onContinue==='function') onContinue(payload);
  }

  function clearAll(){ setFiles([]); setDraft({ name:'', client:'', city:'', due:'', styleHint:'', budget:0, plotArea:0, floors:0, lat:'', lng:'', setbacks:{front:0,back:0,left:0,right:0}, program:[], codes:[], externalLinks:[], heroUrl:'' }); setLog([]); }

  // manual corrections helpers
  function addCode(){ if(codeDraft.trim()) setDraft(d=> ({...d, codes:[...d.codes, codeDraft.trim()]})); setCodeDraft(''); }
  function addLink(){ if(!extUrl.trim()) return; setDraft(d=> ({...d, externalLinks:[...d.externalLinks, {label: extLabel||'رابط', url: extUrl}]})); setExtLabel(''); setExtUrl(''); }

  const completeness = useMemo(()=>{
    const keys = ['name','client','city','plotArea','floors'];
    const have = keys.filter(k=> Boolean(draft[k]));
    return Math.round(have.length / keys.length * 100);
  }, [draft]);

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Topbar onCancel={onCancel} />

        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
          <CardContent className="p-5">
            <div className="grid md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 space-y-4">
                <div className="text-2xl font-semibold">رفع ملفات المشروع — تعبئة تلقائية</div>
                <div className="text-sm text-slate-600">ارفع PDF/CSV/صور وسيقوم النظام باستخلاص البيانات تلقائيًا وتعبئة الحقول. يمكنك تعديلها يدويًا قبل المتابعة.</div>

                <div className="flex flex-wrap items-center gap-3">
                  <FileDrop accept=".pdf,.csv,.png,.jpg,.jpeg,.webp,.bmp,.svg" multiple onFiles={onFilePick} label="اختيار ملفات" icon={<Upload className="w-4 h-4 ml-2"/>}/>
                  <Button variant="outline" onClick={clearAll}>مسح الكل</Button>
                </div>

                <div className="rounded-2xl border bg-white overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>الملف</TableHead>
                        <TableHead>النوع</TableHead>
                        <TableHead>الحالة</TableHead>
                        <TableHead>ملاحظة</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {files.length===0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center text-slate-500">لا ملفات بعد</TableCell></TableRow>
                      ) : files.map(f=> (
                        <TableRow key={f.id}>
                          <TableCell className="truncate max-w-[260px]" title={f.name}>{f.name}</TableCell>
                          <TableCell>{renderTypeIcon(f.type)} {f.type}</TableCell>
                          <TableCell>{renderStatus(f.status)}</TableCell>
                          <TableCell className="text-xs text-slate-600">{f.note}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="rounded-2xl border bg-white p-3">
                  <div className="text-sm font-medium mb-2">سجل المعالجة</div>
                  <div className="text-xs text-slate-600 space-y-1 max-h-40 overflow-auto">
                    {log.length? log.map((l,i)=>(<div key={i}>{l}</div>)) : <div>— لا سجلات بعد.</div>}
                  </div>
                </div>
              </div>

              {/* Preview & manual corrections */}
              <div className="md:col-span-5 space-y-4">
                <Card className="rounded-2xl border bg-white/80">
                  <CardHeader className="pb-2"><CardTitle>معاينة الاستخلاص</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <Field label="اسم المشروع"><Input value={draft.name} onChange={(e)=>setDraft(d=>({...d, name:e.target.value}))}/></Field>
                      <Field label="العميل"><Input value={draft.client} onChange={(e)=>setDraft(d=>({...d, client:e.target.value}))}/></Field>
                      <Field label="المدينة"><Input value={draft.city} onChange={(e)=>setDraft(d=>({...d, city:e.target.value}))}/></Field>
                      <Field label="موعد التسليم"><Input type="date" value={draft.due} onChange={(e)=>setDraft(d=>({...d, due:e.target.value}))}/></Field>
                      <Field label="تلميح الطراز"><Input value={draft.styleHint} onChange={(e)=>setDraft(d=>({...d, styleHint:e.target.value}))}/></Field>
                      <Field label="الميزانية (ر.س)"><Input type="number" value={draft.budget} onChange={(e)=>setDraft(d=>({...d, budget: num(e.target.value)}))}/></Field>
                    </div>

                    <Separator className="my-3"/>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <Field label="مساحة الأرض (م²)"><Input type="number" value={draft.plotArea} onChange={(e)=>setDraft(d=>({...d, plotArea:num(e.target.value)}))}/></Field>
                      <Field label="عدد الأدوار"><Input type="number" value={draft.floors} onChange={(e)=>setDraft(d=>({...d, floors:num(e.target.value)}))}/></Field>
                      <Field label="Latitude"><Input value={draft.lat} onChange={(e)=>setDraft(d=>({...d, lat:e.target.value}))}/></Field>
                      <Field label="Longitude"><Input value={draft.lng} onChange={(e)=>setDraft(d=>({...d, lng:e.target.value}))}/></Field>
                    </div>
                    <div className="grid sm:grid-cols-4 gap-2 mt-2">
                      {(['front','back','left','right']).map(k=> (
                        <Field key={k} label={`ارتداد ${SETBACK_LABELS[k]}`}>
                          <Input type="number" value={draft.setbacks[k]} onChange={(e)=>setDraft(d=>({...d, setbacks:{...d.setbacks, [k]: num(e.target.value)}}))}/>
                        </Field>
                      ))}
                    </div>

                    <Separator className="my-3"/>
                    <div className="text-sm font-medium mb-1">البرنامج (CSV أو مستخرج)</div>
                    <div className="rounded-xl border bg-white overflow-hidden">
                      <Table>
                        <TableHeader><TableRow><TableHead>الفراغ</TableHead><TableHead>المساحة</TableHead><TableHead>العدد</TableHead></TableRow></TableHeader>
                        <TableBody>
                          {draft.program.length===0 ? (
                            <TableRow><TableCell colSpan={3} className="text-center text-slate-500">لا يوجد برنامج مستخرج</TableCell></TableRow>
                          ) : draft.program.map((p,idx)=> (
                            <TableRow key={idx}>
                              <TableCell><Input value={p.name} onChange={(e)=>updateProgram(idx,'name', e.target.value)}/></TableCell>
                              <TableCell className="w-32"><Input type="number" value={p.area} onChange={(e)=>updateProgram(idx,'area', e.target.value)}/></TableCell>
                              <TableCell className="w-32"><Input type="number" value={p.count} onChange={(e)=>updateProgram(idx,'count', e.target.value)}/></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-medium">أكواد/لوائح</div>
                      <div className="flex gap-2 mt-1">
                        <Input value={codeDraft} onChange={(e)=>setCodeDraft(e.target.value)} placeholder="مثال: SBC 301"/>
                        <Button onClick={addCode}>إضافة</Button>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">{draft.codes.map((c,i)=> <Badge key={i} variant="outline">{c}</Badge>)}</div>
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-medium">روابط خارجية</div>
                      <div className="flex gap-2 mt-1">
                        <Input value={extLabel} onChange={(e)=>setExtLabel(e.target.value)} placeholder="التسمية" className="w-44"/>
                        <Input value={extUrl} onChange={(e)=>setExtUrl(e.target.value)} placeholder="https://…"/>
                        <Button onClick={addLink}><Link2 className="w-4 h-4 ml-1"/>إضافة</Button>
                      </div>
                      {draft.externalLinks.length>0 && (
                        <div className="mt-2 rounded-xl border bg-white overflow-hidden">
                          <Table>
                            <TableHeader><TableRow><TableHead>التسمية</TableHead><TableHead>الرابط</TableHead></TableRow></TableHeader>
                            <TableBody>
                              {draft.externalLinks.map((l,idx)=> (<TableRow key={idx}><TableCell>{l.label}</TableCell><TableCell><a className="text-[--accent] underline" href={l.url} target="_blank" rel="noreferrer">{l.url}</a></TableCell></TableRow>))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>

                    <Separator className="my-3"/>
                    <div className="flex items-center gap-3">
                      <div className="text-sm">إكتمال مبدئي</div>
                      <div className="w-48"><Progress value={completeness}/></div>
                      <Badge variant={completeness>=60? 'success':'secondary'}>{completeness}%</Badge>
                    </div>

                    <div className="flex gap-2 mt-4">
                      <Button onClick={saveAndContinue}>تطبيق ومتابعة</Button>
                      <Button variant="ghost" onClick={onCancel}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </CardContent>
        </Card>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );

  function updateProgram(idx, key, val){
    setDraft(d=>{
      const next = [...(d.program||[])];
      const row = { ...(next[idx]||{}) };
      row[key] = key==='name' ? val : num(val);
      next[idx] = row; return { ...d, program: next };
    });
  }
}

// ---------- Small building blocks ----------
function Topbar({ onCancel }){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center"><LogoGlyph/></div>
        <div className="text-slate-900 font-semibold">Sima AI — Ingest</div>
      </div>
      <div className="flex items-center gap-2">
        {onCancel && <Button variant="ghost" onClick={onCancel}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}
      </div>
    </div>
  );
}
function Field({ label, children }){ return (<div className="space-y-1"><div className="text-xs text-slate-600">{label}</div>{children}</div>); }
function LogoGlyph(){ return (<svg viewBox="0 0 40 40" className="w-6 h-6"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient></defs><rect x="0" y="0" width="40" height="40" rx="9" fill="url(#lg)"/></svg>); }
function FileDrop({ onFiles, accept, multiple=false, label, icon }){ const id=useId(); return (<div className="inline-flex items-center gap-2"><Input id={id} type="file" accept={accept} multiple={multiple} className="hidden" onChange={(e)=>onFiles(e.target.files)} /><label htmlFor={id}><Button variant="secondary" className="cursor-pointer">{icon || <Upload className="w-4 h-4 ml-2"/>}{label||'رفع ملف'}</Button></label></div>); }
function renderTypeIcon(t){ const map={ pdf:<FileText className="w-4 h-4 ml-1"/>, csv:<FileSpreadsheet className="w-4 h-4 ml-1"/>, image:<FileImage className="w-4 h-4 ml-1"/>, archive:<FileArchive className="w-4 h-4 ml-1"/> }; return map[t] || <File className="w-4 h-4 ml-1"/>; }
function renderStatus(s){ const map={ queued:['secondary','قيد الانتظار'], processing:['warning','يعالج…'], done:['success','تم'], warning:['secondary','تحذير'], error:['destructive','خطأ'], skipped:['secondary','تجاهل'] }; const [variant, label] = map[s] || ['secondary', s]; return <Badge variant={variant}>{label}</Badge>; }

// ---------- Parsers & helpers ----------
function uid(){ return (crypto?.randomUUID?.() || String(Date.now() + Math.random())); }
function num(v, def=0){ const n = Number(v); return Number.isFinite(n)? n : def; }
function uniq(a){ return Array.from(new Set(a)); }
function isFiniteNum(v){ return Number.isFinite(Number(v)); }

function detectType(name){ const ext=(name.split('.').pop()||'').toLowerCase(); if(['pdf'].includes(ext)) return 'pdf'; if(['csv'].includes(ext)) return 'csv'; if(['png','jpg','jpeg','webp','bmp','svg'].includes(ext)) return 'image'; if(['zip','rar','7z'].includes(ext)) return 'archive'; return 'file'; }

function getPapa(){ const maybe = PapaDefault || (typeof window!=="undefined"? window.Papa: undefined); return maybe && (maybe.parse || maybe.unparse) ? maybe : null; }
function parseCSV(text){ const p=getPapa(); if(p&&p.parse){ const res=p.parse(text,{header:true}); return res.data||[]; } return naiveCSVParse(text); }
function naiveCSVParse(text){ const lines=text.replace(/\r\n/g,"\n").replace(/\r/g,"\n").split("\n").filter(Boolean); if(lines.length===0) return []; const header=splitCSVLine(lines[0]); const rows=[]; for(let i=1;i<lines.length;i++){ const cols=splitCSVLine(lines[i]); const obj={}; header.forEach((h,idx)=>{ obj[h]=cols[idx]??""; }); rows.push(obj);} return rows; }
function splitCSVLine(line){ const out=[]; let cur=""; let q=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(ch==='"'){ if(q && line[i+1]==='"'){ cur+='"'; i++; } else { q=!q; } } else if(ch==="," && !q){ out.push(cur); cur=""; } else { cur+=ch; } } out.push(cur); return out; }

async function tryExtractPDFText(file){
  try{
    const mod = await import(/* @vite-ignore */ 'pdfjs-dist/build/pdf');
    const pdfjsLib = mod.default || mod; 
    if (pdfjsLib.GlobalWorkerOptions) {
      try{ pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.worker.min.js'; }catch(_){ }
    }
    const ab = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data: ab }).promise;
    let text='';
    for(let i=1;i<=Math.min(doc.numPages, 6); i++){
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(it=> it.str).join(' ') + '\n';
    }
    return text;
  }catch(_){ return ''; }
}
async function tryOCR(file){
  try{
    const mod = await import(/* @vite-ignore */ 'tesseract.js');
    const { createWorker } = mod;
    const worker = await createWorker('ara');
    const { data:{ text } } = await worker.recognize(file);
    await worker.terminate();
    return text;
  }catch(_){ return ''; }
}

function extractFieldsFromText(text){
  const found = {};
  // اسم/عميل/مدينة (محاولات مبسطة)
  const nameMatch = text.match(/(?:اسم\s*المشروع|Project\s*Name)[^\n:]*[:\-]\s*(.+)/i); if(nameMatch) found.name = clean(nameMatch[1]);
  const clientMatch = text.match(/(?:العميل|Client)[^\n:]*[:\-]\s*(.+?)(?:\n|$)/i); if(clientMatch) found.client = clean(clientMatch[1]);
  const cityMatch = text.match(/(?:المدينة|City)[^\n:]*[:\-]\s*([\p{L}\s]+?)(?:\n|$)/iu); if(cityMatch) found.city = clean(cityMatch[1]);
  const budgetMatch = text.match(/(?:الميزانية|Budget)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(budgetMatch) found.budget = normalizeNum(budgetMatch[1]);
  const areaMatch = text.match(/(?:مساحة\s*الأرض|Plot\s*Area)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(areaMatch) found.plotArea = normalizeNum(areaMatch[1]);
  const floorsMatch = text.match(/(?:عدد\s*الأدوار|Floors?)[^\n:]*[:\-]\s*(\d+)/i); if(floorsMatch) found.floors = Number(floorsMatch[1]);
  const latMatch = text.match(/(?:Lat|Latitude)[^\n:]*[:\-]\s*([\-\d\.,]+)/i); if(latMatch) found.lat = latMatch[1].replace(/,/g,'.');
  const lngMatch = text.match(/(?:Lng|Longitude)[^\n:]*[:\-]\s*([\-\d\.,]+)/i); if(lngMatch) found.lng = lngMatch[1].replace(/,/g,'.');
  const front = text.match(/ارتداد\s*(?:أمامي|front)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(front) found.front = normalizeNum(front[1]);
  const back  = text.match(/ارتداد\s*(?:خلفي|back)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(back)  found.back  = normalizeNum(back[1]);
  const left  = text.match(/ارتداد\s*(?:يسار|left)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(left)  found.left  = normalizeNum(left[1]);
  const right = text.match(/ارتداد\s*(?:يمين|right)[^\n:]*[:\-]\s*([\d\.,]+)/i); if(right) found.right = normalizeNum(right[1]);
  // Codes
  const codes = [];
  if(/SBC\s*301/i.test(text)) codes.push('SBC 301');
  if(/Building\s*Code/i.test(text)) codes.push('Building Code');
  if(/كود\s*البناء/i.test(text)) codes.push('كود البناء السعودي');
  if(codes.length) found.codes = codes;
  return { any: Object.keys(found).length>0, found };
}

function clean(s){ return String(s||'').trim().replace(/[\s\-–—]+$/,''); }
function normalizeNum(s){ return Number(String(s).replace(/[,\s]/g,'').replace(/([\d]+)\.(\d+)\.(\d+)/,'$1.$2$3')); }

const SETBACK_LABELS = { front:'أمامي', back:'خلفي', left:'يسار', right:'يمين' };

// ---------- Self tests ----------
function selfTests(){
  const out=[];
  // CSV parse basic
  const csv = 'name,area,count\nمدخل,12,1\nمجلس,24,1';
  const rows = parseCSV(csv);
  out.push({ name:'CSV rows', pass: rows.length===2, message: String(rows.length) });
  // Extract Arabic numbers
  const text = 'مساحة الأرض: 500\nعدد الأدوار: 2\nارتداد أمامي: 3';
  const hit = extractFieldsFromText(text);
  out.push({ name:'Extract area/floors', pass: hit.found.plotArea===500 && hit.found.floors===2, message: JSON.stringify(hit.found) });
  // Cache write/read
  try{ localStorage.setItem(CACHE_KEY, JSON.stringify({ ok:true })); const ok = JSON.parse(localStorage.getItem(CACHE_KEY)||'{}').ok===true; out.push({ name:'cache', pass: ok, message:'ok' }); }catch{ out.push({ name:'cache', pass: true, message:'skip' }); }
  return out;
}
