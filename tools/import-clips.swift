// P-touch Editor(macOS)의 클립아트와 테두리를 우리 앱의 템플릿 묶음으로 옮긴다. 가져올 때만 P-touch Editor 가 필요하다.
// 글꼴로 된 클립아트는 글자 번호만 적고, 고유 형식(BEC)은 긴 라벨 하나에 여러 개를 놓고 그린 뒤 잘라 낸다. 빈 가장자리도 원래 자리를 지키도록 남긴다.
// 사용법: import-clips <library 폴더>
import AppKit
import ObjectiveC

let framework = "/Applications/P-touch Editor.app/Contents/Frameworks/BRLBXWrapperMac.framework"
let out = URL(fileURLWithPath: CommandLine.arguments[1]), fm = FileManager.default
func stop(_ m: String) -> Never { FileHandle.standardError.write(Data((m + "\n").utf8)); exit(1) }

guard let lib = dlopen(framework + "/BRLBXWrapperMac", RTLD_NOW),
      let setup = dlsym(lib, "$s15BRLBXWrapperMac6LCWLbxC13initializeLBX11countryCode7appNameySS_SStFZ"),
      let engine = NSClassFromString("ILbxIOS") as? NSObject.Type else { stop("P-touch Editor 를 찾을 수 없습니다.") }
unsafeBitCast(setup, to: (@convention(thin) (String, String) -> Void).self)("KR", "ptouch")

let printer = "Brother PT-9500PC", scale = 5.0 // 360dpi
let box = 54.0, top = 6.0, perSheet = 25

func start() -> NSObject {
    let o = engine.init(), q = NSSelectorFromString("initialize::")
    unsafeBitCast(o.method(for: q), to: (@convention(c) (NSObject, Selector, NSString, Int) -> Void).self)(o, q, printer as NSString, 0)
    return o
}

func render(_ path: String) -> CGImage? {
    let o = start()
    func method<T>(_ s: String, _ t: T.Type) -> (Selector, T) { let q = NSSelectorFromString(s); return (q, unsafeBitCast(o.method(for: q), to: t)) }
    let load = method("loadLbx:", (@convention(c) (NSObject, Selector, NSString) -> Bool).self)
    let draw = method("getPrintingImageWithIndex::::", (@convention(c) (NSObject, Selector, UInt, Int, Bool, Int) -> Unmanaged<CGImage>?).self)
    guard load.1(o, load.0, path as NSString) else { return nil }
    return draw.1(o, draw.0, 0, 2, false, 0)?.takeRetainedValue()
}

func run(_ tool: String, _ args: [String], in dir: URL) {
    let p = Process(); p.executableURL = URL(fileURLWithPath: tool); p.arguments = args; p.currentDirectoryURL = dir
    do { try p.run() } catch { stop("\(tool): \(error)") }
    p.waitUntilExit(); if p.terminationStatus != 0 { stop("실행 실패: \(tool) \(args)") }
}

extension XMLElement {
    var elements: [XMLElement] { (children ?? []).compactMap { $0 as? XMLElement } }
    func find(_ n: String) -> XMLElement? { for e in elements { if e.name == n { return e }; if let f = e.find(n) { return f } }; return nil }
    func set(_ k: String, _ v: String) { removeAttribute(forName: k); addAttribute(XMLNode.attribute(withName: k, stringValue: v) as! XMLNode) }
}

/// 흑백 그림으로 잘라 낸다. 비어 있으면 nil.
func cut(_ image: CGImage, _ r: CGRect) -> CGImage? {
    let w = Int(r.width.rounded()), h = Int(r.height.rounded()), c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    c.setFillColor(gray: 1, alpha: 1); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
    c.interpolationQuality = .none
    c.draw(image, in: CGRect(x: -r.minX, y: r.maxY - Double(image.height), width: Double(image.width), height: Double(image.height)))
    let gray = c.data!.assumingMemoryBound(to: UInt8.self)
    return (0..<w * h).contains { gray[$0] < 128 } ? c.makeImage() : nil
}

func save(_ image: CGImage, _ url: URL) throws { try NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])!.write(to: url) }

// 분류와 이름

struct Ref: Hashable { let kind, set, number: String }
struct Clip { let ref: Ref, name: String }
struct Category { let order: Int, title, file: String, clips: [Clip] }

func readCategories(_ language: String) throws -> [Category] { try fm.contentsOfDirectory(at: URL(fileURLWithPath: framework + "/Versions/A/Resources/lbxdata.bundle/" + language), includingPropertiesForKeys: nil).filter { $0.pathExtension == "xml" }.map { url in
    let root = try XMLDocument(contentsOf: url).rootElement()!, base = root.elements.filter { $0.name == "BaseData" }
    func value(_ k: String) -> String { base.first { $0.attribute(forName: "name")?.stringValue == k }?.stringValue ?? "" }
    let clips = (root.find("List")?.elements ?? []).compactMap { e -> Clip? in
        let p = (e.attribute(forName: "name")?.stringValue ?? "").split(separator: ",", maxSplits: 3, omittingEmptySubsequences: false).map(String.init)
        guard p.count == 4 else { return nil }
        return Clip(ref: Ref(kind: p[0], set: p[1], number: p[2]), name: p[3])
    }
    return Category(order: Int(value("Order")) ?? 0, title: value("Title"), file: url.lastPathComponent, clips: clips)
} }
let categories = try readCategories("ko")

