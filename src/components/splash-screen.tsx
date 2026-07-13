"use client"

import { useEffect, useState } from "react"

const SPLASH_STYLE = `
@keyframes fadeIn{0%{opacity:0; transform:scale(1.05)}100%{opacity:1; transform:scale(1)}}
@keyframes fadeOut{0%{opacity:1; transform:scale(1)}100%{opacity:0; transform:scale(1.02)}}
@keyframes driftCloud{0%{transform:translateX(-30%)}100%{transform:translateX(130%)}}
@keyframes driftCloud2{0%{transform:translateX(-40%)}100%{transform:translateX(120%)}}
@keyframes sunGlow{0%,100%{opacity:0.6}50%{opacity:0.9}}
@keyframes titleGlow{0%,100%{text-shadow:0 2px 20px rgba(0,0,0,0.5), 0 0 40px rgba(255,200,100,0.15)}50%{text-shadow:0 2px 30px rgba(0,0,0,0.6), 0 0 60px rgba(255,200,100,0.3)}}
@keyframes floatUp{0%{opacity:0; transform:translateY(24px)}100%{opacity:1; transform:translateY(0)}}
@keyframes birdFly{0%{transform:translate(-50px,0)}100%{transform:translate(calc(100vw + 50px), -30px)}}
@keyframes birdFlap{0%,100%{transform:rotate(0deg)}50%{transform:rotate(15deg)}}
@keyframes breathing{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes dustFloat{0%{opacity:0; transform:translateY(20px)}20%{opacity:0.4}100%{opacity:0; transform:translateY(-40px)}}
@keyframes lightSweep{0%{transform:translateX(-100%) skewX(-15deg)}100%{transform:translateX(200%) skewX(-15deg)}}
@keyframes seedSpin{0%{transform:rotate(0deg) translateY(0)}100%{transform:rotate(360deg) translateY(-60px); opacity:0}}

.splash-root{position:fixed; inset:0; z-index:9999; overflow:hidden; background:#0d1a2a}
.splash-root.fade-out{animation:fadeOut 0.9s cubic-bezier(0.4,0,0.2,1) forwards}

.bg-photo{position:absolute; inset:0; background-size:cover; background-position:center bottom; animation:fadeIn 1.2s ease-out, breathing 10s ease-in-out infinite}
.bg-photo::after{content:""; position:absolute; inset:0; background:linear-gradient(180deg, rgba(10,20,40,0.15) 0%, transparent 25%, transparent 55%, rgba(60,30,10,0.2) 100%)}

.vignette{position:absolute; inset:0; background:radial-gradient(ellipse at 50% 60%, transparent 0%, transparent 50%, rgba(0,0,0,0.4) 100%)}
.vignette-bottom{position:absolute; left:0; right:0; bottom:0; height:35%; background:linear-gradient(to top, rgba(20,15,5,0.5) 0%, transparent 100%)}

.light-rays{position:absolute; inset:0; overflow:hidden; pointer-events:none; mix-blend-mode:screen; opacity:0.4}
.light-rays::before{content:""; position:absolute; top:-10%; right:10%; width:60%; height:120%; background:linear-gradient(120deg, transparent 30%, rgba(255,220,150,0.15) 50%, transparent 70%); transform:skewX(-15deg); animation:lightSweep 8s ease-in-out infinite}

.sun-halo{position:absolute; top:12%; right:12%; width:200px; height:200px; border-radius:50%; background:radial-gradient(circle, rgba(255,230,160,0.4) 0%, rgba(255,200,100,0.1) 40%, transparent 70%); animation:sunGlow 5s ease-in-out infinite; filter:blur(10px)}
.sun-core{position:absolute; top:16%; right:16%; width:60px; height:60px; border-radius:50%; background:radial-gradient(circle, rgba(255,245,200,0.9) 0%, rgba(255,220,150,0.4) 60%, transparent 100%); animation:sunGlow 4s ease-in-out infinite}

.cloud-layer{position:absolute; top:0; left:0; right:0; height:45%; overflow:hidden; pointer-events:none}
.cloud{position:absolute; background-repeat:no-repeat; background-size:contain; filter:blur(0.5px)}
.cloud-1{top:8%; width:220px; height:70px; opacity:0.6; animation:driftCloud 50s linear infinite}
.cloud-2{top:20%; width:160px; height:50px; opacity:0.5; animation:driftCloud2 65s linear infinite; animation-delay:-25s}
.cloud-3{top:5%; width:200px; height:60px; opacity:0.4; animation:driftCloud 60s linear infinite; animation-delay:-40s}

.content-layer{position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; z-index:10; pointer-events:none}

.splash-title{text-align:center; animation:floatUp 1.4s cubic-bezier(0.2,0.8,0.2,1)}
.splash-title h1{font-size:4.5rem; font-weight:100; letter-spacing:0.5em; color:#fff; margin:0; animation:titleGlow 4s ease-in-out infinite; font-family:'Georgia', 'Noto Serif SC', serif; padding-left:0.5em}
.splash-title .gold{background:linear-gradient(135deg, #ffe5a0 0%, #ffd88a 40%, #f5c060 70%, #e8a940 100%); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent}

.divider{display:flex; align-items:center; gap:20px; margin-top:28px; opacity:0.5; animation:floatUp 1.4s ease-out 0.2s both}
.divider-line{width:60px; height:1px; background:linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)}
.divider-icon{font-size:14px; opacity:0.8}

.splash-sub{font-size:1rem; color:rgba(255,255,255,0.85); letter-spacing:0.4em; margin-top:18px; text-align:center; font-weight:400; animation:floatUp 1.4s ease-out 0.35s both; font-family:'SimSun', 'Songti SC', 'Noto Serif SC', 'STSong', 'Georgia', serif}
.splash-tag{font-size:0.75rem; color:rgba(255,255,255,0.55); letter-spacing:0.25em; margin-top:10px; text-align:center; animation:floatUp 1.4s ease-out 0.5s both; font-family:'SimSun', 'Songti SC', 'Noto Serif SC', 'STSong', 'Georgia', serif}

.loading-wrap{margin-top:50px; display:flex; flex-direction:column; align-items:center; gap:10px; animation:floatUp 1.4s ease-out 0.65s both}
.loading-line{width:240px; height:1px; background:rgba(255,255,255,0.12); position:relative; overflow:hidden}
.loading-fill{position:absolute; left:0; top:0; bottom:0; width:100%; background:linear-gradient(90deg, transparent, rgba(255,210,140,0.9), transparent); animation:loadingMove 2.8s ease-out forwards}
@keyframes loadingMove{0%{transform:translateX(-100%)}100%{transform:translateX(0)}}
.loading-text{font-size:0.65rem; color:rgba(255,255,255,0.35); letter-spacing:0.3em}

.birds{position:absolute; top:25%; left:0; right:0; height:120px; pointer-events:none}
.bird{position:absolute; color:rgba(255,255,255,0.5); font-size:14px; animation:birdFly 14s linear infinite}
.bird::before{content:'~'; display:inline-block; animation:birdFlap 0.25s ease-in-out infinite}
.bird:nth-child(1){top:15px; animation-delay:0s; animation-duration:16s}
.bird:nth-child(2){top:45px; animation-delay:-6s; animation-duration:20s; opacity:0.7}
.bird:nth-child(3){top:5px; animation-delay:-12s; animation-duration:15s; opacity:0.5}

.dust-particles{position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:5}
.dust{position:absolute; width:2.5px; height:2.5px; background:rgba(255,225,180,0.4); border-radius:50%; animation:dustFloat 6s ease-in-out infinite; box-shadow:0 0 4px rgba(255,225,180,0.3)}
.dust:nth-child(1){left:15%; bottom:35%; animation-delay:0s}
.dust:nth-child(2){left:35%; bottom:30%; animation-delay:-1.2s}
.dust:nth-child(3){left:55%; bottom:38%; animation-delay:-2.4s}
.dust:nth-child(4){left:75%; bottom:32%; animation-delay:-0.8s}
.dust:nth-child(5){left:25%; bottom:36%; animation-delay:-3s}
.dust:nth-child(6){left:65%; bottom:34%; animation-delay:-1.8s}
.dust:nth-child(7){left:45%; bottom:28%; animation-delay:-0.5s}
.dust:nth-child(8){left:85%; bottom:36%; animation-delay:-2.8s}

.seeds{position:absolute; bottom:40%; left:0; right:0; height:100px; pointer-events:none; overflow:hidden; z-index:5}
.seed{position:absolute; width:4px; height:4px; background:radial-gradient(circle, #ffd88a, #c89030); border-radius:50% 50% 50% 50% / 60% 60% 40% 40%; box-shadow:0 0 4px rgba(255,200,100,0.5)}
.seed:nth-child(1){left:20%; animation:seedSpin 3s ease-out infinite; animation-delay:0s}
.seed:nth-child(2){left:40%; animation:seedSpin 3.5s ease-out infinite; animation-delay:-0.5s}
.seed:nth-child(3){left:60%; animation:seedSpin 2.8s ease-out infinite; animation-delay:-1s}
.seed:nth-child(4){left:80%; animation:seedSpin 3.2s ease-out infinite; animation-delay:-1.5s}
.seed:nth-child(5){left:30%; animation:seedSpin 3s ease-out infinite; animation-delay:-2s}
.seed:nth-child(6){left:70%; animation:seedSpin 2.6s ease-out infinite; animation-delay:-2.5s}

.bottom-glow{position:absolute; bottom:0; left:50%; transform:translateX(-50%); width:80%; height:30%; background:radial-gradient(ellipse at bottom center, rgba(255,200,100,0.12) 0%, transparent 70%); pointer-events:none}
`

