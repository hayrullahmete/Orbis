import type { ComponentProps, CSSProperties } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "className" | "style"> & { value: number; min: number; max: number };

/** Range input whose track is filled up to the thumb; the native control cannot style that part. */
export function Slider({ value, min, max, ...rest }: Props) {
  return <input {...rest} type="range" className="slider" min={min} max={max} value={value} style={{ "--fill": (value - min) / (max - min) } as CSSProperties} />;
}
