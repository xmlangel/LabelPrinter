// P-touch Editor(macOS)의 템플릿을 우리 앱의 템플릿 묶음으로 옮긴다. 가져올 때만 P-touch Editor 가 필요하다.
// 클립아트와 테두리는 Brother 고유 형식이라, P-touch Editor 의 그리기 함수로 그림을 만들어 저장한다.
// 사용법: import-templates <출력 폴더> <조각 번호> <조각 수>
import AppKit
import ObjectiveC

let editor = "/Applications/P-touch Editor.app/Contents"
let out = URL(fileURLWithPath: CommandLine.arguments[1]), shard = Int(CommandLine.arguments[2])!, shards = Int(CommandLine.arguments[3])!
let fm = FileManager.default

func stop(_ m: String) -> Never { FileHandle.standardError.write(Data((m + "\n").utf8)); exit(1) }

guard let lib = dlopen(editor + "/Frameworks/BRLBXWrapperMac.framework/BRLBXWrapperMac", RTLD_NOW),
      let setup = dlsym(lib, "$s15BRLBXWrapperMac6LCWLbxC13initializeLBX11countryCode7appNameySS_SStFZ"),
      let engine = NSClassFromString("ILbxIOS") as? NSObject.Type else { stop("P-touch Editor 를 찾을 수 없습니다.") }
unsafeBitCast(setup, to: (@convention(thin) (String, String) -> Void).self)("KR", "ptouch")

/// .lbx 한 장 전체를 흑백 그림으로 만든다. 프린터에는 아무것도 보내지 않는다.
func render(_ path: String, printer: String) -> (CGImage, dpi: Double)? {
    let o = engine.init()
    func method<T>(_ s: String, _ t: T.Type) -> (Selector, T) {
        let q = NSSelectorFromString(s); return (q, unsafeBitCast(o.method(for: q), to: t))
    }
    let start = method("initialize::", (@convention(c) (NSObject, Selector, NSString, Int) -> Void).self)
    let load = method("loadLbx:", (@convention(c) (NSObject, Selector, NSString) -> Bool).self)
    let draw = method("getPrintingImageWithIndex::::", (@convention(c) (NSObject, Selector, UInt, Int, Bool, Int) -> Unmanaged<CGImage>?).self)
    start.1(o, start.0, printer as NSString, 0)
    guard load.1(o, load.0, path as NSString), let image = draw.1(o, draw.0, 0, 2, false, 0)?.takeRetainedValue(),
          let dpi = o.value(forKey: "getCurrentPrinterDpi") as? Int else { return nil }
    return (image, Double(dpi))
}

@discardableResult func run(_ tool: String, _ args: [String], in dir: URL) -> Bool {
    let p = Process(); p.executableURL = URL(fileURLWithPath: tool); p.arguments = args; p.currentDirectoryURL = dir
    p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return false }
    p.waitUntilExit(); return p.terminationStatus == 0
}

func save(_ image: CGImage, _ url: URL) throws {
    try NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])!.write(to: url)
}

extension XMLElement {
    var elements: [XMLElement] { (children ?? []).compactMap { $0 as? XMLElement } }
    func child(_ n: String) -> XMLElement? { elements.first { $0.name == n } }
    func find(_ n: String) -> XMLElement? { for e in elements { if e.name == n { return e }; if let f = e.find(n) { return f } }; return nil }
    subscript(_ k: String) -> String { attribute(forName: k)?.stringValue ?? "" }
    func pt(_ k: String) -> Double { Double(self[k].replacingOccurrences(of: "pt", with: "")) ?? 0 }
}

let artNames: Set = ["image:clipart", "image:picture", "draw:frame", "text:arrangetext"]
/// 앱의 lbx.js 와 같은 순서로 찾는다. 순서가 그림 번호가 된다.
func arts(_ container: XMLElement) -> [XMLElement] {
    container.elements.flatMap { e -> [XMLElement] in
        if artNames.contains(e.name ?? "") { return [e] }
        if e.name == "pt:group" { return e.child("pt:objects").map(arts) ?? [] }
        if e.name == "table:table" { return (e.child("table:cells")?.elements ?? []).flatMap(arts) }
        return []
    }
}

