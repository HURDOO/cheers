import AppKit
import CoreText

// Spec-driven minimal overlay renderer used by reel-renderer.mjs.
// Usage: swift reel-overlay.swift <fontsDir> <spec.json> <outDir>  (spec must include "duration")
// Style: Pretendard only, soft fades with a slight rise, school color used only for dots/rules/labels.
let W: CGFloat = 1080, H: CGFloat = 1920, FPS = 30.0
let args = CommandLine.arguments
let fontsDir = URL(fileURLWithPath: args[1])
let spec = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: args[2]))) as! [String: Any]
let outDir = URL(fileURLWithPath: args[3])
try? FileManager.default.removeItem(at: outDir)
try! FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
for f in ["Pretendard-Black.otf", "Pretendard-ExtraBold.otf", "Pretendard-Bold.otf", "Pretendard-SemiBold.otf"] {
  CTFontManagerRegisterFontsForURL(fontsDir.appendingPathComponent(f) as CFURL, .process, nil)
}
func font(_ name: String, _ size: CGFloat) -> NSFont { NSFont(name: name, size: size)! }
let RED = NSColor(srgbRed: 1.0, green: 0.27, blue: 0.35, alpha: 1)
let BLUE = NSColor(srgbRed: 0.35, green: 0.6, blue: 1.0, alpha: 1)
func color(_ s: Any?) -> NSColor { (s as? String) == "red" ? RED : (s as? String) == "blue" ? BLUE : .white }
let ACCENT = color(spec["color"])
let TOTAL = spec["duration"] as! Double

// MARK: easing
func clamp(_ x: Double) -> Double { max(0, min(1, x)) }
func ease(_ x: Double) -> Double { let p = 1 - clamp(x); return 1 - p * p * p }
func prog(_ t: Double, _ a: Double, _ d: Double) -> Double { clamp((t - a) / d) }
func vis(_ t: Double, _ a: Double, _ b: Double, inD: Double = 0.3, outD: Double = 0.22) -> (alpha: CGFloat, rise: CGFloat) {
  let i = ease(prog(t, a, inD)), o = prog(t, b - outD, outD)
  return (CGFloat(i * (1 - o)), CGFloat(1 - i) * 18 - CGFloat(o) * 8)
}

// MARK: drawing helpers (y is top-left based)
func soft(_ blur: CGFloat = 18, _ a: CGFloat = 0.6) -> NSShadow {
  let s = NSShadow(); s.shadowBlurRadius = blur; s.shadowOffset = NSSize(width: 0, height: -2); s.shadowColor = NSColor(white: 0, alpha: a); return s
}
func text(_ s: String, _ f: NSFont, _ c: NSColor = .white, kern: CGFloat = 0, shadow: NSShadow? = soft()) -> NSAttributedString {
  var a: [NSAttributedString.Key: Any] = [.font: f, .foregroundColor: c, .kern: kern]
  if let sh = shadow { a[.shadow] = sh }
  return NSAttributedString(string: s, attributes: a)
}
func fitSize(_ lines: [String], _ name: String, _ size: CGFloat, maxW: CGFloat, kern: CGFloat) -> CGFloat {
  var z = size
  while z > 20 { if lines.allSatisfy({ text($0, font(name, z), kern: kern, shadow: nil).size().width <= maxW }) { break }; z -= 2 }
  return z
}
func center(_ ctx: CGContext, _ s: NSAttributedString, cy: CGFloat, alpha: CGFloat = 1, cx: CGFloat = W / 2) {
  guard alpha > 0.001 else { return }
  let z = s.size()
  ctx.saveGState(); ctx.setAlpha(alpha)
  s.draw(at: CGPoint(x: cx - z.width / 2, y: H - cy - z.height / 2))
  ctx.restoreGState()
}
func roundRect(_ ctx: CGContext, _ r: CGRect, _ radius: CGFloat, fill c: NSColor? = nil, stroke: NSColor? = nil, lw: CGFloat = 2) {
  let p = CGPath(roundedRect: CGRect(x: r.minX, y: H - r.maxY, width: r.width, height: r.height), cornerWidth: radius, cornerHeight: radius, transform: nil)
  if let c = c { ctx.setFillColor(c.cgColor); ctx.addPath(p); ctx.fillPath() }
  if let s = stroke { ctx.setStrokeColor(s.cgColor); ctx.setLineWidth(lw); ctx.addPath(p); ctx.strokePath() }
}
func dot(_ ctx: CGContext, cx: CGFloat, cy: CGFloat, r: CGFloat, _ c: NSColor, alpha: CGFloat) {
  guard alpha > 0.001 else { return }
  ctx.setFillColor(c.withAlphaComponent(alpha).cgColor); ctx.fillEllipse(in: CGRect(x: cx - r, y: H - cy - r, width: r * 2, height: r * 2))
}
func fill(_ ctx: CGContext, _ c: NSColor, _ a: Double) {
  guard a > 0.001 else { return }
  ctx.setFillColor(c.withAlphaComponent(CGFloat(a)).cgColor); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
}
func band(_ ctx: CGContext, top: CGFloat, bottom: CGFloat, alpha: CGFloat, strength: CGFloat = 0.5) {
  guard alpha > 0.001 else { return }
  let c = NSColor(white: 0, alpha: strength * alpha).cgColor, z = NSColor(white: 0, alpha: 0).cgColor
  let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [z, c, c, z] as CFArray, locations: [0, 0.3, 0.7, 1])!
  ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: H - top), end: CGPoint(x: 0, y: H - bottom), options: [])
}

