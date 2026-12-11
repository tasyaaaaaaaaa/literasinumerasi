import { useEffect, useRef, useState } from 'react';
import { Delete, Rocket } from 'lucide-react';
import { PLAYER_ORDER, PLAYER_THEMES } from '../game/assets';
import { evaluateSpaceShot, normalizeDisplayExpression } from '../game/mathParser';
import { sound } from '../game/sound';
import type { PlayerId, PlayerState, ShotFeedback, SpaceTarget } from '../game/types';
import { PlayerEmblem } from './PlayerEmblem';

interface Round3SpaceProps {
  players: PlayerState[];
  targets: SpaceTarget[];
  paused: boolean;
  onShotImpact: (payload: {
    playerId: PlayerId;
    slot: 0 | 1 | 2;
    targetId: number;
    isHit: boolean;
  }) => void;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Projectile {
  active: boolean;
  playerId: PlayerId;
  startX: number;
  startY: number;
  targetSlot: 0 | 1 | 2;
  targetId: number;
  progress: number;
  isHit: boolean;
  color: string;
}

interface FloatingCallout {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

const PARTICLE_POOL_SIZE = 96;
const SLOT_X_RATIOS = [0.22, 0.5, 0.78] as const;
const ROCKET_X_RATIOS: Record<PlayerId, number> = {
  A: 0.17,
  B: 0.5,
  C: 0.83,
};

const KEYPAD_ROWS = [
  ['7', '8', '9', '÷', '^'],
  ['4', '5', '6', '×', '('],
  ['1', '2', '3', '−', ')'],
  ['0', '+'],
] as const;

export function Round3Space({ players, targets, paused, onShotImpact }: Round3SpaceProps) {
  const [selectedSlots, setSelectedSlots] = useState<Record<PlayerId, 0 | 1 | 2>>({
    A: 0,
    B: 1,
    C: 2,
  });
  const [expressions, setExpressions] = useState<Record<PlayerId, string>>({
    A: '',
    B: '',
    C: '',
  });
  const [feedbacks, setFeedbacks] = useState<Record<PlayerId, ShotFeedback | null>>({
    A: null,
    B: null,
    C: null,
  });
  const [focusedPlayer, setFocusedPlayer] = useState<PlayerId>('A');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs synced from React so the 60fps canvas loop never restarts on state changes
  const targetsRef = useRef<SpaceTarget[]>(targets);
  const selectedSlotsRef = useRef<Record<PlayerId, 0 | 1 | 2>>(selectedSlots);
  const pausedRef = useRef<boolean>(paused);
  const onShotImpactRef = useRef(onShotImpact);

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  useEffect(() => {
    selectedSlotsRef.current = selectedSlots;
  }, [selectedSlots]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onShotImpactRef.current = onShotImpact;
  }, [onShotImpact]);

  // Pooled simulation entities
  const simRef = useRef<{
    width: number;
    height: number;
    time: number;
    hitstop: number;
    trauma: number;
    recoil: Record<PlayerId, number>;
    slotFlash: [number, number, number];
    slotScale: [number, number, number];
    stars: Star[];
    particles: Particle[];
    projectiles: Projectile[];
    callouts: FloatingCallout[];
  } | null>(null);

