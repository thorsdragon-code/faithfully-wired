# Offline reference for an external speaker. Never opens the microphone.
# Run on Windows with System.Speech and an installed US English voice.
param(
  [string]$OutputFile = (Join-Path $PSScriptRoot '../../.expo/sunday-trial/speech-75-minutes.wav'),
  [string]$Voice = 'Microsoft Zira Desktop'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$file = [IO.Path]::GetFullPath($OutputFile)
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file)) | Out-Null
$rate = 16000
$bytesPerSecond = $rate * 2
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new($rate,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$speech = [System.Speech.Synthesis.SpeechSynthesizer]::new()
function Get-ReferenceSpeechBytes([string]$Text) {
  $memory = [IO.MemoryStream]::new()
  try {
    $speech.SetOutputToAudioStream($memory, $format)
    $speech.Speak($Text)
    $speech.SetOutputToNull()
    return ,$memory.ToArray()
  } finally { $memory.Dispose() }
}
$sentences = @(
  'A blue bicycle stands near the library. The clock in the hall reads five past six. The clouds move over the hills.',
  'Seven bright windows face the garden. The farmer puts a green basket of apples on the wooden bench.',
  'A red bus turns left at the bridge. Two passengers carry small boxes, and the driver wears a dark jacket.',
  'Rain falls on the empty path. A yellow umbrella dries by the door. There is a folded map on the desk.'
)
try {
  $speech.SelectVoice($Voice)
  $minutes = @{}
  $quarters = @{}
  $longest = 0
  $shortest = 15 * $bytesPerSecond
  for ($quarter = 0; $quarter -lt 4; $quarter++) {
    $quarters[$quarter] = Get-ReferenceSpeechBytes "$($quarter * 15) seconds. $($sentences[$quarter])"
  }
  for ($minute = 0; $minute -lt 75; $minute++) {
    $minutes[$minute] = Get-ReferenceSpeechBytes "Minute $minute."
    foreach ($phrase in $quarters.Values) {
      $length = $minutes[$minute].Length + $phrase.Length
      $longest = [Math]::Max($longest, $length)
      $shortest = [Math]::Min($shortest, $length)
    }
  }
  if ($longest -gt 15 * $bytesPerSecond) { throw 'Speech exceeds a 15-second slot. Try a different local voice.' }
  $dataBytes = 4500 * $bytesPerSecond
  $padding = [byte[]]::new(15 * $bytesPerSecond)
  # Never overwrite an existing file, even on a repeated run.
  $writer = [IO.BinaryWriter]::new([IO.File]::Open($file, [IO.FileMode]::CreateNew))
  try {
    $writer.Write([Text.Encoding]::ASCII.GetBytes('RIFF'))
    $writer.Write([int]($dataBytes + 36))
    $writer.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt '))
    $writer.Write([int]16)
    $writer.Write([int16]1)
    $writer.Write([int16]1)
    $writer.Write([int]$rate)
    $writer.Write([int]$bytesPerSecond)
    $writer.Write([int16]2)
    $writer.Write([int16]16)
    $writer.Write([Text.Encoding]::ASCII.GetBytes('data'))
    $writer.Write([int]$dataBytes)
    for ($minute = 0; $minute -lt 75; $minute++) {
      for ($quarter = 0; $quarter -lt 4; $quarter++) {
        $writer.Write($minutes[$minute])
        $writer.Write($quarters[$quarter])
        $writer.Write($padding, 0, $padding.Length - $minutes[$minute].Length - $quarters[$quarter].Length)
      }
    }
  } finally { $writer.Dispose() }
  if ((Get-Item -LiteralPath $file).Length -ne (44 + $dataBytes)) { throw 'Reference size mismatch.' }
  Write-Output "Created $file. 300 spoken cues, 4500 seconds, with up to $([Math]::Round(15 - $shortest / $bytesPerSecond, 2)) seconds of padding per cue."
} finally { $speech.Dispose() }
