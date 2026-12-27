import Foundation
import Vision

let titles = ["01-world": "apothecary", "02-match": "pairs", "03-shop": "materials",
              "04-family": "family goals", "05-parent": "study report", "06-garden": "seeds"]
var failed = false
for path in CommandLine.arguments.dropFirst() {
    let url = URL(fileURLWithPath: path)
    let title = titles[url.deletingPathExtension().lastPathComponent]!
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesCPUOnly = true
    try VNImageRequestHandler(url: url, options: [:]).perform([request])
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    let content = lines.joined(separator: " ").lowercased()
    print(url.lastPathComponent, content.prefix(260))
    if !content.contains(title) {
        print("Expected screen text missing:", title)
        failed = true
    }
}
if failed { exit(1) }
