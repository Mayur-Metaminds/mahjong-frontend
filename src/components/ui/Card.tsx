import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (

    <div
      className={`glass-card card-gradient rounded-[var(--radius-lg)] border border-[#2c1440] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-sm)] ${className}`}
    >
      {children}
    </div>


  );
}
