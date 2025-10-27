import React, { useMemo, useState, useEffect, useId } from "react";
// shadcn/ui primitives — تأكّد من وجودها في المشروع المضيف
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableCell, TableBody, TableHead } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileDown, FileJson, Upload, Wand2 } from "lucide-react";
import * as YAML from "js-yaml";

/**
 * Sima AI — 05 Report & Certificate (كانفس مستقل)
 * صفحة متخصصة للتقرير وإصدار الشهادة — Glass-Light + RTL
 * - استيراد بيانات القواعد (JSON/CSV/YAML) أو استخدامها من خاصية window.__simaRules
 * - احتساب الدرجة + المخالفات + تفصيل الفئات
 * - معاينة شهادة مع QR + طباعة/حفظ PDF
 * - زر إصدار شهادة مع حد أدنى قابل للتعديل + اسم الموقّع
 */

// ========================= Utils: CSV =========================
function parseCSV(text){
  const lines = text.replace(/\r\n/g,"\n").replace(/\r/g,"\n").split("\n").filter(Boolean);
  if(!lines.length) return [];
  const head = lines[0].split(",");
  return lines.slice(1).map(l=>{ const cols = split(l); const o={}; head.forEach((h,i)=>o[h]=cols[i]??""); return o; });
  function split(s){ let q=false, cur="", out=[]; for(let i=0;i<s.length;i++){ const ch=s[i]; if(ch==='"'){ if(q && s[i+1]==='"'){cur+='"'; i++;} else q=!q; } else if(ch===',' && !q){ out.push(cur); cur=''; } else cur+=ch; } out.push(cur); return out; }
}
function unparseCSV(rows){ if(!rows.length) return ""; const H=Object.keys(rows[0]); const esc=v=>{const s=String(v??""); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}; return [H.join(","), ...rows.map(r=>H.map(h=>esc(r[h])).join(","))].join("\n"); }

// ========================= Tokens & Profiles =========================
const tokens = { bg: "#eef2f6", accent: "#4663ff" };
const CATS = ["كتلة","فتحات","مواد","لون","مشهد حضري","عام"];
const PROFILES = {
  balanced: { rule_type_weights:{must:1,should:0.7,avoid:1}, category_weights:{"كتلة":1,"فتحات":1,"مواد":1,"لون":1,"مشهد حضري":1,"عام":0.9} },
  identity_strict: { rule_type_weights:{must:1,should:0.6,avoid:1}, category_weights:{"كتلة":1.1,"فتحات":1.15,"مواد":1.15,"لون":1.1,"مشهد حضري":1,"عام":0.9} },
};

