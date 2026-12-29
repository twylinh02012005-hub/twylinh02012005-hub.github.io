import { escapeXml } from './workbookFile';
import type { Point } from '../shipOutline';

/**
 * Bản vẽ ghi thành nét vẽ của Excel (DrawingML), nên phóng to không vỡ và sửa được trong Excel.
 * Tọa độ tính bằng px như bản vẽ SVG: x sang phải, y xuống dưới.
 */

const EMU = 9525; // 1 px ở 96 dpi
const PT = 12700;
const emu = (px: number) => Math.round(px * EMU);

export interface Pen { fill?: string; line?: string; width?: number; dash?: boolean; name?: string }
export interface TextStyle { size?: number; bold?: boolean; color?: string; align?: 'l' | 'ctr' | 'r'; vertical?: boolean }

const paint = (color?: string) => (color ? `<a:solidFill><a:srgbClr val="${color.replace('#', '').toUpperCase()}"/></a:solidFill>` : '<a:noFill/>');
const COMMANDS: Record<string, [tag: string, points: number]> = { M: ['moveTo', 1], L: ['lnTo', 1], Q: ['quadBezTo', 2], C: ['cubicBezTo', 3] };

export class Drawing {
  private readonly shapes: string[] = [];
  constructor(readonly width: number, readonly height: number) {}

  private shape(name: string, [x, y, w, h]: number[], geometry: string, look: string, text = ''): void {
    const id = this.shapes.length + 2;
    this.shapes.push(`<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="${id}" name="${escapeXml(name)} ${id}"/><xdr:cNvSpPr${text ? ' txBox="1"' : ''}/></xdr:nvSpPr><xdr:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>${geometry}${look}</xdr:spPr>${text}</xdr:sp>`);
  }

  private look({ fill, line, width = 1, dash }: Pen): string {
    return `${paint(fill)}<a:ln w="${Math.round(width * PT * 0.75)}">${paint(line)}${dash ? '<a:prstDash val="dash"/>' : ''}<a:round/></a:ln>`;
  }

  /** Đường theo thuộc tính `d` của SVG, chỉ gồm các lệnh tuyệt đối M, L, Q, C, Z. */
  path(d: string, pen: Pen): this {
    const steps = [...d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)].map(([, command, rest]) => {
      const numbers = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
      return { command, points: Array.from({ length: numbers.length / 2 }, (_, i): Point => [numbers[2 * i], numbers[2 * i + 1]]) };
    });
    const all = steps.flatMap((s) => s.points);
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(Math.max(...xs) - x0, 0.01), Math.max(Math.max(...ys) - y0, 0.01)];
    const pt = ([x, y]: Point) => `<a:pt x="${emu(x - x0)}" y="${emu(y - y0)}"/>`;
    const body = steps.map(({ command, points }) => {
      if (command === 'Z') return '<a:close/>';
      const [tag, count] = COMMANDS[command];
      return Array.from({ length: points.length / count }, (_, i) => `<a:${tag}>${points.slice(i * count, (i + 1) * count).map(pt).join('')}</a:${tag}>`).join('');
    }).join('');
    this.shape(pen.name ?? 'Nét', [x0, y0, w, h],
      `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${emu(w)}" h="${emu(h)}"${pen.fill ? '' : ' fill="none"'}>${body}</a:path></a:pathLst></a:custGeom>`,
      this.look(pen));
    return this;
  }

  /** Các đoạn thẳng rời nhau, gộp thành một nét. */
  lines(segments: [Point, Point][], pen: Pen): this {
    return segments.length ? this.path(segments.map(([a, b]) => `M${a.join(' ')}L${b.join(' ')}`).join(''), pen) : this;
  }

  rect(x: number, y: number, w: number, h: number, pen: Pen): this {
    this.shape(pen.name ?? 'Khối', [x, y, w, h], '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>', this.look(pen));
    return this;
  }

  /** Chữ một dòng, `x` là mép trái, giữa hoặc mép phải tùy `align`, `y` là giữa chiều cao chữ. */
  text(x: number, y: number, text: string, { size = 9, bold, color = '#0b2239', align = 'ctr', vertical }: TextStyle = {}): this {
    const [length, height] = [Math.max(text.length * size * 0.9 + 8, 24), size * 1.9];
    const [w, h] = vertical ? [height, length] : [length, height];
    const left = vertical || align === 'ctr' ? x - w / 2 : align === 'l' ? x : x - w;
    this.shape('Chữ', [left, y - h / 2, w, h], '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>', '<a:noFill/><a:ln><a:noFill/></a:ln>',
      `<xdr:txBody><a:bodyPr${vertical ? ' vert="vert270"' : ''} wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="${align}"/><a:r><a:rPr lang="vi-VN" sz="${Math.round(size * 100)}"${bold ? ' b="1"' : ''}>${paint(color)}<a:latin typeface="Times New Roman"/><a:cs typeface="Times New Roman"/></a:rPr><a:t>${escapeXml(text)}</a:t></a:r></a:p></xdr:txBody>`);
    return this;
  }

  /** Đường kích thước có vạch ở hai đầu và chữ ở giữa. */
  dimension([x0, y0]: Point, [x1, y1]: Point, label: string): this {
    const across = y0 === y1;
    const tick = ([x, y]: Point): [Point, Point] => (across ? [[x, y - 5], [x, y + 5]] : [[x - 5, y], [x + 5, y]]);
    this.lines([[[x0, y0], [x1, y1]], tick([x0, y0]), tick([x1, y1])], { line: '#64748b', width: 0.8, name: 'Kích thước' });
    return across ? this.text((x0 + x1) / 2, y0 - 8, label, { bold: true }) : this.text(x0 + 10, (y0 + y1) / 2, label, { bold: true, vertical: true });
  }

  /** Cả bản vẽ là một nhóm, đặt từ góc trên trái của ô A3. */
  xml(): string {
    const size = `x="0" y="0"/><a:%ext cx="${emu(this.width)}" cy="${emu(this.height)}"/>`;
    return '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
      + `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${emu(this.width)}" cy="${emu(this.height)}"/>`
      + `<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="1" name="Bản vẽ"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr><xdr:grpSpPr><a:xfrm><a:off ${size.replace('%', '')}<a:chOff ${size.replace('%ext', 'chExt')}</a:xfrm></xdr:grpSpPr>`
      + `${this.shapes.join('')}</xdr:grpSp><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
  }
}
