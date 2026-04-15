import React from 'react';
import { FaStar, FaStarHalfAlt, FaRegStar } from 'react-icons/fa';

interface AttractiveGaugeProps {
  value?: number;
  max?: number;
  label?: string;
}

const AttractiveGauge: React.FC<AttractiveGaugeProps> = ({
  value = 2.5,
  max = 5,
  label = 'KRITISCHER BEREICH',
}) => {
  const safeMax = max > 0 ? max : 5;
  const safeValue = isNaN(value) ? 0 : value;
  const percent = Math.min(Math.max(safeValue / safeMax, 0), 1);
  const needleRotation = percent * 180 - 90;

  const renderStars = () => {
    const size = 26;
    const fullStars = Math.floor(safeValue);
    const fraction = safeValue - fullStars;
    const hasHalf = fraction >= 0.25 && fraction < 0.75;

    return Array.from({ length: 5 }).map((_, index) => {
      const starIndex = index + 1;
      const commonStyle: React.CSSProperties = {
        width: size,
        height: size,
      };

      if (starIndex <= fullStars) {
        return (
          <FaStar
            key={starIndex}
            style={commonStyle}
            className="text-yellow-400"
          />
        );
      }

      if (hasHalf && starIndex === fullStars + 1) {
        return (
          <FaStarHalfAlt
            key={starIndex}
            style={commonStyle}
            className="text-yellow-400"
          />
        );
      }

      return (
        <FaRegStar
          key={starIndex}
          style={commonStyle}
          className="text-gray-300"
        />
      );
    });
  };

  return (
    <div
      style={{
        width: '320px',
        padding: '25px',
        textAlign: 'center',
        fontFamily: 'sans-serif',
      
      }}
    >
      <svg viewBox="0 0 200 120" style={{ overflow: 'visible' }}>
        <defs>
          {/* Vibrant Gradient */}
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF5F5F" />
            <stop offset="50%" stopColor="#FFC371" />
            <stop offset="100%" stopColor="#33CC33" />
          </linearGradient>
        </defs>

        {/* Background Track (Grey) */}
        <path
          d="M20,100 A80,80 0 0,1 180,100"
          fill="none"
          stroke="#F2F202"
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.1"
        />

        {/* The Colored Arc with Segments */}
        <path
          d="M20,100 A80,80 0 0,1 180,100"
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="18"
          strokeDasharray="13, 2" /* Clean, visible segments */
        />

        {/* Sharp Modern Needle */}
        <g
          transform={`rotate(${needleRotation}, 100, 100)`}
          style={{ transition: 'transform 0.8s ease-out' }}
        >
          {/* Needle Base Pin */}
          <circle cx="100" cy="100" r="7" fill="#333" />
          {/* Tapered Pointer */}
          <path d="M97,100 L100,20 L103,100 Z" fill="#333" />
          {/* White center dot for "expensive" look */}
          <circle cx="100" cy="100" r="2" fill="#fff" />
        </g>
      </svg>

      {/* Numerical Text */}
      <div
        style={{
          marginTop: '10px',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <span
          style={{
            fontSize: '28px',
            fontWeight: 900,
            letterSpacing: '0.03em',
            color: '#222',
            textShadow: '0 2px 6px rgba(0,0,0,0.12)',
            transition: 'color 0.3s ease, transform 0.3s ease',
            transform: 'translateY(0)',
          }}
        >
          {safeValue.toFixed(1)}{' '}
          <span
            style={{
              fontSize: '26px',
              fontWeight: 700,
              color: '#777',
              marginLeft: '4px',
            }}
          >
            / {safeMax}
          </span>
        </span>
      </div>

      {/* Stars Section */}
      <div
        style={{
          margin: '10px 0',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        {renderStars()}
      </div>

      {/* Optional Label */}
      {label && (
        <div
          style={{
            fontSize: '14px',
            fontWeight: 700,
            color: '#666',
            textTransform: 'uppercase',
            letterSpacing: '1px',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export default AttractiveGauge;
