import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * Sima AI — Lumion‑Lite (Safe Canvas 2D)
 * الإصدار: L2 (Layers + Advanced Materials + Cameras)
 *
 * ✔️ بدون تبعيات خارجية — Canvas 2D فقط (لا WebGL، لا three.js)
 * ✔️ طبقات عالمية (شبكة/تضاريس/مياه/طرق/مبانٍ/نباتات/إضاءات/علامات)
 * ✔️ محرّر مواد مبسط (لون/خشونة/معدنية — تُحاكى 2D)
 * ✔️ كاميرات محفوظة + تشغيل مسار Path (انتقال ناعم) + تصدير PNG
 * ✔️ وضع "بِلْد" شبيه Minecraft/SimCity (شبكة + فرشاة لإضافة عناصر)
 * ✔️ بيئات مناخية (صحراوي/ساحلي/جبلي/واحة/حضري) + قوالب نجدي/حجازي
 * ✔️ ErrorBoundary مضمّن — لا كراش ولا تعليقات
 */

export default function LumionLiteScreen() {
  return (
    <SafeBoundary>
      <LumionLiteApp />
    </SafeBoundary>
  );
}

// --------------------------------- App ------------------------------------
function LumionLiteApp(){
  // نموذج مشروع بسيط
  const PROJECT = useMemo(()=>({
    name: "مشروع عرض مرئي",
    city: "الرياض",
    lat: 24.7136, lng: 46.6753,
    plotArea: 3600,
    floors: 4,
    setbacks: { front: 5, back: 4, left: 3, right: 3 },
    program: [ { name: "ردهة", area: 160, count: 1 }, { name: "قاعة", area: 300, count: 1 } ],
  }),[]);

  // الحالة العامة
  const [stylePreset, setStylePreset] = useState<'default'|'najdi'|'hejazi'>('default');
  const [envPreset, setEnvPreset] = useState<'desert'|'coastal'|'highland'|'oasis'|'urban'>('desert');
  const [exposure, setExposure] = useState(1.15);
  const [time, setTime] = useState(12); // 0..24
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x:0,y:0});
  const [compare, setCompare] = useState(false);
  const [compareSplit, setCompareSplit] = useState(0.5);

  // مواد عامة (تتغير مع القوالب)
  const [buildingMat, setBuildingMat] = useState({ color:'#9db4ff', rough:0.7, metal:0.0 });
  const [groundColor, setGroundColor] = useState('#e9eef5');
  const [skyTop, setSkyTop] = useState('#eef6ff');
  const [skyBottom, setSkyBottom] = useState('#e9eef5');
  const [fog, setFog] = useState(0.0); // 0..1
  const [glow, setGlow] = useState(0.15); // 0..1

  // خلفية اختيارية
  const [bgURL, setBgURL] = useState<string|null>(null);

  // طبقات — يمكن إخفاؤها/إظهارها وضبط الشفافية
  const [layers, setLayers] = useState<Record<string, {on:boolean, alpha:number}>>({
    grid: {on:true, alpha:1},
    terrain: {on:true, alpha:1},
    water: {on:false, alpha:1},
    roads: {on:true, alpha:1},
    buildings: {on:true, alpha:1},
    vegetation: {on:true, alpha:1},
    lights: {on:true, alpha:1},
    markers: {on:true, alpha:1},
  });

  // مكتبة عناصر و"فرشاة" للبناء
  type Asset = { id:string, layer:string, kind:'block'|'tree'|'lamp'|'marker', x:number, z:number, w:number, h:number, rot:number, scale:number, color?:string, mat?:{rough:number,metal:number} };
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<string|null>(null);
  const [brush, setBrush] = useState<'block'|'tree'|'lamp'|'marker'|null>(null);

  // كاميرات
  type Cam = { id:string, name:string, zoom:number, pan:{x:number,y:number}, snap:any };
  const [cams, setCams] = useState<Cam[]>([]);
  const [camName, setCamName] = useState('لقطة');
  const [playingPath, setPlayingPath] = useState(false);

  const fp = useMemo(()=> footprintFrom(PROJECT), [PROJECT]);
  const sun = useMemo(()=> sunDirection({ lat:PROJECT.lat, lng:PROJECT.lng, day:172, time }), [PROJECT, time]);

  // ضبط القوالب — نمط سعودي (نجدي/حجازي) + بيئات مناخية
  useEffect(()=>{
    const styleMap:any = {
      default: { building:'#9db4ff', ground:'#e9eef5' },
      najdi:   { building:'#d8c4a5', ground:'#efe5d8' }, // طين/ألوان رملية
      hejazi:  { building:'#c7d2fe', ground:'#f3f5f7' }, // واجهات فاتحة
    };
    const envMap:any = {
      desert:  { skyT:'#fef6e4', skyB:'#fde1b8', fog:0.1 },
      coastal: { skyT:'#dff3ff', skyB:'#bfe7ff', fog:0.05 },
      highland:{ skyT:'#ecf2ff', skyB:'#dde7f7', fog:0.08 },
      oasis:   { skyT:'#e7fff4', skyB:'#ccffe9', fog:0.12 },
      urban:   { skyT:'#f6f7fb', skyB:'#e8ecf2', fog:0.06 },
    };
    const s = styleMap[stylePreset]||styleMap.default; const e = envMap[envPreset]||envMap.desert;
    setBuildingMat(m=> ({...m, color:s.building}));
    setGroundColor(s.ground); setSkyTop(e.skyT); setSkyBottom(e.skyB); setFog(e.fog);
  }, [stylePreset, envPreset]);

  // تشغيل الوقت
  useEffect(()=>{ if(!playing) return; const id=setInterval(()=> setTime(t=> (t+0.1)%24), 100); return ()=> clearInterval(id); }, [playing]);

  // رسم
  const canvasTop = useRef<HTMLCanvasElement|null>(null);
  const canvasBase = useRef<HTMLCanvasElement|null>(null);
  useEffect(()=>{ draw(canvasTop.current, {
    PROJECT, fp, sun, exposure, zoom, pan,
    buildingMat, groundColor, skyTop, skyBottom, fog, glow,
    layers, assets, selected, bgURL, envPreset
  }); }, [PROJECT, fp, sun, exposure, zoom, pan, buildingMat, groundColor, skyTop, skyBottom, fog, glow, layers, assets, selected, bgURL, envPreset]);

  // مقارنة قبل/بعد — نرسم اللقطة الأساسية تحت
  const baseSnap = useRef<any|null>(null);
  useEffect(()=>{ if(compare){ if(!baseSnap.current) baseSnap.current=snapshot(); draw(canvasBase.current, baseSnap.current); } }, [compare]);

  // --- أدوات البناء والتحكم ---
  function addAssetAt(kind:Asset['kind'], x:number, z:number){
    const id = `a_${Date.now()}_${Math.floor(Math.random()*999)}`;
    const a:Asset = { id, layer: kind==='tree'? 'vegetation' : (kind==='lamp'? 'lights': (kind==='marker'?'markers':'buildings')), kind,
      x, z, w: kind==='tree'? 14: (kind==='lamp'? 8: 26), h: kind==='tree'? 14: (kind==='lamp'? 8: 26), rot:0, scale:1,
      color: kind==='lamp'? '#facc15' : (kind==='tree'? '#22c55e' : '#64748b'), mat:{rough:0.7, metal:0.0}
    };
    setAssets(list=> [...list, a]); setSelected(a.id);
  }
  function onCanvasClick(e:React.MouseEvent<HTMLCanvasElement>){
    const el = e.currentTarget; const rect = el.getBoundingClientRect();
    const px=(e.clientX-rect.left)/rect.width, py=(e.clientY-rect.top)/rect.height;
    const world = screenToWorld(px, py, {fp, zoom, pan});
    if(brush){ addAssetAt(brush, world.x, world.z); return; }
    const pick = pickAsset(px, py, {fp, zoom, pan, assets}); setSelected(pick?.id||null);
  }
  function nudge(dx=0,dz=0){ if(!selected) return; setAssets(list=> list.map(x=> x.id===selected? {...x,x:x.x+dx,z:x.z+dz}:x)); }
  function rotate(d=0){ if(!selected) return; setAssets(list=> list.map(x=> x.id===selected? {...x,rot:x.rot+d}:x)); }
  function scaleU(f=1){ if(!selected) return; setAssets(list=> list.map(x=> x.id===selected? {...x,scale: clamp(x.scale*f,0.4,3)}:x)); }
  function removeSelected(){ if(!selected) return; setAssets(list=> list.filter(x=> x.id!==selected)); setSelected(null); }

  // محرر مادة للعنصر المحدد
  const sel = assets.find(a=> a.id===selected) || null;
  function setSelColor(v:string){ if(!sel) return; setAssets(list=> list.map(x=> x.id===sel.id? {...x, color:v}:x)); }
  function setSelRough(v:number){ if(!sel) return; setAssets(list=> list.map(x=> x.id===sel.id? {...x, mat:{...(x.mat||{}), rough:v}}:x)); }
  function setSelMetal(v:number){ if(!sel) return; setAssets(list=> list.map(x=> x.id===sel.id? {...x, mat:{...(x.mat||{}), metal:v}}:x)); }

  // كاميرات
  function saveCam(){ const id=`cam_${Date.now()}`; const c:Cam={id,name:(camName||'لقطة'), zoom, pan:{...pan}, snap: snapshot()}; setCams(list=> [...list,c]); setCamName(''); }
  function goCam(c:Cam){ setZoom(c.zoom); setPan(c.pan); applySnap(c.snap); }
  function playPath(){ if(playingPath || cams.length<2) return; setPlayingPath(true);
    const seq=[...cams]; let i=0; const stepMS=30; const segDur=1200; let t0=Date.now();
    let from=seq[i], to=seq[i+1]; let segStart=Date.now();
    const timer=setInterval(()=>{
      const now=Date.now(); const u=clamp((now-segStart)/segDur,0,1);
      setZoom(lerp(from.zoom, to.zoom, smooth(u)));
      setPan({ x: lerp(from.pan.x,to.pan.x,smooth(u)), y: lerp(from.pan.y,to.pan.y,smooth(u)) });
      if(u>=1){ i++; if(i>=seq.length-1){ clearInterval(timer); setPlayingPath(false); } else { from=seq[i]; to=seq[i+1]; segStart=Date.now(); } }
    }, stepMS);
  }

  // لقطات/سَنَبات
  function screenshot(){ try{ const c = canvasTop.current; if(!c) return; const url=c.toDataURL('image/png'); const a=document.createElement('a'); a.href=url; a.download='sima_lite.png'; a.click(); }catch{} }

  // المقارنة: لقطة أساسية
  function snapshot(){ return { PROJECT, fp, sun: sunDirection({lat:PROJECT.lat,lng:PROJECT.lng,day:172,time}), exposure, zoom, pan, buildingMat, groundColor, skyTop, skyBottom, fog, glow, layers, assets, selected:null, bgURL:null, envPreset }; }
  function applySnap(s:any){ if(!s) return; setExposure(s.exposure); setZoom(s.zoom); setPan(s.pan); setBuildingMat(s.buildingMat); setGroundColor(s.groundColor); setSkyTop(s.skyTop); setSkyBottom(s.skyBottom); setFog(s.fog); setGlow(s.glow); setLayers(s.layers); setAssets(s.assets); setSelected(null); setEnvPreset(s.envPreset||'desert'); }

  function onBGFile(e:any){ try{ const f=e.target.files?.[0]; if(!f) return; const url=URL.createObjectURL(f); setBgURL(url); }catch{} }

  // -------------------------- UI --------------------------
  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 text-slate-900">
      <style>{baseCSS}</style>
      <header className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="font-semibold">Sima AI — Lumion‑Lite • طبقات + محرّر + كاميرات</div>
        <div className="flex gap-2">
          <Btn onClick={()=> setPlaying(p=>!p)}>{playing? 'إيقاف الزمن':'تشغيل الزمن'}</Btn>
          <Btn onClick={()=> setTime(12)}>منتصف النهار</Btn>
          <Btn onClick={screenshot}>تصدير PNG</Btn>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-6 pb-10">
        {/* Viewer */}
        <section className="lg:col-span-8">
          <div className="rounded-2xl border bg-white overflow-hidden">
            <div className="p-2 flex items-center justify-between text-xs text-slate-600 border-b">
              <div>المشهد</div>
              <div className="flex items-center gap-2">
                <span>تكبير {zoom.toFixed(2)}×</span>
                <Range value={zoom} min={0.6} max={1.8} step={0.01} onChange={(v)=> setZoom(v)} />
                <Btn small onClick={()=> setPan({x:0,y:0})}>إعادة تموضع</Btn>
              </div>
            </div>
            <div className="relative w-full aspect-video bg-slate-200">
              {compare && (<canvas ref={canvasBase} width={1280} height={720} className="absolute inset-0 w-full h-full"/>) }
              <div className="absolute inset-0 overflow-hidden" style={compare? {width: `${Math.round(compareSplit*100)}%`} : {width:'100%'}}>
                <canvas ref={canvasTop} width={1280} height={720} className="w-full h-full" onClick={onCanvasClick}/>
              </div>
              {compare && (<div className="absolute inset-y-0 right-0 w-0.5 bg-white/70 shadow" style={{right:`calc(${Math.round(compareSplit*100)}% - 2px)`}}/>) }
            </div>
            {compare && (
              <div className="p-3 border-t flex items-center gap-3 text-xs">
                <span>قبل/بعد</span>
                <Range value={compareSplit} min={0.05} max={0.95} step={0.01} onChange={(v)=> setCompareSplit(v)} />
                <div className="text-slate-500">{Math.round(compareSplit*100)}%</div>
              </div>
            )}
          </div>
        </section>

        {/* Side */}
        <aside className="lg:col-span-4 space-y-4">
          <Card title="العالم (Minecraft/SimCity)">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <Label>البيئة المناخية</Label>
                <Select value={envPreset} onChange={(e:any)=> setEnvPreset(e.target.value)} options={[
                  {v:'desert',t:'صحراوي'}, {v:'coastal',t:'ساحلي'}, {v:'highland',t:'جبلي'}, {v:'oasis',t:'واحة'}, {v:'urban',t:'حضري'}
                ]}/>
              </div>
              <div>
                <Label>النمط المعماري</Label>
                <Select value={stylePreset} onChange={(e:any)=> setStylePreset(e.target.value)} options={[
                  {v:'default',t:'افتراضي'}, {v:'najdi',t:'نجدي'}, {v:'hejazi',t:'حجازي'}
                ]}/>
              </div>
              <div className="col-span-2">
                <Label>فرشاة البناء</Label>
                <div className="flex gap-2 flex-wrap">
                  {['block','tree','lamp','marker'].map(k=> (
                    <Btn key={k} onClick={()=> setBrush(brush===k? null : k as any)}>{brush===k? '✓ ' : ''}{k==='block'?'كتلة':k==='tree'?'شجرة':k==='lamp'?'مصباح':'علامة'}</Btn>
                  ))}
                  <Btn onClick={()=> setBrush(null)}>إيقاف الفرشاة</Btn>
                </div>
                <div className="text-xs text-slate-500 mt-1">انقر داخل العارض لوضع عنصر وفق الفرشاة.
                </div>
              </div>
            </div>
          </Card>

          <Card title="طبقات">
            <div className="grid grid-cols-2 gap-2 text-sm">
              {Object.keys(layers).map(k=> (
                <div key={k} className="flex items-center justify-between gap-2 border rounded-lg px-2 py-1 bg-white/70">
                  <label className="truncate">{layerLabel(k)}</label>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={layers[k].on} onChange={(e)=> setLayers(v=> ({...v, [k]:{...v[k], on:e.target.checked}}))} />
                    <Range value={layers[k].alpha} min={0} max={1} step={0.01} onChange={(val)=> setLayers(v=> ({...v, [k]:{...v[k], alpha:val}}))} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="مواد المشهد">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <Label>لون المبنى</Label>
                <input type="color" className="w-full h-9 rounded-md border" value={buildingMat.color} onChange={(e)=> setBuildingMat(m=> ({...m, color:e.target.value}))} />
              </div>
              <div>
                <Label>خشونة {Math.round(buildingMat.rough*100)}%</Label>
                <Range value={buildingMat.rough} min={0} max={1} step={0.01} onChange={(v)=> setBuildingMat(m=> ({...m, rough:v}))} />
              </div>
              <div>
                <Label>معدنية {Math.round(buildingMat.metal*100)}%</Label>
                <Range value={buildingMat.metal} min={0} max={1} step={0.01} onChange={(v)=> setBuildingMat(m=> ({...m, metal:v}))} />
              </div>
              <div>
                <Label>لون الأرض</Label>
                <input type="color" className="w-full h-9 rounded-md border" value={groundColor} onChange={(e)=> setGroundColor(e.target.value)} />
              </div>
              <div>
                <Label>Exposure {exposure.toFixed(2)}</Label>
                <Range value={exposure} min={0.6} max={1.8} step={0.01} onChange={(v)=> setExposure(v)} />
              </div>
              <div>
                <Label>Fog {Math.round(fog*100)}%</Label>
                <Range value={fog} min={0} max={1} step={0.01} onChange={(v)=> setFog(v)} />
              </div>
              <div>
                <Label>Glow {Math.round(glow*100)}%</Label>
                <Range value={glow} min={0} max={1} step={0.01} onChange={(v)=> setGlow(v)} />
              </div>
              <div className="col-span-2">
                <Label>وقت اليوم: {time.toFixed(1)}h</Label>
                <Range value={time} min={0} max={24} step={0.1} onChange={(v)=> setTime(v)} />
              </div>
              <div className="col-span-2">
                <Label>خلفية (اختياري)</Label>
                <input type="file" accept="image/*" onChange={onBGFile} className="mt-1 text-xs" />
              </div>
            </div>
          </Card>

          <Card title="العنصر المحدد">
            {sel? (
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="col-span-2 text-xs text-slate-600">{sel.id} — {layerLabel(sel.layer)} / {sel.kind}</div>
                <div className="col-span-2 flex flex-wrap gap-2">
                  <Btn onClick={()=> nudge(-8,0)}>◀︎</Btn>
                  <Btn onClick={()=> nudge(+8,0)}>▶︎</Btn>
                  <Btn onClick={()=> nudge(0,-8)}>▲</Btn>
                  <Btn onClick={()=> nudge(0,+8)}>▼</Btn>
                  <Btn onClick={()=> rotate(-15)}>⟲ 15°</Btn>
                  <Btn onClick={()=> rotate(+15)}>⟳ 15°</Btn>
                  <Btn onClick={()=> scaleU(0.9)}>- حجم</Btn>
                  <Btn onClick={()=> scaleU(1.1)}>+ حجم</Btn>
                  <Btn danger onClick={removeSelected}>حذف</Btn>
                </div>
                <div>
                  <Label>لون</Label>
                  <input type="color" className="w-full h-9 rounded-md border" value={sel.color||'#64748b'} onChange={(e)=> setSelColor(e.target.value)} />
                </div>
                <div>
                  <Label>خشونة</Label>
                  <Range value={sel.mat?.rough??0.7} min={0} max={1} step={0.01} onChange={(v)=> setSelRough(v)} />
                </div>
                <div>
                  <Label>معدنية</Label>
                  <Range value={sel.mat?.metal??0.0} min={0} max={1} step={0.01} onChange={(v)=> setSelMetal(v)} />
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-500">لا يوجد عنصر محدد — اختر عنصرًا من المشهد أو فعّل الفرشاة لإضافته.</div>
            )}
          </Card>

          <Card title="الكاميرات">
            <div className="flex gap-2">
              <input value={camName} onChange={(e)=> setCamName(e.target.value)} placeholder="اسم اللقطة" className="s-input" />
              <Btn onClick={saveCam}>حفظ</Btn>
              <Btn onClick={playPath} disabled={cams.length<2 || playingPath}>{playingPath? 'تشغيل...':'تشغيل المسار'}</Btn>
            </div>
            <div className="mt-2 space-y-2 max-h-40 overflow-auto pr-1">
              {cams.map(c=> (
                <div key={c.id} className="flex items-center justify-between text-sm border rounded-lg px-2 py-1 bg-white/70">
                  <div className="truncate">{c.name}</div>
                  <div className="flex items-center gap-1">
                    <Btn small onClick={()=> goCam(c)}>اذهب</Btn>
                    <Btn small danger onClick={()=> setCams(list=> list.filter(x=> x.id!==c.id))}>حذف</Btn>
                  </div>
                </div>
              ))}
            </div>
          </Card>

        </aside>
      </div>
    </div>
  );
}

// --------------------------------- Render ---------------------------------
function draw(canvas:HTMLCanvasElement|null, data:any){
  if(!canvas) return; const ctx = canvas.getContext('2d'); if(!ctx) return;
  const W = canvas.width, H = canvas.height;
  const { PROJECT, fp, sun, exposure, zoom, pan, buildingMat, groundColor, skyTop, skyBottom, fog, glow, layers, assets, selected, bgURL, envPreset } = data||{};

  ctx.clearRect(0,0,W,H);
  if(bgURL){ const img = new Image(); img.onload=()=>{ try{ ctx.drawImage(img,0,0,W,H); renderScene(); }catch{} }; img.src=bgURL; } else { const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0, skyTop); g.addColorStop(1, skyBottom); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); renderScene(); }

  function renderScene(){
    const margin = 40, vw = W - margin*2, vh = H - margin*2;
    ctx.save(); ctx.translate(margin + pan.x, margin + pan.y); ctx.scale(zoom, zoom);
    const s = fitRect(fp.fullW, fp.fullH, vw, vh); ctx.translate((vw - fp.fullW*s.k)/2, (vh - fp.fullH*s.k)/2); ctx.scale(s.k, s.k);

    // شبكة Minecraft
    if(layers.grid.on){ grid(ctx, fp.fullW, fp.fullH, 20, `rgba(148,163,184,${0.2*layers.grid.alpha})`); }

    // تضاريس بسيطة حسب البيئة
    if(layers.terrain.on){ terrain(ctx, fp, envPreset, groundColor, layers.terrain.alpha); }

    // مياه (بحر/قناة)
    if(layers.water.on){ ctx.globalAlpha = 0.8*layers.water.alpha; ctx.fillStyle = '#60a5fa'; ctx.fillRect(0, fp.fullH*0.72, fp.fullW, fp.fullH*0.28); ctx.globalAlpha=1; }

    // طرق مبسّطة (شبكة حضرية)
    if(layers.roads.on){ ctx.globalAlpha = layers.roads.alpha; ctx.fillStyle = '#cbd5e1'; roadGrid(ctx, fp.fullW, fp.fullH, 120); ctx.globalAlpha=1; }

    // منطقة مسموح البناء فيها
    if(layers.buildings.on){ ctx.globalAlpha = 0.18*layers.buildings.alpha; ctx.fillStyle = 'rgba(34,197,94,1)'; ctx.fillRect((fp.fullW-fp.buildW)/2,(fp.fullH-fp.buildH)/2, fp.buildW, fp.buildH); ctx.globalAlpha=1; }

    // كتلة المبنى الرئيسية
    if(layers.buildings.on){
      const net = totalProgramArea(PROJECT.program||[]), base=fp.buildW*fp.buildH, floors=Math.max(1, Number(PROJECT.floors||1)); const per=Math.min(base, net>0? net/floors : base*0.6); const ratio=clamp(per/base,0.2,1); const bw=fp.buildW*Math.sqrt(ratio), bh=fp.buildH*Math.sqrt(ratio); const bx=(fp.fullW-bw)/2, by=(fp.fullH-bh)/2;
      const shx=(sun[0])*8, shy=(1-sun[1])*14; ctx.globalAlpha=clamp(0.12*(2-exposure),0.05,0.25); ctx.fillStyle='#000'; ctx.fillRect(bx+shx,by+shy,bw,bh); ctx.globalAlpha=1;
      const shade=shadeColor(buildingMat.color, -0.15*(buildingMat.rough-0.5)); ctx.fillStyle=shade; ctx.fillRect(bx,by,bw,bh); ctx.strokeStyle = metalStroke(buildingMat.metal); ctx.strokeRect(bx,by,bw,bh);
    }

    // نباتات/أنوار/علامات + المباني الثانوية
    for(const a of assets){ if(!layers[a.layer]?.on) continue; const alpha = layers[a.layer].alpha; const ax=(fp.fullW-fp.buildW)/2 + a.x - a.w/2; const ay=(fp.fullH-fp.buildH)/2 + a.z - a.h/2; ctx.save(); ctx.globalAlpha = alpha; ctx.translate(ax+a.w/2, ay+a.h/2); ctx.rotate((a.rot||0)*Math.PI/180); ctx.scale(a.scale||1, a.scale||1); ctx.globalAlpha *= 0.15; const shx=(sun[0])*6, shy=(1-sun[1])*12; ctx.fillStyle='#000'; ctx.fillRect(-a.w/2+shx*0.5, -a.h/2+shy*0.5, a.w, a.h); ctx.globalAlpha = alpha; ctx.fillStyle = a.color || '#64748b'; ctx.fillRect(-a.w/2, -a.h/2, a.w, a.h); if(selected===a.id){ ctx.strokeStyle='#1d4ed8'; ctx.lineWidth=2/s.k; ctx.strokeRect(-a.w/2,-a.h/2,a.w,a.h); } ctx.restore(); }

    // ضباب وتوهج
    if(fog>0){ ctx.fillStyle=`rgba(226,232,240,${clamp(fog*0.6,0,0.6)})`; ctx.fillRect(0,0,fp.fullW,fp.fullH); }
    if(glow>0){ const rad=Math.max(40/s.k,40); const cx=fp.fullW*0.6, cy=fp.fullH*0.3; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,rad); g.addColorStop(0, `rgba(255,255,255,${clamp(glow*0.7,0,0.7)})`); g.addColorStop(1,'rgba(255,255,255,0)'); ctx.fillStyle=g; ctx.fillRect(cx-rad, cy-rad, rad*2, rad*2); }

    ctx.restore();

    // ترويسة
    ctx.fillStyle='#0f172a'; ctx.font='12px ui-sans-serif, system-ui'; ctx.globalAlpha=0.9; ctx.fillText(`${PROJECT.name} — ${PROJECT.city}`, 10, 18); ctx.globalAlpha=1;
  }
}

