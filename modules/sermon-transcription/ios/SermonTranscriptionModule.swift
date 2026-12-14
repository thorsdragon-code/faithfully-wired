import AVFAudio
import ExpoModulesCore
import Foundation
import Speech

public final class SermonTranscriptionModule: Module {
  private let jobs = SpeechJobs()

  public func definition() -> ModuleDefinition {
    Name("SermonTranscription")

    AsyncFunction("availability") { () async -> String in
      guard #available(iOS 26.0, *), let model = await EnglishSpeech.model() else {
        return "unsupported"
      }
      switch await AssetInventory.status(forModules: [model]) {
      case .installed: return "ready"
      case .supported, .downloading: return "download"
      default: return "unsupported"
      }
    }

    AsyncFunction("download") { [jobs] () async throws -> Void in
      _ = try await jobs.run {
        guard #available(iOS 26.0, *), let model = await EnglishSpeech.model() else {
          throw SpeechFailure.unavailable
        }
        // Only this explicitly requested operation can initiate an asset download.
        try Task.checkCancellation()
        if let request = try await AssetInventory.assetInstallationRequest(supporting: [model]) {
          try Task.checkCancellation()
          try await request.downloadAndInstall()
        }
        guard await AssetInventory.status(forModules: [model]) == .installed else {
          throw SpeechFailure.unavailable
        }
        return ""
      }
    }

    AsyncFunction("transcribe") { [jobs] (relativePath: String) async throws -> String in
      try await jobs.run {
        guard #available(iOS 26.0, *) else { throw SpeechFailure.unavailable }
        let root = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask,
                                               appropriateFor: nil, create: false)
        let url = try sermonFile(relativePath, under: root)
        return try await EnglishSpeech.transcribe(url)
      }
    }

    AsyncFunction("cancel") { [jobs] () async -> Void in
      await jobs.cancel()
    }

    OnDestroy { [jobs] in
      Task { await jobs.cancel() }
    }
  }
}

private enum SpeechFailure: Error {
  case unavailable
  case invalidFile
}

// Only the recorder's ordinary local files are admissible. Never accept a URI,
// an arbitrary path, an alias outside Documents, or a symbolic link.
func sermonFile(_ path: String, under documents: URL) throws -> URL {
  let prefix = "ExpoAudio/recording-"
  let suffix = ".m4a"
  guard path.hasPrefix(prefix), path.hasSuffix(suffix),
        path.utf8.count == prefix.utf8.count + 36 + suffix.utf8.count else {
    throw SpeechFailure.invalidFile
  }
  let identifier = String(path.dropFirst(prefix.count).dropLast(suffix.count))
  guard let uuid = UUID(uuidString: identifier), uuid.uuidString == identifier.uppercased() else {
    throw SpeechFailure.invalidFile
  }
  let root = documents.resolvingSymlinksInPath().standardizedFileURL
  let url = root.appendingPathComponent(path, isDirectory: false)
  guard url.resolvingSymlinksInPath().standardizedFileURL.path == url.path else {
    throw SpeechFailure.invalidFile
  }
  let values = try url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey])
  guard values.isRegularFile == true, values.isSymbolicLink != true, (values.fileSize ?? 0) > 0 else {
    throw SpeechFailure.invalidFile
  }
  return url
}

@available(iOS 26.0, *)
private enum EnglishSpeech {
  static func model() async -> SpeechTranscriber? {
    guard SpeechTranscriber.isAvailable,
          let locale = await SpeechTranscriber.supportedLocales.first(where: {
            $0.identifier(.bcp47) == "en-US"
          }) else { return nil }
    return SpeechTranscriber(locale: locale, preset: .transcription)
  }

  static func transcribe(_ url: URL) async throws -> String {
    guard let transcriber = await model(),
          await AssetInventory.status(forModules: [transcriber]) == .installed else {
      throw SpeechFailure.unavailable
    }
    try Task.checkCancellation()
    let file = try AVAudioFile(forReading: url)
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    // The file API feeds audio progressively. Drain final results concurrently
    // and return one string only when both the input and analysis have finished.
    return try await withTaskCancellationHandler {
      async let transcript = finalText(from: transcriber)
      do {
        guard let end = try await analyzer.analyzeSequence(from: file) else {
          throw SpeechFailure.invalidFile
        }
        try Task.checkCancellation()
        try await analyzer.finalizeAndFinish(through: end)
        return try await transcript
      } catch {
        await analyzer.cancelAndFinishNow()
        throw error
      }
    } onCancel: {
      Task { await analyzer.cancelAndFinishNow() }
    }
  }

  private static func finalText(from transcriber: SpeechTranscriber) async throws -> String {
    var text = ""
    for try await result in transcriber.results where result.isFinal {
      try Task.checkCancellation()
      // Apple supplies spacing and punctuation with each successive phrase.
      text.append(contentsOf: result.text.characters)
    }
    return text.trimmingCharacters(in: .whitespacesAndNewlines)
  }
}