/// 묶음 이름(OFFICE 등)마다 엔진이 쓰는 번호. 이 번호가 틀리면 다른 그림이 나온다. 엔진은 영어 분류 이름만 안다.
func setNumbers() throws -> [String: Int] {
    let o = start(), q = NSSelectorFromString("createObject:"), clipart = 6
    guard let x = unsafeBitCast(o.method(for: q), to: (@convention(c) (NSObject, Selector, Int) -> Unmanaged<NSObject>?).self)(o, q, clipart)?.takeUnretainedValue(),
          let property = NSClassFromString("ClipArtPropertyIOS") as? NSObject.Type, let inner = NSClassFromString("ClipArtInternalPropertyIOS") as? NSObject.Type else { stop("클립아트 번호를 읽을 수 없습니다.") }
    let titles = x.perform(NSSelectorFromString("getCategoryList"))?.takeUnretainedValue() as? [String] ?? []
    var found: [String: Int] = [:]
    for c in try readCategories("en") where titles.contains(c.title) {
        for (i, clip) in c.clips.enumerated() where clip.ref.kind == "BEC" {
            let p = property.init(), n = inner.init()
            x.perform(NSSelectorFromString("getProperty:"), with: p)
            p.setValue(c.title, forKey: "categoryName"); p.setValue(i, forKey: "index")
            x.perform(NSSelectorFromString("setProperty:"), with: p)
            x.perform(NSSelectorFromString("getInternalProperty:"), with: n)
            guard let id = n.value(forKey: "categoryID") as? Int, let index = n.value(forKey: "index") as? Int, String(index) == clip.ref.number, found[clip.ref.set, default: id] == id
            else { stop("클립아트 번호가 맞지 않습니다: \(c.title) \(clip)") }
            found[clip.ref.set] = id
        }
    }
    return found
}
let numbers = try setNumbers()

// 고유 형식을 그림으로

let dir = out.appendingPathComponent("clips"), temp = fm.temporaryDirectory.appendingPathComponent("clips-\(ProcessInfo.processInfo.processIdentifier)")
try? fm.removeItem(at: dir)
try fm.createDirectory(at: dir, withIntermediateDirectories: true); try fm.createDirectory(at: temp, withIntermediateDirectories: true)
defer { try? fm.removeItem(at: temp) }
func fileName(_ r: Ref) -> String { "\(r.set)-\(r.number).png" }

let template = URL(fileURLWithPath: "/Applications/P-touch Editor.app/Contents/Resources/Template")
let sample = (fm.enumerator(at: template, includingPropertiesForKeys: nil)!.allObjects as! [URL]).filter { $0.pathExtension == "lbx" }.sorted { $0.path < $1.path }
    .first { url in
        try? fm.removeItem(at: temp.appendingPathComponent("label.xml"))
        run("/usr/bin/unzip", ["-qo", url.path, "label.xml", "prop.xml", "-d", temp.path], in: temp)
        let s = (try? String(contentsOf: temp.appendingPathComponent("label.xml"), encoding: .utf8)) ?? ""
        return s.contains("<image:clipart>") && s.contains(printer) && s.contains("landscape")
    }
guard sample != nil else { stop("견본 템플릿이 없습니다.") }
let doc = try XMLDocument(contentsOf: temp.appendingPathComponent("label.xml"), options: [.nodePreserveWhitespace])
let sheet = doc.rootElement()!.find("style:sheet")!, paper = sheet.find("style:paper")!, objects = sheet.find("pt:objects")!, one = objects.find("image:clipart")!
one.detach()

/// 요소를 가로로 늘어놓은 라벨을 그려 하나씩 잘라 준다. 라벨은 1m 를 넘길 수 없다.
func drawRow(_ parts: [(element: XMLElement, size: CGSize)]) throws -> [CGImage?] {
    var x = 20.0
    let places = parts.map { p in let at = CGRect(x: x, y: top, width: p.size.width, height: p.size.height); x += p.size.width + 10; return at }
    if x > 2800 { stop("한 장에 넣기에는 너무 깁니다.") }
    paper.set("width", "68pt"); paper.set("height", "\(x + 10)pt"); paper.set("format", "261"); paper.set("autoLength", "false")
    objects.setChildren(zip(parts, places).map { p, r in
        let s = p.element.find("pt:objectStyle")!
        s.set("x", "\(r.minX)pt"); s.set("y", "\(r.minY)pt"); s.set("width", "\(r.width)pt"); s.set("height", "\(r.height)pt")
        return p.element
    })
    try doc.xmlData.write(to: temp.appendingPathComponent("label.xml"))
    try? fm.removeItem(at: temp.appendingPathComponent("sheet.lbx"))
    run("/usr/bin/zip", ["-q", "sheet.lbx", "label.xml", "prop.xml"], in: temp)
    guard let image = render(temp.appendingPathComponent("sheet.lbx").path) else { stop("그림을 만들 수 없습니다.") }
    return places.map { cut(image, CGRect(x: $0.minX * scale, y: $0.minY * scale, width: $0.width * scale, height: $0.height * scale)) }
}

