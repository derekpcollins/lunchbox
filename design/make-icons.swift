import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Builds the app icons from Derek's artwork (design/app-icon-source.webp).
// Usage, from the repo root:
//   swiftc -O design/make-icons.swift -o /tmp/make-icons && /tmp/make-icons design/app-icon-source.webp public
// Writes pwa-512, pwa-192, apple-touch-icon (180), maskable-512, favicon-64 and preview-1024 (delete that one).
let args = CommandLine.arguments
let src = URL(fileURLWithPath: args[1]), out = URL(fileURLWithPath: args[2])
guard let isrc = CGImageSourceCreateWithURL(src as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(isrc, 0, nil) else { fatalError("can't read source") }
let W = img.width, H = img.height
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
var px = [UInt8](repeating: 0, count: W * H * 4)
let ctx = CGContext(data: &px, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H))
// Note: CGContext rows are bottom-up in memory order as drawn; index math below is just per-pixel.

// The box is slightly see-through with a faint glow around it. Keep it looking
// as it does on white (fully solid), drop the glow, and keep edges smooth.
var art = [UInt8](repeating: 0, count: W * H * 4)
var minX = W, minY = H, maxX = 0, maxY = 0
for y in 0..<H { for x in 0..<W {
  let i = (y * W + x) * 4
  let a = Double(px[i+3])
  let m = min(1, max(0, (a - 60) / (190 - 60))) // glow (<60) gone, body (>190) solid
  if m <= 0 { continue }
  // Colour as seen on white: premultiplied source + white for the see-through part.
  let r = min(255, Double(px[i]) + (255 - a)), g = min(255, Double(px[i+1]) + (255 - a)), b = min(255, Double(px[i+2]) + (255 - a))
  art[i] = UInt8(r * m); art[i+1] = UInt8(g * m); art[i+2] = UInt8(b * m); art[i+3] = UInt8(m * 255)
  minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
} }
let artCtx = CGContext(data: &art, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
let full = artCtx.makeImage()!
// makeImage's row 0 is the top; our memory row y maps to image row y.
let crop = full.cropping(to: CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1))!
FileHandle.standardError.write("art bbox \(minX),\(minY) \(crop.width)x\(crop.height)\n".data(using: .utf8)!)

func hex(_ h: UInt32) -> CGColor { CGColor(srgbRed: CGFloat((h >> 16) & 255) / 255, green: CGFloat((h >> 8) & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: 1) }
// Yellow, a little lighter at the top and deeper at the bottom (Books-style), around the app's #FDBC02.
let top = hex(0xFFD54A), bottom = hex(0xF6A900)

func render(size S: Int, artWidth share: Double, name: String) {
  let c = CGContext(data: nil, width: S, height: S, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.interpolationQuality = .high
  let grad = CGGradient(colorsSpace: cs, colors: [bottom, top] as CFArray, locations: [0, 1])!
  c.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: S), options: [])
  let w = Double(S) * share, h = w * Double(crop.height) / Double(crop.width)
  let rect = CGRect(x: (Double(S) - w) / 2, y: (Double(S) - h) / 2, width: w, height: h)
  // Soft shadow under the box so it sits on the yellow.
  c.setShadow(offset: CGSize(width: 0, height: -Double(S) * 0.012), blur: Double(S) * 0.035, color: CGColor(srgbRed: 0.45, green: 0.25, blue: 0, alpha: 0.28))
  c.draw(crop, in: rect)
  let dest = CGImageDestinationCreateWithURL(out.appendingPathComponent(name) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, c.makeImage()!, nil)
  CGImageDestinationFinalize(dest)
}
render(size: 1024, artWidth: 0.74, name: "preview-1024.png")
render(size: 512, artWidth: 0.74, name: "pwa-512.png")
render(size: 192, artWidth: 0.74, name: "pwa-192.png")
render(size: 180, artWidth: 0.74, name: "apple-touch-icon.png")
render(size: 512, artWidth: 0.58, name: "maskable-512.png") // fits Android's round crop
render(size: 64, artWidth: 0.86, name: "favicon-64.png")
