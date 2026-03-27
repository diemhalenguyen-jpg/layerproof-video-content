import { useState, useRef } from "react";
import layerContentData from "./content.json";
import slideContentData from "./slidefact-content.json";

const channelData = {
  layer: layerContentData,
  slide: slideContentData
};

const pColors = { "🧠":{bg:"#F5F3FF",t:"#5B21B6",l:"#EDE9FE"}, "📣":{bg:"#EFF6FF",t:"#1E40AF",l:"#DBEAFE"}, "🤖":{bg:"#FFF7ED",t:"#9A3412",l:"#FFEDD5"}, "⚙️":{bg:"#F0FDF4",t:"#166534",l:"#DCFCE7"}, "🔮":{bg:"#FDF4FF",t:"#7E22CE",l:"#FAE8FF"}, "🕵️":{bg:"#FFF1F2",t:"#9F1239",l:"#FFE4E6"}, "🔬":{bg:"#F0FDFA",t:"#115E59",l:"#CCFBF1"} };
const sMeta = { hook:{label:"Hook",time:"0-5s",color:"#dc2626"}, story:{label:"Story",time:"5-25s",color:"#d97706"}, transition:{label:"Transition",time:"25-30s",color:"#7c3aed"}, insight:{label:"Insight",time:"30-45s",color:"#2563eb"}, lesson:{label:"Lesson",time:"45-55s",color:"#059669"} };
const sKeys = ["hook","story","transition","insight","lesson"];
const flowColors = ["#dc2626","#d97706","#7c3aed","#2563eb","#059669","#6b7280"];
const statusOrder = ["idea","research","draft","review","final","published"];
const statusColors = { idea:"#a855f7", research:"#f59e0b", draft:"#3b82f6", review:"#f97316", final:"#10b981", published:"#6b7280" };

// ── COMPONENTS ────────────────────────────────────────
function EditField({ value, onChange, label, time, color, onRegen, loading, history, onUndo, onRedo }) {
  const [showPrompt, setShowPrompt] = useState(false);
  const [prompt, setPrompt] = useState("");
  const canUndo = history && history.idx > 0;
  const canRedo = history && history.idx < history.stack.length - 1;
  return (
    <div style={{ marginBottom: 20, paddingLeft: 16, borderLeft: `2px solid ${color}` }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6, flexWrap:"wrap", gap:4 }}>
        <div style={{ display:"flex", gap:10, alignItems:"baseline" }}>
          <span style={{ fontSize:11, fontFamily:"sans-serif", fontWeight:600, color, textTransform:"uppercase", letterSpacing:"0.05em" }}>{label}</span>
          <span style={{ fontSize:11, fontFamily:"sans-serif", color:"#ccc" }}>{time}</span>
        </div>
        <div style={{ display:"flex", gap:4, alignItems:"center" }}>
          <button onClick={onUndo} disabled={!canUndo} title="Undo" style={{ fontSize:13, fontFamily:"sans-serif", padding:"2px 8px", border:"1px solid #eee", borderRadius:3, background:"#fff", color:canUndo?"#666":"#ddd", cursor:canUndo?"pointer":"default" }}>&#8592;</button>
          <button onClick={onRedo} disabled={!canRedo} title="Redo" style={{ fontSize:13, fontFamily:"sans-serif", padding:"2px 8px", border:"1px solid #eee", borderRadius:3, background:"#fff", color:canRedo?"#666":"#ddd", cursor:canRedo?"pointer":"default" }}>&#8594;</button>
          <button onClick={() => setShowPrompt(p => !p)} style={{ fontSize:11, fontFamily:"sans-serif", padding:"3px 10px", border:"1px solid #ddd", borderRadius:4, background:showPrompt?"#f5f5f5":"#fff", color:"#666", cursor:"pointer" }}>
            {loading ? "Rewriting..." : "AI rewrite"}
          </button>
        </div>
      </div>
      {showPrompt && (
        <div style={{ marginBottom:8, display:"flex", gap:6 }}>
          <input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Optional: tell AI what to change (e.g. 'make it shorter', 'add more data')" style={{ flex:1, fontSize:12, fontFamily:"sans-serif", padding:"6px 10px", border:"1px solid #ddd", borderRadius:4, background:"#fafafa" }} />
          <button onClick={() => { onRegen(prompt); setPrompt(""); setShowPrompt(false); }} disabled={loading} style={{ fontSize:11, fontFamily:"sans-serif", padding:"6px 12px", border:"1px solid #2563eb", borderRadius:4, background:"#2563eb", color:"#fff", cursor:loading?"wait":"pointer" }}>Go</button>
        </div>
      )}
      <textarea value={value} onChange={e => onChange(e.target.value)} style={{ width:"100%", border:"1px solid #eee", borderRadius:4, padding:"10px 12px", fontSize:14, fontFamily:"Georgia,serif", lineHeight:1.7, color:"#333", resize:"vertical", minHeight:60, background:"#fafafa", boxSizing:"border-box" }} />
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span style={{ fontSize:10, fontFamily:"sans-serif", fontWeight:600, padding:"2px 7px", borderRadius:3, background:statusColors[status]+"20", color:statusColors[status], textTransform:"uppercase", letterSpacing:"0.04em" }}>{status}</span>
  );
}

