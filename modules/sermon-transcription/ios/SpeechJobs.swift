import ExpoModulesCore
import Foundation

// Settle JS immediately on cancellation, including while iOS is still
// completing a language download. A late result cannot resolve a newer job.
actor SpeechJobs {
  private struct Job {
    let id: UUID
    let task: Task<Void, Never>
    let continuation: CheckedContinuation<String, Error>
  }

  private var active: Job?

  func run(_ operation: @escaping @Sendable () async throws -> String) async throws -> String {
    let id = UUID()
    return try await withTaskCancellationHandler {
      try await withCheckedThrowingContinuation { continuation in
        guard !Task.isCancelled else {
          continuation.resume(throwing: CancellationError())
          return
        }
        guard active == nil else {
          continuation.resume(throwing: Exception(
            name: "SpeechBusy", description: "Speech processing is already running."
          ))
          return
        }
        let task = Task<Void, Never>.detached(priority: .utility) { [weak self] in
          do {
            try Task.checkCancellation()
            let value = try await operation()
            try Task.checkCancellation()
            await self?.finish(id, .success(value))
          } catch {
            // Never forward system errors containing a local URL or private content.
            await self?.finish(id, .failure(Exception(
              name: "SpeechUnavailable", description: "On-device speech processing could not finish."
            )))
          }
        }
        active = Job(id: id, task: task, continuation: continuation)
      }
    } onCancel: {
      Task { await self.cancel(id) }
    }
  }

  func cancel(_ id: UUID? = nil) {
    guard let job = active, id == nil || id == job.id else { return }
    job.task.cancel()
    finish(job.id, .failure(Exception(name: "SpeechCanceled", description: "Speech processing canceled.")))
  }

  private func finish(_ id: UUID, _ result: Result<String, Error>) {
    guard let job = active, job.id == id else { return }
    active = nil
    job.continuation.resume(with: result)
  }
}