export function SplashScreen() {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 3500)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null

  const bgUrl = "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=vast%20golden%20wheat%20field%20under%20blue%20sky%20with%20white%20clouds%20majestic%20mountains%20on%20horizon%20golden%20hour%20sunlight%20cinematic%20landscape%20photography%20ultra%20realistic&image_size=landscape_16_9"

  return (
    <>
      <style>{SPLASH_STYLE}</style>
      <div className={`splash-root ${!visible ? 'fade-out' : ''}`}>
        <div className="bg-photo" style={{ backgroundImage: `url(${bgUrl})` }} />
        
        <div className="sun-halo" />
        <div className="sun-core" />
        
        <div className="light-rays" />

        <div className="cloud-layer">
          <svg className="cloud cloud-1" viewBox="0 0 200 60" fill="white">
            <ellipse cx="100" cy="30" rx="50" ry="22" />
            <ellipse cx="55" cy="38" rx="35" ry="18" />
            <ellipse cx="145" cy="38" rx="35" ry="18" />
          </svg>
          <svg className="cloud cloud-2" viewBox="0 0 150 45" fill="white">
            <ellipse cx="75" cy="22" rx="38" ry="16" />
            <ellipse cx="42" cy="28" rx="28" ry="14" />
            <ellipse cx="108" cy="28" rx="28" ry="14" />
          </svg>
          <svg className="cloud cloud-3" viewBox="0 0 180 50" fill="white">
            <ellipse cx="90" cy="25" rx="45" ry="18" />
            <ellipse cx="48" cy="32" rx="32" ry="15" />
            <ellipse cx="130" cy="32" rx="32" ry="15" />
          </svg>
        </div>

        <div className="birds">
          <span className="bird" />
          <span className="bird" />
          <span className="bird" />
        </div>

        <div className="seeds">
          <span className="seed" />
          <span className="seed" />
          <span className="seed" />
          <span className="seed" />
          <span className="seed" />
          <span className="seed" />
        </div>

        <div className="dust-particles">
          {Array.from({length:8}).map((_,i)=>(<span key={i} className="dust" />))}
        </div>

        <div className="vignette" />
        <div className="vignette-bottom" />
        <div className="bottom-glow" />

        <div className="content-layer">
          <div className="splash-title">
            <h1><span className="gold">READING</span> &amp; LIVE</h1>
          </div>
          
          <div className="divider">
            <span className="divider-line" />
            <span className="divider-icon">🌾</span>
            <span className="divider-line" />
          </div>
          
          <p className="splash-sub">阅 读 &nbsp;·&nbsp; 记 录 &nbsp;·&nbsp; 思 考 &nbsp;·&nbsp; 成 长</p>
          <p className="splash-tag">风 吹 麦 浪 &nbsp;·&nbsp; 心 向 远 方</p>

          <div className="loading-wrap">
            <div className="loading-line">
              <div className="loading-fill" />
            </div>
            <span className="loading-text">LOADING</span>
          </div>
        </div>
      </div>
    </>
  )
}