function TagList({ tags }) {
  if (!tags || tags.length === 0) return null;
  return (
    <div style={{ display:"flex", gap:4, flexWrap:"wrap", marginTop:4 }}>
      {tags.map(t => (
        <span key={t} style={{ fontSize:10, fontFamily:"sans-serif", padding:"1px 6px", borderRadius:8, background:"#f3f4f6", color:"#6b7280" }}>{t}</span>
      ))}
    </div>
  );
}

// ── APP ───────────────────────────────────────────────
function ChannelApp({ config, onHome }) {
  const cData = channelData[config.id];
  const guide = cData.guide;
  const references = cData.references;
  const [eps, setEps] = useState(cData.episodes);
  const [sparks, setSparks] = useState(cData.sparks);
  const [view, setView] = useState("calendar");
  const [selIdx, setSelIdx] = useState(null);
  const [filter, setFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(null);
  const [hist, setHist] = useState({});
  const [newSpark, setNewSpark] = useState("");
  const [newSparkTags, setNewSparkTags] = useState("");

  const getHist = (idx, field) => hist[`${idx}-${field}`] || { stack: [eps[idx][field] || ""], idx: 0 };

  const updateField = (idx, field, val) => {
    const key = `${idx}-${field}`;
    const h = getHist(idx, field);
    const newStack = [...h.stack.slice(0, h.idx + 1), val];
    setHist(prev => ({ ...prev, [key]: { stack: newStack, idx: newStack.length - 1 } }));
    const next = [...eps]; next[idx] = { ...next[idx], [field]: val }; setEps(next);
  };

  const undo = (idx, field) => {
    const key = `${idx}-${field}`;
    const h = getHist(idx, field);
    if (h.idx <= 0) return;
    const newIdx = h.idx - 1;
    setHist(prev => ({ ...prev, [key]: { ...h, idx: newIdx } }));
    const next = [...eps]; next[idx] = { ...next[idx], [field]: h.stack[newIdx] }; setEps(next);
  };

  const redo = (idx, field) => {
    const key = `${idx}-${field}`;
    const h = getHist(idx, field);
    if (h.idx >= h.stack.length - 1) return;
    const newIdx = h.idx + 1;
    setHist(prev => ({ ...prev, [key]: { ...h, idx: newIdx } }));
    const next = [...eps]; next[idx] = { ...next[idx], [field]: h.stack[newIdx] }; setEps(next);
  };

  const regen = async (idx, field, userPrompt) => {
    const ep = eps[idx];
    setLoading(`${idx}-${field}`);
    try {
      const sys = config.id === "slide"
        ? `You rewrite one section of a 60-second "Slide Fact" video script. Format: Hook (starts with "Do you know...") > Story > Transition > Insight > Lesson. Topics: mysteries, conspiracy theories, science knowledge. All claims factually accurate. Distinguish established science from speculation. Inspire wonder, not fear. Short sentences, 8-12 words avg, max 18. Present tense.`
        : `You rewrite one section of a 60-second marketing video script for "${config.name}." Brand-story format: Hook > Story > Transition > Insight > Lesson. Concept demonstrated through a real brand BEFORE being named. All claims factually accurate. Frame as understanding people, never manipulation. Short sentences, 8-12 words avg, max 18. Present tense.`;
      const extra = userPrompt ? `\n\nUser instruction: ${userPrompt}` : "";
      const topicLabel = config.id === "slide" ? `about "${ep.concept}"` : `"${ep.concept}" using ${ep.brand}`;
      const msg = `Episode ${ep.ep}: ${topicLabel}.\nCurrent ${field}: "${ep[field]}"\nFull context -- hook: "${ep.hook}" | story: "${ep.story}" | transition: "${ep.transition}" | insight: "${ep.insight}" | lesson: "${ep.lesson}"${extra}\n\nRewrite ONLY the ${field}. Return ONLY the rewritten text.`;
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sys, messages: [{ role: "user", content: msg }] })
      });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text;
      if (text) updateField(idx, field, text.trim());
    } catch (e) { console.error(e); }
    setLoading(null);
  };

  const addSpark = () => {
    if (!newSpark.trim()) return;
    const tags = newSparkTags.trim() ? newSparkTags.split(",").map(t => t.trim()).filter(Boolean) : [];
    setSparks(prev => [...prev, { spark: newSpark.trim(), tags, added: new Date().toISOString().slice(0, 10) }]);
    setNewSpark("");
    setNewSparkTags("");
  };

  const promoteSpark = (sparkIdx) => {
    const s = sparks[sparkIdx];
    const nextEp = eps.length > 0 ? Math.max(...eps.map(e => e.ep)) + 1 : 1;
    const newEp = {
      ep: nextEp, status: "idea", pillar: null, pillarName: null, angle: null,
      concept: null, brand: null, tags: s.tags || [], notes: s.spark,
      hook: "", story: "", transition: "", insight: "", lesson: "", refs: [],
      added: s.added
    };
    setEps(prev => [...prev, newEp]);
    setSparks(prev => prev.filter((_, i) => i !== sparkIdx));
  };

  const removeSpark = (sparkIdx) => {
    setSparks(prev => prev.filter((_, i) => i !== sparkIdx));
  };

  const addBlankEpisode = () => {
    const nextEp = eps.length > 0 ? Math.max(...eps.map(e => e.ep)) + 1 : 1;
    const newEp = {
      ep: nextEp, status: "idea", pillar: null, pillarName: null, angle: null,
      concept: null, brand: null, tags: [], notes: "",
      hook: "", story: "", transition: "", insight: "", lesson: "", refs: [],
      added: new Date().toISOString().slice(0, 10)
    };
    setEps(prev => [...prev, newEp]);
    setSelIdx(eps.length);
    setView("calendar");
  };

  const filtered = eps.filter(e => {
    if (filter !== "all" && e.pillar !== filter) return false;
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    return true;
  });
  const selEp = selIdx !== null ? eps[selIdx] : null;
  const tabs = [{ id:"sparks", l:"Sparks" },{ id:"calendar", l:"Calendar" },{ id:"guide", l:"Script guide" },{ id:"hooks", l:"Hook formulas" },{ id:"ethics", l:"Ethics" },{ id:"refs", l:"References" }];

  // Count episodes by status
  const statusCounts = {};
  statusOrder.forEach(s => statusCounts[s] = eps.filter(e => e.status === s).length);

  return (
    <div style={{ fontFamily:'"Georgia","Times New Roman",serif', color:"#1a1a1a", maxWidth:680, margin:"0 auto", padding:"40px 24px" }}>
      {/* Header */}
      <div style={{ marginBottom:32, borderBottom:"1px solid #e5e5e5", paddingBottom:20 }}>
        <button onClick={onHome} style={{ border:"none", background:"none", cursor:"pointer", fontSize:12, fontFamily:"sans-serif", color:"#999", padding:0, marginBottom:16 }}>&#8592; Back to Home</button>
        <h1 style={{ fontSize:26, fontWeight:400, letterSpacing:"-0.02em", margin:0 }}>{config.name}</h1>
        <p style={{ fontSize:13, color:"#888", margin:"6px 0 0", fontFamily:"sans-serif" }}>Content Calendar + Script Guide | Fact-checked | Editable + AI Rewrite + Undo/Redo</p>
        {/* Pipeline summary */}
        <div style={{ display:"flex", gap:12, marginTop:12, flexWrap:"wrap" }}>
          {statusOrder.map(s => statusCounts[s] > 0 && (
            <span key={s} style={{ fontSize:11, fontFamily:"sans-serif", color:statusColors[s] }}>
              {statusCounts[s]} {s}
            </span>
          ))}
          <span style={{ fontSize:11, fontFamily:"sans-serif", color:"#ccc" }}>|</span>
          <span style={{ fontSize:11, fontFamily:"sans-serif", color:"#a855f7" }}>{sparks.length} sparks</span>
        </div>
      </div>
      {/* Tabs */}
      <div style={{ display:"flex", gap:0, marginBottom:28, borderBottom:"1px solid #e5e5e5", overflowX:"auto" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => { setView(t.id); setSelIdx(null); }} style={{ padding:"8px 16px", fontSize:12, fontFamily:"sans-serif", fontWeight:view===t.id?600:400, border:"none", background:"none", cursor:"pointer", color:view===t.id?"#1a1a1a":"#999", borderBottom:view===t.id?"2px solid #1a1a1a":"2px solid transparent", marginBottom:-1, whiteSpace:"nowrap" }}>{t.l}</button>
        ))}
      </div>

      {/* ── SPARKS ── */}
      {view==="sparks" && (<div>
        <h2 style={{ fontSize:20, fontWeight:400, marginBottom:6 }}>Sparks</h2>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:20 }}>Raw ideas. No pressure. Just capture the thought.</p>
        {/* Add spark */}
        <div style={{ marginBottom:24, padding:"16px 18px", background:"#fafafa", borderRadius:6, border:"1px solid #eee" }}>
          <input value={newSpark} onChange={e => setNewSpark(e.target.value)} placeholder="What's the idea? (e.g. 'Costco hot dog pricing as loss leader')" onKeyDown={e => e.key === "Enter" && addSpark()} style={{ width:"100%", fontSize:14, fontFamily:"Georgia,serif", padding:"8px 0", border:"none", background:"transparent", outline:"none", boxSizing:"border-box" }} />
          <div style={{ display:"flex", gap:8, marginTop:8, alignItems:"center" }}>
            <input value={newSparkTags} onChange={e => setNewSparkTags(e.target.value)} placeholder="Tags (comma-separated, optional)" onKeyDown={e => e.key === "Enter" && addSpark()} style={{ flex:1, fontSize:12, fontFamily:"sans-serif", padding:"6px 10px", border:"1px solid #eee", borderRadius:4, background:"#fff" }} />
            <button onClick={addSpark} style={{ fontSize:12, fontFamily:"sans-serif", padding:"6px 14px", border:"1px solid #a855f7", borderRadius:4, background:"#a855f7", color:"#fff", cursor:"pointer", whiteSpace:"nowrap" }}>Add spark</button>
          </div>
        </div>
        {/* Spark list */}
        {sparks.length === 0 && <p style={{ fontSize:13, color:"#ccc", fontFamily:"sans-serif" }}>No sparks yet. Add your first idea above.</p>}
        {sparks.map((s, i) => (
          <div key={i} style={{ padding:"12px 0", borderBottom:"1px solid #f0f0f0", display:"flex", gap:12, alignItems:"flex-start" }}>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14, lineHeight:1.5 }}>{s.spark}</div>
              <div style={{ display:"flex", gap:8, alignItems:"center", marginTop:4 }}>
                <span style={{ fontSize:10, fontFamily:"sans-serif", color:"#ccc" }}>{s.added}</span>
                <TagList tags={s.tags} />
              </div>
            </div>
            <div style={{ display:"flex", gap:4, flexShrink:0 }}>
              <button onClick={() => promoteSpark(i)} title="Promote to episode" style={{ fontSize:11, fontFamily:"sans-serif", padding:"4px 10px", border:"1px solid #10b981", borderRadius:4, background:"#fff", color:"#10b981", cursor:"pointer" }}>Promote</button>
              <button onClick={() => removeSpark(i)} title="Remove" style={{ fontSize:11, fontFamily:"sans-serif", padding:"4px 8px", border:"1px solid #eee", borderRadius:4, background:"#fff", color:"#ccc", cursor:"pointer" }}>&times;</button>
            </div>
          </div>
        ))}
      </div>)}

      {/* ── CALENDAR LIST ── */}
      {view==="calendar" && selIdx===null && (<div>
        <div style={{ display:"flex", gap:6, marginBottom:12, flexWrap:"wrap" }}>
          {(config.id === "slide" ? [{k:"all",l:"All"},{k:"🔮",l:"🔮 Mystery"},{k:"🕵️",l:"🕵️ Conspiracy"},{k:"🔬",l:"🔬 Science"}] : [{k:"all",l:"All"},{k:"🧠",l:"🧠 Psych"},{k:"📣",l:"📣 Strategy"},{k:"🤖",l:"🤖 AI"},{k:"⚙️",l:"⚙️ Auto"}]).map(f => (
            <button key={f.k} onClick={() => setFilter(f.k)} style={{ padding:"5px 12px", fontSize:12, fontFamily:"sans-serif", border:filter===f.k?"1px solid #1a1a1a":"1px solid #ddd", borderRadius:16, background:filter===f.k?"#1a1a1a":"#fff", color:filter===f.k?"#fff":"#666", cursor:"pointer" }}>{f.l}</button>
          ))}
        </div>
        {/* Status filter */}
        <div style={{ display:"flex", gap:6, marginBottom:20, flexWrap:"wrap" }}>
          <button onClick={() => setStatusFilter("all")} style={{ padding:"4px 10px", fontSize:11, fontFamily:"sans-serif", border:statusFilter==="all"?"1px solid #1a1a1a":"1px solid #eee", borderRadius:12, background:statusFilter==="all"?"#1a1a1a":"#fff", color:statusFilter==="all"?"#fff":"#999", cursor:"pointer" }}>All stages</button>
          {statusOrder.map(s => statusCounts[s] > 0 && (
            <button key={s} onClick={() => setStatusFilter(s)} style={{ padding:"4px 10px", fontSize:11, fontFamily:"sans-serif", border:statusFilter===s?`1px solid ${statusColors[s]}`:"1px solid #eee", borderRadius:12, background:statusFilter===s?statusColors[s]+"18":"#fff", color:statusFilter===s?statusColors[s]:"#999", cursor:"pointer" }}>{s} ({statusCounts[s]})</button>
          ))}
        </div>
        {/* Add new episode button */}
        <button onClick={addBlankEpisode} style={{ marginBottom:20, padding:"8px 16px", fontSize:12, fontFamily:"sans-serif", border:"1px dashed #ccc", borderRadius:6, background:"#fff", color:"#999", cursor:"pointer", width:"100%" }}>+ New episode</button>
        {filtered.map(ep => { const ri = eps.findIndex(e=>e.ep===ep.ep); const c = ep.pillar ? pColors[ep.pillar] : {bg:"#f9fafb",t:"#6b7280",l:"#f3f4f6"}; return (
          <div key={ep.ep} onClick={() => setSelIdx(ri)} style={{ display:"grid", gridTemplateColumns:"36px 1fr", gap:14, padding:"14px 0", borderBottom:"1px solid #f0f0f0", cursor:"pointer" }} onMouseEnter={e=>e.currentTarget.style.background="#fafafa"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
            <span style={{ fontSize:11, fontFamily:"sans-serif", color:"#bbb", fontWeight:600, paddingTop:2 }}>{String(ep.ep).padStart(2,"0")}</span>
            <div>
              <div style={{ display:"flex", gap:6, alignItems:"center", marginBottom:5, flexWrap:"wrap" }}>
                <StatusBadge status={ep.status} />
                {ep.concept && <span style={{ fontSize:10, fontFamily:"sans-serif", fontWeight:600, padding:"2px 7px", borderRadius:3, background:c.l, color:c.t }}>{ep.concept.toUpperCase()}</span>}
                {ep.angle && <span style={{ fontSize:11, color:"#aaa", fontFamily:"sans-serif" }}>{ep.angle}</span>}
              </div>
              <div style={{ fontSize:14, lineHeight:1.4 }}>{ep.hook || ep.notes || <span style={{ color:"#ccc", fontStyle:"italic" }}>No content yet</span>}</div>
              <div style={{ display:"flex", gap:8, alignItems:"center", marginTop:3 }}>
                {ep.brand && <span style={{ fontSize:11, color:"#aaa", fontFamily:"sans-serif" }}>{ep.brand}</span>}
                <TagList tags={ep.tags} />
              </div>
            </div>
          </div>
        );})}
      </div>)}

      {/* ── EPISODE DETAIL ── */}
      {view==="calendar" && selEp && (<div>
        <button onClick={() => setSelIdx(null)} style={{ border:"none", background:"none", cursor:"pointer", fontSize:12, fontFamily:"sans-serif", color:"#999", padding:0, marginBottom:20 }}>&#8592; Back</button>
        <div style={{ marginBottom:24 }}>
          <div style={{ display:"flex", gap:6, alignItems:"center", marginBottom:8, flexWrap:"wrap" }}>
            <span style={{ fontSize:12, fontFamily:"sans-serif", color:"#aaa" }}>EP {String(selEp.ep).padStart(2,"0")}</span>
            <StatusBadge status={selEp.status} />
            {selEp.pillar && <span style={{ fontSize:10, fontFamily:"sans-serif", fontWeight:600, padding:"2px 7px", borderRadius:3, background:pColors[selEp.pillar].l, color:pColors[selEp.pillar].t }}>{selEp.pillarName}</span>}
            {selEp.angle && <span style={{ fontSize:11, color:"#aaa", fontFamily:"sans-serif" }}>{selEp.angle}</span>}
          </div>
          {/* Editable meta fields */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:12 }}>
            <div>
              <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>{config.id === "slide" ? "Topic" : "Brand"}</label>
              <input value={selEp.brand || ""} onChange={e => updateField(selIdx, "brand", e.target.value)} placeholder={config.id === "slide" ? "e.g. Quantum physics" : "e.g. Nike - Just Do It"} style={{ width:"100%", fontSize:13, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa", boxSizing:"border-box" }} />
            </div>
            <div>
              <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Concept</label>
              <input value={selEp.concept || ""} onChange={e => updateField(selIdx, "concept", e.target.value)} placeholder="e.g. Customer insight" style={{ width:"100%", fontSize:13, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa", boxSizing:"border-box" }} />
            </div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:12 }}>
            <div>
              <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Pillar</label>
              <select value={selEp.pillar || ""} onChange={e => { const p = e.target.value; const names = config.id === "slide" ? {"🔮":"Mystery","🕵️":"Conspiracy Theory","🔬":"Science Knowledge"} : {"🧠":"Consumer Psychology","📣":"Marketing Strategy","🤖":"AI in Marketing","⚙️":"Workflow Automation"}; const next = [...eps]; next[selIdx] = { ...next[selIdx], pillar: p || null, pillarName: names[p] || null }; setEps(next); }} style={{ width:"100%", fontSize:12, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa" }}>
                <option value="">-- pick --</option>
                {config.id === "slide" ? (<>
                  <option value="🔮">🔮 Mystery</option>
                  <option value="🕵️">🕵️ Conspiracy Theory</option>
                  <option value="🔬">🔬 Science Knowledge</option>
                </>) : (<>
                  <option value="🧠">🧠 Consumer Psychology</option>
                  <option value="📣">📣 Marketing Strategy</option>
                  <option value="🤖">🤖 AI in Marketing</option>
                  <option value="⚙️">⚙️ Workflow Automation</option>
                </>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Angle</label>
              <input value={selEp.angle || ""} onChange={e => updateField(selIdx, "angle", e.target.value)} placeholder="e.g. Myth Busting" style={{ width:"100%", fontSize:13, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa", boxSizing:"border-box" }} />
            </div>
            <div>
              <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Status</label>
              <select value={selEp.status} onChange={e => updateField(selIdx, "status", e.target.value)} style={{ width:"100%", fontSize:12, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa" }}>
                {statusOrder.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginBottom:12 }}>
            <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Tags</label>
            <input value={(selEp.tags || []).join(", ")} onChange={e => updateField(selIdx, "tags", e.target.value.split(",").map(t => t.trim()).filter(Boolean))} placeholder="comma-separated tags" style={{ width:"100%", fontSize:12, fontFamily:"sans-serif", padding:"6px 8px", border:"1px solid #eee", borderRadius:4, background:"#fafafa", boxSizing:"border-box" }} />
          </div>
          {/* Notes */}
          <div style={{ marginBottom:20 }}>
            <label style={{ fontSize:10, fontFamily:"sans-serif", color:"#aaa", textTransform:"uppercase", letterSpacing:"0.04em" }}>Notes</label>
            <textarea value={selEp.notes || ""} onChange={e => updateField(selIdx, "notes", e.target.value)} placeholder="Research links, rough thoughts, angle ideas..." style={{ width:"100%", fontSize:13, fontFamily:"sans-serif", padding:"8px 10px", border:"1px solid #eee", borderRadius:4, background:"#fffbeb", resize:"vertical", minHeight:50, boxSizing:"border-box", lineHeight:1.6 }} />
          </div>
        </div>
        {/* Script sections */}
        {sKeys.map(s => { const m=sMeta[s]; return (
          <EditField key={s} value={selEp[s] || ""} onChange={v => updateField(selIdx, s, v)}
            label={m.label} time={m.time} color={m.color}
            onRegen={(p) => regen(selIdx, s, p)} loading={loading===`${selIdx}-${s}`}
            history={getHist(selIdx, s)} onUndo={() => undo(selIdx, s)} onRedo={() => redo(selIdx, s)} />
        );})}
        {/* Sources */}
        <div style={{ marginTop:16, padding:"14px 16px", background:"#f9f9f9", borderRadius:6 }}>
          <div style={{ fontSize:11, fontFamily:"sans-serif", fontWeight:600, color:"#999", marginBottom:8, textTransform:"uppercase", letterSpacing:"0.05em" }}>Sources</div>
          {(selEp.refs || []).length === 0 && <div style={{ fontSize:12, fontFamily:"sans-serif", color:"#ccc" }}>No references yet.</div>}
          {(selEp.refs || []).map(rid => { const r=references[rid]; return r ? (
            <div key={rid} style={{ fontSize:12, fontFamily:"sans-serif", marginBottom:6, lineHeight:1.5 }}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ color:"#2563eb", textDecoration:"none" }}>{r.label}</a>
              {r.note && <span style={{ color:"#999" }}> -- {r.note}</span>}
            </div>
          ) : null; })}
        </div>
      </div>)}

      {/* ── SCRIPT GUIDE ── */}
      {view==="guide" && (<div>
        <h2 style={{ fontSize:20, fontWeight:400, marginBottom:8 }}>Every episode follows this flow</h2>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:28 }}>Pick a real brand. Tell their story. Reveal the concept after demonstrating it. No exceptions.</p>
        {guide.flow.map((step,i) => (
          <div key={i} style={{ display:"grid", gridTemplateColumns:"80px 1fr", gap:16, padding:"14px 0", borderBottom:"1px solid #f0f0f0" }}>
            <div><div style={{ fontSize:12, fontFamily:"sans-serif", fontWeight:600, color:flowColors[i] }}>{step.label}</div><div style={{ fontSize:11, fontFamily:"sans-serif", color:"#ccc" }}>{step.time}</div></div>
            <div><div style={{ fontSize:14, lineHeight:1.5, marginBottom:4 }}>{step.purpose}</div><div style={{ fontSize:12, color:"#aaa", fontFamily:"sans-serif", fontStyle:"italic" }}>Viewer: {step.viewer}</div></div>
          </div>
        ))}
        <h3 style={{ fontSize:16, fontWeight:400, marginTop:32, marginBottom:14, paddingTop:16, borderTop:"1px solid #e5e5e5" }}>Transition sentences</h3>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:16 }}>One per script at the 25-30s mark. Honestly signals "here's the deeper layer."</p>
        {guide.transitions.map((t,i) => (
          <div key={i} style={{ display:"grid", gridTemplateColumns:"110px 1fr", gap:16, padding:"10px 0", borderBottom:"1px solid #f5f5f5" }}>
            <div style={{ fontSize:12, fontFamily:"sans-serif", fontWeight:600, color:"#7c3aed" }}>{t.type}</div>
            <div><div style={{ fontSize:14, fontStyle:"italic", marginBottom:2 }}>"{t.example}"</div><div style={{ fontSize:12, color:"#aaa", fontFamily:"sans-serif" }}>{t.when}</div></div>
          </div>
        ))}
        <h3 style={{ fontSize:16, fontWeight:400, marginTop:32, marginBottom:14, paddingTop:16, borderTop:"1px solid #e5e5e5" }}>Sentence ratio</h3>
        <div style={{ display:"flex", gap:0, marginBottom:8, borderRadius:4, overflow:"hidden", height:8 }}>
          <div style={{ width:"40%", background:"#d97706" }} /><div style={{ width:"15%", background:"#7c3aed" }} /><div style={{ width:"30%", background:"#2563eb" }} /><div style={{ width:"15%", background:"#059669" }} />
        </div>
        <div style={{ display:"flex", gap:14, fontSize:11, fontFamily:"sans-serif", color:"#888", flexWrap:"wrap" }}>
          {[["#d97706","Story 40%"],["#7c3aed","Transition 15%"],["#2563eb","Knowledge 30%"],["#059669","Bridge 15%"]].map(([c,l]) => (
            <span key={l}><span style={{ display:"inline-block", width:8, height:8, background:c, borderRadius:1, marginRight:4 }}/>{l}</span>
          ))}
        </div>
        <h3 style={{ fontSize:16, fontWeight:400, marginTop:32, marginBottom:14, paddingTop:16, borderTop:"1px solid #e5e5e5" }}>Script rules</h3>
        <div style={{ fontSize:13, fontFamily:"sans-serif", color:"#555", lineHeight:2 }}>
          {guide.rules.map((r,i) => <div key={i} style={{ display:"flex", gap:8 }}><span style={{ color:"#ccc", flexShrink:0 }}>--</span><span>{r}</span></div>)}
        </div>
      </div>)}

      {/* ── HOOK FORMULAS ── */}
      {view==="hooks" && (<div>
        <h2 style={{ fontSize:20, fontWeight:400, marginBottom:8 }}>5 hook formulas</h2>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:28 }}>Declarative statements. No questions. Named entities in first 3 words. Genuine surprise, not manufactured curiosity.</p>
        {guide.hookFormulas.map((f,i) => (
          <div key={i} style={{ marginBottom:28, paddingBottom:20, borderBottom:i<4?"1px solid #f0f0f0":"none" }}>
            <div style={{ display:"flex", gap:8, alignItems:"baseline", marginBottom:8 }}><span style={{ fontSize:18, fontFamily:"sans-serif", fontWeight:300, color:"#ccc" }}>{f.id}</span><span style={{ fontSize:15, fontWeight:400 }}>{f.name}</span></div>
            <div style={{ fontSize:14, fontStyle:"italic", color:"#555", marginBottom:10, padding:"10px 16px", background:"#fafafa", borderRadius:4, borderLeft:"2px solid #ddd" }}>{f.template}</div>
            <div style={{ fontSize:12, color:"#999", fontFamily:"sans-serif", marginBottom:10 }}>Why it works: {f.why}</div>
            {f.examples.map((ex,j) => <div key={j} style={{ fontSize:13, fontFamily:"sans-serif", color:"#666" }}>&#8594; {ex}</div>)}
          </div>
        ))}
        <div style={{ marginTop:16, paddingTop:20, borderTop:"1px solid #e5e5e5" }}>
          <h3 style={{ fontSize:16, fontWeight:400, marginBottom:14, color:"#b91c1c" }}>Hooks should never</h3>
          <div style={{ fontSize:13, fontFamily:"sans-serif", color:"#555", lineHeight:2 }}>
            <div>-- Exaggerate or misrepresent. If it's well-documented, state it plainly.</div>
            <div>-- Manufacture false curiosity. The hook must represent what the video delivers.</div>
            <div>-- Frame the viewer as a problem. Only use "you're doing X wrong" if the video genuinely helps.</div>
          </div>
        </div>
      </div>)}

      {/* ── ETHICS ── */}
      {view==="ethics" && (<div>
        <h2 style={{ fontSize:20, fontWeight:400, marginBottom:8 }}>Content ethics checklist</h2>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:28 }}>Run through these before finalizing any script. If any answer is no, rewrite that section.</p>
        {guide.ethics.map((q,i) => (
          <div key={i} style={{ padding:"14px 0", borderBottom:"1px solid #f0f0f0", display:"flex", gap:16, alignItems:"flex-start" }}>
            <div style={{ width:20, height:20, border:"1.5px solid #ddd", borderRadius:3, flexShrink:0, marginTop:1 }} />
            <div style={{ fontSize:14, lineHeight:1.5, color:"#333" }}>{q}</div>
          </div>
        ))}
        <div style={{ marginTop:28, padding:"18px 22px", background:"#fafafa", borderRadius:6, borderLeft:"3px solid #059669" }}>
          <div style={{ fontSize:14, lineHeight:1.6, color:"#333" }}><strong style={{ fontWeight:600 }}>Guiding principle:</strong> Every script should leave the viewer genuinely smarter than before they watched. The goal is to teach clearly and memorably -- not to trick people into watching or following.</div>
        </div>
      </div>)}

      {/* ── REFERENCES ── */}
      {view==="refs" && (<div>
        <h2 style={{ fontSize:18, fontWeight:400, marginBottom:6 }}>All references</h2>
        <p style={{ fontSize:13, color:"#888", fontFamily:"sans-serif", marginBottom:24 }}>Sources verified against original URLs. Notes flag what the source actually says vs. common misquotations.</p>
        {Object.entries(references).map(([id,r]) => { const used = eps.filter(e=>(e.refs||[]).includes(id)).map(e=>`EP ${String(e.ep).padStart(2,"0")}`); return (
          <div key={id} style={{ padding:"10px 0", borderBottom:"1px solid #f0f0f0" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12 }}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ fontSize:13, fontFamily:"sans-serif", color:"#2563eb", textDecoration:"none", lineHeight:1.4 }}>{r.label}</a>
              <span style={{ fontSize:10, fontFamily:"sans-serif", color:"#bbb", whiteSpace:"nowrap", flexShrink:0 }}>{used.join(", ")}</span>
            </div>
            {r.note && <div style={{ fontSize:12, fontFamily:"sans-serif", color:"#888", marginTop:4, lineHeight:1.5 }}>{r.note}</div>}
          </div>
        );})}
      </div>)}
    </div>
  );
}

