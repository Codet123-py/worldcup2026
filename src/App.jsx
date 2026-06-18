import { useState, useRef, useEffect } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// GOOGLE ADSENSE
// Replace BOTH values below with your real IDs from AdSense dashboard:
//   YOUR_PUB_ID  →  ca-pub-XXXXXXXXXXXXXXXX   (Settings → Account info)
//   YOUR_SLOT_ID →  XXXXXXXXXX                (Ads → By ad unit)
// ─────────────────────────────────────────────────────────────────────────────
const ADSENSE_PUB_ID  = "ca-pub-XXXXXXXXXXXXXXXX";   // ← replace this
const ADSENSE_SLOT_ID = "XXXXXXXXXX";                // ← replace this

// Inject the AdSense <script> into <head> once on mount
function useAdSense() {
  useEffect(() => {
    if (document.getElementById("adsense-script")) return; // already loaded
    const script = document.createElement("script");
    script.id    = "adsense-script";
    script.async = true;
    script.src   = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUB_ID}`;
    script.setAttribute("crossorigin", "anonymous");
    document.head.appendChild(script);
  }, []);
}

// Drop-in AdSense ad unit — place anywhere in the app
function AdSenseAd({ slot = ADSENSE_SLOT_ID, format = "auto", style = {} }) {
  const ref = useRef(null);
  useEffect(() => {
    try {
      if (ref.current && ref.current.offsetWidth > 0) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (e) { /* AdSense not loaded yet */ }
  }, []);

  // Show a placeholder in dev / before approval so layout is preserved
  const isProd = ADSENSE_PUB_ID !== "ca-pub-XXXXXXXXXXXXXXXX";

  if (!isProd) return (
    <div style={{
      background: "#0d1117", border: "1.5px dashed #1e2a38", borderRadius: 10,
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", padding: "14px", margin: "12px 0",
      minHeight: 80, ...style
    }}>
      <div style={{ fontSize: 10, color: "#4a5568", fontWeight: 700, letterSpacing: "1px" }}>GOOGLE ADSENSE</div>
      <div style={{ fontSize: 11, color: "#8b949e", marginTop: 4, textAlign: "center" }}>
        Ad will appear here after your site is approved
      </div>
      <a href="https://adsense.google.com" target="_blank" rel="noopener noreferrer"
        style={{ fontSize: 10, color: "#4dabf7", marginTop: 6, textDecoration: "none" }}>
        Apply at adsense.google.com →
      </a>
    </div>
  );

  return (
    <div style={{ margin: "12px 0", overflow: "hidden", ...style }}>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_PUB_ID}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────
// LIVE API CONFIG  — RapidAPI key powering both scores + news
// ─────────────────────────────────────────────────────────────────────────────
const RAPIDAPI_KEY  = "dd2fd2ad2dmshbbb5c1df990f612p136a73jsn0c3ea9dc9bb6";
const WC_LEAGUE_ID  = 1;    // FIFA World Cup in API-Football
const WC_SEASON     = 2026;

// ── Fallback news shown before live data loads ─────────────────────────────
const fallbackNews = [
  { tag:"🔴 LIVE",    text:"Mexico vs South Africa — Opening match underway at Estadio Azteca!" },
  { tag:"🏆 WC 2026", text:"First-ever 48-team World Cup — USA, Canada & Mexico hosting 104 matches." },
  { tag:"⭐ MESSI",   text:"Lionel Messi confirmed for his 6th & likely final World Cup with Argentina." },
  { tag:"👑 RONALDO", text:"Cristiano Ronaldo chasing his maiden World Cup title at his 6th tournament." },
  { tag:"🇫🇷 FRANCE", text:"Mbappé vs Haaland — France face Norway on Jun 16 at MetLife Stadium." },
  { tag:"📍 FINAL",   text:"World Cup Final: July 19 at MetLife Stadium, New Jersey. Capacity 82,500." },
];

// ── Hook: fetch live news via our own /api/news proxy ─────────────────────
function useLiveNews() {
  const [items, setItems] = useState(fallbackNews);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchNews = async () => {
    try {
      const res  = await fetch("/api/news");
      const data = await res.json();
      if (data?.ok && data.articles?.length) {
        setItems(data.articles);
        setLastUpdated(new Date());
      }
    } catch {
      // keep fallback on error
    }
  };

  useEffect(() => {
    fetchNews();
    const t = setInterval(fetchNews, 5 * 60 * 1000); // refresh every 5 min
    return () => clearInterval(t);
  }, []);

  return { items, lastUpdated };
}

// ── Hook: fetch live World Cup scores via our own /api/scores proxy ──────
function useLiveScores() {
  const [liveScores,  setLiveScores]  = useState({});
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading,     setLoading]     = useState(true);

  const fetchScores = async () => {
    try {
      const res  = await fetch("/api/scores");
      const data = await res.json();
      if (data?.ok && data.scores) {
        setLiveScores(data.scores);
        setLastUpdated(new Date());
      }
    } catch {
      // silently keep previous data
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScores();
    const t = setInterval(fetchScores, 60 * 1000); // refresh every 60 s
    return () => clearInterval(t);
  }, []);

  return { liveScores, lastUpdated, loading };
}

// ── Status label helper ───────────────────────────────────────────────────
function matchStatusLabel(status, mins) {
  if (!status) return null;
  if (status === "FT")  return { label:"FT",    color:"#00ff87" };
  if (status === "HT")  return { label:"HT",    color:"#ffd43b" };
  if (status === "NS")  return { label:"",       color:"#8b949e" };
  if (["1H","2H","ET"].includes(status))
    return { label: mins ? `${mins}'` : "LIVE", color:"#ff453a" };
  return { label: status, color:"#8b949e" };
}

// ── News Ticker (live) ────────────────────────────────────────────────────
function NewsTicker() {
  const [paused, setPaused] = useState(false);
  const { items, lastUpdated } = useLiveNews();
  const doubled = [...items, ...items];

  return (
    <div style={tickerSt.wrapper}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}>
      <div style={tickerSt.label}>
        <span style={{ ...tickerSt.dot, animation:"pulse 1s infinite" }}/>
        LIVE
      </div>
      <div style={tickerSt.viewport}>
        <div style={{ ...tickerSt.track, animationPlayState: paused ? "paused" : "running" }}>
          {doubled.map((item, i) => (
            <span key={i} style={tickerSt.item}>
              <span style={tickerSt.tag}>{item.tag}</span>
              <span style={tickerSt.text}>{item.text}</span>
              <span style={tickerSt.sep}>◆</span>
            </span>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes ticker{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.3}}
      `}</style>
    </div>
  );
}
const tickerSt = {
  wrapper:  { display:"flex", alignItems:"center", background:"linear-gradient(90deg,#0a1628,#0d1f35)", borderBottom:"1px solid #1e3a5f", height:32, overflow:"hidden", position:"sticky", top:56, zIndex:9 },
  label:    { display:"flex", alignItems:"center", gap:5, background:"#ff453a", color:"#fff", fontSize:9, fontWeight:800, letterSpacing:"1px", padding:"0 10px", height:"100%", flexShrink:0 },
  dot:      { width:6, height:6, borderRadius:"50%", background:"#fff", display:"inline-block" },
  viewport: { flex:1, overflow:"hidden", height:"100%", display:"flex", alignItems:"center" },
  track:    { display:"flex", alignItems:"center", whiteSpace:"nowrap", animation:"ticker 60s linear infinite", willChange:"transform" },
  item:     { display:"inline-flex", alignItems:"center", gap:6, padding:"0 16px" },
  tag:      { fontSize:10, fontWeight:700, color:"#00ff87", whiteSpace:"nowrap" },
  text:     { fontSize:11, color:"#c9d1d9", whiteSpace:"nowrap" },
  sep:      { color:"#1e3a5f", fontSize:8, marginLeft:16 },
};

// ─────────────────────────────────────────────────────────────────────────────
// ROTATING AD BANNER  — 12 world-famous brands, auto-advances every 4 s
// ─────────────────────────────────────────────────────────────────────────────
const sponsors = [
  { emoji:"👟", brand:"Nike",          tagline:"Just Do It.",          headline:"Gear Up for the World Cup",           sub:"Shop the official kits of every nation",        cta:"Shop Nike →",        color:"#ff6b35", grad:"linear-gradient(135deg,#1a0e08,#2a1208)", url:"https://www.nike.com"         },
  { emoji:"🔵", brand:"Adidas",        tagline:"Impossible is Nothing",headline:"Official Ball of World Cup 2026",      sub:"The FUSSBALLLIEBE ball. Get yours now",         cta:"Buy Now →",          color:"#4dabf7", grad:"linear-gradient(135deg,#080f1a,#0d1a2a)", url:"https://www.adidas.com"       },
  { emoji:"🥤", brand:"Coca-Cola",     tagline:"Taste the Feeling.",   headline:"Celebrate Every Goal",                sub:"Official drink of the FIFA World Cup 2026",     cta:"Find Out More →",    color:"#ff1a1a", grad:"linear-gradient(135deg,#1a0808,#2a0808)", url:"https://www.coca-cola.com"    },
  { emoji:"🍟", brand:"McDonald's",    tagline:"I'm Lovin' It.",       headline:"Official Restaurant of FIFA",         sub:"Fuelling fans at every stadium",               cta:"Find a Mcdonald's →",color:"#ffb800", grad:"linear-gradient(135deg,#1a1208,#2a1a00)", url:"https://www.mcdonalds.com"    },
  { emoji:"💳", brand:"Visa",          tagline:"Everywhere you want.", headline:"Pay at the World Cup with Visa",      sub:"Accepted at all 16 World Cup venues",           cta:"Get Visa →",         color:"#1a56db", grad:"linear-gradient(135deg,#08081a,#0d0d2a)", url:"https://www.visa.com"         },
  { emoji:"🚗", brand:"Hyundai",       tagline:"New Thinking. New Possibilities.", headline:"Official Car of the World Cup",sub:"Driving fans to the action since 1999",    cta:"Explore Models →",   color:"#00c9a7", grad:"linear-gradient(135deg,#081a18,#0d2a26)", url:"https://www.hyundai.com"      },
  { emoji:"🍺", brand:"Budweiser",     tagline:"King of Beers.",       headline:"Brewed for Moments Like These",       sub:"Official beer of the FIFA World Cup",          cta:"Find Bud →",         color:"#ff453a", grad:"linear-gradient(135deg,#1a0808,#240808)", url:"https://www.budweiser.com"    },
  { emoji:"📱", brand:"Samsung",       tagline:"Do What You Can't.",   headline:"Capture Every World Cup Goal",        sub:"Galaxy AI — live translate every chant",       cta:"See Galaxy →",       color:"#4dabf7", grad:"linear-gradient(135deg,#081018,#0d1a28)", url:"https://www.samsung.com"      },
  { emoji:"🎵", brand:"Spotify",       tagline:"Music for Everyone.",  headline:"Official Music of World Cup 2026",    sub:"Stream the official soundtrack playlist",      cta:"Listen Free →",      color:"#1db954", grad:"linear-gradient(135deg,#081a0e,#0d2a14)", url:"https://www.spotify.com"      },
  { emoji:"📦", brand:"Amazon",        tagline:"Work hard. Have fun.", headline:"Get World Cup Gear Tomorrow",         sub:"Prime delivery on all team kits & merch",      cta:"Shop Amazon →",      color:"#ff9900", grad:"linear-gradient(135deg,#1a1008,#2a1800)", url:"https://www.amazon.com"       },
  { emoji:"🎰", brand:"DraftKings",    tagline:"The Crown is Yours.",  headline:"Bet on Every Match",                  sub:"New users: Bet $5 — Get $200 in Bonus Bets",   cta:"Claim Offer →",      color:"#00d563", grad:"linear-gradient(135deg,#081a10,#0d2a18)", url:"https://www.draftkings.com"   },
  { emoji:"✈️", brand:"Qatar Airways", tagline:"Going Places Together.",headline:"Fly to the World Cup Final",        sub:"Official airline of FIFA — Book now",           cta:"Book Flight →",      color:"#9b59b6", grad:"linear-gradient(135deg,#120820,#1a0d2a)", url:"https://www.qatarairways.com" },
];

// ── Brand logo strip (scrolling row of all 12 brands) ─────────────────────
function BrandLogoStrip() {
  const doubled = [...sponsors, ...sponsors];
  return (
    <div style={adSt.stripWrapper}>
      <div style={adSt.stripTrack}>
        {doubled.map((s, i) => (
          <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" style={adSt.stripItem}>
            <span style={{ fontSize: 18 }}>{s.emoji}</span>
            <span style={adSt.stripName}>{s.brand}</span>
          </a>
        ))}
      </div>
      <style>{`@keyframes strip{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}`}</style>
    </div>
  );
}

// ── Hero rotating banner ───────────────────────────────────────────────────
function SponsorBanner() {
  const [idx,       setIdx]       = useState(0);
  const [visible,   setVisible]   = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const total = sponsors.length;

  // Auto-advance every 4 s with fade
  useEffect(() => {
    if (dismissed) return;
    const t = setInterval(() => {
      setVisible(false);
      setTimeout(() => { setIdx(i => (i + 1) % total); setVisible(true); }, 350);
    }, 4000);
    return () => clearInterval(t);
  }, [dismissed]);

  if (dismissed) return null;
  const s = sponsors[idx];

  return (
    <div style={{ ...adSt.hero, background: s.grad, borderColor: s.color + "55",
      opacity: visible ? 1 : 0, transition: "opacity 0.35s ease" }}>
      {/* top row */}
      <div style={adSt.heroTop}>
        <span style={adSt.sponsoredPill}>AD</span>
        <span style={{ ...adSt.tagline, color: s.color }}>{s.tagline}</span>
        <button onClick={() => setDismissed(true)} style={adSt.closeBtn}>×</button>
      </div>

      {/* main content */}
      <div style={adSt.heroBody}>
        <div style={{ ...adSt.emojiBox, boxShadow: `0 0 20px ${s.color}44`, border: `1.5px solid ${s.color}55` }}>
          <span style={{ fontSize: 32 }}>{s.emoji}</span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={adSt.heroBrand}>{s.brand}</div>
          <div style={adSt.heroHeadline}>{s.headline}</div>
          <div style={adSt.heroSub}>{s.sub}</div>
        </div>
      </div>

      {/* CTA */}
      <a href={s.url} target="_blank" rel="noopener noreferrer"
        style={{ ...adSt.heroCta, background: s.color }}>
        {s.cta}
      </a>

      {/* progress bar + dots */}
      <div style={adSt.dotsRow}>
        {sponsors.map((_, i) => (
          <button key={i} onClick={() => { setIdx(i); setVisible(true); }}
            style={{ height: 4, borderRadius: 4, border: "none", cursor: "pointer", padding: 0,
              width: i === idx ? 22 : 6,
              background: i === idx ? s.color : "#1e2a38",
              transition: "all 0.3s" }} />
        ))}
      </div>
    </div>
  );
}

const adSt = {
  // hero card
  hero:          { borderRadius: 16, padding: "14px 14px 12px", border: "1.5px solid", margin: "0 0 16px", transition: "opacity 0.35s ease" },
  heroTop:       { display: "flex", alignItems: "center", gap: 8, marginBottom: 12 },
  sponsoredPill: { fontSize: 9, fontWeight: 800, color: "#8b949e", letterSpacing: "1.5px", background: "#1e2a38", padding: "2px 7px", borderRadius: 6 },
  tagline:       { flex: 1, fontSize: 11, fontWeight: 700, fontStyle: "italic" },
  closeBtn:      { background: "none", border: "none", color: "#8b949e", fontSize: 18, cursor: "pointer", lineHeight: 1, padding: 0, marginLeft: "auto" },
  heroBody:      { display: "flex", alignItems: "center", gap: 14, marginBottom: 12 },
  emojiBox:      { width: 58, height: 58, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", background: "#0d1117", flexShrink: 0 },
  heroBrand:     { fontSize: 11, fontWeight: 700, color: "#8b949e", letterSpacing: "1px", textTransform: "uppercase", marginBottom: 3 },
  heroHeadline:  { fontSize: 15, fontWeight: 800, color: "#e6edf3", lineHeight: 1.3, marginBottom: 4 },
  heroSub:       { fontSize: 11, color: "#8b949e", lineHeight: 1.4 },
  heroCta:       { display: "block", textAlign: "center", color: "#0d1117", fontWeight: 800, fontSize: 13, padding: "10px", borderRadius: 10, textDecoration: "none", marginBottom: 12 },
  dotsRow:       { display: "flex", gap: 5, justifyContent: "center" },
  // logo strip
  stripWrapper:  { overflow: "hidden", background: "#0d1117", borderTop: "1px solid #1e2a38", borderBottom: "1px solid #1e2a38", height: 36, display: "flex", alignItems: "center" },
  stripTrack:    { display: "flex", alignItems: "center", whiteSpace: "nowrap", animation: "strip 30s linear infinite" },
  stripItem:     { display: "inline-flex", alignItems: "center", gap: 6, padding: "0 20px", textDecoration: "none" },
  stripName:     { fontSize: 11, fontWeight: 700, color: "#8b949e" },
};

// ─────────────────────────────────────────────────────────────────────────────
// PREMIUM MODAL
// ─────────────────────────────────────────────────────────────────────────────
const premiumPerks = [
  "🏆  Compete in Pro League — $500 prize pool",
  "📊  Advanced match stats & AI predictions",
  "🔔  Real-time goal & VAR push alerts",
  "🃏  Exclusive player ratings & heat maps",
  "🚫  Ad-free experience",
];
function PremiumModal({ onClose }) {
  return (
    <div style={pmSt.overlay}>
      <div style={pmSt.sheet}>
        <button onClick={onClose} style={pmSt.close}>×</button>
        <div style={{ fontSize:48, textAlign:"center" }}>🌟</div>
        <div style={pmSt.title}>Go Pro</div>
        <div style={pmSt.sub}>Unlock the full World Cup 2026 experience</div>
        <div style={pmSt.perkList}>
          {premiumPerks.map((p, i) => (
            <div key={i} style={pmSt.perk}>{p}</div>
          ))}
        </div>
        <div style={pmSt.priceRow}>
          <div>
            <div style={pmSt.price}>$4.99</div>
            <div style={pmSt.priceSub}>per month · cancel anytime</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ ...pmSt.price, color:"#8b949e", textDecoration:"line-through", fontSize:14 }}>$9.99</div>
            <div style={{ color:"#00ff87", fontSize:11, fontWeight:700 }}>50% OFF TODAY</div>
          </div>
        </div>
        <button style={pmSt.ctaBtn}>Start Free 7-Day Trial →</button>
        <div style={{ textAlign:"center", fontSize:10, color:"#8b949e", marginTop:10 }}>
          No charge until trial ends · Secure payment
        </div>
      </div>
    </div>
  );
}
const pmSt = {
  overlay:  { position:"fixed", inset:0, background:"rgba(0,0,0,0.75)", zIndex:100, display:"flex", alignItems:"flex-end", justifyContent:"center" },
  sheet:    { background:"#141c26", borderRadius:"20px 20px 0 0", padding:"28px 22px 36px", width:"100%", maxWidth:480, border:"1.5px solid #1e2a38", position:"relative" },
  close:    { position:"absolute", top:16, right:18, background:"none", border:"none", color:"#8b949e", fontSize:24, cursor:"pointer" },
  title:    { textAlign:"center", fontSize:26, fontWeight:800, letterSpacing:"-0.5px", color:"#e6edf3", marginTop:8 },
  sub:      { textAlign:"center", fontSize:13, color:"#8b949e", marginTop:4, marginBottom:20 },
  perkList: { display:"flex", flexDirection:"column", gap:10, marginBottom:20 },
  perk:     { fontSize:13, color:"#e6edf3", background:"#0d1117", padding:"10px 14px", borderRadius:10, border:"1px solid #1e2a38" },
  priceRow: { display:"flex", justifyContent:"space-between", alignItems:"center", background:"#0d1117", borderRadius:12, padding:"12px 16px", marginBottom:16 },
  price:    { fontSize:28, fontWeight:800, color:"#00ff87" },
  priceSub: { fontSize:11, color:"#8b949e" },
  ctaBtn:   { width:"100%", background:"linear-gradient(135deg,#00ff87,#00c9a7)", color:"#0d1117", border:"none", borderRadius:14, padding:"15px", fontSize:16, fontWeight:800, cursor:"pointer" },
};

// ─────────────────────────────────────────────────────────────────────────────
// ICONS
// ─────────────────────────────────────────────────────────────────────────────
const Icon = ({ d, size=22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={d}/>
  </svg>
);
const icons = {
  teams:      "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  players:    "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  fixture:    "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  ranking:    "M18 20V10M12 20V4M6 20v-6",
  prediction: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
};

// ─────────────────────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────────────────────
const groups = [
  { id:"A", teams:[{name:"Mexico",flag:"🇲🇽",confederation:"CONCACAF",rank:15},{name:"South Africa",flag:"🇿🇦",confederation:"CAF",rank:61},{name:"South Korea",flag:"🇰🇷",confederation:"AFC",rank:22},{name:"Czechia",flag:"🇨🇿",confederation:"UEFA",rank:44}]},
  { id:"B", teams:[{name:"Canada",flag:"🇨🇦",confederation:"CONCACAF",rank:38},{name:"Bosnia-Herz.",flag:"🇧🇦",confederation:"UEFA",rank:58},{name:"Qatar",flag:"🇶🇦",confederation:"AFC",rank:37},{name:"Switzerland",flag:"🇨🇭",confederation:"UEFA",rank:19}]},
  { id:"C", teams:[{name:"Brazil",flag:"🇧🇷",confederation:"CONMEBOL",rank:5},{name:"Morocco",flag:"🇲🇦",confederation:"CAF",rank:14},{name:"Haiti",flag:"🇭🇹",confederation:"CONCACAF",rank:83},{name:"Scotland",flag:"🏴󠁧󠁢󠁳󠁣󠁴󠁿",confederation:"UEFA",rank:31}]},
  { id:"D", teams:[{name:"United States",flag:"🇺🇸",confederation:"CONCACAF",rank:13},{name:"Paraguay",flag:"🇵🇾",confederation:"CONMEBOL",rank:57},{name:"Australia",flag:"🇦🇺",confederation:"AFC",rank:24},{name:"Türkiye",flag:"🇹🇷",confederation:"UEFA",rank:40}]},
  { id:"E", teams:[{name:"Germany",flag:"🇩🇪",confederation:"UEFA",rank:12},{name:"Curaçao",flag:"🇨🇼",confederation:"CONCACAF",rank:92},{name:"Ivory Coast",flag:"🇨🇮",confederation:"CAF",rank:53},{name:"Ecuador",flag:"🇪🇨",confederation:"CONMEBOL",rank:46}]},
  { id:"F", teams:[{name:"Netherlands",flag:"🇳🇱",confederation:"UEFA",rank:6},{name:"Japan",flag:"🇯🇵",confederation:"AFC",rank:18},{name:"Sweden",flag:"🇸🇪",confederation:"UEFA",rank:25},{name:"Tunisia",flag:"🇹🇳",confederation:"CAF",rank:34}]},
  { id:"G", teams:[{name:"Belgium",flag:"🇧🇪",confederation:"UEFA",rank:3},{name:"Egypt",flag:"🇪🇬",confederation:"CAF",rank:35},{name:"Iran",flag:"🇮🇷",confederation:"AFC",rank:20},{name:"New Zealand",flag:"🇳🇿",confederation:"OFC",rank:97}]},
  { id:"H", teams:[{name:"Spain",flag:"🇪🇸",confederation:"UEFA",rank:1},{name:"Cape Verde",flag:"🇨🇻",confederation:"CAF",rank:79},{name:"Saudi Arabia",flag:"🇸🇦",confederation:"AFC",rank:56},{name:"Uruguay",flag:"🇺🇾",confederation:"CONMEBOL",rank:17}]},
  { id:"I", teams:[{name:"France",flag:"🇫🇷",confederation:"UEFA",rank:2},{name:"Senegal",flag:"🇸🇳",confederation:"CAF",rank:16},{name:"Iraq",flag:"🇮🇶",confederation:"AFC",rank:55},{name:"Norway",flag:"🇳🇴",confederation:"UEFA",rank:29}]},
  { id:"J", teams:[{name:"Argentina",flag:"🇦🇷",confederation:"CONMEBOL",rank:4},{name:"Algeria",flag:"🇩🇿",confederation:"CAF",rank:48},{name:"Austria",flag:"🇦🇹",confederation:"UEFA",rank:23},{name:"Jordan",flag:"🇯🇴",confederation:"AFC",rank:67}]},
  { id:"K", teams:[{name:"Portugal",flag:"🇵🇹",confederation:"UEFA",rank:7},{name:"DR Congo",flag:"🇨🇩",confederation:"CAF",rank:50},{name:"Uzbekistan",flag:"🇺🇿",confederation:"AFC",rank:62},{name:"Colombia",flag:"🇨🇴",confederation:"CONMEBOL",rank:11}]},
  { id:"L", teams:[{name:"England",flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",confederation:"UEFA",rank:8},{name:"Croatia",flag:"🇭🇷",confederation:"UEFA",rank:10},{name:"Ghana",flag:"🇬🇭",confederation:"CAF",rank:60},{name:"Panama",flag:"🇵🇦",confederation:"CONCACAF",rank:74}]},
];
const allTeams = groups.flatMap(g => g.teams.map(t => ({...t, group:g.id})));

const players = [
  {id:1, name:"Lionel Messi",      team:"Argentina",   flag:"🇦🇷",pos:"FWD",caps:191,goals:109,club:"Inter Miami"},
  {id:2, name:"Kylian Mbappé",     team:"France",      flag:"🇫🇷",pos:"FWD",caps:96, goals:52, club:"Real Madrid"},
  {id:3, name:"Cristiano Ronaldo", team:"Portugal",    flag:"🇵🇹",pos:"FWD",caps:218,goals:135,club:"Al Nassr"},
  {id:4, name:"Lamine Yamal",      team:"Spain",       flag:"🇪🇸",pos:"FWD",caps:32, goals:9,  club:"Barcelona"},
  {id:5, name:"Vinicius Jr.",      team:"Brazil",      flag:"🇧🇷",pos:"FWD",caps:52, goals:18, club:"Real Madrid"},
  {id:6, name:"Erling Haaland",    team:"Norway",      flag:"🇳🇴",pos:"FWD",caps:42, goals:34, club:"Man City"},
  {id:7, name:"Harry Kane",        team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",pos:"FWD",caps:105,goals:72, club:"Bayern Munich"},
  {id:8, name:"Jamal Musiala",     team:"Germany",     flag:"🇩🇪",pos:"MID",caps:45, goals:13, club:"Bayern Munich"},
  {id:9, name:"Pedri",             team:"Spain",       flag:"🇪🇸",pos:"MID",caps:39, goals:8,  club:"Barcelona"},
  {id:10,name:"Phil Foden",        team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",pos:"MID",caps:53, goals:19, club:"Man City"},
  {id:11,name:"Jude Bellingham",   team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",pos:"MID",caps:57, goals:16, club:"Real Madrid"},
  {id:12,name:"Bruno Fernandes",   team:"Portugal",    flag:"🇵🇹",pos:"MID",caps:78, goals:22, club:"Man United"},
  {id:13,name:"Mohamed Salah",     team:"Egypt",       flag:"🇪🇬",pos:"FWD",caps:97, goals:52, club:"Liverpool"},
  {id:14,name:"Virgil van Dijk",   team:"Netherlands", flag:"🇳🇱",pos:"DEF",caps:66, goals:8,  club:"Liverpool"},
  {id:15,name:"Achraf Hakimi",     team:"Morocco",     flag:"🇲🇦",pos:"DEF",caps:74, goals:12, club:"PSG"},
  {id:16,name:"Julián Álvarez",    team:"Argentina",   flag:"🇦🇷",pos:"FWD",caps:52, goals:26, club:"Atlético Madrid"},
  {id:17,name:"Bukayo Saka",       team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",pos:"FWD",caps:55, goals:18, club:"Arsenal"},
  {id:18,name:"Rodri",             team:"Spain",       flag:"🇪🇸",pos:"MID",caps:58, goals:6,  club:"Man City"},
  {id:19,name:"Hirving Lozano",    team:"Mexico",      flag:"🇲🇽",pos:"FWD",caps:91, goals:35, club:"PSV"},
  {id:20,name:"Sadio Mané",        team:"Senegal",     flag:"🇸🇳",pos:"FWD",caps:99, goals:38, club:"Al Nassr"},
  {id:21,name:"Cody Gakpo",        team:"Netherlands", flag:"🇳🇱",pos:"FWD",caps:43, goals:17, club:"Liverpool"},
  {id:22,name:"Gavi",              team:"Spain",       flag:"🇪🇸",pos:"MID",caps:47, goals:4,  club:"Barcelona"},
];

// odds: [home win, draw, away win] in American odds format
const fixtures = [
  {id:1, date:"Jun 11",time:"15:00 ET",group:"A",home:"Mexico",      away:"South Africa", homeFlag:"🇲🇽",awayFlag:"🇿🇦",venue:"Azteca, Mexico City",   scoreH:null,scoreA:null,status:"LIVE",   odds:["-155","+290","+380"]},
  {id:2, date:"Jun 11",time:"22:00 ET",group:"A",home:"South Korea", away:"Czechia",       homeFlag:"🇰🇷",awayFlag:"🇨🇿",venue:"Akron, Guadalajara",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["+161","+210","+188"]},
  {id:3, date:"Jun 12",time:"15:00 ET",group:"B",home:"Canada",      away:"Bosnia-Herz.",  homeFlag:"🇨🇦",awayFlag:"🇧🇦",venue:"BMO Field, Toronto",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["-126","+285","+353"]},
  {id:4, date:"Jun 12",time:"21:00 ET",group:"D",home:"United States",away:"Paraguay",     homeFlag:"🇺🇸",awayFlag:"🇵🇾",venue:"SoFi Stadium, LA",      scoreH:null,scoreA:null,status:"UPCOMING",odds:["-106","+270","+298"]},
  {id:5, date:"Jun 13",time:"15:00 ET",group:"B",home:"Qatar",       away:"Switzerland",   homeFlag:"🇶🇦",awayFlag:"🇨🇭",venue:"Levi's Stadium, CA",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["+310","+230","-115"]},
  {id:6, date:"Jun 13",time:"18:00 ET",group:"C",home:"Brazil",      away:"Morocco",       homeFlag:"🇧🇷",awayFlag:"🇲🇦",venue:"MetLife, New Jersey",   scoreH:null,scoreA:null,status:"UPCOMING",odds:["-180","+310","+420"]},
  {id:7, date:"Jun 13",time:"21:00 ET",group:"C",home:"Haiti",       away:"Scotland",      homeFlag:"🇭🇹",awayFlag:"🏴󠁧󠁢󠁳󠁣󠁴󠁿",venue:"Gillette, Boston",      scoreH:null,scoreA:null,status:"UPCOMING",odds:["+420","+280","-165"]},
  {id:8, date:"Jun 14",time:"12:00 ET",group:"D",home:"Australia",   away:"Türkiye",       homeFlag:"🇦🇺",awayFlag:"🇹🇷",venue:"BC Place, Vancouver",   scoreH:null,scoreA:null,status:"UPCOMING",odds:["+195","+230","+155"]},
  {id:9, date:"Jun 14",time:"15:00 ET",group:"E",home:"Germany",     away:"Curaçao",       homeFlag:"🇩🇪",awayFlag:"🇨🇼",venue:"AT&T Stadium, Dallas",  scoreH:null,scoreA:null,status:"UPCOMING",odds:["-600","+700","+1400"]},
  {id:10,date:"Jun 14",time:"18:00 ET",group:"F",home:"Netherlands", away:"Japan",         homeFlag:"🇳🇱",awayFlag:"🇯🇵",venue:"Lincoln Field, Philly", scoreH:null,scoreA:null,status:"UPCOMING",odds:["-155","+285","+390"]},
  {id:11,date:"Jun 15",time:"15:00 ET",group:"G",home:"Belgium",     away:"Egypt",         homeFlag:"🇧🇪",awayFlag:"🇪🇬",venue:"Lumen Field, Seattle",  scoreH:null,scoreA:null,status:"UPCOMING",odds:["-180","+295","+440"]},
  {id:12,date:"Jun 15",time:"18:00 ET",group:"E",home:"Ivory Coast", away:"Ecuador",       homeFlag:"🇨🇮",awayFlag:"🇪🇨",venue:"Lincoln Field, Philly", scoreH:null,scoreA:null,status:"UPCOMING",odds:["+155","+235","+175"]},
  {id:13,date:"Jun 15",time:"21:00 ET",group:"F",home:"Sweden",      away:"Tunisia",       homeFlag:"🇸🇪",awayFlag:"🇹🇳",venue:"Akron, Guadalajara",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["-145","+270","+370"]},
  {id:14,date:"Jun 16",time:"15:00 ET",group:"H",home:"Spain",       away:"Cape Verde",    homeFlag:"🇪🇸",awayFlag:"🇨🇻",venue:"Mercedes-Benz, Atlanta",scoreH:null,scoreA:null,status:"UPCOMING",odds:["-700","+900","+1600"]},
  {id:15,date:"Jun 16",time:"15:00 ET",group:"I",home:"France",      away:"Senegal",       homeFlag:"🇫🇷",awayFlag:"🇸🇳",venue:"MetLife, New Jersey",   scoreH:null,scoreA:null,status:"UPCOMING",odds:["-175","+310","+430"]},
  {id:16,date:"Jun 16",time:"18:00 ET",group:"G",home:"Iran",        away:"New Zealand",   homeFlag:"🇮🇷",awayFlag:"🇳🇿",venue:"SoFi Stadium, LA",      scoreH:null,scoreA:null,status:"UPCOMING",odds:["-165","+300","+420"]},
  {id:17,date:"Jun 16",time:"18:00 ET",group:"I",home:"Iraq",        away:"Norway",        homeFlag:"🇮🇶",awayFlag:"🇳🇴",venue:"Gillette, Boston",      scoreH:null,scoreA:null,status:"UPCOMING",odds:["+450","+290","-175"]},
  {id:18,date:"Jun 16",time:"21:00 ET",group:"H",home:"Saudi Arabia",away:"Uruguay",       homeFlag:"🇸🇦",awayFlag:"🇺🇾",venue:"Hard Rock, Miami",      scoreH:null,scoreA:null,status:"UPCOMING",odds:["+310","+250","-115"]},
  {id:19,date:"Jun 16",time:"21:00 ET",group:"J",home:"Argentina",   away:"Algeria",       homeFlag:"🇦🇷",awayFlag:"🇩🇿",venue:"Arrowhead, Kansas City",scoreH:null,scoreA:null,status:"UPCOMING",odds:["-350","+410","+800"]},
  {id:20,date:"Jun 17",time:"15:00 ET",group:"J",home:"Austria",     away:"Jordan",        homeFlag:"🇦🇹",awayFlag:"🇯🇴",venue:"Levi's Stadium, CA",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["-190","+300","+480"]},
  {id:21,date:"Jun 17",time:"18:00 ET",group:"K",home:"Portugal",    away:"DR Congo",      homeFlag:"🇵🇹",awayFlag:"🇨🇩",venue:"NRG Stadium, Houston",  scoreH:null,scoreA:null,status:"UPCOMING",odds:["-450","+550","+1100"]},
  {id:22,date:"Jun 17",time:"21:00 ET",group:"L",home:"England",     away:"Croatia",       homeFlag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿",awayFlag:"🇭🇷",venue:"AT&T Stadium, Dallas",  scoreH:null,scoreA:null,status:"UPCOMING",odds:["-155","+265","+390"]},
  {id:23,date:"Jun 17",time:"21:00 ET",group:"K",home:"Uzbekistan",  away:"Colombia",      homeFlag:"🇺🇿",awayFlag:"🇨🇴",venue:"Azteca, Mexico City",   scoreH:null,scoreA:null,status:"UPCOMING",odds:["+480","+290","-175"]},
  {id:24,date:"Jun 17",time:"21:00 ET",group:"L",home:"Ghana",       away:"Panama",        homeFlag:"🇬🇭",awayFlag:"🇵🇦",venue:"BMO Field, Toronto",    scoreH:null,scoreA:null,status:"UPCOMING",odds:["-120","+265","+330"]},
];

const posColors  = {FWD:"#ff6b35",MID:"#00c9a7",DEF:"#4dabf7",GK:"#ffd43b"};
const confColors = {UEFA:"#4dabf7",CONMEBOL:"#51cf66",CAF:"#ff6b6b",AFC:"#ffd43b",CONCACAF:"#cc5de8",OFC:"#74c0fc"};

// ─────────────────────────────────────────────────────────────────────────────
// TABS
// ─────────────────────────────────────────────────────────────────────────────
function TeamsTab() {
  const [selGroup, setSelGroup] = useState(null);
  const [selTeam,  setSelTeam]  = useState(null);
  return (
    <div style={st.tabContent}>
      <h2 style={st.sectionTitle}>48 Teams</h2>
      <p style={st.sectionSub}>FIFA World Cup 2026 · 12 Groups</p>
      <SponsorBanner/>
      <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:16}}>
        <button style={{...st.pill,background:!selGroup?"#00ff87":"#1e2a38",color:!selGroup?"#0d1117":"#8b949e"}}
          onClick={()=>{setSelGroup(null);setSelTeam(null);}}>All</button>
        {groups.map(g=>(
          <button key={g.id} style={{...st.pill,background:selGroup===g.id?"#00ff87":"#1e2a38",color:selGroup===g.id?"#0d1117":"#8b949e"}}
            onClick={()=>{setSelGroup(g.id===selGroup?null:g.id);setSelTeam(null);}}>Group {g.id}</button>
        ))}
      </div>
      {(selGroup?groups.filter(g=>g.id===selGroup):groups).map(g=>(
        <div key={g.id} style={{marginBottom:20}}>
          <div style={st.groupHeader}>Group {g.id}</div>
          {g.teams.map(t=>(
            <div key={t.name} style={{...st.card,marginBottom:8,border:selTeam===t.name?"1.5px solid #00ff87":"1.5px solid #1e2a38"}}
              onClick={()=>setSelTeam(selTeam===t.name?null:t.name)}>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <span style={{fontSize:28}}>{t.flag}</span>
                <div style={{flex:1}}>
                  <div style={st.cardTitle}>{t.name}</div>
                  <span style={{...st.confBadge,background:confColors[t.confederation]+"22",color:confColors[t.confederation]}}>{t.confederation}</span>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{color:"#8b949e",fontSize:11}}>FIFA Rank</div>
                  <div style={{color:"#00ff87",fontWeight:700,fontSize:18}}>#{t.rank}</div>
                </div>
              </div>
              {selTeam===t.name&&(
                <div style={st.expandPanel}>
                  <StatRow label="Confederation" value={t.confederation}/>
                  <StatRow label="FIFA Ranking"  value={`#${t.rank} in the world`}/>
                  <StatRow label="Group"         value={`Group ${g.id}`}/>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function PlayersTab() {
  const [sortBy, setSortBy]   = useState("goals");
  const [filterP,setFilterP]  = useState("ALL");
  const filtered = players.filter(p=>filterP==="ALL"||p.pos===filterP).sort((a,b)=>b[sortBy]-a[sortBy]);
  return (
    <div style={st.tabContent}>
      <h2 style={st.sectionTitle}>Star Players</h2>
      <p style={st.sectionSub}>World Cup 2026 · Key Players to Watch</p>
      <SponsorBanner/>
      <div style={{display:"flex",gap:6,marginBottom:10,flexWrap:"wrap"}}>
        {["goals","caps"].map(k=>(
          <button key={k} style={{...st.pill,background:sortBy===k?"#00ff87":"#1e2a38",color:sortBy===k?"#0d1117":"#8b949e"}}
            onClick={()=>setSortBy(k)}>Sort: {k.charAt(0).toUpperCase()+k.slice(1)}</button>
        ))}
      </div>
      <div style={{display:"flex",gap:6,marginBottom:16,flexWrap:"wrap"}}>
        {["ALL","FWD","MID","DEF","GK"].map(p=>(
          <button key={p} style={{...st.pill,padding:"4px 10px",fontSize:11,background:filterP===p?(posColors[p]||"#00ff87"):"#1e2a38",color:filterP===p?"#0d1117":"#8b949e"}}
            onClick={()=>setFilterP(p)}>{p}</button>
        ))}
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {filtered.map((p,i)=>(
          <div key={p.id} style={st.card}>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <span style={st.rank}>#{i+1}</span>
              <span style={{fontSize:28}}>{p.flag}</span>
              <div style={{flex:1}}>
                <div style={st.cardTitle}>{p.name}</div>
                <div style={{display:"flex",alignItems:"center",gap:6,marginTop:2}}>
                  <span style={{...st.posBadge,background:posColors[p.pos]+"22",color:posColors[p.pos]}}>{p.pos}</span>
                  <span style={{...st.cardSub,fontSize:11}}>{p.team}</span>
                </div>
                <div style={{...st.cardSub,fontSize:11,marginTop:2}}>{p.club}</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{...st.accent,fontSize:22}}>{p[sortBy]}</div>
                <div style={st.cardSub}>{sortBy}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FixtureTab() {
  const [dateFilter,  setDateFilter]  = useState("ALL");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const { liveScores, lastUpdated, loading } = useLiveScores();

  const dates = ["ALL",...new Set(fixtures.map(f=>f.date))];
  let shown = fixtures;
  if(dateFilter!=="ALL")  shown=shown.filter(f=>f.date===dateFilter);
  if(groupFilter!=="ALL") shown=shown.filter(f=>f.group===groupFilter);

  // Merge live API scores into static fixture list
  const enriched = shown.map(f => {
    const key  = `${f.home}-${f.away}`;
    const live = liveScores[key];
    if (!live) return f;
    const sl = matchStatusLabel(live.status, live.mins);
    return {
      ...f,
      scoreH: live.hGoal ?? f.scoreH,
      scoreA: live.aGoal ?? f.scoreA,
      status: live.status === "FT"  ? "FT"
            : ["1H","2H","ET","HT"].includes(live.status) ? "LIVE"
            : f.status,
      liveLabel: sl,
    };
  });

  return (
    <div style={st.tabContent}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
        <h2 style={{...st.sectionTitle,margin:0}}>Fixtures</h2>
        {/* Live update indicator */}
        <div style={{textAlign:"right"}}>
          <div style={{display:"flex",alignItems:"center",gap:5,justifyContent:"flex-end"}}>
            <span style={{width:6,height:6,borderRadius:"50%",background:loading?"#ffd43b":"#00ff87",display:"inline-block"}}/>
            <span style={{fontSize:10,color:loading?"#ffd43b":"#00ff87",fontWeight:700}}>
              {loading ? "Connecting…" : "Live"}
            </span>
          </div>
          {lastUpdated&&<div style={{fontSize:9,color:"#4a5568",marginTop:2}}>
            Updated {lastUpdated.toLocaleTimeString()}
          </div>}
        </div>
      </div>
      <p style={st.sectionSub}>Match Day 1 · Jun 11–17, 2026 · Scores refresh every 60s</p>

      {/* Date filter */}
      <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:8,marginBottom:8}}>
        {dates.map(d=>(
          <button key={d} style={{...st.pill,whiteSpace:"nowrap",flex:"0 0 auto",background:dateFilter===d?"#00ff87":"#1e2a38",color:dateFilter===d?"#0d1117":"#8b949e"}}
            onClick={()=>setDateFilter(d)}>{d==="ALL"?"All Days":d}</button>
        ))}
      </div>

      {/* Group filter */}
      <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:16}}>
        <button style={{...st.pill,fontSize:11,padding:"3px 10px",background:groupFilter==="ALL"?"#00ff87":"#1e2a38",color:groupFilter==="ALL"?"#0d1117":"#8b949e"}}
          onClick={()=>setGroupFilter("ALL")}>All Groups</button>
        {groups.map(g=>(
          <button key={g.id} style={{...st.pill,fontSize:11,padding:"3px 10px",background:groupFilter===g.id?"#00ff87":"#1e2a38",color:groupFilter===g.id?"#0d1117":"#8b949e"}}
            onClick={()=>setGroupFilter(groupFilter===g.id?"ALL":g.id)}>Grp {g.id}</button>
        ))}
      </div>

      {/* Fixture cards */}
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {enriched.map((f,i)=>(
          <div key={f.id}>
            {i>0&&i%4===0&&<AdSenseAd/>}
            {i>0&&i%5===0&&<SponsorBanner/>}
            <div style={{...st.card, border: f.status==="LIVE" ? "1.5px solid #ff453a44" : "1.5px solid #1e2a38"}}>

              {/* Top row */}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                <span style={{...st.cardSub,fontSize:11}}>{f.date} · {f.time}</span>
                <div style={{display:"flex",gap:5,alignItems:"center"}}>
                  <span style={{background:"#00ff8714",color:"#00ff87",fontSize:10,fontWeight:700,padding:"2px 7px",borderRadius:8}}>GRP {f.group}</span>
                  {f.status==="LIVE"&&(
                    <span style={{background:"#ff453a22",color:"#ff453a",fontSize:10,fontWeight:700,padding:"2px 7px",borderRadius:8}}>
                      ● {f.liveLabel?.label || "LIVE"}
                    </span>
                  )}
                  {f.status==="FT"&&(
                    <span style={{background:"#00ff8722",color:"#00ff87",fontSize:10,fontWeight:700,padding:"2px 7px",borderRadius:8}}>FT</span>
                  )}
                </div>
              </div>

              {/* Teams + Score */}
              <div style={st.matchRow}>
                <div style={{flex:1}}>
                  <span style={{fontSize:24}}>{f.homeFlag}</span>
                  <div style={{...st.teamName,marginTop:4}}>{f.home}</div>
                </div>
                <div style={{...st.scoreBox, borderColor: f.status==="LIVE"?"#ff453a44":"#1e2a38"}}>
                  {(f.status==="FT"||f.status==="LIVE") && f.scoreH!=null
                    ? <span style={{...st.scoreText, color: f.status==="LIVE"?"#ff453a":"#e6edf3"}}>
                        {f.scoreH} – {f.scoreA}
                      </span>
                    : <span style={st.vsText}>VS</span>
                  }
                </div>
                <div style={{flex:1,textAlign:"right"}}>
                  <span style={{fontSize:24}}>{f.awayFlag}</span>
                  <div style={{...st.teamName,textAlign:"right",marginTop:4}}>{f.away}</div>
                </div>
              </div>

              {/* Odds + Bet CTA */}
              {f.odds&&(
                <div style={{marginTop:10,paddingTop:10,borderTop:"1px solid #1e2a38"}}>
                  <div style={{display:"flex",gap:5,marginBottom:8}}>
                    {f.odds.map((o,oi)=>(
                      <div key={oi} style={{flex:1,background:"#0d1117",borderRadius:8,padding:"5px 4px",textAlign:"center",border:"1px solid #1e2a38"}}>
                        <div style={{fontSize:9,color:"#8b949e",marginBottom:2}}>{oi===0?"Home":oi===1?"Draw":"Away"}</div>
                        <div style={{fontSize:13,fontWeight:800,color:o.startsWith("-")?"#ff6b35":"#00ff87"}}>{o}</div>
                      </div>
                    ))}
                  </div>
                  <a href="https://www.draftkings.com" target="_blank" rel="noopener noreferrer"
                    style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:"linear-gradient(90deg,#00d563,#00b84c)",color:"#0d1117",borderRadius:9,padding:"9px",fontSize:12,fontWeight:800,textDecoration:"none"}}>
                    🎰 Bet on DraftKings <span style={{fontSize:10,opacity:0.8}}>— Bonus for new users</span>
                  </a>
                </div>
              )}
              <div style={{...st.cardSub,fontSize:10,textAlign:"center",marginTop:8}}>📍 {f.venue}</div>
            </div>
          </div>
        ))}
        {shown.length===0&&<div style={{...st.cardSub,textAlign:"center",padding:32}}>No fixtures for this filter.</div>}
      </div>
    </div>
  );
}

function RankingTab() {
  const [view,setView]=useState("groups");
  const topRanked=[...allTeams].sort((a,b)=>a.rank-b.rank).slice(0,20);
  return (
    <div style={st.tabContent}>
      <h2 style={st.sectionTitle}>Rankings</h2>
      <div style={{display:"flex",gap:8,marginBottom:16}}>
        {["groups","fifa"].map(v=>(
          <button key={v} style={{...st.pill,background:view===v?"#00ff87":"#1e2a38",color:view===v?"#0d1117":"#8b949e"}}
            onClick={()=>setView(v)}>{v==="groups"?"By Group":"FIFA Ranking"}</button>
        ))}
      </div>
      <SponsorBanner/>
      {view==="groups"?groups.map(g=>(
        <div key={g.id} style={{marginBottom:20}}>
          <div style={st.groupHeader}>Group {g.id}</div>
          <div style={{...st.tableHeader,paddingLeft:12}}>
            <span style={{flex:3,...st.cardSub}}>Team</span>
            <span style={{flex:1,...st.cardSub,textAlign:"center"}}>Rank</span>
            <span style={{flex:2,...st.cardSub}}>Conf.</span>
          </div>
          {[...g.teams].sort((a,b)=>a.rank-b.rank).map((t,i)=>(
            <div key={t.name} style={{...st.tableRow,borderLeft:i===0?"3px solid #00ff87":"3px solid transparent"}}>
              <span style={{flex:3,display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:20}}>{t.flag}</span>
                <span style={{color:"#e6edf3",fontSize:13}}>{t.name}</span>
              </span>
              <span style={{flex:1,textAlign:"center",fontWeight:700,color:"#00ff87"}}>#{t.rank}</span>
              <span style={{flex:2}}>
                <span style={{...st.confBadge,background:confColors[t.confederation]+"22",color:confColors[t.confederation],fontSize:10}}>{t.confederation}</span>
              </span>
            </div>
          ))}
        </div>
      )):(
        <div>
          <p style={{...st.cardSub,marginBottom:12}}>Top 20 teams at this World Cup by FIFA ranking</p>
          {topRanked.map((t,i)=>(
            <div key={t.name} style={{...st.tableRow,background:i<3?"#00ff870d":"transparent",borderLeft:i<3?"3px solid #00ff87":"3px solid transparent",marginBottom:4,borderRadius:8}}>
              <span style={{width:28,color:"#8b949e",fontSize:13}}>{i+1}</span>
              <span style={{flex:1,display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:22}}>{t.flag}</span>
                <div>
                  <div style={{color:"#e6edf3",fontSize:13}}>{t.name}</div>
                  <div style={{...st.cardSub,fontSize:10}}>Group {t.group}</div>
                </div>
              </span>
              <span style={{fontWeight:700,color:"#00ff87"}}>#{t.rank}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PredictionTab({onShowPremium}) {
  const [picks,    setPicks]    = useState({});
  const [submitted,setSubmitted]=useState(false);
  const upcomingFix = fixtures.filter(f=>f.status==="UPCOMING").slice(0,8);
  const pick=(id,val)=>setPicks(p=>({...p,[id]:val}));
  const progress=Object.keys(picks).length;

  if(submitted) return (
    <div style={{...st.tabContent,display:"flex",flexDirection:"column",alignItems:"center",minHeight:400}}>
      <div style={{fontSize:72,marginTop:20}}>🏆</div>
      <div style={{...st.sectionTitle,marginTop:12}}>Predictions Locked!</div>
      <div style={{...st.accent,fontSize:32,marginTop:8}}>{progress}/{upcomingFix.length}</div>
      <div style={{...st.cardSub,textAlign:"center",maxWidth:260,marginTop:4}}>matches predicted. Check back after kick-off!</div>
      {/* Upgrade upsell after submit */}
      <div style={proSt.upsellCard}>
        <div style={proSt.upsellTop}>⚡ Want to win real money?</div>
        <div style={proSt.upsellText}>Join the Pro Prediction League — $500 prize pool. Top scorer wins.</div>
        <button style={proSt.upsellBtn} onClick={onShowPremium}>Upgrade to Pro →</button>
      </div>
      <div style={{width:"100%",marginTop:16,display:"flex",flexDirection:"column",gap:8}}>
        {upcomingFix.map(f=>picks[f.id]&&(
          <div key={f.id} style={{...st.card,display:"flex",justifyContent:"space-between"}}>
            <span style={{fontSize:13,color:"#8b949e"}}>{f.home} vs {f.away}</span>
            <span style={{color:"#00ff87",fontWeight:700,fontSize:13}}>→ {picks[f.id]}</span>
          </div>
        ))}
      </div>
      <button style={{...st.submitBtn,marginTop:16,background:"#1e2a38",color:"#8b949e"}}
        onClick={()=>{setPicks({});setSubmitted(false);}}>Reset Picks</button>
    </div>
  );

  return (
    <div style={st.tabContent}>
      <h2 style={st.sectionTitle}>Predict</h2>
      <p style={st.sectionSub}>Pick winners — bet on your picks to earn real money</p>

      {/* Pro League promo card */}
      <div style={proSt.proCard}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <div style={proSt.proTitle}>🏆 Pro Prediction League</div>
            <div style={proSt.proSub}>Compete for a $500 prize pool</div>
            <div style={{display:"flex",gap:8,marginTop:8}}>
              {["$500 Prize","AI Tips","No Ads"].map(b=>(
                <span key={b} style={proSt.proBadge}>{b}</span>
              ))}
            </div>
          </div>
          <button style={proSt.proBtn} onClick={onShowPremium}>Go Pro</button>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{background:"#1e2a38",borderRadius:8,height:6,marginBottom:16,overflow:"hidden"}}>
        <div style={{background:"#00ff87",height:"100%",width:`${(progress/upcomingFix.length)*100}%`,transition:"width 0.3s",borderRadius:8}}/>
      </div>
      <div style={{...st.cardSub,marginBottom:16}}>{progress} of {upcomingFix.length} matches predicted</div>
      <AdSenseAd/>

      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {upcomingFix.map((f,i)=>(
          <div key={f.id}>
            {i===4&&<SponsorBanner/>}
            <div style={{...st.card,border:picks[f.id]?"1.5px solid #00ff8766":"1.5px solid #1e2a38"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                <span style={{...st.cardSub,fontSize:11}}>{f.date} · Group {f.group}</span>
                {picks[f.id]&&<span style={{color:"#00ff87",fontSize:11}}>✓ {picks[f.id]}</span>}
              </div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                <div style={{textAlign:"center",flex:1}}>
                  <div style={{fontSize:26}}>{f.homeFlag}</div>
                  <div style={{fontSize:12,color:"#e6edf3",marginTop:2}}>{f.home}</div>
                </div>
                <div style={{color:"#8b949e",fontSize:12,fontWeight:700}}>VS</div>
                <div style={{textAlign:"center",flex:1}}>
                  <div style={{fontSize:26}}>{f.awayFlag}</div>
                  <div style={{fontSize:12,color:"#e6edf3",marginTop:2}}>{f.away}</div>
                </div>
              </div>

              {/* Pick buttons */}
              <div style={{display:"flex",gap:6,marginBottom:10}}>
                {[f.home,"Draw",f.away].map((opt,oi)=>(
                  <button key={opt} onClick={()=>pick(f.id,opt)}
                    style={{flex:1,padding:"8px 4px",borderRadius:8,border:"1.5px solid",
                      borderColor:picks[f.id]===opt?"#00ff87":"#1e2a38",
                      background: picks[f.id]===opt?"#00ff8714":"#0d1117",
                      color:      picks[f.id]===opt?"#00ff87":"#8b949e",
                      fontSize:11,fontWeight:600,cursor:"pointer",transition:"all 0.15s"}}>
                    {opt===f.home?f.homeFlag+" Win":opt===f.away?f.awayFlag+" Win":"🤝 Draw"}
                  </button>
                ))}
              </div>

              {/* Odds + Bet CTA */}
              {f.odds&&(
                <div style={{borderTop:"1px solid #1e2a38",paddingTop:10}}>
                  <div style={{display:"flex",gap:4,marginBottom:8}}>
                    {f.odds.map((o,i)=>(
                      <div key={i} style={{flex:1,background:"#0d1117",borderRadius:7,padding:"4px 2px",textAlign:"center",border:"1px solid #1e2a38"}}>
                        <div style={{fontSize:9,color:"#8b949e"}}>{i===0?"Home":i===1?"Draw":"Away"}</div>
                        <div style={{fontSize:13,fontWeight:800,color:o.startsWith("-")?"#ff6b35":"#00ff87"}}>{o}</div>
                      </div>
                    ))}
                  </div>
                  <a href="https://www.draftkings.com" target="_blank" rel="noopener noreferrer"
                    style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:"linear-gradient(90deg,#00d563,#00b84c)",color:"#0d1117",borderRadius:9,padding:"9px",fontSize:12,fontWeight:800,textDecoration:"none"}}>
                    🎰 Bet on DraftKings <span style={{fontSize:10,opacity:0.8}}>— Bonus for new users</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <button style={{...st.submitBtn,marginTop:20,opacity:progress>0?1:0.4}}
        disabled={progress===0} onClick={()=>setSubmitted(true)}>
        Submit {progress>0?`(${progress} predictions)`:"Predictions"}
      </button>
    </div>
  );
}

const proSt = {
  proCard:    { background:"linear-gradient(135deg,#0d2a1f,#0d1f2a)", border:"1.5px solid #00ff8733", borderRadius:14, padding:"16px", marginBottom:20 },
  proTitle:   { fontSize:16, fontWeight:800, color:"#e6edf3" },
  proSub:     { fontSize:12, color:"#8b949e", marginTop:3 },
  proBadge:   { background:"#00ff8714", color:"#00ff87", fontSize:10, fontWeight:700, padding:"3px 8px", borderRadius:8 },
  proBtn:     { background:"linear-gradient(135deg,#00ff87,#00c9a7)", color:"#0d1117", border:"none", borderRadius:10, padding:"8px 16px", fontSize:13, fontWeight:800, cursor:"pointer", flexShrink:0 },
  upsellCard: { width:"100%", background:"linear-gradient(135deg,#0d2a1f,#0d1f2a)", border:"1.5px solid #00ff8733", borderRadius:14, padding:"16px", marginTop:20 },
  upsellTop:  { fontSize:15, fontWeight:800, color:"#e6edf3", marginBottom:6 },
  upsellText: { fontSize:12, color:"#8b949e", marginBottom:12 },
  upsellBtn:  { background:"linear-gradient(135deg,#00ff87,#00c9a7)", color:"#0d1117", border:"none", borderRadius:10, padding:"10px 20px", fontSize:13, fontWeight:800, cursor:"pointer" },
};

// ─────────────────────────────────────────────────────────────────────────────
// FANTASY XI — Player data with prices & positions
// ─────────────────────────────────────────────────────────────────────────────
const fantasyPlayers = [
  // GKs
  {id:"f1", name:"Thibaut Courtois", team:"Belgium",     flag:"🇧🇪", pos:"GK",  price:9.0,  goals:0, caps:106},
  {id:"f2", name:"Alisson Becker",   team:"Brazil",      flag:"🇧🇷", pos:"GK",  price:8.5,  goals:0, caps:74 },
  {id:"f3", name:"Manuel Neuer",     team:"Germany",     flag:"🇩🇪", pos:"GK",  price:7.5,  goals:0, caps:124},
  {id:"f4", name:"David Raya",       team:"Spain",       flag:"🇪🇸", pos:"GK",  price:7.0,  goals:0, caps:18 },
  // DEFs
  {id:"f5", name:"Virgil van Dijk",  team:"Netherlands", flag:"🇳🇱", pos:"DEF", price:8.5,  goals:8,  caps:66},
  {id:"f6", name:"Achraf Hakimi",    team:"Morocco",     flag:"🇲🇦", pos:"DEF", price:8.0,  goals:12, caps:74},
  {id:"f7", name:"Theo Hernández",   team:"France",      flag:"🇫🇷", pos:"DEF", price:8.5,  goals:9,  caps:43},
  {id:"f8", name:"Rúben Dias",       team:"Portugal",    flag:"🇵🇹", pos:"DEF", price:8.0,  goals:4,  caps:63},
  {id:"f9", name:"Antonio Rüdiger",  team:"Germany",     flag:"🇩🇪", pos:"DEF", price:7.5,  goals:3,  caps:82},
  {id:"f10",name:"Kyle Walker",      team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", pos:"DEF", price:7.0,  goals:1,  caps:87},
  {id:"f11",name:"Marquinhos",       team:"Brazil",      flag:"🇧🇷", pos:"DEF", price:7.5,  goals:10, caps:86},
  {id:"f12",name:"Alejandro Balde",  team:"Spain",       flag:"🇪🇸", pos:"DEF", price:7.0,  goals:3,  caps:22},
  // MIDs
  {id:"f13",name:"Jude Bellingham",  team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", pos:"MID", price:12.0, goals:16, caps:57},
  {id:"f14",name:"Pedri",            team:"Spain",       flag:"🇪🇸", pos:"MID", price:10.0, goals:8,  caps:39},
  {id:"f15",name:"Phil Foden",       team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", pos:"MID", price:11.0, goals:19, caps:53},
  {id:"f16",name:"Jamal Musiala",    team:"Germany",     flag:"🇩🇪", pos:"MID", price:10.5, goals:13, caps:45},
  {id:"f17",name:"Bruno Fernandes",  team:"Portugal",    flag:"🇵🇹", pos:"MID", price:9.5,  goals:22, caps:78},
  {id:"f18",name:"Rodri",            team:"Spain",       flag:"🇪🇸", pos:"MID", price:9.5,  goals:6,  caps:58},
  {id:"f19",name:"Gavi",             team:"Spain",       flag:"🇪🇸", pos:"MID", price:9.0,  goals:4,  caps:47},
  {id:"f20",name:"Gakpo",            team:"Netherlands", flag:"🇳🇱", pos:"MID", price:9.0,  goals:17, caps:43},
  {id:"f21",name:"Lamine Yamal",     team:"Spain",       flag:"🇪🇸", pos:"MID", price:13.0, goals:9,  caps:32},
  // FWDs
  {id:"f22",name:"Lionel Messi",     team:"Argentina",   flag:"🇦🇷", pos:"FWD", price:15.5, goals:109,caps:191},
  {id:"f23",name:"Kylian Mbappé",    team:"France",      flag:"🇫🇷", pos:"FWD", price:14.5, goals:52, caps:96},
  {id:"f24",name:"Erling Haaland",   team:"Norway",      flag:"🇳🇴", pos:"FWD", price:13.5, goals:34, caps:42},
  {id:"f25",name:"Vinicius Jr.",     team:"Brazil",      flag:"🇧🇷", pos:"FWD", price:12.5, goals:18, caps:52},
  {id:"f26",name:"Harry Kane",       team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", pos:"FWD", price:11.5, goals:72, caps:105},
  {id:"f27",name:"Mohamed Salah",    team:"Egypt",       flag:"🇪🇬", pos:"FWD", price:11.0, goals:52, caps:97},
  {id:"f28",name:"Bukayo Saka",      team:"England",     flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", pos:"FWD", price:10.0, goals:18, caps:55},
  {id:"f29",name:"Julián Álvarez",   team:"Argentina",   flag:"🇦🇷", pos:"FWD", price:9.5,  goals:26, caps:52},
  {id:"f30",name:"Sadio Mané",       team:"Senegal",     flag:"🇸🇳", pos:"FWD", price:8.0,  goals:38, caps:99},
  {id:"f31",name:"Hirving Lozano",   team:"Mexico",      flag:"🇲🇽", pos:"FWD", price:7.5,  goals:35, caps:91},
  {id:"f32",name:"Cristiano Ronaldo",team:"Portugal",    flag:"🇵🇹", pos:"FWD", price:10.0, goals:135,caps:218},
];

const BUDGET      = 100;
const SLOTS       = { GK:1, DEF:4, MID:3, FWD:3 }; // 4-3-3
const posColors2  = { GK:"#ffd43b", DEF:"#4dabf7", MID:"#00c9a7", FWD:"#ff6b35" };

function FantasyTab({ onShowPremium }) {
  const [team,        setTeam]        = useState({ GK:[], DEF:[], MID:[], FWD:[] });
  const [picking,     setPicking]     = useState(null); // "GK"|"DEF"|"MID"|"FWD"
  const [filterPos,   setFilterPos]   = useState("FWD");
  const [saved,       setSaved]       = useState(false);
  const [shareMsg,    setShareMsg]    = useState("");

  const spent    = Object.values(team).flat().reduce((s,p) => s + p.price, 0);
  const remaining= +(BUDGET - spent).toFixed(1);
  const totalPicked = Object.values(team).flat().length;
  const isComplete  = totalPicked === 11;

  const inTeam  = (p) => Object.values(team).flat().find(x => x.id === p.id);
  const slotFull= (pos) => team[pos].length >= SLOTS[pos];

  const addPlayer = (p) => {
    if (inTeam(p) || slotFull(p.pos) || p.price > remaining) return;
    setTeam(t => ({ ...t, [p.pos]: [...t[p.pos], p] }));
  };
  const removePlayer = (p) => {
    setTeam(t => ({ ...t, [p.pos]: t[p.pos].filter(x => x.id !== p.id) }));
  };
  const clearTeam = () => { setTeam({ GK:[], DEF:[], MID:[], FWD:[] }); setSaved(false); setShareMsg(""); };

  const handleSave = () => { if (!isComplete) return; onShowPremium(); };
  const handleShare = () => {
    const names = Object.values(team).flat().map(p=>p.flag+" "+p.name).join(", ");
    const txt = `⚽ My World Cup 2026 Fantasy XI (${spent}M):\n${names}\n#WorldCup2026 #FantasyXI`;
    navigator.clipboard?.writeText(txt).then(() => setShareMsg("Copied to clipboard!"));
    setTimeout(() => setShareMsg(""), 2500);
  };

  const poolByPos = (pos) => fantasyPlayers.filter(p => p.pos === pos);

  return (
    <div style={st.tabContent}>
      {/* Header */}
      <h2 style={st.sectionTitle}>Fantasy XI</h2>
      <p style={st.sectionSub}>Pick 11 players · 4-3-3 · $100M budget</p>
      <AdSenseAd/>

      {/* Budget bar */}
      <div style={fSt.budgetCard}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
          <div>
            <div style={{ fontSize:11, color:"#8b949e" }}>Budget Remaining</div>
            <div style={{ fontSize:26, fontWeight:800, color: remaining < 10 ? "#ff6b35" : "#00ff87" }}>${remaining}M</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:11, color:"#8b949e" }}>Players</div>
            <div style={{ fontSize:26, fontWeight:800, color:"#e6edf3" }}>{totalPicked}<span style={{ fontSize:14, color:"#8b949e" }}>/11</span></div>
          </div>
        </div>
        <div style={{ background:"#0d1117", borderRadius:8, height:8, overflow:"hidden" }}>
          <div style={{ height:"100%", borderRadius:8, transition:"width 0.4s",
            width:`${(spent/BUDGET)*100}%`,
            background: remaining < 10 ? "linear-gradient(90deg,#ff6b35,#ff453a)" : "linear-gradient(90deg,#00ff87,#00c9a7)" }} />
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
          {Object.entries(SLOTS).map(([pos, max]) => (
            <div key={pos} style={{ textAlign:"center" }}>
              <div style={{ fontSize:9, color:posColors2[pos], fontWeight:700 }}>{pos}</div>
              <div style={{ fontSize:13, fontWeight:700, color: team[pos].length===max ? "#00ff87" : "#e6edf3" }}>
                {team[pos].length}/{max}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── PITCH VIEW ───────────────────────────────────────── */}
      <div style={fSt.pitch}>
        <div style={fSt.pitchLines}>
          <div style={fSt.centerCircle}/>
          <div style={fSt.halfLine}/>
          <div style={fSt.penBox} />
          <div style={fSt.penBoxBottom}/>
        </div>

        {/* FWD row */}
        <div style={fSt.pitchRow}>
          {Array.from({ length: SLOTS.FWD }).map((_, i) => {
            const p = team.FWD[i];
            return (
              <PitchSlot key={i} player={p} pos="FWD"
                onAdd={() => { setFilterPos("FWD"); setPicking("FWD"); }}
                onRemove={() => p && removePlayer(p)} />
            );
          })}
        </div>
        {/* MID row */}
        <div style={fSt.pitchRow}>
          {Array.from({ length: SLOTS.MID }).map((_, i) => {
            const p = team.MID[i];
            return (
              <PitchSlot key={i} player={p} pos="MID"
                onAdd={() => { setFilterPos("MID"); setPicking("MID"); }}
                onRemove={() => p && removePlayer(p)} />
            );
          })}
        </div>
        {/* DEF row */}
        <div style={fSt.pitchRow}>
          {Array.from({ length: SLOTS.DEF }).map((_, i) => {
            const p = team.DEF[i];
            return (
              <PitchSlot key={i} player={p} pos="DEF"
                onAdd={() => { setFilterPos("DEF"); setPicking("DEF"); }}
                onRemove={() => p && removePlayer(p)} />
            );
          })}
        </div>
        {/* GK row */}
        <div style={fSt.pitchRow}>
          {Array.from({ length: SLOTS.GK }).map((_, i) => {
            const p = team.GK[i];
            return (
              <PitchSlot key={i} player={p} pos="GK"
                onAdd={() => { setFilterPos("GK"); setPicking("GK"); }}
                onRemove={() => p && removePlayer(p)} />
            );
          })}
        </div>
      </div>

      {/* ── PLAYER PICKER ─────────────────────────────────────── */}
      {picking && (
        <div style={fSt.pickerSection}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div style={{ fontSize:14, fontWeight:700, color:"#e6edf3" }}>
              Pick a {picking} <span style={{ color:"#8b949e", fontWeight:400 }}>({team[picking].length}/{SLOTS[picking]} filled)</span>
            </div>
            <button onClick={() => setPicking(null)} style={{ background:"#1e2a38", border:"none", color:"#8b949e", borderRadius:8, padding:"4px 10px", cursor:"pointer", fontSize:12 }}>Done</button>
          </div>
          {/* pos filter tabs */}
          <div style={{ display:"flex", gap:6, marginBottom:12 }}>
            {["GK","DEF","MID","FWD"].map(pos => (
              <button key={pos} onClick={() => { setFilterPos(pos); setPicking(pos); }}
                style={{ ...st.pill, fontSize:11, padding:"4px 10px",
                  background: filterPos===pos ? posColors2[pos] : "#1e2a38",
                  color: filterPos===pos ? "#0d1117" : "#8b949e" }}>{pos}</button>
            ))}
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:7, maxHeight:280, overflowY:"auto" }}>
            {poolByPos(filterPos).map(p => {
              const already  = !!inTeam(p);
              const full     = slotFull(p.pos) && !already;
              const tooPricey= p.price > remaining && !already;
              const disabled = already || full || tooPricey;
              return (
                <div key={p.id} onClick={() => !disabled && addPlayer(p)}
                  style={{ ...st.card, padding:"10px 12px", opacity: disabled ? 0.45 : 1,
                    cursor: disabled ? "not-allowed" : "pointer",
                    border: already ? "1.5px solid #00ff87" : "1.5px solid #1e2a38" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ fontSize:22 }}>{p.flag}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:600, color:"#e6edf3" }}>{p.name}</div>
                      <div style={{ fontSize:11, color:"#8b949e" }}>{p.team}</div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontSize:14, fontWeight:800, color: tooPricey?"#ff453a":"#00ff87" }}>${p.price}M</div>
                      <div style={{ fontSize:10, color:"#8b949e" }}>{p.goals} goals</div>
                    </div>
                    {already && <span style={{ fontSize:16 }}>✅</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Action buttons ─────────────────────────────────────── */}
      <div style={{ display:"flex", gap:8, marginTop:16 }}>
        <button onClick={clearTeam}
          style={{ flex:1, padding:"11px", borderRadius:12, border:"1.5px solid #1e2a38", background:"#141c26", color:"#8b949e", fontSize:13, fontWeight:700, cursor:"pointer" }}>
          🗑 Clear
        </button>
        <button onClick={handleShare} disabled={!isComplete}
          style={{ flex:1, padding:"11px", borderRadius:12, border:"none", background: isComplete?"#1e2a38":"#141c26", color: isComplete?"#e6edf3":"#4a5568", fontSize:13, fontWeight:700, cursor: isComplete?"pointer":"not-allowed" }}>
          📤 Share
        </button>
        <button onClick={handleSave} disabled={!isComplete}
          style={{ flex:2, padding:"11px", borderRadius:12, border:"none",
            background: isComplete?"linear-gradient(135deg,#00ff87,#00c9a7)":"#141c26",
            color: isComplete?"#0d1117":"#4a5568", fontSize:13, fontWeight:800, cursor: isComplete?"pointer":"not-allowed" }}>
          ⭐ Save & Compete
        </button>
      </div>
      {shareMsg && <div style={{ textAlign:"center", color:"#00ff87", fontSize:12, marginTop:8 }}>{shareMsg}</div>}
      {!isComplete && <div style={{ textAlign:"center", color:"#8b949e", fontSize:11, marginTop:8 }}>Pick all 11 players to save your team</div>}

      {/* DraftKings upsell inside Fantasy */}
      <div style={{ marginTop:20 }}>
        <SponsorBanner/>
      </div>

      {/* Pro League upsell */}
      <div style={{ ...proSt.proCard, marginTop:4 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={proSt.proTitle}>🏆 Fantasy League</div>
            <div style={proSt.proSub}>Compete vs friends · $500 prize pool</div>
          </div>
          <button style={proSt.proBtn} onClick={onShowPremium}>Go Pro</button>
        </div>
      </div>
    </div>
  );
}

// Single pitch slot (filled or empty)
function PitchSlot({ player, pos, onAdd, onRemove }) {
  const color = posColors2[pos];
  if (player) return (
    <div style={fSt.slotFilled} onClick={onRemove}>
      <div style={{ ...fSt.slotCircle, background: color+"22", border:`2px solid ${color}`, boxShadow:`0 0 8px ${color}44` }}>
        <span style={{ fontSize:18 }}>{player.flag}</span>
      </div>
      <div style={fSt.slotName}>{player.name.split(" ").slice(-1)[0]}</div>
      <div style={{ ...fSt.slotPos, color }}>${player.price}M</div>
    </div>
  );
  return (
    <div style={fSt.slotEmpty} onClick={onAdd}>
      <div style={{ ...fSt.slotCircle, border:`2px dashed ${color}55`, background:"transparent" }}>
        <span style={{ fontSize:16, color: color+"88" }}>+</span>
      </div>
      <div style={{ ...fSt.slotPos, color: color+"88" }}>{pos}</div>
    </div>
  );
}

const fSt = {
  budgetCard:    { background:"#141c26", borderRadius:14, padding:"14px 16px", marginBottom:16, border:"1.5px solid #1e2a38" },
  pitch: {
    background:"linear-gradient(180deg,#0a2e14 0%,#0d3a18 40%,#0a2e14 100%)",
    borderRadius:16, padding:"16px 8px", marginBottom:16,
    border:"2px solid #1a4a20", position:"relative", overflow:"hidden",
  },
  pitchLines:    { position:"absolute", inset:0, pointerEvents:"none" },
  centerCircle:  { position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)", width:60, height:60, borderRadius:"50%", border:"1px solid rgba(255,255,255,0.15)" },
  halfLine:      { position:"absolute", top:"50%", left:0, right:0, height:1, background:"rgba(255,255,255,0.12)" },
  penBox:        { position:"absolute", top:0, left:"30%", right:"30%", height:40, border:"1px solid rgba(255,255,255,0.12)", borderTop:"none" },
  penBoxBottom:  { position:"absolute", bottom:0, left:"30%", right:"30%", height:40, border:"1px solid rgba(255,255,255,0.12)", borderBottom:"none" },
  pitchRow:      { display:"flex", justifyContent:"space-around", alignItems:"center", padding:"10px 4px", position:"relative", zIndex:1 },
  slotFilled:    { display:"flex", flexDirection:"column", alignItems:"center", gap:3, cursor:"pointer", width:64 },
  slotEmpty:     { display:"flex", flexDirection:"column", alignItems:"center", gap:3, cursor:"pointer", width:64 },
  slotCircle:    { width:46, height:46, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center" },
  slotName:      { fontSize:9, color:"#e6edf3", fontWeight:700, textAlign:"center", maxWidth:60, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  slotPos:       { fontSize:9, fontWeight:700 },
  pickerSection: { background:"#141c26", borderRadius:14, padding:"14px", marginBottom:12, border:"1.5px solid #1e2a38" },
};

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const StatRow=({label,value})=>(
  <div style={{display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid #1e2a38"}}>
    <span style={st.cardSub}>{label}</span>
    <span style={{color:"#e6edf3",fontSize:13}}>{value}</span>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// AMAZON ASSOCIATES SHOP
// Replace AMAZON_TAG below with your Associate tag (e.g. "mysite-20")
// Sign up free at: https://affiliate-program.amazon.com
// Every purchase through your links earns 3–8% commission paid monthly
// ─────────────────────────────────────────────────────────────────────────────
const AMAZON_TAG = "YOUR-TAG-20"; // ← replace with your Associates tag
const amzLink = (query) =>
  `https://www.amazon.com/s?k=${encodeURIComponent(query)}&tag=${AMAZON_TAG}`;

const shopProducts = [
  // ── Team Kits ──────────────────────────────────────────────────────
  { id:"k1",  cat:"Kits",        flag:"🇦🇷", name:"Argentina 2026 Home Jersey",       brand:"Adidas", price:"$89.99", badge:"⭐ Best Seller", query:"Argentina 2026 World Cup jersey Adidas",       img:"🥇" },
  { id:"k2",  cat:"Kits",        flag:"🇧🇷", name:"Brazil 2026 Home Jersey",           brand:"Nike",   price:"$89.99", badge:"🔥 Hot",        query:"Brazil 2026 World Cup jersey Nike",             img:"🟡" },
  { id:"k3",  cat:"Kits",        flag:"🏴󠁧󠁢󠁥󠁮󠁧󠁿", name:"England 2026 Home Jersey",          brand:"Nike",   price:"$89.99", badge:"",             query:"England 2026 World Cup jersey Nike",           img:"⚪" },
  { id:"k4",  cat:"Kits",        flag:"🇫🇷", name:"France 2026 Home Jersey",           brand:"Nike",   price:"$89.99", badge:"🔥 Hot",        query:"France 2026 World Cup jersey Nike",             img:"🔵" },
  { id:"k5",  cat:"Kits",        flag:"🇪🇸", name:"Spain 2026 Home Jersey",            brand:"Adidas", price:"$84.99", badge:"⭐ Best Seller", query:"Spain 2026 World Cup jersey Adidas",           img:"🔴" },
  { id:"k6",  cat:"Kits",        flag:"🇵🇹", name:"Portugal 2026 Home Jersey",         brand:"Nike",   price:"$84.99", badge:"",             query:"Portugal 2026 World Cup jersey Nike",          img:"🟢" },
  { id:"k7",  cat:"Kits",        flag:"🇩🇪", name:"Germany 2026 Home Jersey",          brand:"Adidas", price:"$84.99", badge:"",             query:"Germany 2026 World Cup jersey Adidas",         img:"⚫" },
  { id:"k8",  cat:"Kits",        flag:"🇺🇸", name:"USA 2026 Home Jersey",              brand:"Nike",   price:"$84.99", badge:"🏠 Host",       query:"USA 2026 World Cup jersey Nike",               img:"🔵" },
  { id:"k9",  cat:"Kits",        flag:"🇲🇽", name:"Mexico 2026 Home Jersey",           brand:"Adidas", price:"$84.99", badge:"🏠 Host",       query:"Mexico 2026 World Cup jersey Adidas",          img:"🟢" },
  { id:"k10", cat:"Kits",        flag:"🇳🇱", name:"Netherlands 2026 Home Jersey",      brand:"Nike",   price:"$84.99", badge:"",             query:"Netherlands 2026 World Cup jersey Nike",       img:"🟠" },
  { id:"k11", cat:"Kits",        flag:"🇨🇦", name:"Canada 2026 Home Jersey",           brand:"Nike",   price:"$79.99", badge:"🏠 Host",       query:"Canada 2026 World Cup jersey Nike",            img:"🔴" },
  { id:"k12", cat:"Kits",        flag:"🇧🇪", name:"Belgium 2026 Home Jersey",          brand:"Adidas", price:"$79.99", badge:"",             query:"Belgium 2026 World Cup jersey Adidas",         img:"🔴" },
  // ── Balls & Gear ───────────────────────────────────────────────────
  { id:"g1",  cat:"Balls & Gear",flag:"⚽",  name:"Adidas FIFA WC 2026 Official Ball", brand:"Adidas", price:"$164.99",badge:"🏆 Official",   query:"Adidas FIFA World Cup 2026 official match ball",img:"⚽" },
  { id:"g2",  cat:"Balls & Gear",flag:"⚽",  name:"FIFA World Cup 2026 Replica Ball",  brand:"Adidas", price:"$39.99", badge:"💰 Best Value", query:"Adidas FIFA World Cup 2026 replica ball",      img:"🔵" },
  { id:"g3",  cat:"Balls & Gear",flag:"🧤",  name:"Goalkeeper Gloves Pro",             brand:"Nike",   price:"$49.99", badge:"",             query:"Nike goalkeeper gloves pro World Cup",          img:"🧤" },
  { id:"g4",  cat:"Balls & Gear",flag:"👟",  name:"Nike Mercurial Superfly Boots",     brand:"Nike",   price:"$229.99",badge:"⭐ Pro Pick",   query:"Nike Mercurial Superfly football boots",       img:"👟" },
  { id:"g5",  cat:"Balls & Gear",flag:"👟",  name:"Adidas Predator Elite Boots",       brand:"Adidas", price:"$249.99",badge:"",             query:"Adidas Predator Elite football boots",         img:"👟" },
  { id:"g6",  cat:"Balls & Gear",flag:"🏆",  name:"FIFA World Cup Trophy Replica",     brand:"FIFA",   price:"$59.99", badge:"🎁 Gift Idea",  query:"FIFA World Cup trophy replica 2026",           img:"🏆" },
  // ── Fan Accessories ────────────────────────────────────────────────
  { id:"a1",  cat:"Accessories", flag:"🧣",  name:"World Cup 2026 Fan Scarf Set",      brand:"FIFA",   price:"$24.99", badge:"🎁 Gift Idea",  query:"FIFA World Cup 2026 fan scarf",                img:"🧣" },
  { id:"a2",  cat:"Accessories", flag:"📖",  name:"Panini World Cup 2026 Sticker Album",brand:"Panini",price:"$19.99", badge:"🔥 Hot",        query:"Panini World Cup 2026 sticker album",          img:"📖" },
  { id:"a3",  cat:"Accessories", flag:"📋",  name:"World Cup 2026 Wall Chart Poster",  brand:"FIFA",   price:"$12.99", badge:"💰 Best Value", query:"FIFA World Cup 2026 wall chart fixture poster",img:"📋" },
  { id:"a4",  cat:"Accessories", flag:"🪩",  name:"World Cup 2026 Mini Table Football",brand:"Generic",price:"$34.99", badge:"🎁 Gift Idea",  query:"World Cup 2026 table football game",           img:"🪩" },
  { id:"a5",  cat:"Accessories", flag:"🎽",  name:"World Cup 2026 Fan T-Shirt",        brand:"Adidas", price:"$34.99", badge:"",             query:"FIFA World Cup 2026 fan t-shirt",              img:"🎽" },
  { id:"a6",  cat:"Accessories", flag:"🧢",  name:"World Cup 2026 Snapback Cap",       brand:"Nike",   price:"$29.99", badge:"",             query:"FIFA World Cup 2026 cap hat",                  img:"🧢" },
  { id:"a7",  cat:"Accessories", flag:"🎮",  name:"EA Sports FC 26 (FIFA 2026)",       brand:"EA",     price:"$69.99", badge:"🎮 Gaming",     query:"EA Sports FC 26 FIFA 2026 game",               img:"🎮" },
  { id:"a8",  cat:"Accessories", flag:"📱",  name:"World Cup Phone Case (All Teams)",  brand:"Generic",price:"$14.99", badge:"",             query:"World Cup 2026 phone case football",           img:"📱" },
];

const badgeColors = {
  "⭐ Best Seller": { bg:"#ffb80022", color:"#ffb800" },
  "🔥 Hot":         { bg:"#ff6b3522", color:"#ff6b35" },
  "🏆 Official":    { bg:"#00ff8722", color:"#00ff87" },
  "💰 Best Value":  { bg:"#51cf6622", color:"#51cf66" },
  "🎁 Gift Idea":   { bg:"#cc5de822", color:"#cc5de8" },
  "🏠 Host":        { bg:"#4dabf722", color:"#4dabf7" },
  "⭐ Pro Pick":    { bg:"#ffb80022", color:"#ffb800" },
  "🎮 Gaming":      { bg:"#a9e34b22", color:"#a9e34b" },
};

function ShopTab() {
  const [cat,     setCat]     = useState("All");
  const [sort,    setSort]    = useState("default");
  const [search,  setSearch]  = useState("");
  const [clicked, setClicked] = useState({});

  const cats = ["All", "Kits", "Balls & Gear", "Accessories"];

  const markClick = (id) => setClicked(c => ({ ...c, [id]: true }));

  let filtered = shopProducts
    .filter(p => cat === "All" || p.cat === cat)
    .filter(p => search === "" || p.name.toLowerCase().includes(search.toLowerCase()));

  if (sort === "price-asc")  filtered = [...filtered].sort((a,b) => parseFloat(a.price.slice(1)) - parseFloat(b.price.slice(1)));
  if (sort === "price-desc") filtered = [...filtered].sort((a,b) => parseFloat(b.price.slice(1)) - parseFloat(a.price.slice(1)));

  const isTagSet = AMAZON_TAG !== "YOUR-TAG-20";

  return (
    <div style={st.tabContent}>
      {/* Header */}
      <h2 style={st.sectionTitle}>🛒 Shop</h2>
      <p style={st.sectionSub}>Official World Cup kits & merchandise</p>

      {/* Amazon badge + commission note */}
      <div style={shopSt.amazonBanner}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:28 }}>📦</span>
          <div>
            <div style={{ fontSize:13, fontWeight:800, color:"#ff9900" }}>Powered by Amazon</div>
            <div style={{ fontSize:11, color:"#8b949e" }}>
              {isTagSet
                ? "✅ Affiliate tag active — you earn 3–8% on every purchase"
                : "⚠️ Set your Amazon tag to start earning commission"}
            </div>
          </div>
        </div>
        {!isTagSet && (
          <a href="https://affiliate-program.amazon.com" target="_blank" rel="noopener noreferrer"
            style={shopSt.joinBtn}>Join →</a>
        )}
      </div>

      {/* Search bar */}
      <div style={shopSt.searchRow}>
        <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#4a5568", fontSize:14 }}>🔍</span>
        <input
          placeholder="Search kits, balls, accessories…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={shopSt.searchInput}
        />
        {search && (
          <button onClick={() => setSearch("")}
            style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", color:"#8b949e", cursor:"pointer", fontSize:16 }}>×</button>
        )}
      </div>

      {/* Category filter */}
      <div style={{ display:"flex", gap:6, marginBottom:10, flexWrap:"wrap" }}>
        {cats.map(c => (
          <button key={c} onClick={() => setCat(c)}
            style={{ ...st.pill, background: cat===c ? "#ff9900" : "#1e2a38", color: cat===c ? "#0d1117" : "#8b949e" }}>
            {c}
          </button>
        ))}
      </div>

      {/* Sort */}
      <div style={{ display:"flex", gap:6, marginBottom:16, alignItems:"center" }}>
        <span style={{ fontSize:11, color:"#8b949e" }}>Sort:</span>
        {[["default","Featured"],["price-asc","Price ↑"],["price-desc","Price ↓"]].map(([val,label]) => (
          <button key={val} onClick={() => setSort(val)}
            style={{ ...st.pill, padding:"3px 10px", fontSize:11, background: sort===val ? "#1e2a38" : "transparent", color: sort===val ? "#e6edf3" : "#8b949e", border: sort===val ? "1px solid #4a5568" : "1px solid transparent" }}>
            {label}
          </button>
        ))}
      </div>

      {/* Results count */}
      <div style={{ ...st.cardSub, marginBottom:12 }}>{filtered.length} products</div>

      {/* Product grid */}
      <div style={shopSt.grid}>
        {filtered.map((p, i) => {
          const bc = badgeColors[p.badge];
          return (
            <div key={p.id}>
              {/* AdSense every 6 products (full width) */}
              {i > 0 && i % 6 === 0 && (
                <div style={{ gridColumn:"1/-1" }}><AdSenseAd/></div>
              )}
              <div style={shopSt.productCard}>
                {/* Badge */}
                {p.badge && (
                  <div style={{ ...shopSt.productBadge, background: bc?.bg, color: bc?.color }}>
                    {p.badge}
                  </div>
                )}

                {/* Product image area */}
                <div style={shopSt.imgBox}>
                  <span style={{ fontSize:36 }}>{p.flag}</span>
                  {clicked[p.id] && (
                    <div style={shopSt.clickedOverlay}>✓ Opening Amazon…</div>
                  )}
                </div>

                {/* Info */}
                <div style={shopSt.productInfo}>
                  <div style={shopSt.productName}>{p.name}</div>
                  <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:4 }}>
                    <span style={shopSt.brandPill}>{p.brand}</span>
                    <span style={shopSt.productCat}>{p.cat}</span>
                  </div>
                  <div style={shopSt.productPrice}>{p.price}</div>
                </div>

                {/* CTA */}
                <a
                  href={amzLink(p.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markClick(p.id)}
                  style={shopSt.buyBtn}
                >
                  🛒 Buy on Amazon
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign:"center", padding:"40px 0", color:"#8b949e" }}>
          No products found for "{search}"
        </div>
      )}

      {/* Earnings estimator */}
      <div style={shopSt.earningsCard}>
        <div style={{ fontSize:14, fontWeight:800, color:"#e6edf3", marginBottom:10 }}>💰 Your Earnings Potential</div>
        {[
          { visits:"100 daily visitors", conv:"3 purchases/day",  avg:"$75 avg order", earn:"~$7–18/day"  },
          { visits:"500 daily visitors", conv:"15 purchases/day", avg:"$75 avg order", earn:"~$34–90/day" },
          { visits:"2k daily visitors",  conv:"60 purchases/day", avg:"$75 avg order", earn:"~$135–360/day"},
        ].map((row, i) => (
          <div key={i} style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom: i<2?"1px solid #1e2a38":"none", alignItems:"center" }}>
            <div>
              <div style={{ fontSize:12, color:"#e6edf3" }}>{row.visits}</div>
              <div style={{ fontSize:10, color:"#8b949e" }}>{row.conv} · {row.avg}</div>
            </div>
            <div style={{ fontSize:14, fontWeight:800, color:"#00ff87" }}>{row.earn}</div>
          </div>
        ))}
        <div style={{ fontSize:10, color:"#4a5568", marginTop:8 }}>Based on Amazon's 3–8% commission rate for sporting goods</div>
      </div>
    </div>
  );
}

const shopSt = {
  amazonBanner: { background:"#ff990014", border:"1.5px solid #ff990033", borderRadius:14, padding:"14px", marginBottom:16, display:"flex", justifyContent:"space-between", alignItems:"center", gap:10 },
  joinBtn:      { background:"#ff9900", color:"#0d1117", border:"none", borderRadius:10, padding:"7px 14px", fontSize:12, fontWeight:800, cursor:"pointer", textDecoration:"none", whiteSpace:"nowrap" },
  searchRow:    { position:"relative", marginBottom:14 },
  searchInput:  { width:"100%", background:"#141c26", border:"1.5px solid #1e2a38", borderRadius:12, padding:"10px 36px", fontSize:13, color:"#e6edf3", outline:"none", boxSizing:"border-box" },
  grid:         { display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 },
  productCard:  { background:"#141c26", borderRadius:14, border:"1.5px solid #1e2a38", overflow:"hidden", display:"flex", flexDirection:"column" },
  productBadge: { fontSize:9, fontWeight:800, padding:"4px 8px", letterSpacing:"0.3px" },
  imgBox:       { height:80, display:"flex", alignItems:"center", justifyContent:"center", background:"#0d1117", position:"relative" },
  clickedOverlay:{ position:"absolute", inset:0, background:"#00ff8799", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, color:"#0d1117" },
  productInfo:  { padding:"10px 10px 6px", flex:1 },
  productName:  { fontSize:12, fontWeight:700, color:"#e6edf3", lineHeight:1.3 },
  brandPill:    { fontSize:9, fontWeight:700, background:"#1e2a38", color:"#8b949e", padding:"2px 6px", borderRadius:6 },
  productCat:   { fontSize:9, color:"#4a5568" },
  productPrice: { fontSize:15, fontWeight:800, color:"#ff9900", marginTop:6 },
  buyBtn:       { display:"block", textAlign:"center", background:"linear-gradient(135deg,#ff9900,#e68900)", color:"#0d1117", fontWeight:800, fontSize:12, padding:"10px", textDecoration:"none", borderTop:"1px solid #1e3318", transition:"opacity 0.15s" },
  earningsCard: { background:"#141c26", border:"1.5px solid #1e2a38", borderRadius:14, padding:"16px", marginTop:8 },
};
const tabs=[
  {id:"teams",      label:"Teams",   icon:"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"},
  {id:"players",    label:"Players", icon:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"},
  {id:"fixture",    label:"Fixtures",icon:"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"},
  {id:"ranking",    label:"Ranking", icon:"M18 20V10M12 20V4M6 20v-6"},
  {id:"prediction", label:"Predict", icon:"M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"},
  {id:"fantasy",    label:"Fantasy", icon:"M12 2l2 7h7l-5.5 4 2 7L12 16l-5.5 4 2-7L3 9h7z"},
  {id:"shop",       label:"Shop",    icon:"M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"},
];

export default function App() {
  const [active,      setActive]      = useState("teams");
  const [showPremium, setShowPremium] = useState(false);
  useAdSense(); // ← loads AdSense script into <head>
  return (
    <div style={st.root}>
      {showPremium&&<PremiumModal onClose={()=>setShowPremium(false)}/>}
      <header style={st.header}>
        <div style={{fontSize:28}}>⚽</div>
        <div>
          <div style={st.leagueTitle}>World Cup 2026</div>
          <div style={st.leagueSub}>USA · Canada · Mexico · 48 Teams</div>
        </div>
        <button style={st.proHeaderBtn} onClick={()=>setShowPremium(true)}>⭐ Go Pro</button>
      </header>
      <NewsTicker/>
      <BrandLogoStrip/>
      <AdSenseAd style={{ margin:"8px 14px 0" }} />
      <main style={st.main}>
        {active==="teams"      && <TeamsTab/>}
        {active==="players"    && <PlayersTab/>}
        {active==="fixture"    && <FixtureTab/>}
        {active==="ranking"    && <RankingTab/>}
        {active==="prediction" && <PredictionTab onShowPremium={()=>setShowPremium(true)}/>}
        {active==="fantasy"    && <FantasyTab    onShowPremium={()=>setShowPremium(true)}/>}
        {active==="shop"       && <ShopTab/>}
      </main>
      <nav style={st.bottomNav}>
        {tabs.map(t=>(
          <button key={t.id} style={{...st.navBtn,color:active===t.id?"#00ff87":t.id==="shop"?"#ff9900":"#4a5568",opacity:active===t.id?1:0.7}} onClick={()=>setActive(t.id)}>
            <Icon d={t.icon} size={17}/>
            <span style={{fontSize:8.5,marginTop:2,fontWeight:active===t.id?700:400}}>{t.label}</span>
            {active===t.id&&<div style={{...st.navIndicator,background:t.id==="shop"?"#ff9900":"#00ff87"}}/>}
          </button>
        ))}
      </nav>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────────────────────
const st = {
  root:         {fontFamily:"'Inter',system-ui,sans-serif",background:"#0d1117",color:"#e6edf3",minHeight:"100vh",maxWidth:480,margin:"0 auto",display:"flex",flexDirection:"column"},
  header:       {display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"#0d1117",borderBottom:"1px solid #1e2a38",position:"sticky",top:0,zIndex:10},
  leagueTitle:  {fontSize:17,fontWeight:800,letterSpacing:"-0.5px"},
  leagueSub:    {fontSize:10,color:"#8b949e"},
  proHeaderBtn: {marginLeft:"auto",background:"linear-gradient(135deg,#00ff87,#00c9a7)",color:"#0d1117",border:"none",borderRadius:20,padding:"5px 12px",fontSize:11,fontWeight:800,cursor:"pointer"},
  main:         {flex:1,overflowY:"auto",paddingBottom:80},
  tabContent:   {padding:"18px 14px"},
  sectionTitle: {fontSize:22,fontWeight:800,margin:"0 0 4px",letterSpacing:"-0.5px"},
  sectionSub:   {fontSize:12,color:"#8b949e",margin:"0 0 16px"},
  card:         {background:"#141c26",borderRadius:12,padding:"14px",border:"1.5px solid #1e2a38",cursor:"pointer"},
  cardTitle:    {fontSize:14,fontWeight:600,color:"#e6edf3"},
  cardSub:      {fontSize:12,color:"#8b949e"},
  accent:       {color:"#00ff87",fontWeight:700},
  groupHeader:  {fontSize:11,fontWeight:700,color:"#8b949e",letterSpacing:"1px",textTransform:"uppercase",marginBottom:8,paddingLeft:2},
  expandPanel:  {marginTop:12,paddingTop:12,borderTop:"1px solid #1e2a38",display:"flex",flexDirection:"column",gap:6},
  pill:         {padding:"5px 12px",borderRadius:20,border:"none",fontSize:12,fontWeight:600,cursor:"pointer"},
  rank:         {fontSize:13,color:"#8b949e",minWidth:26},
  posBadge:     {padding:"2px 7px",borderRadius:6,fontSize:10,fontWeight:700},
  confBadge:    {padding:"2px 7px",borderRadius:6,fontSize:10,fontWeight:700,display:"inline-block"},
  matchRow:     {display:"flex",alignItems:"center",justifyContent:"space-between",gap:4},
  scoreBox:     {background:"#0d1117",borderRadius:8,padding:"6px 10px",minWidth:52,textAlign:"center"},
  scoreText:    {fontSize:17,fontWeight:800,color:"#e6edf3"},
  vsText:       {fontSize:12,fontWeight:700,color:"#8b949e"},
  teamName:     {fontSize:12,fontWeight:600,color:"#e6edf3"},
  tableHeader:  {display:"flex",padding:"6px 12px",marginBottom:2},
  tableRow:     {display:"flex",alignItems:"center",padding:"8px 12px",borderRadius:8},
  submitBtn:    {width:"100%",padding:"14px",borderRadius:12,border:"none",background:"#00ff87",color:"#0d1117",fontSize:15,fontWeight:700,cursor:"pointer"},
  navIndicator: {position:"absolute",bottom:0,width:20,height:3,borderRadius:2,background:"#00ff87"},
  bottomNav:    {position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"#0d1117",borderTop:"1px solid #1e2a38",display:"flex",zIndex:20},
  navBtn:       {flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"10px 4px",background:"none",border:"none",cursor:"pointer",position:"relative",transition:"color 0.15s"},
};
