import React, { useState, useEffect, useRef } from 'react';
import '../App.css';

// ─── Constants ────────────────────────────────────────────────────────────────
const W = 650, H = 300;

// Google-Doodle palette
const BG_TOP    = '#0a0f1e';
const BG_BOT    = '#0d1f14';
const GRASS_CLR = '#1a3a1a';
const FOG_CLR   = 'rgba(30,80,50,0.18)';
const PLR_CLR   = '#4a6fa5';   // muted blue-slate silhouette
const PLR_DARK  = '#2d4a78';
const BALL_CLR  = '#ffffff';
const GOAL_CLR  = '#ffffff';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

function drawBackground(ctx) {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, BG_TOP);
  sky.addColorStop(0.65, '#0e2230');
  sky.addColorStop(1, BG_BOT);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const stars = [[40,20],[120,35],[200,15],[290,28],[380,10],[460,32],[550,18],[610,40],[80,55],[340,50]];
  stars.forEach(([x,y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 1, 0, Math.PI*2);
    ctx.fill();
  });

  // Grass strip
  ctx.fillStyle = GRASS_CLR;
  ctx.fillRect(0, H - 80, W, 80);

  // Pitch center line
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8,8]);
  ctx.beginPath(); ctx.moveTo(W/2, H-80); ctx.lineTo(W/2, H); ctx.stroke();
  ctx.setLineDash([]);

  // Ground highlight line
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H-80); ctx.lineTo(W, H-80); ctx.stroke();

  // Fog layers
  for (let i = 0; i < 3; i++) {
    const fog = ctx.createLinearGradient(0, H-90+i*10, 0, H);
    fog.addColorStop(0, 'transparent');
    fog.addColorStop(1, FOG_CLR);
    ctx.fillStyle = fog;
    ctx.fillRect(0, H-90+i*10, W, 90-i*10);
  }
}

function drawGoal(ctx, gx, gy, w, h, shake=0) {
  ctx.save();
  ctx.strokeStyle = GOAL_CLR;
  ctx.lineWidth = 3;
  ctx.shadowBlur = 6; ctx.shadowColor = 'rgba(255,255,255,0.4)';
  // Posts
  ctx.beginPath();
  ctx.moveTo(gx+shake*0.3, gy);
  ctx.lineTo(gx+shake*0.3, gy-h);
  ctx.lineTo(gx+w-shake*0.3, gy-h);
  ctx.lineTo(gx+w-shake*0.3, gy);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Net
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  const rows = 7, cols = 5;
  for (let r=1; r<=rows; r++) {
    const ny = gy - (h/rows)*r;
    const s = shake * Math.sin(r*0.5) * 0.6;
    ctx.beginPath(); ctx.moveTo(gx+s, ny); ctx.lineTo(gx+w+s*0.3, ny); ctx.stroke();
  }
  for (let c=1; c<cols; c++) {
    const nx = gx + (w/cols)*c;
    const s = shake * Math.cos(c) * 0.4;
    ctx.beginPath(); ctx.moveTo(nx+s, gy-h); ctx.lineTo(nx, gy); ctx.stroke();
  }
  ctx.restore();
}

