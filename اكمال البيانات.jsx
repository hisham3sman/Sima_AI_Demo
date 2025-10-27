import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Info, Upload, CheckCircle2, ChevronLeft } from "lucide-react";

/**
 * Sima AI — Screen 3: Profile Completion (No dashboard)
 * - Continues the onboarding after auto-role assignment
 * - Form with validation and previews (avatar, signature)
 * - Respects Glass Light V2 + RTL
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };

export default function ProfileCompletion({ invite, onSubmit, onBack }){
  const [name, setName] = useState(invite?.user?.name || "");
  const [email] = useState(invite?.user?.email || "");
  const [org, setOrg] = useState(invite?.workspace?.name || "");
  const [title, setTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [discipline, setDiscipline] = useState("architect");
  const [lang, setLang] = useState("ar");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState("");
  const [signature, setSignature] = useState("");
  const [twofa, setTwofa] = useState(true);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState([]);

  // preview URLs cleanup
  useEffect(()=>()=>{ avatar && URL.revokeObjectURL(avatar); signature && URL.revokeObjectURL(signature); },[avatar, signature]);

  const roles = invite?.roles || ["viewer"];
  const roleBadges = roles.map((r,i)=> <Badge key={i} variant="outline">{ROLE_LABELS[r]||r}</Badge>);

  const completion = useMemo(()=>{
    const filled = [name, org, title, phone, city].filter(Boolean).length;
    const total = 5;
    return Math.round((filled/total)*100);
  },[name, org, title, phone, city]);

  function onFile(e, set){ const f=e?.target?.files?.[0]; if(!f) return; set(URL.createObjectURL(f)); }

  async function submit(){
    const v = validate({ name, email, org, title, phone, city, discipline, lang, agree });
    setErrors(v);
    if (v.length>0) return;
    setLoading(true);
    try{
      await sleep(500);
      const payload = { name, email, org, title, phone, city, discipline, lang, bio, avatar, signature, twofa, roles };
      if (typeof onSubmit === 'function') return onSubmit(payload);
      alert('تم حفظ الملف الشخصي. سيتم تحويلك إلى صفحتك.');
    }finally{ setLoading(false); }
  }

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* Left column: form */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>إكمال البيانات</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm text-slate-600">الاسم الكامل</label>
                    <Input value={name} onChange={(e)=>setName(e.target.value)} placeholder="الاسم كما سيظهر في الشهادة" />
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">البريد الإلكتروني</label>
                    <Input value={email} disabled />
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">الجهة/المكتب</label>
                    <Input value={org} onChange={(e)=>setOrg(e.target.value)} placeholder="مثال: مكتب أثر للاستشارات" />
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">المسمى الوظيفي</label>
                    <Input value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="مهندس معماري، مخطط حضري…" />
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">رقم الجوال</label>
                    <Input value={phone} onChange={(e)=>setPhone(e.target.value)} inputMode="tel" placeholder="05xxxxxxxx" />
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">المدينة/المنطقة</label>
                    <Select value={city} onValueChange={setCity}>
                      <SelectTrigger><SelectValue placeholder="اختر المدينة"/></SelectTrigger>
                      <SelectContent>
                        {CITIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">التخصص</label>
                    <Select value={discipline} onValueChange={setDiscipline}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="architect">مهندس معماري</SelectItem>
                        <SelectItem value="planner">مخطط حضري</SelectItem>
                        <SelectItem value="landscape">معماري مناظر</SelectItem>
                        <SelectItem value="engineer">مهندس (إنشائي/كهربائي…)</SelectItem>
                        <SelectItem value="contractor">مقاول</SelectItem>
                        <SelectItem value="gov">جهة حكومية</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm text-slate-600">لغة الواجهة</label>
                    <Select value={lang} onValueChange={setLang}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ar">العربية</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-sm text-slate-600">نبذة مختصرة (اختياري)</label>
                  <Textarea rows={4} value={bio} onChange={(e)=>setBio(e.target.value)} placeholder="خبراتك ومجالات اهتمامك…"/>
                </div>

                <Separator className="my-4"/>

                <div className="grid sm:grid-cols-2 gap-4">
                  <UploadCard label="صورة الملف (Avatar)" fileUrl={avatar} onChange={(e)=>onFile(e,setAvatar)} />
                  <UploadCard label="التوقيع المعتمد (PNG)" fileUrl={signature} onChange={(e)=>onFile(e,setSignature)} />
                </div>

                <div className="mt-4 grid sm:grid-cols-2 gap-3 items-center">
                  <div className="flex items-center gap-3">
                    <Switch checked={twofa} onCheckedChange={setTwofa} />
                    <div>
                      <div className="text-sm">تفعيل التحقق الثنائي (2FA)</div>
                      <div className="text-xs text-slate-500">ننصح بتفعيله لحماية حسابك.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch checked={agree} onCheckedChange={setAgree} />
                    <div>
                      <div className="text-sm">الموافقة على السياسة والخصوصية</div>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="link" className="px-0">عرض البنود</Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[720px]">
                          <DialogHeader>
                            <DialogTitle>سياسة الاستخدام والخصوصية</DialogTitle>
                          </DialogHeader>
                          <div className="text-sm text-slate-600 space-y-2">
                            <p>1) الاستخدام في الأطر المهنية فقط. 2) عدم مشاركة رموز الدعوات أو نتائج الشهادات خارج الجهة إلا بإذن. 3) احترام الملكية الفكرية للطرز المحلية.</p>
                            <p>بتفعيل الموافقة، تُطبق الصلاحيات المعينة على حسابك.</p>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                </div>

                {errors.length>0 && (
                  <ul className="list-disc pr-5 text-sm text-rose-700 mt-3">
                    {errors.map((e,i)=>(<li key={i}>{e}</li>))}
                  </ul>
                )}

                <Button className="w-full mt-4" disabled={loading} onClick={submit}>{loading? 'جارٍ الحفظ…' : 'حفظ ومتابعة'}</Button>
              </CardContent>
            </Card>
          </div>

          {/* Right column: identity & roles summary */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>الهوية والصلاحيات</CardTitle></CardHeader>
              <CardContent>
                {invite ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <AvatarMono name={invite.user?.name||'—'} />
                      <div>
                        <div className="font-semibold">{invite.user?.name||'—'}</div>
                        <div className="text-sm text-slate-600">{invite.user?.email||'—'}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">{roleBadges}</div>
                    <div className="text-xs text-slate-500">الصلاحيات أتت تلقائيًا من الدعوة. سيتم تطبيقها عند إنشاء الحساب.</div>
                  </div>
                ) : (
                  <div className="text-sm text-slate-600">لم يتم تمرير بيانات الدعوة. يمكن الرجوع للشاشة السابقة.</div>
                )}
                <Separator className="my-4"/>
                <div>
                  <div className="text-xs text-slate-500 mb-1">اكتمال البيانات</div>
                  <Progress value={completion} />
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>نصائح سريعة</CardTitle></CardHeader>
              <CardContent>
                <ul className="list-disc pr-5 text-sm text-slate-700 space-y-1">
                  <li>استخدم بريدك الرسمي لضمان ربط الشهادات بالجهة.</li>
                  <li>ارفع توقيعًا واضحًا (خلفية شفافة) لتضمينه في الشهادة.</li>
                  <li>يمكنك تغيير لغة الواجهة لاحقًا من الإعدادات.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );
}