// MARK: stack items
struct Item { let style: String; let text: String; let color: NSColor }
/// Renders one item centered at cy; returns nothing. Heights are used for layout.
func itemHeight(_ it: Item) -> CGFloat {
  switch it.style {
  case "big": let lines = it.text.components(separatedBy: "\n"); return fitSize(lines, "Pretendard-Black", 124, maxW: 940, kern: -4) * 1.2 * CGFloat(lines.count)
  case "kicker": return 52
  case "label": return 52
  case "sub": return 64
  case "tag": return 60
  case "bar": return 24
  case "line": return 78
  default: return 50
  }
}
func drawItem(_ ctx: CGContext, _ it: Item, cy: CGFloat, alpha: CGFloat, t: Double, t0: Double) {
  switch it.style {
  case "kicker":
    center(ctx, text(it.text, font("Pretendard-SemiBold", 34), NSColor(white: 1, alpha: 0.85), kern: 1), cy: cy, alpha: alpha)
  case "label":
    let s = text(it.text, font("Pretendard-Bold", 34), it.color, kern: 5)
    center(ctx, s, cy: cy, alpha: alpha)
  case "big":
    let lines = it.text.components(separatedBy: "\n")
    let z = fitSize(lines, "Pretendard-Black", 124, maxW: 940, kern: -4)
    let lh = z * 1.2, top = cy - lh * CGFloat(lines.count) / 2 + lh / 2
    for (i, l) in lines.enumerated() {
      center(ctx, text(l, font("Pretendard-Black", z), kern: -4, shadow: soft(30, 0.55)), cy: top + CGFloat(i) * lh, alpha: alpha)
    }
  case "sub":
    let z = fitSize([it.text], "Pretendard-SemiBold", 44, maxW: 940, kern: 0)
    center(ctx, text(it.text, font("Pretendard-SemiBold", z), NSColor(white: 1, alpha: 0.92)), cy: cy, alpha: alpha)
  case "tag":
    let s = text(it.text, font("Pretendard-SemiBold", 28), NSColor(white: 1, alpha: 0.85), kern: 1, shadow: nil)
    let w = s.size().width + 40
    ctx.saveGState(); ctx.setAlpha(alpha)
    roundRect(ctx, CGRect(x: W / 2 - w / 2, y: cy - 24, width: w, height: 48), 24, fill: NSColor(white: 0, alpha: 0.35), stroke: NSColor(white: 1, alpha: 0.5), lw: 1.5)
    ctx.restoreGState()
    center(ctx, s, cy: cy, alpha: alpha)
  case "line":
    let z = fitSize([it.text], "Pretendard-Bold", 58, maxW: 900, kern: -1)
    center(ctx, text(it.text, font("Pretendard-Bold", z), kern: -1, shadow: soft(20, 0.7)), cy: cy, alpha: alpha)
  case "bar":
    let w = 56 * CGFloat(ease(prog(t, t0 + 0.3, 0.3)))
    guard alpha > 0.001, w > 1 else { return }
    ctx.setFillColor(it.color.withAlphaComponent(alpha).cgColor)
    ctx.fill(CGRect(x: W / 2 - w / 2, y: H - cy - 2.5, width: w, height: 5))
  default: break
  }
}
struct Stack { let t0: Double; let t1: Double; let y: CGFloat; let dim: Bool; let items: [Item] }
let stacks: [Stack] = (spec["stacks"] as? [[String: Any]] ?? []).map { s in
  Stack(t0: s["t0"] as! Double, t1: s["t1"] as! Double, y: CGFloat(s["y"] as? Double ?? 860), dim: s["dim"] as? Bool ?? true,
        items: (s["items"] as! [[String: Any]]).map { Item(style: $0["style"] as! String, text: $0["text"] as? String ?? "", color: $0["color"] != nil ? color($0["color"]) : ACCENT) })
}
struct Lyric { let t0: Double; let t1: Double; let text: String; let label: String?; let color: NSColor }
let lyrics: [Lyric] = (spec["lyrics"] as? [[String: Any]] ?? []).map { Lyric(t0: $0["t0"] as! Double, t1: $0["t1"] as! Double, text: $0["text"] as! String, label: $0["label"] as? String, color: $0["color"] != nil ? color($0["color"]) : ACCENT) }
struct Status { let t0: Double; let t1: Double; let text: String; let pulse: Bool }
let statuses: [Status] = (spec["statusLines"] as? [[String: Any]] ?? []).map { Status(t0: $0["t0"] as! Double, t1: $0["t1"] as! Double, text: $0["text"] as! String, pulse: $0["pulse"] as? Bool ?? false) }
let flashes: [(Double, Double)] = (spec["flashes"] as? [[String: Any]] ?? []).map { ($0["t"] as! Double, $0["a"] as? Double ?? 0.35) }
let bands: [(Double, Double)] = (spec["bands"] as? [[String: Any]] ?? []).map { ($0["t0"] as! Double, $0["t1"] as! Double) }
let dims: [(Double, Double, Double)] = (spec["dims"] as? [[String: Any]] ?? []).map { ($0["t"] as! Double, $0["a"] as? Double ?? 0.3, $0["d"] as? Double ?? 0.5) }
let credit = spec["credit"] as? String ?? "영상  디카츄의 사진창고"
let LYRIC_Y: CGFloat = 1330