// --------------------------------- Utils ----------------------------------
function layerLabel(k:string){ const map:any={ grid:'شبكة', terrain:'تضاريس', water:'مياه', roads:'طرق', buildings:'مبانٍ', vegetation:'نباتات', lights:'إضاءات', markers:'علامات' }; return map[k]||k; }
function clamp(n:number,min:number,max:number){ return Math.min(max, Math.max(min, n)); }
function fitRect(w:number,h:number, W:number,H:number){ const k = Math.min(W/w, H/h); return {k}; }
function totalProgramArea(list:any[]){ return (list||[]).reduce((s,x)=> s + (Number(x.area)||0)*(Number(x.count)||0), 0); }
function footprintFrom(p:any){ const plot=Math.max(100, Number(p?.plotArea||0)); const side=Math.sqrt(plot); const sb=p?.setbacks||{front:0,back:0,left:0,right:0}; const innerW=Math.max(20, side-(sb.left+sb.right)); const innerH=Math.max(20, side-(sb.front+sb.back)); return { fullW:side, fullH:side, buildW:innerW, buildH:innerH }; }
function sunDirection({lat,lng,day,time}:{lat:number,lng:number,day:number,time:number}){ const rad=Math.PI/180; const decl=23.44*rad*Math.sin((360/365*(day-81))*rad); const latR=lat*rad; const hour=(time-12)*15*rad; const alt=Math.asin(Math.sin(latR)*Math.sin(decl)+Math.cos(latR)*Math.cos(decl)*Math.cos(hour)); const y=Math.max(0.1,Math.sin(alt)); const x=Math.cos(alt); const z=Math.sin(hour); const L=Math.hypot(x,y,z)||1; return [x/L,y/L,z/L]; }