// ========================= Main Component =========================
export default function ReportCertificate({ onBack }){
  const [rows, setRows] = useState(()=>Array.isArray(window.__simaRules)? normalize(window.__simaRules): sampleRules());
  const [styleId, setStyleId] = useState(rows[0]?.style_id || "");
  const [profile, setProfile] = useState("balanced");
  const [statuses, setStatuses] = useState({});
  const [img, setImg] = useState("");
  const [signer, setSigner] = useState("مدير البرنامج");
  const [threshold, setThreshold] = useState(90);
  const [yamlPaste, setYamlPaste] = useState("");

  const styles = useMemo(()=> Array.from(new Map(rows.map(r=>[r.style_id, r.style_name_ar])).entries()).map(([id,name])=>({id,name})), [rows]);
  useEffect(()=>{ if(!styleId && styles.length) setStyleId(styles[0].id); },[styles, styleId]);

  const rules = useMemo(()=> rows.filter(r=>r.style_id===styleId), [rows, styleId]);
  const score = useMemo(()=> computeScore(rules, statuses, PROFILES[profile]), [rules, statuses, profile]);
  const violations = useMemo(()=> getViolations(rules, statuses), [rules, statuses]);

  function onFiles(files){ const f = files?.[0]; if(!f) return; const ext = f.name.split(".").pop()?.toLowerCase(); const r = new FileReader(); r.onload = ()=>{ try{ const t=String(r.result||""); let raw; if(ext==='json') raw=JSON.parse(t); else if(ext==='yaml'||ext==='yml') raw=YAML.load(t); else if(ext==='csv') raw=parseCSV(t); else throw new Error('صيغة غير مدعومة'); const flat = normalize(raw); setRows(flat); setStatuses({}); } catch(e){ alert('خطأ قراءة: '+(e.message||e)); } }; r.readAsText(f); }
  function onImg(files){ const f=files?.[0]; if(!f) return; setImg(URL.createObjectURL(f)); }
  function exportJSON(){ const blob=new Blob([JSON.stringify(rules,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_rules.json'; a.click(); }
  function exportCSV(){ const csv=unparseCSV(rules); const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_rules.csv'; a.click(); }

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <Header onBack={onBack || (() => (typeof window !== 'undefined' && window.history.length > 1 ? window.history.back() : null))} />

        <div className="grid grid-cols-12 gap-6 mt-6">
          <div className="col-span-12 xl:col-span-8 space-y-6">
            {/* إعداد التقرير */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>إعداد التقرير</CardTitle></CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-4">
                    <div className="text-sm text-slate-600 mb-1">الطراز</div>
                    <Select value={styleId} onValueChange={setStyleId}>
                      <SelectTrigger><SelectValue placeholder="اختر الطراز"/></SelectTrigger>
                      <SelectContent>{styles.map(s=> <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-3">
                    <div className="text-sm text-slate-600 mb-1">بروفايل التقييم</div>
                    <Select value={profile} onValueChange={setProfile}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="balanced">balanced</SelectItem>
                        <SelectItem value="identity_strict">identity_strict</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileButton label="تحميل قواعد" accept=".json,.yaml,.yml,.csv" onFiles={onFiles}/>
                      <Dialog>
                        <DialogTrigger asChild><Button variant="outline"><Wand2 className="w-4 h-4 ml-2"/>لصق YAML</Button></DialogTrigger>
                        <DialogContent className="sm:max-w-[700px]">
                          <DialogHeader><DialogTitle>لصق YAML مباشرة</DialogTitle></DialogHeader>
                          <Textarea rows={10} value={yamlPaste} onChange={(e)=>setYamlPaste(e.target.value)} placeholder="rules: [ {style_id, style_name_ar, rule_type, rule_text, category, weight} ]"/>
                          <div className="flex justify-end"><Button onClick={()=>{ try{ const raw=YAML.load(yamlPaste); setRows(normalize(raw)); setStatuses({}); }catch(e){ alert('YAML خطأ: '+(e.message||e)); } }}>استيراد</Button></div>
                        </DialogContent>
                      </Dialog>
                      <FileButton label="صورة الهيدر" accept="image/*" onFiles={onImg}/>
                      <Button variant="ghost" onClick={exportJSON}><FileJson className="w-4 h-4 ml-2"/>تصدير JSON</Button>
                      <Button variant="ghost" onClick={exportCSV}><FileDown className="w-4 h-4 ml-2"/>تصدير CSV</Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* التقرير التفصيلي */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>التقرير التفصيلي</CardTitle></CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-12 gap-6">
                  <div className="md:col-span-8">
                    <h3 className="font-semibold">ملخص</h3>
                    <p className="text-sm text-slate-600 mt-1">الطراز: {styles.find(s=>s.id===styleId)?.name || '—'} — البروفايل: {profile}</p>
                    <p className="text-sm text-slate-600">نسبة الالتزام: {score.percent.toFixed(0)}% — مخالفات: {violations.length}</p>
                    <Separator className="my-3"/>
                    <h4 className="font-medium mb-2">المخالفات والتوصيات</h4>
                    {violations.length===0 ? (
                      <p className="text-sm text-emerald-700">لا توجد مخالفات مسجّلة. يمكنك ضبط الحالات من شاشة الاستوديو.</p>
                    ) : (
                      <ScrollArea className="h-[220px] pr-3">
                        <ul className="list-disc pr-5 space-y-1 text-sm">
                          {violations.map((v,i)=> (
                            <li key={i}><span className="font-medium">[{v.rule_type}]</span> {v.rule_text} <span className="text-slate-500">— فئة: {v.category}</span></li>
                          ))}
                        </ul>
                      </ScrollArea>
                    )}
                  </div>
                  <div className="md:col-span-4">
                    <Card className="border bg-white/90">
                      <CardHeader className="pb-1"><CardTitle className="text-base">تفصيل الفئات</CardTitle></CardHeader>
                      <CardContent>
                        {renderCategoryBars(rules, statuses, PROFILES[profile])}
                      </CardContent>
                    </Card>
                    <div className="mt-3">
                      <div className="text-xs text-slate-500">الدرجة = تحصيل الأوزان (must/should) مع خصم مخالفات avoid وبروفايل الأوزان.</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* معاينة الشهادة */}
            <CertificateCard styleName={styles.find(s=>s.id===styleId)?.name || '—'} percent={Number(score.percent.toFixed(0))} profile={profile} imageUrl={img} />
          </div>

          {/* الجانب الأيمن: إصدار الشهادة وإعدادات */}
          <div className="col-span-12 xl:col-span-4 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>إصدار الشهادة</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-sm text-slate-600 mb-1">الحد الأدنى</div>
                    <Input type="number" value={threshold} onChange={(e)=>setThreshold(Number(e.target.value||0))}/>
                  </div>
                  <div>
                    <div className="text-sm text-slate-600 mb-1">الموقّع</div>
                    <Input value={signer} onChange={(e)=>setSigner(e.target.value)} />
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <Button disabled={Number(score.percent.toFixed(0)) < threshold} onClick={()=>issueCertificate({ styleId, styleName: styles.find(s=>s.id===styleId)?.name, percent:Number(score.percent.toFixed(0)), profile, signer })}>
                    إصدار الشهادة
                  </Button>
                  <Button variant="outline" onClick={()=>printSection('sima-certificate')}>طباعة / حفظ PDF</Button>
                </div>
                {/* اختبارات يديوية سريعة لطباعة القسم */}
                <div className="mt-3 hidden print:hidden md:block">
                  <div className="text-xs text-slate-500 mb-1">اختبارات (Dev):</div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={()=>printSection('sima-certificate')}>طباعة القسم (ID صحيح)</Button>
                    <Button size="sm" variant="outline" onClick={()=>printSection('does-not-exist')}>حالة عدم وجود القسم</Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>ملاحظات البيانات</CardTitle></CardHeader>
              <CardContent>
                <ul className="list-disc pr-5 space-y-1 text-sm text-slate-700">
                  <li>حقول مطلوبة: style_id, style_name_ar, rule_type, rule_text, category, weight.</li>
                  <li>الفئات المقترحة: كتلة، فتحات، مواد، لون، مشهد حضري، عام.</li>
                  <li>الأنواع: must / should / avoid. الوزن &gt; 0.</li>
                </ul>
              </CardContent>
            </Card>

            {/* لوحة اختبارات برمجية */}
            <DevTestsPanel />
          </div>
        </div>
      </div>
      <style>{`:root{--accent:${tokens.accent}}`}</style>
    </div>
  );
}

// ========================= Header =========================
function Header({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center"><span className="text-[--accent] font-extrabold">S</span></div>
        <div className="text-slate-900 font-semibold">Sima AI — Report & Certificate</div>
      </div>
      <div className="flex items-center gap-2">
        {onBack && <Button variant="ghost" onClick={onBack}>رجوع</Button>}
        <Button variant="outline">الإعدادات</Button>
      </div>
    </div>
  );
}

// ========================= Inputs =========================
function FileButton({ onFiles, accept, label }){
  const id = useId();
  return (
    <div className="inline-flex items-center gap-2">
      <Input id={id} type="file" accept={accept} className="hidden" onChange={(e)=>onFiles(e.target.files)} />
      <label htmlFor={id}><Button variant="secondary" className="cursor-pointer"><Upload className="w-4 h-4 ml-2"/>{label||'رفع ملف'}</Button></label>
    </div>
  );
}

// ========================= Certificate Card =========================
function CertificateCard({ styleName, percent, profile, imageUrl }){
  const [qr, setQr] = useState("");
  useEffect(()=>{ const payload = { styleName, percent, profile, ts:new Date().toISOString() }; generateQR(JSON.stringify(payload)).then(setQr); }, [styleName,percent,profile]);
  return (
    <Card id="sima-certificate" className="rounded-3xl border bg-white/90 print:shadow-none print:border-slate-300">
      <CardHeader className="pb-2"><CardTitle>شهادة مطابقة — معاينة</CardTitle></CardHeader>
      <CardContent>
        <div className="grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8">
            <div className="text-2xl font-semibold">{styleName}</div>
            <div className="text-slate-600">درجة الالتزام: {percent}% — بروفايل: {profile}</div>
            <div className="mt-3 rounded-xl border bg-white overflow-hidden">
              {imageUrl ? <img src={imageUrl} className="w-full h-48 object-cover"/> : <HeroSVG className="w-full h-48"/>}
            </div>
          </div>
          <div className="md:col-span-4">
            <div className="flex flex-col items-center justify-center">
              <div className="text-sm text-slate-500 mb-2">رمز التحقق</div>
              {qr ? <img src={qr} className="w-32 h-32"/> : <div className="w-32 h-32 grid place-items-center bg-slate-200 rounded-lg">QR</div>}
              <div className="text-xs text-slate-500 mt-2">يتضمن الطراز والدرجة والطابع الزمني.</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function HeroSVG({ className="" }){
  return (
    <svg viewBox="0 0 600 220" className={className}>
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="60%" stopColor="#ffffff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient>
      </defs>
      <rect x="0" y="0" width="600" height="220" fill="url(#g)" />
      <g transform="translate(100,30)"><rect x="0" y="80" width="240" height="100" rx="8" fill="#ffffff" stroke="#e5e7eb" /><rect x="60" y="40" width="200" height="70" rx="8" fill="#ffffff" stroke="#e5e7eb" /><rect x="80" y="20" width="120" height="34" rx="8" fill="#ffffff" stroke="#e5e7eb" /><rect x="18" y="96" width="30" height="54" fill="#0f172a" opacity=".1" /><rect x="70" y="92" width="40" height="58" fill="#0f172a" opacity=".12" /><rect x="122" y="92" width="40" height="58" fill="#0f172a" opacity=".12" /><rect x="174" y="92" width="40" height="58" fill="#0f172a" opacity=".12" /></g>
    </svg>
  );
}

// ========================= Analytics Helpers =========================
function renderCategoryBars(rules, statuses, profile){
  const cats = CATS; const agg = {}; cats.forEach(c=> agg[c] = { base:0, done:0 });
  rules.forEach((r,i)=>{
    const st = statuses[String(i)] || 'na';
    const typeW = profile.rule_type_weights[r.rule_type] ?? 1;
    const catW = profile.category_weights[r.category] ?? 1;
    const w = Number(r.weight ?? 1) * typeW * catW;
    if(r.rule_type !== 'avoid') agg[r.category].base += w;
    if(r.rule_type === 'avoid' && st !== 'violated'){ /* no penalty */ }
    if(st === 'compliant' && r.rule_type !== 'avoid') agg[r.category].done += w;
  });
  return (
    <div className="space-y-2">
      {cats.map((c)=>{ const b=agg[c].base||0; const d=agg[c].done||0; const p=b>0? Math.round((d/b)*100):0; return (
        <div key={c} className="text-sm">
          <div className="flex items-center justify-between"><span>{c}</span><span className="text-slate-500">{p}%</span></div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden mt-1"><div className="h-full bg-[--accent]" style={{width:`${p}%`}}/></div>
        </div>
      );})}
    </div>
  );
}

function getViolations(rules, statuses){
  const out=[]; rules.forEach((r,i)=>{ const st=statuses[String(i)]||'na'; if((r.rule_type==='avoid'&&st==='violated') || ((r.rule_type==='must'||r.rule_type==='should')&&st==='violated')) out.push(r); }); return out;
}

function computeScore(rules, statuses, profile){
  let base=0, got=0; rules.forEach((r,i)=>{ const st=statuses[String(i)]||'na'; const t=profile.rule_type_weights[r.rule_type]??1; const c=profile.category_weights[r.category]??1; const w=Number(r.weight??1); if(r.rule_type!=='avoid') base += w*t*c; if(r.rule_type==='avoid'&&st==='violated') got -= w*t*c; if(st==='compliant'&&r.rule_type!=='avoid') got += w*t*c; }); const percent = Math.max(0, Math.min(100, base<=0?0:(got/base)*100)); return { percent };
}

function normalize(raw){ const rows = Array.isArray(raw)? raw : (raw.rules||raw); return rows.map(r=>({ style_id:r.style_id, style_name_ar:r.style_name_ar, rule_type:r.rule_type, rule_text:r.rule_text, category:r.category, weight:Number(r.weight??1), source_url:r.source_url||'' })); }

// ========================= QR & Print =========================
async function generateQR(text){
  try{ const mod = await import(/* @vite-ignore */ 'qrcode'); if(mod && mod.toDataURL){ return await mod.toDataURL(text, { errorCorrectionLevel:'M', margin:1, width:256 }); } }
  catch(_){}
  // Fallback
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=256; const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,256,256); ctx.fillStyle='#000'; ctx.font='12px monospace'; ctx.fillText('QR unavailable',60,120); ctx.fillText(text.slice(0,18)+'…',40,140); return canvas.toDataURL('image/png');
}

function printSection(id){
  const el = document.getElementById(id);
  if (!el) { window.print(); return; }
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) { window.print(); return; }

  const doc = w.document;
  // ضمان وجود html/head/body بدون كتابة HTML كنصوص (لتفادي أية مشاكل JSX)
  if (!doc.documentElement) doc.appendChild(doc.createElement('html'));
  if (!doc.head) doc.documentElement.appendChild(doc.createElement('head'));
  if (!doc.body) doc.documentElement.appendChild(doc.createElement('body'));

  // نسخ CSS الأساسية (روابط فقط لتفادي قيود CORS عند قراءة styleSheets)
  try {
    Array.from(document.querySelectorAll('link[rel="stylesheet"]')).forEach(link => {
      const clone = doc.createElement('link');
      clone.rel = 'stylesheet';
      clone.href = link.href; // نفس href
      doc.head.appendChild(clone);
    });
  } catch(_){}

  // إضافة Style بسيط للطباعة
  const style = doc.createElement('style');
  style.textContent = 'body{font-family:ui-sans-serif,system-ui;padding:24px;} .print{max-width:900px;margin:auto}';
  doc.head.appendChild(style);

  // استنساخ القسم المطلوب (بدون innerHTML)
  const wrapper = doc.createElement('div');
  wrapper.className = 'print';
  const cloned = el.cloneNode(true);
  wrapper.appendChild(cloned);
  doc.body.innerHTML = '';
  doc.body.appendChild(wrapper);

  w.focus();
  w.print();
  w.close();
}

// ========================= Dev Samples & Tests =========================
function sampleRules(){
  return [
    { style_id:'central-najdi', style_name_ar:'النجدي المركزي', rule_type:'must',   rule_text:'تعميق فتحات الشبابيك وتقليل مساحات الزجاج المكشوف', category:'فتحات', weight:1 },
    { style_id:'central-najdi', style_name_ar:'النجدي المركزي', rule_type:'should', rule_text:'استخدام الجص الأبيض والأثل في العناصر الخشبية', category:'مواد',   weight:0.8 },
    { style_id:'central-najdi', style_name_ar:'النجدي المركزي', rule_type:'avoid',  rule_text:'ألوان صاخبة للواجهات الخارجية', category:'لون', weight:1 },
    { style_id:'hejazi-coastal', style_name_ar:'الحجازي الساحلي', rule_type:'must',   rule_text:'توفير مشربيات خشبية وفتحات عميقة للواجهة البحرية', category:'فتحات', weight:1 },
  ];
}

function DevTestsPanel(){
  const [results, setResults] = useState([]);
  function run(){
    const R = [];
    // Test 1: computeScore — 100% عند قاعدة must واحدة مطابقة
    const rules = [{style_id:'x',style_name_ar:'x',rule_type:'must',rule_text:'r',category:'مواد',weight:1}];
    const statuses = {'0':'compliant'}; const s = computeScore(rules, statuses, PROFILES.balanced).percent.toFixed(0);
    R.push({name:'computeScore 100%', ok: s==='100', details:`got ${s}`});

    // Test 2: parse/unparse roundtrip
    const rows = [{a:1,b:'x'},{a:2,b:'y,y'}];
    const csv = unparseCSV(rows); const back = parseCSV(csv);
    R.push({name:'CSV roundtrip', ok: back.length===2 && back[1].b==='y,y', details:`rows=${back.length}`});

    // Test 3: normalize array/object
    const n1 = normalize([{style_id:'a',style_name_ar:'s',rule_type:'must',rule_text:'t',category:'مواد',weight:1}]);
    const n2 = normalize({rules:[{style_id:'a',style_name_ar:'s',rule_type:'must',rule_text:'t',category:'مواد',weight:1}]});
    R.push({name:'normalize variants', ok: n1.length===1 && n2.length===1, details:`n1=${n1.length}, n2=${n2.length}`});

    // Test 4: printSection handles missing id (should not throw)
    try { printSection('does-not-exist'); R.push({name:'printSection fallback', ok:true, details:'no throw'}); } catch(e){ R.push({name:'printSection fallback', ok:false, details:String(e)}); }

    // Test 5: getViolations captures avoid + must violations
    const r5 = [
      {style_id:'x',style_name_ar:'x',rule_type:'avoid',rule_text:'avoid rule',category:'لون',weight:1},
      {style_id:'x',style_name_ar:'x',rule_type:'must',rule_text:'must rule',category:'مواد',weight:1},
    ];
    const st5 = {'0':'violated','1':'violated'};
    const v5 = getViolations(r5, st5);
    R.push({name:'getViolations both types', ok: v5.length===2, details:`len=${v5.length}`});

    // Test 6: profile weighting effect (identity_strict should be <= balanced when same compliance except categories heavier)
    const r6 = [
      {style_id:'s',style_name_ar:'s',rule_type:'should',rule_text:'t',category:'مواد',weight:1},
    ];
    const st6 = {'0':'compliant'};
    const sBal = computeScore(r6, st6, PROFILES.balanced).percent;
    const sStr = computeScore(r6, st6, PROFILES.identity_strict).percent;
    R.push({name:'profile weight variance', ok: Math.abs(sBal - sStr) > 0, details:`balanced=${sBal.toFixed(2)}, strict=${sStr.toFixed(2)}`});

    setResults(R);
  }
  return (
    <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
      <CardHeader className="pb-2"><CardTitle>اختبارات برمجية (Dev)</CardTitle></CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-3"><Button size="sm" onClick={run}>تشغيل الاختبارات</Button></div>
        <ul className="space-y-1 text-sm">
          {results.length===0 && <li className="text-slate-500">— لم تُشغّل بعد.</li>}
          {results.map((r,i)=> (
            <li key={i} className={r.ok? 'text-emerald-700' : 'text-rose-700'}>
              <span className="font-medium">{r.ok? 'PASS':'FAIL'}</span> — {r.name} <span className="text-slate-500">({r.details})</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