let root = URL(fileURLWithPath: editor + "/Resources/Template")
let all = (fm.enumerator(at: root, includingPropertiesForKeys: nil)!.allObjects as! [URL]).filter { $0.pathExtension == "lbx" }.sorted { $0.path < $1.path }
var lines: [[String: Any]] = []
let temp = fm.temporaryDirectory.appendingPathComponent("lbx-\(ProcessInfo.processInfo.processIdentifier)")

for (n, url) in all.enumerated() where n % shards == shard {
    try autoreleasepool {
        let id = String(format: "%04d", n), item = out.appendingPathComponent("items/\(id)")
        try fm.createDirectory(at: item, withIntermediateDirectories: true)
        guard run("/usr/bin/unzip", ["-qo", url.path, "-x", "prop.xml", "-d", item.path], in: out) else { stop("압축을 풀 수 없습니다: \(url.path)") }
        let xml = item.appendingPathComponent("label.xml")
        let doc = try XMLDocument(contentsOf: xml, options: [.nodePreserveWhitespace])
        guard let sheet = doc.rootElement()?.find("style:sheet"), let paper = sheet.find("style:paper"), let objects = sheet.child("pt:objects"),
              let whole = render(url.path, printer: paper["printerName"]) else { stop("읽을 수 없습니다: \(url.path)") }
        try save(whole.0, item.appendingPathComponent("ref.png"))

        let art = arts(objects)
        let copies = art.map { $0.copy() as! XMLElement }
        for (i, e) in copies.enumerated() {     // 그 요소 하나만 남긴 .lbx 를 만들어 그린다
            objects.setChildren([e])
            try? fm.removeItem(at: temp); try fm.createDirectory(at: temp, withIntermediateDirectories: true)
            try doc.xmlData.write(to: temp.appendingPathComponent("label.xml"))
            guard run("/usr/bin/unzip", ["-qo", url.path, "prop.xml", "-d", temp.path], in: temp),
                  run("/usr/bin/zip", ["-q", "one.lbx", "label.xml", "prop.xml"], in: temp),
                  let one = render(temp.appendingPathComponent("one.lbx").path, printer: paper["printerName"]) else { stop("그림을 만들 수 없습니다: \(url.path) #\(i)") }
            let s = one.dpi / 72, st = e.child("pt:objectStyle")!
            let full = CGRect(x: 0, y: 0, width: one.0.width, height: one.0.height)
            let box = CGRect(x: st.pt("x") * s, y: st.pt("y") * s, width: st.pt("width") * s, height: st.pt("height") * s).integral
            // 종이 밖으로 나간 부분은 흰색으로 채워 원래 크기를 지킨다
            let c = CGContext(data: nil, width: Int(box.width), height: Int(box.height), bitsPerComponent: 8, bytesPerRow: 0,
                              space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
            c.setFillColor(gray: 1, alpha: 1); c.fill(CGRect(origin: .zero, size: box.size))
            c.interpolationQuality = .none
            c.draw(one.0, in: CGRect(x: -box.minX, y: box.maxY - full.height, width: full.width, height: full.height))
            try save(c.makeImage()!, item.appendingPathComponent("art-\(i).png"))
        }

        let parts = url.path.dropFirst(root.path.count + 1).split(separator: "/").map { ($0.removingPercentEncoding ?? String($0)).precomposedStringWithCanonicalMapping }
        let original = out.appendingPathComponent("originals").appendingPathComponent(parts.dropLast().map { $0.replacingOccurrences(of: "/", with: "-") }.joined(separator: "/"))
        try fm.createDirectory(at: original, withIntermediateDirectories: true)
        let copy = original.appendingPathComponent(parts.last!.replacingOccurrences(of: "/", with: "-"))
        if !fm.fileExists(atPath: copy.path) { try fm.copyItem(at: url, to: copy) }
        lines.append(["id": id, "lang": parts[0], "kind": parts[1], "category": parts.count > 3 ? parts[2...(parts.count - 2)].joined(separator: " / ") : "",
                      "name": (parts.last! as NSString).deletingPathExtension, "width": paper.pt("width"), "length": paper.pt("height"), "art": art.count])
    }
}
try? fm.removeItem(at: temp)
try JSONSerialization.data(withJSONObject: lines).write(to: out.appendingPathComponent("part-\(shard).json"))
