import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

export interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  glowColor?: string;
}

export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTilt = 7,
  glowColor = 'rgba(79, 70, 229, 0.14)',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);
    setTilt({
      rotateX,
      rotateY,
      glareX: px * 100,
      glareY: py * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  };

  return (
    <div style={{ perspective: '1100px' }} className="h-full w-full">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        animate={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
          scale: tilt.active ? 1.015 : 1,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative h-full rounded-2xl transition-shadow duration-300 ${className}`}
      >
        {/* Subtle studio specular sheen for light surfaces */}
        <div
          className="pointer-events-none absolute inset-0 z-20 rounded-2xl transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(circle 240px at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.6), transparent 72%)`,
          }}
        />
        {/* Soft elevated halo */}
        <div
          className="pointer-events-none absolute -inset-1 -z-10 rounded-3xl blur-lg transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 0.9 : 0,
            background: `radial-gradient(circle 240px at ${tilt.glareX}% ${tilt.glareY}%, ${glowColor}, transparent 75%)`,
          }}
        />
        {children}
      </motion.div>
    </div>
  );
};