// شبكة مربعات
function grid(ctx:CanvasRenderingContext2D, w:number, h:number, step:number, color:string){
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1; for(let x=0;x<=w;x+=step){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); } for(let y=0;y<=h;y+=step){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); } ctx.restore();
}

// تضاريس مبسّطة (تدرج جغرافي حسب نوع البيئة)
function terrain(ctx:CanvasRenderingContext2D, fp:any, env:'desert'|'coastal'|'highland'|'oasis'|'urban', groundColor:string, alpha:number){
  ctx.save(); ctx.globalAlpha = clamp(alpha,0,1);
  // أرضية أساسية
  ctx.fillStyle = groundColor; ctx.fillRect(0,0, fp.fullW, fp.fullH);
  // زخرفة بسيطة حسب البيئة
  if(env==='desert'){ ctx.fillStyle='rgba(245,180,100,0.18)'; for(let i=0;i<10;i++){ const y=fp.fullH*(0.1+0.08*i); ctx.fillRect(0,y, fp.fullW, 3); } }
  if(env==='coastal'){ ctx.fillStyle='rgba(96,165,250,0.18)'; ctx.fillRect(0, fp.fullH*0.8, fp.fullW, fp.fullH*0.2); }
  if(env==='highland'){ ctx.fillStyle='rgba(120,155,205,0.12)'; for(let i=0;i<6;i++){ const y=fp.fullH*(0.15+0.1*i); ctx.fillRect(0,y, fp.fullW, 2); } }
  if(env==='oasis'){ ctx.fillStyle='rgba(34,197,94,0.12)'; for(let i=0;i<20;i++){ const x=Math.random()*fp.fullW, y=Math.random()*fp.fullH; ctx.fillRect(x,y, 2,2); } }
  if(env==='urban'){ ctx.fillStyle='rgba(148,163,184,0.18)'; for(let i=0;i<8;i++){ ctx.fillRect(i%2? fp.fullW*0.1:fp.fullW*0.6, 10+i*30, 120, 6); } }
  ctx.restore();
}

