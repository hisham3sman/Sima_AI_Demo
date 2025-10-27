import React, { useEffect, useMemo, useRef, useState } from "react"

// ==============================
// PURE REACT (no WebGL, no libs)
// 2D SVG → pseudo 3D (2.5D) preview
// ==============================

// Utilities — read file as text
function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onerror = () => reject(fr.error)
    fr.onabort = () => reject(new Error("aborted"))
    fr.onload = () => resolve(String(fr.result))
    fr.readAsText(file)
  })
}

// Parse SVG string → XML Document
function parseSvg(svgText: string): Document {
  const parser = new DOMParser()
  const doc = parser.parseFromString(svgText, "image/svg+xml")
  return doc
}

// Ensure <svg> has viewBox (derive from width/height if missing)
function ensureViewBox(svg: SVGSVGElement) {
  if (svg.getAttribute("viewBox")) return
  const w = Number(svg.getAttribute("width") || 0) || 1000
  const h = Number(svg.getAttribute("height") || 0) || 1000
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`)
}

// Create a deep clone of <svg> with children wrapped in a <g transform=...>
function wrapSvgWithTransform(svg: SVGSVGElement, transform: string, fill?: string, stroke?: string): SVGSVGElement {
  const cloned = svg.cloneNode(true) as SVGSVGElement
  const g = cloned.ownerDocument!.createElementNS("http://www.w3.org/2000/svg", "g")
  g.setAttribute("transform", transform)
  // move all children into the group
  const children = Array.from(cloned.childNodes)
  for (const c of children) g.appendChild(c)
  cloned.appendChild(g)
  if (fill) (g as any).setAttribute("fill", fill)
  if (stroke) (g as any).setAttribute("stroke", stroke)
  return cloned
}

// Compose two layers: back (offset) + front (original) into one SVG string
function composeExtruded(svgText: string, dx = 24, dy = 24, backFill = "#b69252", frontFill = "#2f7a73"): string {
  const doc = parseSvg(svgText)
  const svg = doc.documentElement as SVGSVGElement
  ensureViewBox(svg)
  // Prepare back & front layers
  const back = wrapSvgWithTransform(svg, `translate(${dx}, ${-dy})`, backFill)
  const front = svg.cloneNode(true) as SVGSVGElement

  // Normalize fills for front if not set
  if (!front.getAttribute("fill")) front.setAttribute("fill", frontFill)

  // Build container
  const outDoc = document.implementation.createDocument("http://www.w3.org/2000/svg", "svg", null)
  const root = outDoc.documentElement as SVGSVGElement
  // inherit size/viewBox
  Array.from(front.attributes).forEach(attr => root.setAttribute(attr.name, attr.value))
  root.setAttribute("xmlns", "http://www.w3.org/2000/svg")

  // Append layers: back first, then front
  const importer = outDoc.importNode.bind(outDoc)
  root.appendChild(importer(back, true))
  root.appendChild(importer(front, true))

  const xml = new XMLSerializer().serializeToString(outDoc)
  return xml
}

// Download helper
function download(name: string, text: string) {
  const blob = new Blob([text], { type: "image/svg+xml" })
  const a = document.createElement("a")
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// ===============
// DEV TESTS
// ===============
interface TestCase { name: string; run: () => boolean }
const DEV_TESTS: TestCase[] = [
  { name: "DOMParser returns <svg>", run: () => {
      const s = `<svg width='10' height='10' xmlns='http://www.w3.org/2000/svg'><rect x='1' y='1' width='8' height='6'/></svg>`
      const doc = parseSvg(s)
      return doc.documentElement.tagName.toLowerCase() === "svg"
    }},
  { name: "ensureViewBox sets default", run: () => {
      const s = `<svg width='10' height='20' xmlns='http://www.w3.org/2000/svg'></svg>`
      const doc = parseSvg(s)
      const svg = doc.documentElement as SVGSVGElement
      ensureViewBox(svg)
      return svg.getAttribute("viewBox") === "0 0 10 20"
    }},
  { name: "composeExtruded adds two layers", run: () => {
      const s = `<svg viewBox='0 0 10 10' xmlns='http://www.w3.org/2000/svg'><path d='M1 1 H9 V7 H1 Z'/></svg>`
      const out = composeExtruded(s, 2, 2)
      // There should be two <svg> children layers after composition
      const doc = parseSvg(out)
      return doc.getElementsByTagName("g").length >= 1 && doc.getElementsByTagName("svg").length >= 1
    }},
]

export default function Instant2Dto3D_NoLib() {
  const [svgText, setSvgText] = useState<string | null>(null)
  const [dx, setDx] = useState(24)
  const [dy, setDy] = useState(24)
  const [backFill, setBackFill] = useState("#b69252")
  const [frontFill, setFrontFill] = useState("#2f7a73")
  const [tests, setTests] = useState<boolean[]>([])

  const composed = useMemo(()=> svgText ? composeExtruded(svgText, dx, dy, backFill, frontFill) : null, [svgText, dx, dy, backFill, frontFill])

  useEffect(()=>{
    setTests(DEV_TESTS.map(t=>{ try { return !!t.run() } catch { return false } }))
  },[])

  async function onUpload(files: FileList | null) {
    if (!files || !files[0]) return
    const f = files[0]
    if (!/\.svg$/i.test(f.name)) { alert("حمّل ملف SVG فقط."); return }
    const txt = await readAsText(f)
    setSvgText(txt)
  }

  return (
    <main dir="rtl" style={{minHeight:"100dvh", background:"radial-gradient(70% 60% at 100% 0%, rgba(34,101,86,.08), transparent), radial-gradient(60% 50% at 0% 100%, rgba(206,120,132,.08), transparent)"}}>
      <div style={{maxWidth:1400, margin:"0 auto", padding:"16px"}}>
        {/* Header */}
        <header style={{background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16, padding:12}}>
          <div style={{display:"flex", gap:8, alignItems:"center", flexWrap:"wrap"}}>
            <div style={{display:"flex", gap:8, alignItems:"center"}}>
              <div style={{width:36, height:36, borderRadius:12, background:"rgba(16,122,84,.9)", color:"#fff", display:"grid", placeContent:"center", boxShadow:"0 1px 2px rgba(0,0,0,.15)"}}>◼︎</div>
              <div>
                <p style={{fontSize:12, color:"rgba(1,55,40,.8)", margin:0}}>Sima AI</p>
                <h1 style={{margin:0, fontWeight:600}}>تصوّر شبه ثلاثي الأبعاد — بدون مكتبات وبدون WebGL</h1>
              </div>
            </div>

            <div style={{marginInlineStart:"auto", display:"flex", gap:8, alignItems:"center", flexWrap:"wrap"}}>
              <label style={{display:"inline-flex", alignItems:"center", gap:8, background:"rgba(255,255,255,.8)", border:"1px solid #e5e7eb", padding:"8px 10px", borderRadius:12, cursor:"pointer"}}>
                <input type="file" accept=".svg" style={{display:"none"}} onChange={(e)=>onUpload(e.target.files)} />
                <span>رفع SVG</span>
              </label>
              <button disabled={!composed} onClick={()=> composed && download("model-2_5D.svg", composed)} style={{padding:"8px 12px", borderRadius:12, border:"1px solid #e5e7eb", background:"white"}}>تنزيل SVG</button>
            </div>
          </div>
        </header>

        {/* Controls & Preview */}
        <section style={{marginTop:16, display:"grid", gridTemplateColumns:"1fr", gap:16}}>
          <div style={{display:"grid", gridTemplateColumns:"300px 1fr", gap:16}}>
            {/* Controls */}
            <aside style={{display:"flex", flexDirection:"column", gap:12}}>
              <div style={{background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16}}>
                <div style={{padding:12, borderBottom:"1px solid #eee"}}><b>الإعدادات</b><div style={{fontSize:12, color:"#6b7280"}}>طبقة خلفية مزاحة لإيهام العمق</div></div>
                <div style={{padding:12, display:"grid", gap:8}}>
                  <label style={{display:"grid", gridTemplateColumns:"1fr 80px", alignItems:"center", gap:8}}>
                    <span>الإزاحة X</span>
                    <input type="number" value={dx} onChange={(e)=>setDx(parseInt(e.target.value||"0"))} style={{padding:6, border:"1px solid #e5e7eb", borderRadius:10}} />
                  </label>
                  <label style={{display:"grid", gridTemplateColumns:"1fr 80px", alignItems:"center", gap:8}}>
                    <span>الإزاحة Y</span>
                    <input type="number" value={dy} onChange={(e)=>setDy(parseInt(e.target.value||"0"))} style={{padding:6, border:"1px solid #e5e7eb", borderRadius:10}} />
                  </label>
                  <label style={{display:"grid", gridTemplateColumns:"1fr 120px", alignItems:"center", gap:8}}>
                    <span>لون الطبقة الخلفية</span>
                    <input type="color" value={backFill} onChange={(e)=>setBackFill(e.target.value)} />
                  </label>
                  <label style={{display:"grid", gridTemplateColumns:"1fr 120px", alignItems:"center", gap:8}}>
                    <span>لون الطبقة الأمامية</span>
                    <input type="color" value={frontFill} onChange={(e)=>setFrontFill(e.target.value)} />
                  </label>
                </div>
              </div>

              <div style={{background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16}}>
                <div style={{padding:12, borderBottom:"1px solid #eee"}}><b>لوحة اختبارات Dev</b><div style={{fontSize:12, color:"#6b7280"}}>تحقق سريع</div></div>
                <div style={{padding:12, display:"grid", gap:8}}>
                  {tests.map((ok,i)=> (
                    <div key={i} style={{display:"flex", justifyContent:"space-between", alignItems:"center", border:"1px solid", borderColor: ok?"#bbf7d0":"#fecaca", background: ok?"#ecfdf5":"#fef2f2", padding:8, borderRadius:12}}>
                      <span style={{fontSize:14}}>{DEV_TESTS[i].name}</span>
                      <span style={{fontSize:12, color: ok?"#065f46":"#991b1b"}}>{ok?"✔" : "✖"}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16}}>
                <div style={{padding:12, borderBottom:"1px solid #eee"}}><b>ملاحظات</b></div>
                <div style={{padding:12, fontSize:14, color:"#374151"}}>
                  <ul style={{paddingInlineStart:18, margin:0}}>
                    <li>لا توجد أي مكتبات خارجية — مجرد React + DOMParser.</li>
                    <li>تعتمد المعاينة على طبقتين SVG: طبقة خلفية مزاحة (للإيحاء بالعمق) وطبقة أمامية أصلية.</li>
                    <li>يمكن تنزيل النتيجة كملف SVG مدمج.</li>
                    <li>لتحويلات ثلاثية الأبعاد حقيقية (GLB/IFC)، نحتاج محرك عرض (WebGL) أو خدمة خلفية.</li>
                  </ul>
                </div>
              </div>
            </aside>

            {/* Preview */}
            <div style={{background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16}}>
              <div style={{padding:12, borderBottom:"1px solid #eee"}}><b>المعاينة</b><div style={{fontSize:12, color:"#6b7280"}}>ارفع ملف SVG لرؤيته بطبقة عمق</div></div>
              <div style={{padding:12}}>
                {!composed ? (
                  <div style={{height:480, display:"grid", placeItems:"center", color:"#6b7280"}}>لا يوجد ملف بعد</div>
                ) : (
                  <div style={{height:480, overflow:"auto", border:"1px dashed #e5e7eb", borderRadius:12, background:"#fff"}}
                       dangerouslySetInnerHTML={{__html: composed}} />
                )}
              </div>
            </div>
          </div>
        </section>

        <footer style={{marginTop:16, background:"rgba(255,255,255,.6)", border:"1px solid rgba(255,255,255,.4)", backdropFilter:"blur(6px)", borderRadius:16, padding:12, fontSize:12, color:"#6b7280", display:"flex", justifyContent:"space-between"}}>
          <span>© Sima AI — 2D→2.5D (No‑libs Demo)</span>
          <span>SVG → offset layers → export SVG</span>
        </footer>
      </div>
    </main>
  )
}