function drawBall(ctx, x, y, r=8, spin=0) {
  ctx.save();
  ctx.shadowBlur = 14; ctx.shadowColor = 'rgba(255,255,255,0.7)';
  // Ball body
  const grad = ctx.createRadialGradient(x-r*0.3, y-r*0.3, r*0.1, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#cccccc');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
  ctx.shadowBlur = 0;

  // Pentagon patches
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = '#333';
  for (let i=0; i<5; i++) {
    const a = (i*2*Math.PI/5) - Math.PI/2;
    const px = Math.cos(a)*r*0.45, py = Math.sin(a)*r*0.45;
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

// ─── Silhouette Renderer ──────────────────────────────────────────────────────
// All angles are in radians. 0 = pointing down from joint.
function drawPlayer(ctx, x, groundY, {
  torsoAngle  = 0,
  hipAngle    = 0,
  headTilt    = 0,
  lUpArm      = 0.4,
  lLoArm      = 0,
  rUpArm      = -0.4,
  rLoArm      = 0,
  lUpLeg      = 0.15,
  lLoLeg      = 0,
  rUpLeg      = -0.15,
  rLoLeg      = 0,
  scale       = 1,
  flip        = false,
} = {}, color = PLR_CLR) {
  const sc = scale;

  // sizes
  const HD = 10*sc, TH = 30*sc, TW = 14*sc;
  const UL = 17*sc, LL = 16*sc; // upper/lower limb length
  const LW = 7*sc;               // limb width

  ctx.save();
  ctx.translate(x, groundY);
  if (flip) ctx.scale(-1,1);
  ctx.scale(sc/sc, 1); // normalize after flip

  // ── Helper: draw a rounded segment from joint downward ──
  function seg(jx, jy, angle, len, wid, clr=color) {
    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(angle);
    ctx.fillStyle = clr;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-wid/2, 0, wid, len, wid/2);
    } else {
      ctx.rect(-wid/2, 0, wid, len);
    }
    ctx.fill();
    ctx.restore();
  }

  // Shoulder / hip positions relative to torso pivot
  const torsoTop = -TH;
  const shoulderY = torsoTop + 4*sc;
  const hipY = 0;

  // ── Draw back-layer limbs first ──
  // Back leg (right when not flipped)
  const rHipX = TW*0.28;
  ctx.save();
  ctx.translate(rHipX, hipY);
  ctx.rotate(torsoAngle + rUpLeg);
  seg(0,0, 0, UL, LW, PLR_DARK);
  ctx.translate(0,UL);
  ctx.rotate(rLoLeg);
  seg(0,0, 0, LL, LW-1, PLR_DARK);
  ctx.restore();

  // Back arm (right)
  const rShX = TW*0.38;
  ctx.save();
  ctx.translate(rShX, shoulderY);
  ctx.rotate(torsoAngle + rUpArm);
  seg(0,0, 0, UL, LW, PLR_DARK);
  ctx.translate(0,UL);
  ctx.rotate(rLoArm);
  seg(0,0, 0, LL, LW-1, PLR_DARK);
  ctx.restore();

  // ── Torso ──
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoAngle);
  ctx.fillStyle = color;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-TW/2, torsoTop, TW, TH, 4);
  else ctx.rect(-TW/2, torsoTop, TW, TH);
  ctx.fill();

  // Head
  ctx.save();
  ctx.translate(0, torsoTop - HD);
  ctx.rotate(headTilt);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, HD, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // ── Front limbs ──
  const lHipX = -TW*0.28;
  ctx.save();
  ctx.translate(lHipX, hipY);
  ctx.rotate(torsoAngle + lUpLeg);
  seg(0,0, 0, UL, LW, color);
  ctx.translate(0,UL);
  ctx.rotate(lLoLeg);
  seg(0,0, 0, LL, LW-1, color);
  ctx.restore();

  const lShX = -TW*0.38;
  ctx.save();
  ctx.translate(lShX, shoulderY);
  ctx.rotate(torsoAngle + lUpArm);
  seg(0,0, 0, UL, LW, color);
  ctx.translate(0,UL);
  ctx.rotate(lLoArm);
  seg(0,0, 0, LL, LW-1, color);
  ctx.restore();

  ctx.restore();
}

