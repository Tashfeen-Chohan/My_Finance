"use client";

import React, { useEffect, useState } from "react";

const STATUS_STEPS = [
  "Starting your garage...",
  "Syncing vehicles & fuel logs...",
  "Almost ready to ride...",
];

export function SplashScreen({ statusOverride }) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setStepIndex(1), 1600);
    const t2 = setTimeout(() => setStepIndex(2), 4200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const statusText = statusOverride || STATUS_STEPS[stepIndex];

  // Arc math matching RideLedger's icon-192x192.png (viewBox 192x192, center 96,96)
  const cx = 96;
  const cy = 96;
  const r = 56;
  const polarToCartesian = (angleDeg) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: (cx + r * Math.cos(rad)).toFixed(2),
      y: (cy + r * Math.sin(rad)).toFixed(2),
    };
  };
  const describeArc = (startDeg, endDeg) => {
    const start = polarToCartesian(startDeg);
    const end = polarToCartesian(endDeg);
    const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  };

  return (
    <div className="bg-background relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <style>{`
        @keyframes logoNeedleIgnition {
          0% {
            transform: rotate(-130deg);
          }
          38% {
            transform: rotate(130deg);
          }
          66% {
            transform: rotate(35deg);
          }
          82% {
            transform: rotate(62deg);
          }
          100% {
            transform: rotate(52deg);
          }
        }

        @keyframes ledBoxWave {
          0%, 100% {
            background-color: rgba(148, 163, 184, 0.22);
            transform: scaleY(1);
          }
          35% {
            background-color: #14b8a6;
            transform: scaleY(1.15);
          }
          55% {
            background-color: #3b82f6;
            transform: scaleY(1.1);
          }
        }

        @keyframes logoEntrance {
          0% {
            opacity: 0;
            transform: scale(0.9);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>

      <div className="relative z-10 flex flex-col items-center justify-center text-center">
        {/* Exact RideLedger Logo with Animated Ignition Needle Inside */}
        <div
          style={{ animation: "logoEntrance 450ms cubic-bezier(0.16, 1, 0.3, 1) forwards" }}
          className="border-border/80 relative h-28 w-28 overflow-hidden rounded-3xl border shadow-lg"
        >
          <svg
            viewBox="0 0 192 192"
            className="h-full w-full"
            role="img"
            aria-label="RideLedger Logo"
          >
            {/* Dark Rounded Background */}
            <rect width="192" height="192" rx="40" fill="#0D1117" />

            {/* Subtle Dark Track Gap Arc */}
            <path
              d={describeArc(142, 398)}
              fill="none"
              stroke="#1E293B"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Left Teal Arc */}
            <path
              d={describeArc(142, 260)}
              fill="none"
              stroke="#14B8A6"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Right Sky/Blue Arc */}
            <path
              d={describeArc(280, 398)}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Bottom Two Status Pills */}
            <rect x="74" y="128" width="44" height="8" rx="4" fill="#3B82F6" />
            <rect x="82" y="142" width="28" height="7" rx="3.5" fill="#94A3B8" />

            {/* Animated Tapered White Needle + Hollow Hub (rotates from 12 o'clock) */}
            <g
              style={{
                transformOrigin: "96px 96px",
                animation: "logoNeedleIgnition 2.2s cubic-bezier(0.22, 1, 0.36, 1) forwards",
              }}
            >
              {/* Tapered needle pointing straight up at 0deg */}
              <polygon points="92,94 96,54 100,94" fill="#F8FAFC" />
              {/* Center pivot ring */}
              <circle cx="96" cy="96" r="11" fill="#F8FAFC" />
              <circle cx="96" cy="96" r="4.5" fill="#0D1117" />
            </g>
          </svg>
        </div>

        {/* Brand & App Subtitle */}
        <div className="mt-5 space-y-1">
          <h1 className="text-foreground text-2xl font-bold tracking-tight">RideLedger</h1>
          <p className="text-muted-foreground text-xs font-medium tracking-wide">
            Vehicle Fuel &amp; Maintenance Tracker
          </p>
        </div>

        {/* Segmented LED Boxes Wave Bar + Status */}
        <div className="mt-6 flex flex-col items-center space-y-3">
          <div className="grid w-44 grid-cols-10 gap-1" aria-hidden="true">
            {Array.from({ length: 10 }, (_, idx) => (
              <div
                key={idx}
                style={{
                  animation: `ledBoxWave 1.8s ease-in-out ${idx * 130}ms infinite`,
                }}
                className="h-2.5 rounded-[3px]"
              />
            ))}
          </div>

          <p className="text-muted-foreground text-xs font-medium">{statusText}</p>
        </div>
      </div>
    </div>
  );
}
