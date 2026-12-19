import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';

/**
 * Exact hatm.site pop-in reveal curve: smooth blur + lift entrance.
 */
export function Reveal({
  children,
  delay = 0,
  className = '',
  reducedMotion = false,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  reducedMotion?: boolean;
}) {
  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Signature hatm.site Bento SpotlightCard:
 * Mouse-following monochrome radial specular glow + optional 3D perspective tilt.
 */
export function SpotlightCard({
  children,
  className = '',
  interactive = false,
  tilt = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  tilt?: boolean;
  onClick?: () => void;
}) {
  const [mouse, setMouse] = useState({ x: 0, y: 0, rx: 0, ry: 0, active: false });

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    setMouse({
      x,
      y,
      rx: tilt ? ny * -4.5 : 0,
      ry: tilt ? nx * 4.5 : 0,
      active: true,
    });
  }

  return (
    <div
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={() => setMouse((m) => ({ ...m, rx: 0, ry: 0, active: false }))}
      style={{
        transform:
          tilt && mouse.active
            ? `perspective(1000px) rotateX(${mouse.rx}deg) rotateY(${mouse.ry}deg)`
            : undefined,
      }}
      className={`wx-card relative overflow-hidden ${interactive ? 'wx-card-interactive cursor-pointer' : ''} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: mouse.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${mouse.x}px ${mouse.y}px, var(--spotlight-hover), transparent 62%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Exact hatm.site global ambient monochrome CursorGlow.
 */
export function CursorGlow({ enabled = true }: { enabled?: boolean }) {
  const [pos, setPos] = useState({ x: -1000, y: -1000 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      return;
    }
    let rafId = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setPos({ x: e.clientX, y: e.clientY });
        setVisible(true);
      });
    };
    const onLeave = () => setVisible(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled || !visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300"
      style={{
        background: `radial-gradient(460px circle at ${pos.x}px ${pos.y}px, rgba(255, 255, 255, 0.052), rgba(255, 255, 255, 0.014) 42%, transparent 70%)`,
      }}
    />
  );
}

/**
 * Exact hatm.site cubic-eased AnimatedCounter for live local KPIs.
 */
export function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (value <= 0) {
      setDisplay(0);
      return;
    }
    const duration = 650;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}