// ─── Scenes ───────────────────────────────────────────────────────────────────
const SCENES = {
  goalkeeper(ctx, f) {
    const MAX = 150;
    const gGX = 490, gGY = H-80, gGW = 90, gGH = 110;
    drawGoal(ctx, gGX, gGY, gGW, gGH, 0);

    let bx, by, spin=0;
    if (f < 65) {
      const t = f/65;
      bx = lerp(100, gGX+18, t); by = lerp(H-120, gGY-95, t); spin = t*8;
    } else if (f < 95) {
      const t=(f-65)/30;
      bx = lerp(gGX+18, gGX+70, t); by = lerp(gGY-95, gGY-150, t); spin=8+t*3;
    } else {
      bx=gGX+70; by=gGY-150; spin=11;
    }
    drawBall(ctx, bx, by, 8, spin);

    // Goalkeeper: stands → dives left → crashes down
    let pose={};
    if (f < 20) {
      pose = {lUpArm:0.35,rUpArm:-0.35,lUpLeg:0.1,rUpLeg:-0.1};
    } else if (f < 65) {
      const t=(f-20)/45;
      pose = {
        torsoAngle: lerp(0,-0.55,t),
        lUpArm: lerp(0.35,-1.2,t), lLoArm: lerp(0,-0.4,t),
        rUpArm: lerp(-0.35,-1.4,t), rLoArm: lerp(0,-0.3,t),
        lUpLeg: lerp(0.1,0.65,t), lLoLeg: lerp(0,0.5,t),
        rUpLeg: lerp(-0.1,-0.85,t), rLoLeg: lerp(0,0.2,t),
      };
    } else if (f < 105) {
      const t=(f-65)/40;
      pose = {
        torsoAngle: lerp(-0.55,1.4,t),
        lUpArm: lerp(-1.2,0.7,t), rUpArm: lerp(-1.4,0.2,t),
        lUpLeg: lerp(0.65,-0.2,t), rUpLeg: lerp(-0.85,0.3,t),
        lLoLeg: lerp(0.5,0,t),
      };
    } else {
      pose = {torsoAngle:1.4, lUpArm:0.75, rUpArm:0.25, lUpLeg:-0.15, rUpLeg:0.25};
    }
    drawPlayer(ctx, 535, H-80, pose);
    return MAX;
  },

  defender(ctx, f) {
    const MAX = 170;
    // Attacker runs left → trips
    let attX = f < 85 ? lerp(60, 270, f/85) : 270;
    let bx = attX+20, by=H-82;
    let attPose={};
    if (f < 85) {
      const run=Math.sin(f*0.33);
      attPose={lUpLeg:run*0.65, rUpLeg:-run*0.65, lLoLeg:run>0?0.45:0, rLoLeg:run<0?0.45:0,
               lUpArm:-run*0.55, rUpArm:run*0.55};
    } else if (f < 120) {
      const t=(f-85)/35;
      attPose={torsoAngle:lerp(0,1.15,t), lUpLeg:lerp(0.4,-0.5,t), rUpLeg:lerp(-0.4,0.5,t),
               lUpArm:lerp(-0.6,0.8,t), rUpArm:lerp(0.6,-0.4,t)};
      bx = lerp(290,140,t); by = lerp(H-82,H-140,t);
    } else {
      attPose={torsoAngle:1.2, lUpLeg:-0.45, rUpLeg:0.45, lUpArm:0.8};
      bx=140; by=H-140;
    }
    drawPlayer(ctx, attX, H-80, attPose);
    drawBall(ctx, bx, by, 7.5, f*0.1);

    // Defender positions then slides
    let defX = f < 55 ? lerp(450, 315, f/55) : 315;
    let defPose={};
    if (f < 55) {
      const run=Math.sin(f*0.33);
      defPose={lUpLeg:-run*0.65, rUpLeg:run*0.65, lUpArm:run*0.5, rUpArm:-run*0.5};
    } else if (f < 95) {
      const t=(f-55)/40;
      defPose={
        torsoAngle:lerp(0,1.35,t),
        lUpLeg:lerp(-0.3,-1.05,t), lLoLeg:lerp(0,0.55,t),
        rUpLeg:lerp(0.3,0.9,t),
        lUpArm:lerp(0.5,1.1,t), rUpArm:lerp(-0.5,0.3,t),
      };
      defX=lerp(315,280,t);
    } else {
      defPose={torsoAngle:1.38, lUpLeg:-1.0, lLoLeg:0.5, rUpLeg:0.85, lUpArm:1.1, rUpArm:0.3};
      defX=280;
    }
    drawPlayer(ctx, defX, H-80, defPose);
    return MAX;
  },

  midfielder(ctx, f) {
    const MAX = 140;
    const midX = 200;
    let bx, by;
    if (f < 38) { bx=lerp(50,midX+14,f/38); by=H-82; }
    else if (f < 70) { const t=(f-38)/32; bx=lerp(midX+14,530,t); by=lerp(H-82,H-175,t); }
    else { bx=lerp(530,590,Math.min((f-70)/40,1)); by=H-175; }
    drawBall(ctx, bx, by, 7.5, f*0.12);

    let pose={};
    if (f < 22) {
      pose={lUpArm:0.3,rUpArm:-0.3,lUpLeg:0.1,rUpLeg:-0.1};
    } else if (f < 40) {
      const t=(f-22)/18;
      pose={torsoAngle:lerp(0,0.18,t), rUpLeg:lerp(-0.1,-1.0,t), rLoLeg:lerp(0,0.85,t),
            lUpLeg:0.08, lUpArm:lerp(0.3,1.0,t), rUpArm:lerp(-0.3,-0.95,t)};
    } else if (f < 62) {
      const t=(f-40)/22;
      pose={torsoAngle:lerp(0.18,-0.2,t), rUpLeg:lerp(-1.0,0.85,t), rLoLeg:lerp(0.85,-0.25,t),
            lUpLeg:0.06, lUpArm:lerp(1.0,-0.45,t), rUpArm:lerp(-0.95,0.55,t)};
    } else {
      const t=Math.min((f-62)/30,1);
      pose={torsoAngle:lerp(-0.2,0,t), rUpLeg:lerp(0.85,-0.1,t), rLoLeg:lerp(-0.25,0,t),
            lUpLeg:lerp(0.06,0.1,t), lUpArm:lerp(-0.45,0.3,t), rUpArm:lerp(0.55,-0.3,t)};
    }
    drawPlayer(ctx, midX, H-80, pose);
    return MAX;
  },

  attacker(ctx, f) {
    const MAX = 210;
    const gGX=490, gGY=H-80, gGW=90, gGH=110;
    let shake=0;
    let bx, by, spin=0;
    if (f < 32) { bx=lerp(60,235,f/32); by=lerp(H-170,H-82,f/32); spin=f*0.1;}
    else if (f < 58) { bx=235; by=H-82; spin=3.2;}
    else if (f < 105) {
      const t=(f-58)/47;
      bx=lerp(235,gGX+12,t); by=lerp(H-82,gGY-98,t); spin=3.2+t*9;
    } else if (f < 135) {
      const t=(f-105)/30;
      bx=gGX+12; by=lerp(gGY-98,gGY-20,t);
      shake=14*Math.sin((f-105)*0.45)*(1-t); spin+=0.2;
    } else { bx=gGX+12; by=gGY-20; spin+=0.05;}
    drawGoal(ctx, gGX, gGY, gGW, gGH, shake);
    drawBall(ctx, bx, by, 8, spin);

    // Attacker Rabona
    let aPose={};
    if (f < 32) { aPose={lUpArm:0.35,rUpArm:-0.35,lUpLeg:0.12,rUpLeg:-0.12}; }
    else if (f < 58) { aPose={lUpArm:0.4,rUpArm:-0.4,lUpLeg:0.15,rUpLeg:-0.15}; }
    else if (f < 78) {
      const t=(f-58)/20;
      aPose={torsoAngle:lerp(0,0.22,t),
             lUpLeg:lerp(0.15,0.38,t),
             rUpLeg:lerp(-0.15,0.62,t), rLoLeg:lerp(0,-0.55,t),
             lUpArm:lerp(0.4,1.15,t), rUpArm:lerp(-0.4,-1.1,t)};
    } else if (f < 105) {
      const t=(f-78)/27;
      aPose={torsoAngle:lerp(0.22,-0.1,t),
             lUpLeg:lerp(0.38,0.12,t),
             rUpLeg:lerp(0.62,-0.65,t), rLoLeg:lerp(-0.55,0.35,t),
             lUpArm:lerp(1.15,0.32,t), rUpArm:lerp(-1.1,-0.32,t)};
    } else {
      aPose={lUpArm:0.35,rUpArm:-0.35,lUpLeg:0.12,rUpLeg:-0.12};
    }
    drawPlayer(ctx, 235, H-80, aPose);

    // Goalkeeper dives but concedes
    let gPose={};
    if (f < 65) { gPose={lUpArm:0.35,rUpArm:-0.35,lUpLeg:0.1,rUpLeg:-0.1}; }
    else if (f < 108) {
      const t=(f-65)/43;
      gPose={torsoAngle:lerp(0,-0.62,t),
             lUpArm:lerp(0.35,-1.3,t), lLoArm:lerp(0,-0.4,t),
             rUpArm:lerp(-0.35,-1.05,t),
             lUpLeg:lerp(0.1,0.72,t), lLoLeg:lerp(0,0.55,t),
             rUpLeg:lerp(-0.1,-0.9,t), rLoLeg:lerp(0,0.2,t)};
    } else if (f < 148) {
      const t=(f-108)/40;
      gPose={torsoAngle:lerp(-0.62,1.42,t),
             lUpArm:lerp(-1.3,0.72,t), rUpArm:lerp(-1.05,0.22,t),
             lUpLeg:lerp(0.72,-0.2,t), rUpLeg:lerp(-0.9,0.3,t), lLoLeg:lerp(0.55,0,t)};
    } else {
      gPose={torsoAngle:1.43, lUpArm:0.72, rUpArm:0.22, lUpLeg:-0.18, rUpLeg:0.3};
    }
    drawPlayer(ctx, 547, H-80, gPose);
    return MAX;
  },
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function FootballAnimation() {
  const [scene, setScene]       = useState('goalkeeper');
  const [playing, setPlaying]   = useState(true);
  const [autoplay, setAutoplay] = useState(false);

  const canvasRef  = useRef(null);
  const frameRef   = useRef(0);
  const sceneRef   = useRef('goalkeeper');
  const playRef    = useRef(true);
  const autoRef    = useRef(false);
  const animRef    = useRef(null);

  useEffect(() => { sceneRef.current = scene; frameRef.current = 0; }, [scene]);
  useEffect(() => { playRef.current = playing; }, [playing]);
  useEffect(() => { autoRef.current = autoplay; }, [autoplay]);

  const ORDER = ['goalkeeper','defender','midfielder','attacker'];

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      drawBackground(ctx);

      const f   = frameRef.current;
      const key = sceneRef.current;
      const max = SCENES[key](ctx, f);

      if (playRef.current) {
        frameRef.current = (f + 1) % max;
        if (autoRef.current && frameRef.current === 0) {
          const idx = ORDER.indexOf(sceneRef.current);
          const next = ORDER[(idx + 1) % ORDER.length];
          sceneRef.current = next;
          setScene(next);
        }
      }
      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  const LABELS = {
    goalkeeper: 'Darvozabon', defender: 'Himoyachi',
    midfielder: 'Yarim Himoyachi', attacker: 'Hujumchi (Rabona)',
  };

  return (
    <div className="anim-wrap">
      <canvas ref={canvasRef} width={W} height={H} className="anim-canvas" />
      <div className="anim-controls">
        {ORDER.map(k => (
          <button key={k}
            className={`anim-btn ${scene===k?'anim-btn--active':''}`}
            onClick={() => setScene(k)}>
            {LABELS[k]}
          </button>
        ))}
        <button className={`anim-btn anim-btn--sys ${!playing?'anim-btn--active':''}`}
          onClick={() => setPlaying(p=>!p)}>
          {playing ? '⏸' : '▶'}
        </button>
        <button className={`anim-btn anim-btn--sys ${autoplay?'anim-btn--active':''}`}
          onClick={() => setAutoplay(a=>!a)}>
          🔁
        </button>
      </div>
    </div>
  );
}