let refs = Array(Set(categories.flatMap(\.clips).map(\.ref).filter { $0.kind == "BEC" })).sorted { ($0.set, Int($0.number) ?? 0) < ($1.set, Int($1.number) ?? 0) }
var made = Set<Ref>()
for start in stride(from: 0, to: refs.count, by: perSheet) {
    try autoreleasepool {
        let part = Array(refs[start..<min(start + perSheet, refs.count)])
        let images = try drawRow(part.map { r in
            guard let id = numbers[r.set] else { stop("모르는 클립아트 묶음입니다: \(r.set)") }
            let e = one.copy() as! XMLElement, c = e.find("image:clipartStyle")!
            c.find("image:category")!.set("categoryId", String(id))
            c.set("originalName", "\(r.kind),\(r.set),\(r.number),\(r.number)")
            return (e, CGSize(width: box, height: box))
        })
        for (r, image) in zip(part, images) { if let image { try save(image, dir.appendingPathComponent(fileName(r))); made.insert(r) } }
    }
}

// 테두리. SIMPLE·THIN·THICK 은 두께가 정해져 있어 가장 큰 것 하나만 두고 네 귀퉁이를 잘라 쓴다.
// 나머지는 높이에 맞춰 커지므로 짧은 라벨용 비율을 따로 둔다. 비율 목록은 앱의 art.js 와 같아야 한다.

let frameDir = out.appendingPathComponent("frames"), ratios = [1, 1.3, 1.7, 2.2, 2.8, 8]
let frames = ["SIMPLE": 21, "THIN": 20, "THICK": 10, "SPECIAL": 45, "SPECIAL2": 30, "SPECIAL3": 32, "SPECIAL4": 46]
try? fm.removeItem(at: frameDir); try fm.createDirectory(at: frameDir, withIntermediateDirectories: true)
func frame(_ category: String, _ style: Int) -> XMLElement {
    let e = XMLElement(name: "draw:frame"), s = XMLElement(name: "draw:frameStyle")
    e.addChild(one.find("pt:objectStyle")!.copy() as! XMLElement)
    s.set("category", category); s.set("style", String(style)); s.set("stretchCenter", "true"); e.addChild(s)
    return e
}
for (category, count) in frames {
    let isFixed = !category.hasPrefix("SPECIAL"), height = 28.0
    let sizes = isFixed ? [CGSize(width: 400, height: 56)] : ratios.map { CGSize(width: height * $0, height: height) }
    let jobs = (0..<count).flatMap { i in sizes.enumerated().map { (i, $0.offset, $0.element) } }, perPage = 5 * sizes.count
    for start in stride(from: 0, to: jobs.count, by: isFixed ? 5 : perPage) {
        try autoreleasepool {
            let part = Array(jobs[start..<min(start + (isFixed ? 5 : perPage), jobs.count)])
            for (job, image) in zip(part, try drawRow(part.map { (frame(category, $0.0), $0.2) })) {
                guard let image else { stop("테두리가 비어 있습니다: \(category) \(job.0)") }
                try save(image, frameDir.appendingPathComponent(isFixed ? "\(category)-\(job.0).png" : "\(category)-\(job.0)-\(job.1).png"))
            }
        }
    }
}

// 목록. NP·DP 는 글꼴로 된 분류이고 이름이 번호뿐이다.

let list: [[String: Any]] = categories.sorted { ($0.file.hasPrefix("NP_") ? 0 : $0.file.hasPrefix("DP_") ? 1 : 2, $0.order) < ($1.file.hasPrefix("NP_") ? 0 : $1.file.hasPrefix("DP_") ? 1 : 2, $1.order) }.map { c in
    ["title": c.title.precomposedStringWithCanonicalMapping, "clips": c.clips.compactMap { k -> [String: Any]? in
        let name = k.name.precomposedStringWithCanonicalMapping
        if k.ref.kind == "FONT" { return Int(k.ref.number).map { ["name": name, "font": k.ref.set, "code": $0] } }
        return made.contains(k.ref) ? ["name": name, "file": fileName(k.ref)] : nil
    }]
}
try JSONSerialization.data(withJSONObject: list).write(to: out.appendingPathComponent("clips.json"))
let missing = refs.filter { !made.contains($0) }
print("클립아트 분류 \(list.count)개, \(list.reduce(0) { $0 + ($1["clips"] as! [Any]).count })개 (그림 파일 \(made.count)개), 비어 있어 뺀 것 \(missing.count)개, 테두리 \(frames.values.reduce(0, +))개")