// شبكة طرق بسيطة
function roadGrid(ctx:CanvasRenderingContext2D, w:number, h:number, pitch:number){
  ctx.save(); ctx.fillStyle='#cbd5e1'; for(let x=pitch; x<w; x+=pitch){ ctx.fillRect(x-3, 0, 6, h); } for(let y=pitch; y<h; y+=pitch){ ctx.fillRect(0, y-3, w, 6); } ctx.restore();
}

// اختيار عنصر بالنقر
function pickAsset(px:number, py:number, {fp, zoom, pan, assets}:{fp:any,zoom:number,pan:any,assets:any[]}){
  const W=1280,H=720,margin=40,vw=W-margin*2,vh=H-margin*2; let x=px*W-margin-pan.x, y=py*H-margin-pan.y; x/=zoom; y/=zoom; const s=fitRect(fp.fullW,fp.fullH,vw,vh); x-=(vw-fp.fullW*s.k)/2; y-=(vh-fp.fullH*s.k)/2; x/=s.k; y/=s.k;
  for(const a of [...assets].reverse()){ const ax=(fp.fullW-fp.buildW)/2 + a.x - a.w/2; const ay=(fp.fullH-fp.buildH)/2 + a.z - a.h/2; if(x>=ax&&x<=ax+a.w&&y>=ay&&y<=ay+a.h) return a; } return null;
}
function screenToWorld(px:number,py:number,{fp,zoom,pan}:{fp:any,zoom:number,pan:any}){ const W=1280,H=720,margin=40,vw=W-margin*2,vh=H-margin*2; let x=px*W-margin-pan.x, y=py*H-margin-pan.y; x/=zoom; y/=zoom; const s=fitRect(fp.fullW,fp.fullH,vw,vh); x-=(vw-fp.fullW*s.k)/2; y-=(vh-fp.fullH*s.k)/2; x/=s.k; y/=s.k; return {x: clamp(x,0,fp.fullW), z: clamp(y,0,fp.fullH)}; }