const configs = {
  layer: { name: "Layer by Layer", id: "layer" },
  slide: { name: "Slide Fact", id: "slide" }
};

function Home({ onSelect }) {
  return (
    <div style={{ fontFamily:'"Georgia","Times New Roman",serif', color:"#1a1a1a", maxWidth:680, margin:"0 auto", padding:"80px 24px", textAlign:"center" }}>
      <h1 style={{ fontSize:32, fontWeight:400, marginBottom:16, letterSpacing:"-0.02em" }}>Content Hub</h1>
      <p style={{ fontSize:15, color:"#666", fontFamily:"sans-serif", marginBottom:48 }}>Select a channel to manage its content.</p>
      
      <div style={{ display:"grid", gap:16, maxWidth:320, margin:"0 auto" }}>
        <button onClick={() => onSelect('layer')} style={{ padding:"20px", fontSize:16, fontFamily:"sans-serif", fontWeight:600, border:"1px solid #e5e5e5", borderRadius:12, background:"#fff", cursor:"pointer", outline:"none", transition:"all 0.2s ease" }}>
          Layer by Layer
        </button>
        <button onClick={() => onSelect('slide')} style={{ padding:"20px", fontSize:16, fontFamily:"sans-serif", fontWeight:600, border:"1px solid #e5e5e5", borderRadius:12, background:"#fff", cursor:"pointer", outline:"none", transition:"all 0.2s ease" }}>
          Slide Fact
        </button>
      </div>
    </div>
  );
}

function App() {
  const [channel, setChannel] = useState("home");
  if (channel === "home") return <Home onSelect={setChannel} />;
  return <ChannelApp key={channel} config={configs[channel]} onHome={() => setChannel("home")} />;
}

export default App;
