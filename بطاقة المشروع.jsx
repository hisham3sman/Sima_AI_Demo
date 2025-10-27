import React, { useEffect, useMemo, useState } from "react";

// shadcn/ui
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// icons
import { ChevronLeft, Printer, Share2, FileJson, Wand2, ArrowRight, Users, Image as ImageIcon, Link2, FileText, FileSpreadsheet, FileImage, FileArchive, File } from "lucide-react";

// data formats
import * as YAML from "js-yaml";

/**
 * Sima AI — Project Card Page (Glass Light V2, RTL)
 * صفحة بطاقة المشروع المختصرة، للعرض السريع + إجراءات.
 *
 * الميزات:
 * - تحميل بيانات المشروع تلقائيًا من props.project أو localStorage('sima_ingest_cache').
 * - لو ما لقى بيانات، يحمّل "بيانات نموذجية مكتملة" تلقائيًا لعرض الصفحة كاملة قبل التحليل.
 * - مؤشرات سريعة (جاهزية، GFA، صافي، أرض، أدوار، ميزانية).
 * - ملخص برنامج + الموقع والارتدادات + الفريق + الأكواد + الروابط + الملفات.
 * - إجراءات: بدء التحليل، تحرير، طباعة، مشاركة، تصدير JSON/YAML.
 * - طباعة آمنة عبر cloneNode (لا HTML خام داخل JSX).
 * - اختبارات ذاتية خفيفة.
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };
const CACHE_KEY = 'sima_ingest_cache';

// ---------- بيانات نموذجية كاملة لعرض الصفحة قبل التحليل ----------
const SAMPLE_PROJECT = {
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
    { id: '4', name: 'ليان الزهراني', email: 'layan@sima.sa', role: 'reviewer' },
  ],
  docs: [
    { name: 'مسح موقع.pdf', url: '#', kind: 'pdf' },
    { name: 'مخطط أرض.png', url: '#', kind: 'image' },
    { name: 'برنامج-أولي.csv', url: '#', kind: 'csv' },
  ],
  codes: ['SBC 301','كود البناء السعودي','Building Code'],
  externalLinks: [
    { label: 'خريطة الموقع', url: 'https://maps.example.com/site' },
    { label: 'صفحة المشروع', url: 'https://projects.example.com/cultural-center' },
  ],
  privacy: 'workspace',
  heroUrl: '',
  meta: { created_at: new Date('2025-10-10').toISOString() }
};

export default function ProjectCardPage({ project, onBack, onStartAnalysis, onEdit }){
  const [p, setP] = useState(project || null);

  useEffect(()=>{
    if (project) { setP(project); return; }
    try {
      const cache = JSON.parse(localStorage.getItem(CACHE_KEY)||'null');
      if (cache && typeof cache === 'object') { setP(cache); return; }
    } catch {}
    // إن لم توجد بيانات أصلاً — اعرض البيانات النموذجية المكتملة
    setP(SAMPLE_PROJECT);
  }, [project]);

  const derived = useMemo(()=> computeDerived(p), [p]);
  const tests = useMemo(()=> runSelfTests(), []);

  function exportJSON(){ if(!p) return; const blob = new Blob([JSON.stringify(p, null, 2)], {type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_project.json'; a.click(); }
  function exportYAML(){ if(!p) return; const yaml = YAML.dump(p); const blob = new Blob([yaml], {type:'text/yaml'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='sima_project.yaml'; a.click(); }
  function printCard(){ safePrint('project-card-print'); }
  function shareLink(){ try{ const url = location.origin + location.pathname + '#project-card'; navigator.clipboard?.writeText(url); alert('تم نسخ الرابط.'); }catch{ alert('انسخ الرابط من شريط العنوان.'); } }
  function startAnalysis(){ if(!p) return; const payload = { ...p, meta: { ...(p.meta||{}), from:'project_card' } }; try{ window.dispatchEvent(new CustomEvent('SIMA_START_ANALYSIS', { detail: payload })); }catch{} if(typeof onStartAnalysis==='function') onStartAnalysis(payload); try{ window.location.hash = '#analysis'; }catch{} }

  if (!p) return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6">
          <CardContent className="p-10 text-center text-slate-500">لا توجد بيانات مشروع للعرض — افتح شاشة الرفع أو ورقة المشروع أولًا.</CardContent>
        </Card>
      </div>
    </div>
  );

  const hero = p.heroUrl || '';

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />

        {/* Header */}
        <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl mt-6 overflow-hidden">
          <div className="grid md:grid-cols-12 gap-0 items-stretch">
            <div className="md:col-span-8 p-5">
              <div className="flex items-start gap-3">
                <div className="h-12 w-12 rounded-2xl bg-white border grid place-items-center"><LogoGlyph/></div>
                <div>
                  <div className="text-2xl font-semibold">{p.name || '—'}</div>
                  <div className="text-sm text-slate-600 mt-0.5">عميل: {p.client || '—'} — مدينة: {p.city || '—'}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {p.styleHint? <Badge variant="outline">طراز: {p.styleHint}</Badge>: null}
                    {p.due? <Badge variant="secondary">التسليم: {friendlyDate(p.due)}</Badge>: null}
                    <Badge variant={derived.readiness.percent>=80?'success':'secondary'}>{derived.statusLabel}</Badge>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid sm:grid-cols-3 gap-3">
                <MiniStat label="جاهزية" value={`${derived.readiness.percent}%`} />
                <MiniStat label="صافي مسطحات" value={`${derived.netArea} م²`} />
                <MiniStat label="GFA" value={`${derived.gfa} م²`} />
              </div>

              <div className="mt-3 flex items-center gap-3">
                <Button onClick={startAnalysis}>بدء التحليل</Button>
                <Button variant="outline" onClick={()=>onEdit?.(p)}><ArrowRight className="w-4 h-4 ml-1"/>تحرير</Button>
                <Button variant="ghost" onClick={printCard}><Printer className="w-4 h-4 ml-1"/>طباعة</Button>
                <Button variant="ghost" onClick={shareLink}><Share2 className="w-4 h-4 ml-1"/>مشاركة</Button>
                <Button variant="ghost" onClick={exportJSON}><FileJson className="w-4 h-4 ml-1"/>JSON</Button>
                <Button variant="ghost" onClick={exportYAML}><Wand2 className="w-4 h-4 ml-1"/>YAML</Button>
              </div>
            </div>

            <div className="md:col-span-4">
              <div className="h-full min-h-[180px] bg-white border-l overflow-hidden">
                {hero ? (
                  <img src={hero} className="w-full h-full object-cover"/>
                ) : (
                  <HeroSVG className="w-full h-full"/>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* Content */}
        <div className="grid md:grid-cols-12 gap-6 mt-6">
          <div className="md:col-span-8 space-y-6">
            {/* Program summary */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>البرنامج — ملخص</CardTitle></CardHeader>
              <CardContent>
                {derived.program.length===0 ? (
                  <div className="text-slate-500">لا يوجد برنامج مسجّل.</div>
                ) : (
                  <div className="rounded-2xl border bg-white overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>الفراغ</TableHead>
                          <TableHead>المساحة</TableHead>
                          <TableHead>العدد</TableHead>
                          <TableHead>الإجمالي</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {derived.program.slice(0, 12).map((s, i)=> (
                          <TableRow key={i}>
                            <TableCell className="max-w-[260px] truncate" title={s.name}>{s.name}</TableCell>
                            <TableCell>{s.area}</TableCell>
                            <TableCell>{s.count}</TableCell>
                            <TableCell>{s.area * s.count}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <div className="mt-3 grid sm:grid-cols-3 gap-3">
                  <MiniStat label="عدد العناصر" value={`${derived.program.length}`} />
                  <MiniStat label="مجموع المساحات" value={`${derived.netArea} م²`} />
                  <MiniStat label="أكبر فراغ" value={derived.largestSpace? `${derived.largestSpace.name} (${derived.largestSpace.area} م²)`: '—'} />
                </div>
              </CardContent>
            </Card>

            {/* Site & constraints */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>الموقع والقيود</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  <MiniStat label="مساحة الأرض" value={p.plotArea? `${p.plotArea} م²`:'—'} />
                  <MiniStat label="عدد الأدوار" value={p.floors || '—'} />
                </div>
                <div className="grid sm:grid-cols-2 gap-3 mt-3">
                  <div className="text-sm text-slate-600">الإحداثيات: Lat {p.lat || '—'} — Lng {p.lng || '—'}</div>
                  <div className="text-sm text-slate-600 flex flex-wrap gap-2">ارتدادات:
                    <Badge variant="outline">أمامي: {p.setbacks?.front ?? '—'}م</Badge>
                    <Badge variant="outline">خلفي: {p.setbacks?.back ?? '—'}م</Badge>
                    <Badge variant="outline">يسار: {p.setbacks?.left ?? '—'}م</Badge>
                    <Badge variant="outline">يمين: {p.setbacks?.right ?? '—'}م</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Files */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>الوثائق والملفات الأخيرة</CardTitle></CardHeader>
              <CardContent>
                {Array.isArray(p.docs) && p.docs.length ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {p.docs.slice(0,6).map((d, i)=> (
                      <div key={i} className="rounded-xl border bg-white overflow-hidden">
                        <div className="aspect-video w-full bg-gradient-to-br from-slate-100 to-slate-200 grid place-items-center text-slate-500">
                          {renderTypeIcon(d.kind || detectType(d.name||''))}
                        </div>
                        <div className="p-2 text-sm flex items-center justify-between">
                          <div className="truncate max-w-[60%]" title={d.name}>{d.name||'—'}</div>
                          {d.url? <a className="text-[--accent] underline" href={d.url} target="_blank" rel="noreferrer">فتح</a> : <span className="text-slate-400">—</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-500">لا توجد ملفات مرفوعة.</div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="md:col-span-4 space-y-6">
            {/* Readiness */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>الجاهزية</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <div className="w-full"><Progress value={derived.readiness.percent} /></div>
                  <Badge variant={derived.readiness.percent>=80? 'success':'secondary'}>{derived.readiness.percent}%</Badge>
                </div>
                <div className="text-sm text-slate-600 mt-2">{derived.statusHint}</div>
              </CardContent>
            </Card>

            {/* Team */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>فريق المشروع</CardTitle></CardHeader>
              <CardContent>
                {Array.isArray(p.team) && p.team.length ? (
                  <div className="space-y-2">
                    {p.team.slice(0,8).map((m,i)=> (
                      <div key={i} className="flex items-center gap-3">
                        <Avatar name={m.name} />
                        <div className="text-sm">
                          <div className="font-medium">{m.name}</div>
                          <div className="text-slate-600 text-xs">{m.email || '—'} — {roleLabel(m.role)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-500">لا يوجد أعضاء.</div>
                )}
                <div className="mt-3"><Button variant="outline" onClick={()=>onEdit?.(p)}><Users className="w-4 h-4 ml-1"/>إدارة الفريق</Button></div>
              </CardContent>
            </Card>

            {/* Codes & links */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>أكواد وروابط</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {(p.codes||[]).length? p.codes.map((c,i)=> <Badge key={i} variant="outline">{c}</Badge>): <div className="text-slate-500">—</div>}
                </div>
                {(p.externalLinks||[]).length? (
                  <div className="mt-3 space-y-1 text-sm">
                    {p.externalLinks.map((l,i)=> (<div key={i} className="truncate"><a className="text-[--accent] underline" href={l.url} target="_blank" rel="noreferrer"><Link2 className="w-3 h-3 ml-1 inline"/>{l.label || l.url}</a></div>))}
                  </div>
                ): null}
              </CardContent>
            </Card>

            {/* Meta */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>بيانات</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm text-slate-600 space-y-1">
                  <div>الميزانية: {p.budget? `${formatMoney(p.budget)} ر.س` : '—'}</div>
                  <div>الخصوصية: {p.privacy || '—'}</div>
                  <div>أُنشئ: {p.meta?.created_at? friendlyDate(p.meta.created_at): '—'}</div>
                  <div>تسليم: {p.due? friendlyDate(p.due): '—'}</div>
                </div>
              </CardContent>
            </Card>

            {/* Self-tests */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>اختبارات ذاتية</CardTitle></CardHeader>
              <CardContent>
                <ul className="list-disc pr-5 space-y-1 text-sm">
                  {tests.map((t,i)=> (<li key={i} className={t.pass? 'text-emerald-700':'text-rose-700'}>{t.pass? '✔':'✖'} {t.name} — {t.message}</li>))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* PRINT TEMPLATE */}
        <div id="project-card-print" className="hidden">
          <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-semibold mb-2">بطاقة مشروع — {p.name || '—'}</h1>
            <p className="text-slate-600">عميل: {p.client || '—'} — مدينة: {p.city || '—'} — تسليم: {p.due || '—'}</p>
            <Separator className="my-4"/>
            <h2 className="font-medium mb-1">مؤشرات</h2>
            <p className="text-sm">جاهزية: {derived.readiness.percent}% — صافي: {derived.netArea} م² — GFA: {derived.gfa} م²</p>
            <Separator className="my-4"/>
            <h2 className="font-medium mb-1">البرنامج</h2>
            <table className="w-full text-sm border">
              <thead><tr><th className="border p-1">الفراغ</th><th className="border p-1">المساحة</th><th className="border p-1">العدد</th><th className="border p-1">الإجمالي</th></tr></thead>
              <tbody>
                {(p.program||[]).map((s,i)=> (<tr key={i}><td className="border p-1">{s.name}</td><td className="border p-1">{s.area}</td><td className="border p-1">{s.count}</td><td className="border p-1">{s.area * s.count}</td></tr>))}
              </tbody>
            </table>
            <Separator className="my-4"/>
            <h2 className="font-medium mb-1">الموقع</h2>
            <p className="text-sm">الأرض: {p.plotArea||'—'} م²، أدوار: {p.floors||'—'}، Lat: {p.lat||'—'}، Lng: {p.lng||'—'}</p>
          </div>
        </div>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );
}

// ---------- Helpers UI ----------
function Topbar({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center"><LogoGlyph/></div>
        <div className="text-slate-900 font-semibold">Sima AI — Project Card</div>
      </div>
      <div className="flex items-center gap-2">
        {onBack && <Button variant="ghost" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}
      </div>
    </div>
  );
}
function MiniStat({ label, value }){ return (<div className="rounded-xl border bg-white px-3 py-2 text-center"><div className="text-xs text-slate-500">{label}</div><div className="text-lg font-semibold">{value}</div></div>); }
function Avatar({ name }){ const initials = String(name||'').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase() || '؟'; return (<div className="h-9 w-9 rounded-full bg-gradient-to-br from-slate-200 to-slate-300 grid place-items-center text-slate-700 text-sm font-semibold">{initials}</div>); }
function LogoGlyph(){ return (<svg viewBox="0 0 40 40" className="w-6 h-6"><defs><linearGradient id="lg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient></defs><rect x="0" y="0" width="40" height="40" rx="9" fill="url(#lg2)"/></svg>); }
function HeroSVG({ className='' }){ return (<svg viewBox="0 0 600 220" className={className}><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="60%" stopColor="#ffffff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient></defs><rect x="0" y="0" width="600" height="220" fill="url(#g2)" /></svg>); }

// ---------- Data helpers ----------
function computeDerived(p){
  const program = Array.isArray(p?.program)? p.program.map(x=> ({ name:x.name, area:Number(x.area)||0, count:Number(x.count)||0 })) : [];
  const netArea = program.reduce((s,x)=> s + x.area * x.count, 0);
  const gfa = Math.round(netArea * 1.25);
  const readiness = computeReadiness(p, { program, netArea });
  const largestSpace = program.reduce((max, x)=> (x.area> (max?.area||0)? x: max), null);
  const statusLabel = readiness.percent>=80? 'جاهز للتحليل' : readiness.percent>=50? 'متوسط الجاهزية' : 'ناقص';
  const statusHint = readiness.percent>=80? 'يمكن البدء في التحليل.' : 'أكمل البيانات الأساسية والبرنامج والملفات للوصول إلى 80%.';
  return { program, netArea, gfa, readiness, largestSpace, statusLabel, statusHint };
}
function computeReadiness(p, { program, netArea }){
  if(!p) return { percent: 0 };
  let score=0, total=9;
  if(p.name) score++; if(p.client) score++; if(p.city) score++; if(p.due) score++;
  if(program && program.length>0) score++; if((p.plotArea||0)>0 && (p.floors||0)>0) score++;
  if(Array.isArray(p.team) && p.team.length>0) score++;
  if(Array.isArray(p.docs) && p.docs.length>0) score++;
  if((p.budget||0)>0) score++;
  const percent = Math.round(score/total*100);
  return { percent };
}
function roleLabel(v){ const map={ owner:'مالك', admin:'مشرف', architect:'معماري', reviewer:'مراجع', viewer:'عارض' }; return map[v] || v || '—'; }
function formatMoney(n){ try{ return Number(n).toLocaleString('ar-SA'); }catch{ return String(n); } }
function friendlyDate(d){ try { const dt = new Date(d); return dt.toLocaleDateString('ar-SA'); } catch { return d; } }

function safePrint(id){
  const el = document.getElementById(id);
  if (!el) { try{ window.print(); }catch(_){} return; }
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) { try{ window.print(); }catch(_){} return; }
  const doc = w.document; doc.open();
  const html = doc.createElement('html');
  const head = doc.createElement('head');
  const title = doc.createElement('title'); title.textContent = 'Project Card';
  const style = doc.createElement('style'); style.textContent = 'body{font-family:ui-sans-serif,system-ui;padding:24px;} .print{max-width:900px;margin:auto}';
  head.appendChild(title); head.appendChild(style);
  try{ document.querySelectorAll('link[rel="stylesheet"]').forEach(link=>{ const clone = doc.createElement('link'); clone.rel='stylesheet'; clone.href=link.href; head.appendChild(clone); }); }catch(_){ }
  const body = doc.createElement('body'); const wrap = doc.createElement('div'); wrap.className='print'; wrap.appendChild(el.cloneNode(true)); body.appendChild(wrap);
  html.appendChild(head); html.appendChild(body); doc.write(html.outerHTML); doc.close(); w.focus(); w.print(); w.close();
}

function detectType(name){ const ext=(name.split('.').pop()||'').toLowerCase(); if(['pdf'].includes(ext)) return 'pdf'; if(['csv'].includes(ext)) return 'csv'; if(['png','jpg','jpeg','webp','bmp','svg'].includes(ext)) return 'image'; if(['zip','rar','7z'].includes(ext)) return 'archive'; return 'file'; }
function renderTypeIcon(t){ const map={ pdf:<FileText className="w-4 h-4 ml-1"/>, csv:<FileSpreadsheet className="w-4 h-4 ml-1"/>, image:<FileImage className="w-4 h-4 ml-1"/>, archive:<FileArchive className="w-4 h-4 ml-1"/> }; return map[t] || <File className="w-4 h-4 ml-1"/>; }

// ---------- Self tests ----------
function runSelfTests(){
  const out=[];
  // 1) readiness
  const p = { name:'x', client:'y', city:'riyadh', due:'2025-11-01', plotArea:100, floors:2, team:[1], docs:[1], budget:1, program:[{name:'x',area:10,count:2}] };
  const d = computeDerived(p);
  out.push({ name:'Readiness calc', pass: d.readiness.percent>=70, message: `${d.readiness.percent}%` });
  // 2) GFA
  out.push({ name:'GFA=1.25×Net', pass: d.gfa===Math.round(20*1.25), message: `${d.gfa}` });
  // 3) role label
  out.push({ name:'Role label', pass: roleLabel('architect')==='معماري', message:'ok' });
  return out;
}
