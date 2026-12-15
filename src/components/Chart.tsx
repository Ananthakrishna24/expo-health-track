import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../theme';

/**
 * One chart description that both the app's screens and the chat agent
 * use. The agent returns objects of this shape and the chat draws them.
 */
export type ChartSpec = {
  type: 'line' | 'bar';
  title?: string;
  unit?: string;
  series: {
    name: string;
    color?: string;
    points: { x: string; y: number | null }[];
  }[];
  yMin?: number;
  yMax?: number;
  /** Shaded horizontal bands, e.g. recovery zones. */
  bands?: { from: number; to: number; color: string }[];
  /** Color each bar by its value, e.g. recovery colors. */
  colorBy?: 'recovery';
};

const PALETTE = [colors.strain, colors.green, colors.sleep, colors.steps, colors.red, colors.yellow];
const H = 180;
const PAD = { l: 34, r: 10, t: 12, b: 24 };

function niceTicks(min: number, max: number, count = 4): number[] {
  if (max === min) return [min];
  const step0 = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

function shortLabel(x: string): string {
  // "2026-12-15" -> "15 Dec"; other labels pass through.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x);
  if (!m) return x.length > 8 ? x.slice(0, 8) : x;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]}`;
}

function recoveryFill(v: number) {
  return v >= 67 ? colors.green : v >= 34 ? colors.yellow : colors.red;
}

export function Chart({ spec, height = H }: { spec: ChartSpec; height?: number }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const xs = spec.series[0]?.points.map((p) => p.x) ?? [];
  const allY = spec.series.flatMap((s) => s.points.map((p) => p.y)).filter((y): y is number => y != null);
  let yMin = spec.yMin ?? (allY.length ? Math.min(...allY) : 0);
  let yMax = spec.yMax ?? (allY.length ? Math.max(...allY) : 1);
  if (spec.type === 'bar' && spec.yMin == null) yMin = Math.min(0, yMin);
  if (yMax === yMin) yMax = yMin + 1;
  if (spec.yMin == null && spec.type === 'line') yMin -= (yMax - yMin) * 0.1;
  if (spec.yMax == null) yMax += (yMax - yMin) * 0.1;

  const plotW = Math.max(1, width - PAD.l - PAD.r);
  const plotH = height - PAD.t - PAD.b;
  const n = xs.length;
  const xAt = (i: number) => PAD.l + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const yAt = (v: number) => PAD.t + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const ticks = niceTicks(yMin, yMax);
  const labelEvery = Math.max(1, Math.ceil(n / 5));

  return (
    <View onLayout={onLayout}>
      {spec.title ? <Text style={styles.title}>{spec.title}</Text> : null}
      {width > 0 && n > 0 ? (
        <Svg width={width} height={height}>
          {spec.bands?.map((b, i) => (
            <Rect
              key={`b${i}`}
              x={PAD.l}
              width={plotW}
              y={yAt(Math.min(b.to, yMax))}
              height={Math.max(0, yAt(Math.max(b.from, yMin)) - yAt(Math.min(b.to, yMax)))}
              fill={b.color}
              opacity={0.08}
            />
          ))}
          {ticks.map((t) => (
            <G key={`t${t}`}>
              <Line x1={PAD.l} x2={PAD.l + plotW} y1={yAt(t)} y2={yAt(t)} stroke={colors.border} strokeWidth={1} />
              <SvgText x={PAD.l - 6} y={yAt(t) + 4} fontSize={10} fill={colors.textMuted} textAnchor="end">
                {String(t)}
              </SvgText>
            </G>
          ))}
          {spec.type === 'bar'
            ? spec.series.map((s, si) => {
                const groupW = plotW / n;
                const barW = Math.max(2, (groupW * 0.7) / spec.series.length);
                return s.points.map((p, i) => {
                  if (p.y == null) return null;
                  const x = PAD.l + i * groupW + groupW * 0.15 + si * barW;
                  const y0 = yAt(Math.max(yMin, 0));
                  const y1 = yAt(p.y);
                  const fill = spec.colorBy === 'recovery' ? recoveryFill(p.y) : s.color ?? PALETTE[si % PALETTE.length];
                  return (
                    <Rect key={`${si}-${i}`} x={x} y={Math.min(y0, y1)} width={barW} height={Math.abs(y0 - y1)} rx={Math.min(3, barW / 2)} fill={fill} />
                  );
                });
              })
            : spec.series.map((s, si) => {
                const color = s.color ?? PALETTE[si % PALETTE.length];
                let d = '';
                let pen = false;
                s.points.forEach((p, i) => {
                  if (p.y == null) {
                    pen = false;
                    return;
                  }
                  d += `${pen ? 'L' : 'M'}${xAt(i).toFixed(1)},${yAt(p.y).toFixed(1)} `;
                  pen = true;
                });
                const last = [...s.points].reverse().findIndex((p) => p.y != null);
                const li = last < 0 ? -1 : s.points.length - 1 - last;
                return (
                  <G key={`s${si}`}>
                    <Path d={d} stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    {n <= 31
                      ? s.points.map((p, i) =>
                          p.y == null ? null : <Circle key={i} cx={xAt(i)} cy={yAt(p.y)} r={2.4} fill={color} />,
                        )
                      : null}
                    {li >= 0 ? <Circle cx={xAt(li)} cy={yAt(s.points[li].y!)} r={4} fill={color} stroke={colors.bg} strokeWidth={2} /> : null}
                  </G>
                );
              })}
          {xs.map((x, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <SvgText
                key={`x${i}`}
                x={spec.type === 'bar' ? PAD.l + (i + 0.5) * (plotW / n) : xAt(i)}
                y={height - 6}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {shortLabel(x)}
              </SvgText>
            ) : null,
          )}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      {spec.series.length > 1 ? (
        <View style={styles.legend}>
          {spec.series.map((s, si) => (
            <View key={s.name} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: s.color ?? PALETTE[si % PALETTE.length] }]} />
              <Text style={styles.legendText}>{s.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontWeight: '700', fontSize: 14, marginBottom: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 14, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  legendText: { color: colors.textSecondary, fontSize: 12 },
});
