import type { ComponentProps, CSSProperties } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "className" | "style" | "onPointerUp" | "onKeyUp"> & {
  value: number; min: number; max: number;
  /** Called once a drag or key press ends, for changes that are too slow to apply on every step. */
  onCommit?: (value: number) => void;
};

/** Range input whose track is filled up to the thumb; the native control cannot style that part. */
export function Slider({ value, min, max, onCommit, ...rest }: Props) {
  return <input {...rest} type="range" className="slider" min={min} max={max} value={value} style={{ "--fill": (value - min) / (max - min) } as CSSProperties}
    onPointerUp={onCommit && ((event) => onCommit(Number(event.currentTarget.value)))}
    onKeyUp={onCommit && ((event) => { if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") onCommit(Number(event.currentTarget.value)); })} />;
}
