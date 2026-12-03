import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

/** Khối nội dung "lật" từ chiều sâu lên khi cuộn tới. */
export default function Reveal3D({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <div style={{ perspective: 1400 }}>
      <motion.div
        initial={{ opacity: 0, rotateX: 14, y: 60, scale: 0.97 }}
        whileInView={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay }}
        style={{ transformOrigin: '50% 0%' }}
      >
        {children}
      </motion.div>
    </div>
  );
}