// Vignette lives in the overlay (drawn once, composited per frame) instead of an ffmpeg filter pass.
let vignette: CGImage = {
  let space = CGColorSpaceCreateDeviceRGB()
  let context = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0, space: space,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  let gradient = CGGradient(colorsSpace: space, colors: [NSColor(white: 0, alpha: 0).cgColor, NSColor(white: 0, alpha: 0.12).cgColor,
                                                          NSColor(white: 0, alpha: 0.5).cgColor] as CFArray, locations: [0, 0.55, 1])!
  let center = CGPoint(x: W / 2, y: H / 2)
  context.drawRadialGradient(gradient, startCenter: center, startRadius: 0, endCenter: center, endRadius: hypot(W, H) / 2, options: [.drawsAfterEndLocation])
  return context.makeImage()!
}()

// MARK: render loop (frames are independent, so they render in parallel)
let frames = Int((TOTAL * FPS).rounded())
DispatchQueue.concurrentPerform(iterations: frames) { i in
  let t = Double(i) / FPS
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W), pixelsHigh: Int(H), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  let g = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = g
  let ctx = g.cgContext
  ctx.draw(vignette, in: CGRect(x: 0, y: 0, width: W, height: H))

  for (at, a, d) in dims where t >= at { fill(ctx, .black, a * (1 - prog(t, at, d))) }
  for (a, b) in bands { band(ctx, top: 1060, bottom: 1580, alpha: vis(t, a, b, inD: 0.4, outD: 0.3).alpha) }

  for s in stacks where t >= s.t0 - 0.05 && t < s.t1 + 0.05 {
    let heights = s.items.map(itemHeight), gap: CGFloat = 18
    let total = heights.reduce(0, +) + gap * CGFloat(max(0, heights.count - 1))
    if s.dim { band(ctx, top: s.y - total / 2 - 200, bottom: s.y + total / 2 + 200, alpha: vis(t, s.t0 - 0.1, s.t1 + 0.1, inD: 0.25).alpha) }
    var y = s.y - total / 2
    for (k, it) in s.items.enumerated() {
      let v = vis(t, s.t0 + 0.1 * Double(k), s.t1)
      drawItem(ctx, it, cy: y + heights[k] / 2 + v.rise, alpha: v.alpha, t: t, t0: s.t0 + 0.1 * Double(k))
      y += heights[k] + gap
    }
  }

  for st in statuses where t >= st.t0 - 0.05 && t < st.t1 {
    let v = vis(t, st.t0, st.t1, inD: 0.4, outD: 0.3)
    let s = text(st.text, font("Pretendard-SemiBold", 30), NSColor(white: 1, alpha: 0.85), kern: 1)
    let p = st.pulse ? CGFloat(0.45 + 0.55 * (0.5 + 0.5 * cos((t - st.t0) * 2 * .pi))) : 1
    center(ctx, s, cy: 300, alpha: v.alpha)
    dot(ctx, cx: W / 2 - s.size().width / 2 - 22, cy: 300, r: 7, ACCENT, alpha: v.alpha * p)
  }

  for l in lyrics {
    let v = vis(t, l.t0 - 0.15, l.t1, inD: 0.25, outD: 0.18)
    guard v.alpha > 0.001 else { continue }
    let z = fitSize([l.text], "Pretendard-Bold", 70, maxW: 940, kern: -1.5)
    center(ctx, text(l.text, font("Pretendard-Bold", z), kern: -1.5, shadow: soft(22, 0.7)), cy: LYRIC_Y + v.rise, alpha: v.alpha)
    if let lab = l.label {
      let ls = text(lab, font("Pretendard-Bold", 32), NSColor(white: 1, alpha: 0.92), kern: 2, shadow: soft(16, 0.8))
      center(ctx, ls, cy: LYRIC_Y - 82 + v.rise, alpha: v.alpha)
      dot(ctx, cx: W / 2 - ls.size().width / 2 - 20, cy: LYRIC_Y - 82 + v.rise, r: 7, l.color, alpha: v.alpha)
    } else {
      ctx.setFillColor(l.color.withAlphaComponent(v.alpha).cgColor)
      ctx.fill(CGRect(x: W / 2 - 18, y: H - (LYRIC_Y - 72 + v.rise) - 2, width: 36, height: 4))
    }
  }

  for (at, a) in flashes where t >= at { fill(ctx, .white, a * pow(1 - prog(t, at, 0.35), 2)) }

  text(credit, font("Pretendard-SemiBold", 28), NSColor(white: 1, alpha: 0.75)).draw(at: CGPoint(x: 56, y: H - 190))
  NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: outDir.appendingPathComponent(String(format: "%05d.png", i)))
}
print("frames: \(frames)")