  if (!simRef.current) {
    const stars: Star[] = Array.from({ length: 72 }, (_, i) => ({
      x: ((i * 97 + 13) % 1000) / 1000,
      y: ((i * 53 + 29) % 1000) / 1000,
      r: (i % 3) * 0.65 + 0.85,
      phase: i * 0.9,
      speed: 0.7 + (i % 5) * 0.35,
    }));
    const particles: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.6,
      size: 3,
      color: '#FBBF24',
    }));
    const projectiles: Projectile[] = Array.from({ length: 12 }, () => ({
      active: false,
      playerId: 'A',
      startX: 0,
      startY: 0,
      targetSlot: 0,
      targetId: -1,
      progress: 0,
      isHit: false,
      color: '#EF4444',
    }));
    const callouts: FloatingCallout[] = Array.from({ length: 12 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -42,
      life: 0,
      maxLife: 0.95,
      text: '',
      color: '#FFFFFF',
    }));
    simRef.current = {
      width: 1200,
      height: 360,
      time: 0,
      hitstop: 0,
      trauma: 0,
      recoil: { A: 0, B: 0, C: 0 },
      slotFlash: [0, 0, 0],
      slotScale: [1, 1, 1],
      stars,
      particles,
      projectiles,
      callouts,
    };
  }

  const spawnBurst = (x: number, y: number, color: string, count: number) => {
    const sim = simRef.current;
    if (!sim) return;
    let spawned = 0;
    for (let i = 0; i < sim.particles.length && spawned < count; i++) {
      const p = sim.particles[i];
      if (!p.active) {
        const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.35;
        const speed = 75 + Math.random() * 170;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 0;
        p.maxLife = 0.42 + Math.random() * 0.28;
        p.size = 2.6 + Math.random() * 3.4;
        p.color = spawned % 3 === 0 ? '#FEF3C7' : color;
        spawned++;
      }
    }
  };

  const spawnCallout = (x: number, y: number, text: string, color: string) => {
    const sim = simRef.current;
    if (!sim) return;
    const slot = sim.callouts.find((c) => !c.active) ?? sim.callouts[0];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -44;
    slot.life = 0;
    slot.maxLife = 0.95;
    slot.text = text;
    slot.color = color;
  };

  // Mount isolated Canvas2D animation loop once
  useEffect(() => {
    const mount = mountRef.current;
    const canvas = canvasRef.current;
    if (!mount || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = mount.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(150, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (simRef.current) {
        simRef.current.width = w;
        simRef.current.height = h;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let rafId = 0;
    let lastTs = performance.now();

    const getTargetPos = (slot: number, w: number, h: number, t: number) => {
      const x = w * SLOT_X_RATIOS[slot];
      const orbR = Math.max(26, Math.min(50, h * 0.18));
      const baseY = Math.max(h * 0.36, orbR + 38);
      const bob = Math.sin(t * 2.1 + slot * 2.05) * (h < 250 ? 4 : 9);
      return { x, y: baseY + bob };
    };

    const drawRocket = (
      x: number,
      y: number,
      angle: number,
      bodyHex: string,
      darkHex: string,
      label: string,
      thrust: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Animated exhaust flame
      const flameH = 14 + thrust * 9;
      ctx.beginPath();
      ctx.moveTo(-6, 17);
      ctx.lineTo(0, 17 + flameH);
      ctx.lineTo(6, 17);
      ctx.closePath();
      ctx.fillStyle = '#FBBF24';
      ctx.fill();

      // Side fins
      ctx.fillStyle = bodyHex;
      ctx.strokeStyle = '#091124';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 4);
      ctx.lineTo(-20, 19);
      ctx.lineTo(-9, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(11, 4);
      ctx.lineTo(20, 19);
      ctx.lineTo(9, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main fuselage
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.quadraticCurveTo(13, -8, 11, 17);
      ctx.lineTo(-11, 17);
      ctx.quadraticCurveTo(-13, -8, 0, -25);
      ctx.closePath();
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();

      // Nose cone
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.quadraticCurveTo(8, -14, 9.5, -8);
      ctx.lineTo(-9.5, -8);
      ctx.quadraticCurveTo(-8, -14, 0, -25);
      ctx.closePath();
      ctx.fillStyle = bodyHex;
      ctx.fill();
      ctx.stroke();

      // Color band & porthole badge
      ctx.beginPath();
      ctx.arc(0, 4, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = bodyHex;
      ctx.fill();
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = label === 'C' ? '#0F172A' : '#FFFFFF';
      ctx.font = '800 10.5px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 4.5);

      ctx.restore();
    };

    const frame = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      const sim = simRef.current!;
      const { width: w, height: h } = sim;

      if (!pausedRef.current) {
        if (sim.hitstop > 0) {
          sim.hitstop = Math.max(0, sim.hitstop - dt);
        } else {
          sim.time += dt;

          // Update projectiles
          for (const proj of sim.projectiles) {
            if (!proj.active) continue;
            proj.progress += dt * 3.1;
            const tp = getTargetPos(proj.targetSlot, w, h, sim.time);
            if (proj.progress >= 1) {
              proj.active = false;
              sim.slotFlash[proj.targetSlot] = 1;
              sim.slotScale[proj.targetSlot] = proj.isHit ? 1.32 : 0.78;
              sim.trauma = Math.min(1, sim.trauma + (proj.isHit ? 0.52 : 0.28));
              sim.hitstop = proj.isHit ? 0.048 : 0.025;
              spawnBurst(tp.x, tp.y, proj.isHit ? '#34D399' : '#94A3B8', proj.isHit ? 22 : 12);
              spawnCallout(
                tp.x,
                tp.y - 26,
                proj.isHit ? `${proj.playerId}: +100` : `${proj.playerId}: Meleset`,
                proj.isHit ? '#6EE7B7' : '#CBD5E1'
              );
              if (proj.isHit) {
                sound.explosionHit();
              } else {
                sound.explosionMiss();
              }
              onShotImpactRef.current({
                playerId: proj.playerId,
                slot: proj.targetSlot,
                targetId: proj.targetId,
                isHit: proj.isHit,
              });
            }
          }
        }

        // Visual FX continue ticking in real dt during hitstop
        sim.trauma = Math.max(0, sim.trauma - dt * 2.2);
        for (const pid of PLAYER_ORDER) {
          sim.recoil[pid] = Math.max(0, sim.recoil[pid] - dt * 42);
        }
        for (let s = 0; s < 3; s++) {
          sim.slotFlash[s] = Math.max(0, sim.slotFlash[s] - dt * 4.8);
          sim.slotScale[s] += (1 - sim.slotScale[s]) * Math.min(1, dt * 11);
        }
        for (const p of sim.particles) {
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
        }
        for (const c of sim.callouts) {
          if (!c.active) continue;
          c.life += dt;
          if (c.life >= c.maxLife) {
            c.active = false;
            continue;
          }
          c.y += c.vy * dt;
        }
      }

      // Draw deep twilight observatory space backdrop
      ctx.save();
      const shake = sim.trauma * sim.trauma * 8;
      if (shake > 0.1) {
        ctx.translate((Math.random() - 0.5) * 2 * shake, (Math.random() - 0.5) * 2 * shake);
      }

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#091124');
      grad.addColorStop(0.62, '#112042');
      grad.addColorStop(1, '#1A2D59');
      ctx.fillStyle = grad;
      ctx.fillRect(-12, -12, w + 24, h + 24);

      // Subtle horizon arc evoking upper atmosphere
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 1.38, w * 0.68, h * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 102, 178, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Twinkling stars
      for (const st of sim.stars) {
        const alpha = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(sim.time * st.speed + st.phase));
        ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h * 0.88, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const rocketY = h - Math.max(28, Math.min(42, h * 0.16));

      // Dashed aim sightlines from each rocket to its selected target orb
      for (const pid of PLAYER_ORDER) {
        const slot = selectedSlotsRef.current[pid];
        const rx = w * ROCKET_X_RATIOS[pid];
        const tp = getTargetPos(slot, w, h, sim.time);
        const theme = PLAYER_THEMES[pid];

        ctx.save();
        ctx.setLineDash([6, 7]);
        ctx.lineDashOffset = -sim.time * 28;
        ctx.strokeStyle = theme.spaceAccentHex;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx, rocketY - 18);
        ctx.lineTo(tp.x, tp.y + 30);
        ctx.stroke();
        ctx.restore();
      }

      // Draw 3 hovering numbered target orbs
      const liveTargets = targetsRef.current;
      const orbRadius = Math.max(26, Math.min(50, h * 0.18));
      for (let slot = 0; slot < 3; slot++) {
        const target = liveTargets.find((t) => t.slot === slot);
        if (!target) continue;
        const tp = getTargetPos(slot, w, h, sim.time);
        const scale = sim.slotScale[slot];
        const flash = sim.slotFlash[slot];

        // Lock rings for any players aiming at this target
        const aimingPlayers = PLAYER_ORDER.filter((pid) => selectedSlotsRef.current[pid] === slot);
        aimingPlayers.forEach((pid, idx) => {
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, orbRadius * scale + 7 + idx * 6, 0, Math.PI * 2);
          ctx.strokeStyle = PLAYER_THEMES[pid].spaceAccentHex;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        });

        ctx.save();
        ctx.translate(tp.x, tp.y);
        ctx.scale(scale, scale);

        // Soft planetary halo
        ctx.beginPath();
        ctx.arc(0, 0, orbRadius + 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
        ctx.fill();

        // Main target body
        const orbGrad = ctx.createRadialGradient(-14, -16, 4, 0, 0, orbRadius);
        orbGrad.addColorStop(0, flash > 0.25 ? '#FFFFFF' : '#334E86');
        orbGrad.addColorStop(0.7, flash > 0.25 ? '#FDE68A' : '#1E325C');
        orbGrad.addColorStop(1, '#0F1C3A');
        ctx.beginPath();
        ctx.arc(0, 0, orbRadius, 0, Math.PI * 2);
        ctx.fillStyle = orbGrad;
        ctx.fill();
        ctx.strokeStyle = flash > 0.25 ? '#FEF3C7' : '#FBBF24';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Subtle orbital equator ring
        ctx.beginPath();
        ctx.ellipse(0, 0, orbRadius * 1.24, orbRadius * 0.28, -0.18, 0.15, Math.PI - 0.15);
        ctx.strokeStyle = 'rgba(252, 211, 77, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp target index above
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`TARGET ${slot + 1}`, 0, -orbRadius * 0.52);

        // Hero target numeral
        ctx.font = `700 ${Math.round(orbRadius * 0.72)}px "JetBrains Mono", monospace`;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#081024';
        ctx.strokeText(String(target.value), 0, 5);
        ctx.fillStyle = '#FFFBEB';
        ctx.fillText(String(target.value), 0, 5);

        ctx.restore();
      }

      // Draw flying projectiles
      for (const proj of sim.projectiles) {
        if (!proj.active) continue;
        const tp = getTargetPos(proj.targetSlot, w, h, sim.time);
        const t = proj.progress;
        const x = proj.startX + (tp.x - proj.startX) * t;
        const y = proj.startY + (tp.y - proj.startY) * t - Math.sin(t * Math.PI) * 26;

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = proj.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();
      }

      // Draw 3 player rockets aimed gently toward their selected targets
      for (const pid of PLAYER_ORDER) {
        const slot = selectedSlotsRef.current[pid];
        const rx = w * ROCKET_X_RATIOS[pid];
        const ry = rocketY + sim.recoil[pid];
        const tp = getTargetPos(slot, w, h, sim.time);
        const angle = Math.atan2(tp.y - ry, tp.x - rx) + Math.PI / 2;
        const theme = PLAYER_THEMES[pid];
        const thrust = 0.5 + 0.5 * Math.sin(sim.time * 18 + (pid === 'A' ? 0 : pid === 'B' ? 2 : 4));
        drawRocket(rx, ry, angle, theme.spaceAccentHex, theme.darkHex, pid, thrust);
      }

      // Draw pooled particles
      for (const p of sim.particles) {
        if (!p.active) continue;
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw floating hit/miss score callouts
      for (const c of sim.callouts) {
        if (!c.active) continue;
        const alpha = 1 - c.life / c.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '800 17px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#081024';
        ctx.lineWidth = 4;
        ctx.strokeText(c.text, c.x, c.y);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    let closestSlot: 0 | 1 | 2 = 0;
    let bestDist = Infinity;
    SLOT_X_RATIOS.forEach((r, idx) => {
      const d = Math.abs(xRatio - r);
      if (d < bestDist) {
        bestDist = d;
        closestSlot = idx as 0 | 1 | 2;
      }
    });
    sound.click();
    setSelectedSlots((prev) => ({ ...prev, [focusedPlayer]: closestSlot }));
  };

  const appendToken = (playerId: PlayerId, token: string) => {
    sound.click();
    setFocusedPlayer(playerId);
    setExpressions((prev) => {
      if (prev[playerId].length >= 18) return prev;
      return { ...prev, [playerId]: prev[playerId] + token };
    });
  };

  const handleBackspace = (playerId: PlayerId) => {
    sound.click();
    setFocusedPlayer(playerId);
    setExpressions((prev) => ({ ...prev, [playerId]: prev[playerId].slice(0, -1) }));
  };

  const handleClear = (playerId: PlayerId) => {
    sound.click();
    setFocusedPlayer(playerId);
    setExpressions((prev) => ({ ...prev, [playerId]: '' }));
  };

  const handleFire = (playerId: PlayerId) => {
    if (paused) return;
    const slot = selectedSlots[playerId];
    const target = targets.find((t) => t.slot === slot);
    if (!target) return;

    const raw = expressions[playerId];
    const result = evaluateSpaceShot(raw, target.value);
    if (result.status === 'invalid') {
      sound.click();
      setFeedbacks((prev) => ({
        ...prev,
        [playerId]: {
          playerId,
          expression: raw,
          computed: null,
          target: target.value,
          outcome: 'invalid',
          message: result.message,
          timestamp: Date.now(),
        },
      }));
      return;
    }

    const isHit = result.status === 'hit';
    sound.rocketLaunch();
    setFeedbacks((prev) => ({
      ...prev,
      [playerId]: {
        playerId,
        expression: result.normalized,
        computed: result.computed,
        target: target.value,
        outcome: isHit ? 'hit' : 'miss',
        message: isHit
          ? `${result.normalized} = ${result.computed} · Tepat! +100`
          : `${result.normalized} = ${result.computed} ≠ ${target.value} · Meleset (0 penalti)`,
        timestamp: Date.now(),
      },
    }));
    setExpressions((prev) => ({ ...prev, [playerId]: '' }));

    // Launch projectile on Canvas2D; recoil rocket immediately
    const sim = simRef.current;
    if (sim) {
      const rx = sim.width * ROCKET_X_RATIOS[playerId];
      const ry = sim.height - 54;
      sim.recoil[playerId] = 12;
      spawnBurst(rx, ry + 24, '#FBBF24', 5);
      const proj = sim.projectiles.find((p) => !p.active) ?? sim.projectiles[0];
      proj.active = true;
      proj.playerId = playerId;
      proj.startX = rx;
      proj.startY = ry;
      proj.targetSlot = slot;
      proj.targetId = target.id;
      proj.progress = 0;
      proj.isHit = isHit;
      proj.color = PLAYER_THEMES[playerId].spaceAccentHex;
    } else {
      onShotImpact({ playerId, slot, targetId: target.id, isHit });
    }
  };

  return (
    <div
      data-testid="round3-stage"
      className="flex-1 min-h-0 flex flex-col bg-[#0A1328] overflow-y-auto md:overflow-hidden"
    >
      {/* TOP: Isolated live 60fps Canvas2D Space Arena — flexes smoothly to keep keypads always in view */}
      <div
        ref={mountRef}
        className="relative w-full h-[200px] md:flex-1 md:h-auto md:min-h-[160px] shrink border-b border-slate-700/80"
      >
        <canvas
          ref={canvasRef}
          data-testid="space-arena-canvas"
          onClick={handleCanvasClick}
          className="block h-full w-full cursor-crosshair"
        />
        {/* Minimal zero-blur top-left helper caption inside pointer-events-none wrapper */}
        <div className="absolute top-2.5 left-4 pointer-events-none">
          <p className="text-[11px] sm:text-xs font-medium text-slate-200/85">
            Pilih angka target · susun operasi hitung (+ − × ÷ ^) · 3 pemain bisa menembak bersamaan
          </p>
        </div>
      </div>

      {/* BOTTOM: 3 Simultaneous Compact Launch Consoles (all operation buttons visible with zero scroll) */}
      <section
        aria-label="Konsol roket tiga pemain"
        className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-2.5 p-2 sm:p-2.5 lg:p-3 bg-[#0D1833] shrink-0"
      >
        {PLAYER_ORDER.map((pid) => {
          const player = players.find((p) => p.id === pid)!;
          const theme = PLAYER_THEMES[pid];
          const chosenSlot = selectedSlots[pid];
          const activeTarget = targets.find((t) => t.slot === chosenSlot);
          const expr = expressions[pid];
          const fb = feedbacks[pid];
          const inputId = `space-expr-${pid}`;

          return (
            <form
              key={pid}
              data-testid={`space-console-${pid}`}
              onSubmit={(e) => {
                e.preventDefault();
                handleFire(pid);
              }}
              onFocus={() => setFocusedPlayer(pid)}
              className="flex flex-col gap-1.5 rounded-xl bg-[#122042] border border-slate-700 p-2 sm:p-2.5 text-white min-w-0"
            >
              {/* Console Header + Target Pickers */}
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <PlayerEmblem playerId={pid} size={22} />
                  <span className="font-display text-xs sm:text-sm font-bold truncate">
                    {player.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0" role="group" aria-label={`Pilih target ${player.name}`}>
                  {targets.map((t) => {
                    const isPicked = t.slot === chosenSlot;
                    return (
                      <button
                        key={t.slot}
                        type="button"
                        onClick={() => {
                          sound.click();
                          setFocusedPlayer(pid);
                          setSelectedSlots((prev) => ({ ...prev, [pid]: t.slot }));
                        }}
                        aria-pressed={isPicked}
                        aria-label={`${player.name} pilih target ${t.value}`}
                        className={`rounded-md px-2 py-0.5 font-mono text-xs sm:text-sm font-bold tabular-nums border transition-colors cursor-pointer min-w-[36px] sm:min-w-[40px] ${
                          isPicked
                            ? `${theme.bgSolid} ${theme.borderStrong} ${theme.textOnSolid}`
                            : 'bg-[#0A1328] border-slate-600 text-amber-200 hover:border-amber-300'
                        }`}
                      >
                        {t.value}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expression Input */}
              <div className="flex items-center gap-1.5">
                <label htmlFor={inputId} className="sr-only">
                  Operasi hitung {player.name} untuk target {activeTarget?.value ?? ''}
                </label>
                <input
                  id={inputId}
                  type="text"
                  autoComplete="off"
                  maxLength={18}
                  value={expr}
                  onChange={(e) =>
                    setExpressions((prev) => ({
                      ...prev,
                      [pid]: normalizeDisplayExpression(e.target.value),
                    }))
                  }
                  placeholder={`Target ${activeTarget?.value ?? ''}: mis. 8×2+4`}
                  className="flex-1 min-w-0 rounded-lg bg-[#081024] border border-slate-600 px-2.5 py-1.5 font-mono text-sm sm:text-base font-bold text-white placeholder:text-slate-400 placeholder:font-normal placeholder:text-[11px] focus:border-amber-400 focus:outline-none tabular-nums"
                />
                <button
                  type="submit"
                  aria-label={`Tembak roket ${player.name}`}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer h-[34px] sm:h-[38px] ${theme.bgSolid} ${theme.bgSolidHover} ${theme.textOnSolid}`}
                >
                  <Rocket className="h-3.5 w-3.5" />
                  Tembak
                </button>
              </div>

              {/* Compact Touch/Mouse Keypad */}
              <div className="grid grid-cols-5 gap-1">
                {KEYPAD_ROWS.slice(0, 3).flat().map((key) => {
                  const isOp = ['÷', '×', '−', '^', '(', ')'].includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => appendToken(pid, key)}
                      className={`h-7 lg:h-8 rounded-md font-mono text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                        isOp
                          ? 'bg-[#1D3263] border-slate-600 text-amber-200 hover:bg-[#26407D]'
                          : 'bg-[#0C1730] border-slate-700 text-white hover:bg-[#16274F]'
                      }`}
                    >
                      {key}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => appendToken(pid, '0')}
                  className="h-7 lg:h-8 rounded-md font-mono text-xs sm:text-sm font-bold border bg-[#0C1730] border-slate-700 text-white hover:bg-[#16274F] cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => appendToken(pid, '+')}
                  className="col-span-2 h-7 lg:h-8 rounded-md font-mono text-xs sm:text-sm font-bold border bg-[#1D3263] border-slate-600 text-amber-200 hover:bg-[#26407D] cursor-pointer"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => handleBackspace(pid)}
                  aria-label={`Hapus satu karakter ${player.name}`}
                  className="flex h-7 lg:h-8 items-center justify-center rounded-md border bg-[#0C1730] border-slate-700 text-slate-200 hover:bg-[#16274F] cursor-pointer"
                >
                  <Delete className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleClear(pid)}
                  aria-label={`Bersihkan input ${player.name}`}
                  className="h-7 lg:h-8 rounded-md font-mono text-xs font-bold border bg-[#0C1730] border-slate-700 text-slate-300 hover:bg-[#16274F] cursor-pointer"
                >
                  C
                </button>
              </div>

              {/* Inline result line (fixed height so consoles stay vertically aligned) */}
              <div className="min-h-[16px] text-[11px] font-medium tabular-nums truncate leading-tight">
                {fb ? (
                  <span
                    className={
                      fb.outcome === 'hit'
                        ? 'text-emerald-300'
                        : fb.outcome === 'miss'
                          ? 'text-slate-300'
                          : 'text-amber-300'
                    }
                  >
                    {fb.message}
                  </span>
                ) : (
                  <span className="text-slate-400">
                    Skor Babak 3: {player.round3}/1000
                  </span>
                )}
              </div>
            </form>
          );
        })}
      </section>
    </div>
  );
}
