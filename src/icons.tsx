import Svg, { Circle, Path, Polyline } from "react-native-svg";

type IconProps = { color: string; size?: number };

function frame(size: number) {
  return { width: size, height: size, viewBox: "0 0 24 24", fill: "none" as const };
}

const stroke = (color: string) => ({
  stroke: color,
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function ShoppingCart({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18" {...stroke(color)} />
      <Path d="M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25" {...stroke(color)} />
      <Circle cx="18" cy="20" r="2" {...stroke(color)} />
      <Circle cx="8" cy="20" r="2" {...stroke(color)} />
    </Svg>
  );
}

export function History({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" {...stroke(color)} />
      <Path d="M3 3v5h5" {...stroke(color)} />
      <Path d="M12 7v5l4 2" {...stroke(color)} />
    </Svg>
  );
}

export function Package({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" {...stroke(color)} />
      <Path d="M12 22V12" {...stroke(color)} />
      <Polyline points="3.29 7 12 12 20.71 7" {...stroke(color)} />
      <Path d="m7.5 4.27 9 5.15" {...stroke(color)} />
    </Svg>
  );
}

export function Zap({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" {...stroke(color)} />
    </Svg>
  );
}

export function ChevronLeft({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="m15 18-6-6 6-6" {...stroke(color)} />
    </Svg>
  );
}

export function Trash({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="M3 6h18" {...stroke(color)} />
      <Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" {...stroke(color)} />
      <Path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" {...stroke(color)} />
      <Path d="M10 11v6" {...stroke(color)} />
      <Path d="M14 11v6" {...stroke(color)} />
    </Svg>
  );
}

export function ListChecks({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Path d="m3 17 2 2 4-4" {...stroke(color)} />
      <Path d="m3 7 2 2 4-4" {...stroke(color)} />
      <Path d="M13 6h8" {...stroke(color)} />
      <Path d="M13 12h8" {...stroke(color)} />
      <Path d="M13 18h8" {...stroke(color)} />
    </Svg>
  );
}

export function GitCompare({ color, size = 24 }: IconProps) {
  return (
    <Svg {...frame(size)}>
      <Circle cx="18" cy="18" r="3" {...stroke(color)} />
      <Circle cx="6" cy="6" r="3" {...stroke(color)} />
      <Path d="M13 6h3a2 2 0 0 1 2 2v7" {...stroke(color)} />
      <Path d="M11 18H8a2 2 0 0 1-2-2V9" {...stroke(color)} />
    </Svg>
  );
}