// تظليل بسيط حسب الخشونة/المعدنية
function shadeColor(hex:string, amt:number){ try{ const c=parseInt(hex.slice(1),16); let r=(c>>16)&255,g=(c>>8)&255,b=c&255; r=Math.round(clamp(r*(1+amt),0,255)); g=Math.round(clamp(g*(1+amt),0,255)); b=Math.round(clamp(b*(1+amt),0,255)); return `rgb(${r},${g},${b})`; }catch{ return hex; } }
function metalStroke(m:number){ const k=clamp(m,0,1); const g=Math.round(90 + 100*k); return `rgb(${g},${g},${g})`; }

// --------------------------------- UI -------------------------------------
function Card({title, children}:{title:string,children:any}){ return (<div className="rounded-2xl border bg-white/80 backdrop-blur-xl overflow-hidden"><div className="px-3 pt-3 pb-2 font-semibold text-slate-800 border-b">{title}</div><div className="px-3 pb-3">{children}</div></div>); }
function Btn({children,onClick,small=false,danger=false,disabled=false}:{children:any,onClick?:any,small?:boolean,danger?:boolean,disabled?:boolean}){ const cls=`inline-flex items-center justify-center ${small?'px-2 py-1 text-xs':'px-3 py-2 text-sm'} rounded-lg border ${danger?'border-rose-300 text-rose-700':'border-slate-300 text-slate-700'} bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed`; return <button onClick={onClick} disabled={disabled} className={cls}>{children}</button>; }
function Range({value,min,max,step,onChange}:{value:number,min:number,max:number,step:number,onChange:(v:number)=>void}){ return <input type="range" className="w-40 align-middle" value={value} min={min} max={max} step={step} onChange={(e)=> onChange(parseFloat((e.target as HTMLInputElement).value))}/> }
function Select({value,onChange,options}:{value:any,onChange:any,options:{v:any,t:string}[]}){ return (<select value={value} onChange={onChange} className="w-full border rounded-lg px-2 py-1 bg-white">{options.map(o=> <option key={o.v} value={o.v}>{o.t}</option>)}</select>); }
const baseCSS = `.s-input{ flex:1; min-width:0; border:1px solid #cbd5e1; border-radius:10px; padding:6px 8px; }`;

// --------------------------- Error Boundary --------------------------------
class SafeBoundary extends React.Component<any, any>{ constructor(p:any){ super(p); this.state={err:null}; } static getDerivedStateFromError(err:any){ return {err}; } componentDidCatch(){} render(){ if(this.state.err){ return (<div dir="rtl" className="min-h-screen grid place-items-center bg-slate-50 text-slate-800"><div className="bg-white border rounded-2xl p-6 max-w-xl"><div className="font-bold mb-2">تم تفعيل الوضع الآمن</div><div className="text-sm">حدث خطأ غير متوقع؛ تم عزله. يمكنك المتابعة أو إعادة التحميل.</div></div></div>);} return this.props.children; } }