function Topbar({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center">
          <LogoGlyph />
        </div>
        <div className="text-slate-900 font-semibold">Sima AI</div>
      </div>
      <div className="flex items-center gap-2">
        {onBack && <Button variant="ghost" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}
      </div>
    </div>
  );
}

function LogoGlyph(){
  return (
    <svg viewBox="0 0 40 40" className="w-6 h-6"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient></defs><rect x="0" y="0" width="40" height="40" rx="9" fill="url(#lg)"/></svg>
  );
}

function AvatarMono({ name }){
  const ch = (name || "?").trim().slice(0,1).toUpperCase();
  return (
    <div className="h-11 w-11 rounded-xl bg-slate-800 text-white grid place-items-center font-semibold">{ch}</div>
  );
}

function UploadCard({ label, fileUrl, onChange }){
  const inputRef = useRef(null);
  return (
    <div className="rounded-2xl border bg-white p-4">
      <div className="text-sm text-slate-700 mb-2">{label}</div>
      <div className="flex items-center gap-3">
        <div className="h-16 w-16 rounded-xl bg-slate-100 grid place-items-center overflow-hidden border">
          {fileUrl ? <img src={fileUrl} alt="preview" className="w-full h-full object-cover"/> : <Upload className="w-5 h-5 text-slate-500"/>}
        </div>
        <div className="space-x-2 space-x-reverse">
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onChange} />
          <Button variant="secondary" onClick={()=>inputRef.current?.click()}>اختيار ملف</Button>
          {fileUrl && <Button variant="outline" onClick={()=>inputRef.current && (inputRef.current.value='') && onChange({ target:{ files:[] } })}>إزالة</Button>}
        </div>
      </div>
    </div>
  );
}

function validate({ name, email, org, title, phone, city, discipline, lang, agree }){
  const errs = [];
  if (!name || name.length < 2) errs.push('يرجى إدخال اسم صحيح.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.push('البريد الإلكتروني غير صالح.');
  if (!org) errs.push('الجهة مطلوبة.');
  if (!title) errs.push('المسمى الوظيفي مطلوب.');
  if (!/^0?5\d{8}$/.test(phone)) errs.push('رقم الجوال يجب أن يكون بالشكل 05xxxxxxxx.');
  if (!city) errs.push('اختر المدينة.');
  if (!discipline) errs.push('اختر التخصص.');
  if (!lang) errs.push('اختر اللغة.');
  if (!agree) errs.push('يلزم الموافقة على السياسة والخصوصية.');
  return errs;
}

const ROLE_LABELS = { owner: 'مالك', admin: 'مشرف', architect: 'مهندس معماري', reviewer: 'مراجع', viewer: 'عارض' };
const CITIES = ['الرياض','جدة','الدمام','الخبر','مكة','المدينة','بريدة','أبها','نجران','جازان','تبوك','سكاكا','حائل'];

function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

// ---- Self tests ----
export function __tests__(){
  const ok = validate({ name:'أحمد', email:'a@b.com', org:'X', title:'مهندس', phone:'0555555555', city:'الرياض', discipline:'architect', lang:'ar', agree:true });
  const badPhone = validate({ name:'أ', email:'a@b.com', org:'', title:'', phone:'123', city:'', discipline:'', lang:'', agree:false });
  return {
    pass: ok.length===0 && badPhone.length>0,
    cases: [
      { name:'valid-profile', expect:0, got:ok.length },
      { name:'invalid-profile', expect:'>0', got:badPhone.length },
    ]
  };
}
