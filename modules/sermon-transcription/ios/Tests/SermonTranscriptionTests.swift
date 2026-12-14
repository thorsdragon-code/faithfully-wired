import Foundation
import XCTest
@testable import SermonTranscription

final class SermonTranscriptionTests: XCTestCase {
  func testOnlyLocalRecorderFilesAreAccepted() throws {
    let manager = FileManager.default
    let root = manager.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    let audio = root.appendingPathComponent("ExpoAudio", isDirectory: true)
    try manager.createDirectory(at: audio, withIntermediateDirectories: true)
    defer { try? manager.removeItem(at: root) }

    let path = "ExpoAudio/recording-\(UUID().uuidString).m4a"
    let file = root.appendingPathComponent(path)
    XCTAssertThrowsError(try sermonFile(path, under: root))
    try Data().write(to: file)
    XCTAssertThrowsError(try sermonFile(path, under: root))
    try Data([1]).write(to: file)
    XCTAssertEqual(try sermonFile(path, under: root).path, file.resolvingSymlinksInPath().path)
    for other in [file.absoluteString, "../" + path, "file:" + path, path + ".txt",
                  "ExpoAudio/recording-invalid.m4a", "ExpoAudio/../" + path] {
      XCTAssertThrowsError(try sermonFile(other, under: root))
    }

    let alias = "ExpoAudio/recording-\(UUID().uuidString).m4a"
    try manager.createSymbolicLink(at: root.appendingPathComponent(alias), withDestinationURL: file)
    XCTAssertThrowsError(try sermonFile(alias, under: root))
  }

  func testCancellationReleasesSingleJobAndAllowsRetry() async throws {
    let jobs = SpeechJobs()
    let started = expectation(description: "First job started")
    let first = Task {
      try await jobs.run {
        started.fulfill()
        try await Task.sleep(nanoseconds: 30_000_000_000)
        return "late"
      }
    }
    await fulfillment(of: [started], timeout: 5)
    do {
      _ = try await jobs.run { "overlap" }
      XCTFail("A second job ran concurrently.")
    } catch {}
    await jobs.cancel()
    let retry = try await jobs.run { "new" }
    XCTAssertEqual(retry, "new")
    do {
      _ = try await first.value
      XCTFail("Canceled job returned a transcript.")
    } catch {}
  }
}
