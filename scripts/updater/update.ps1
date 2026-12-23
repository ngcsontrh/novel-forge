param(
  [switch]$CheckOnly,
  [switch]$PauseOnExit
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Stop-WithError {
  param([string]$Message)
  Write-Error $Message
  if ($PauseOnExit) {
    Read-Host "Press Enter to close"
  }
  exit 1
}

function Strip-VPrefix {
  param([string]$Value)
  if ($Value.StartsWith("v") -or $Value.StartsWith("V")) {
    return $Value.Substring(1)
  }
  return $Value
}

function Strip-LeadingZeros {
  param([string]$Value)
  $trimmed = $Value.TrimStart("0")
  if ($trimmed.Length -eq 0) {
    return "0"
  }
  return $trimmed
}

function Compare-UIntStrings {
  param([string]$A, [string]$B)
  $na = Strip-LeadingZeros $A
  $nb = Strip-LeadingZeros $B
  if ($na -eq $nb) { return 0 }
  if ($na.Length -gt $nb.Length) { return 1 }
  if ($na.Length -lt $nb.Length) { return -1 }
  return [System.String]::CompareOrdinal($na, $nb)
}

function Compare-SemVer {
  param([string]$A, [string]$B)
  $va = (Strip-VPrefix $A).Split("+")[0]
  $vb = (Strip-VPrefix $B).Split("+")[0]

  $dashA = $va.IndexOf("-")
  if ($dashA -ge 0) {
    $coreA = $va.Substring(0, $dashA)
    $preA = $va.Substring($dashA + 1)
  } else {
    $coreA = $va
    $preA = ""
  }

  $dashB = $vb.IndexOf("-")
  if ($dashB -ge 0) {
    $coreB = $vb.Substring(0, $dashB)
    $preB = $vb.Substring($dashB + 1)
  } else {
    $coreB = $vb
    $preB = ""
  }

  $partsA = $coreA.Split(".")
  $partsB = $coreB.Split(".")
  $maxLen = [Math]::Max($partsA.Length, $partsB.Length)

  for ($i = 0; $i -lt $maxLen; $i++) {
    $sa = if ($i -lt $partsA.Length) { $partsA[$i] } else { "0" }
    $sb = if ($i -lt $partsB.Length) { $partsB[$i] } else { "0" }
    if ($sa -notmatch "^\d+$" -or $sb -notmatch "^\d+$") {
      throw "Invalid version core segment while comparing '$A' and '$B'."
    }
    $c = Compare-UIntStrings $sa $sb
    if ($c -ne 0) { return [Math]::Sign($c) }
  }

  if (-not $preA -and -not $preB) { return 0 }
  if ($preA -and -not $preB) { return -1 }
  if (-not $preA -and $preB) { return 1 }

  $idsA = $preA.Split(".")
  $idsB = $preB.Split(".")
  $minLen = [Math]::Min($idsA.Length, $idsB.Length)

  for ($i = 0; $i -lt $minLen; $i++) {
    $ia = $idsA[$i]
    $ib = $idsB[$i]
    if ($ia -ne $ib) {
      $numA = $ia -match "^\d+$"
      $numB = $ib -match "^\d+$"
      if ($numA -and $numB) {
        return [Math]::Sign((Compare-UIntStrings $ia $ib))
      }
      if ($numA) { return -1 }
      if ($numB) { return 1 }
      return [Math]::Sign([System.String]::CompareOrdinal($ia, $ib))
    }
  }

  if ($idsA.Length -lt $idsB.Length) { return -1 }
  if ($idsA.Length -gt $idsB.Length) { return 1 }
  return 0
}

function Get-FileSha256Hex {
  param([string]$FilePath)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($FilePath)
  try {
    $hashBytes = $sha.ComputeHash($stream)
    return ([System.BitConverter]::ToString($hashBytes)).Replace("-", "").ToLowerInvariant()
  } finally {
    $stream.Dispose()
    $sha.Dispose()
  }
}

function Test-SafeRelativePath {
  param([string]$RelPath)
  if ([string]::IsNullOrEmpty($RelPath)) { return $false }
  if ($RelPath.StartsWith("/") -or $RelPath.EndsWith("/")) { return $false }
  if ($RelPath.Contains("\") -or $RelPath.Contains("//")) { return $false }
  if ($RelPath -eq "." -or $RelPath -eq ".." -or $RelPath -eq "SHA256SUMS.txt") { return $false }
  foreach ($seg in $RelPath.Split("/")) {
    if ([string]::IsNullOrEmpty($seg) -or $seg -eq "." -or $seg -eq "..") {
      return $false
    }
  }
  return $true
}

function Read-Checksums {
  param([string]$FilePath)
  $raw = [System.IO.File]::ReadAllText($FilePath, [System.Text.Encoding]::UTF8)
  $lines = $raw -replace "`r`n", "`n" -replace "`r", "`n"
  $entries = New-Object System.Collections.Generic.List[object]
  $zipSha = ""

  foreach ($line in $lines.Split("`n")) {
    if ([string]::IsNullOrEmpty($line)) { continue }
    if ($line -notmatch "^([0-9a-fA-F]{64}) [ \*](.+)$") {
      throw "Invalid line in SHA256SUMS.txt: $line"
    }
    $hash = $Matches[1].ToLowerInvariant()
    $rawPath = $Matches[2]
    if ($rawPath.StartsWith("./")) {
      $rawPath = $rawPath.Substring(2)
    }

    if ($rawPath -eq "novelforge.zip") {
      $zipSha = $hash
      continue
    }

    if ($rawPath.StartsWith("novelforge/")) {
      $rel = $rawPath.Substring("novelforge/".Length)
    } else {
      $rel = $rawPath
    }

    if (-not (Test-SafeRelativePath $rel)) {
      throw "Unsafe or invalid path in SHA256SUMS.txt: $rawPath"
    }
    $entries.Add([PSCustomObject]@{ Hash = $hash; Path = $rel })
  }

  if ($entries.Count -eq 0) {
    throw "SHA256SUMS.txt does not contain any file entries."
  }

  return [PSCustomObject]@{
    ZipSha = $zipSha
    Entries = @($entries)
  }
}

function Test-DirectoryChecksums {
  param(
    [string]$BaseDir,
    [array]$Entries,
    [switch]$Quiet
  )
  $ok = $true
  foreach ($entry in $Entries) {
    $fullPath = Join-Path $BaseDir ($entry.Path.Replace("/", [System.IO.Path]::DirectorySeparatorChar))
    if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
      if (-not $Quiet) {
        Write-Warning "Missing file: $($entry.Path)"
      }
      $ok = $false
      continue
    }
    $actual = Get-FileSha256Hex $fullPath
    if ($actual -ne $entry.Hash) {
      if (-not $Quiet) {
        Write-Warning "Checksum mismatch for $($entry.Path): expected $($entry.Hash), got $actual"
      }
      $ok = $false
    }
  }
  return $ok
}

function New-PathSet {
  param([array]$Entries)
  $set = New-Object "System.Collections.Generic.HashSet[string]" ([System.StringComparer]::Ordinal)
  foreach ($entry in $Entries) {
    [void]$set.Add($entry.Path)
  }
  return $set
}

function Test-HasExtraAssetFiles {
  param([string]$RootDir, [System.Collections.Generic.HashSet[string]]$ExpectedSet)
  $assetsDir = Join-Path $RootDir "assets"
  if (-not (Test-Path -LiteralPath $assetsDir -PathType Container)) { return $false }
  $rootFull = [System.IO.Path]::GetFullPath($RootDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
  foreach ($file in Get-ChildItem -LiteralPath $assetsDir -Recurse -File) {
    $full = [System.IO.Path]::GetFullPath($file.FullName)
    $rel = $full.Substring($rootFull.Length).Replace([System.IO.Path]::DirectorySeparatorChar, "/")
    if (-not $ExpectedSet.Contains($rel)) {
      return $true
    }
  }
  return $false
}

function Remove-ExtraAssetFiles {
  param([string]$RootDir, [System.Collections.Generic.HashSet[string]]$ExpectedSet)
  $assetsDir = Join-Path $RootDir "assets"
  if (-not (Test-Path -LiteralPath $assetsDir -PathType Container)) { return }
  $rootFull = [System.IO.Path]::GetFullPath($RootDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
  foreach ($file in Get-ChildItem -LiteralPath $assetsDir -Recurse -File) {
    $full = [System.IO.Path]::GetFullPath($file.FullName)
    $rel = $full.Substring($rootFull.Length).Replace([System.IO.Path]::DirectorySeparatorChar, "/")
    if (-not $ExpectedSet.Contains($rel)) {
      Remove-Item -LiteralPath $file.FullName -Force
      Remove-EmptyParentDirs -RootDir $RootDir -StartDir $file.DirectoryName
    }
  }
}

function Invoke-HttpFollowRedirect {
  param(
    [string]$Url,
    [string]$Accept = "*/*",
    [string]$Token = "",
    [string]$OutFile = "",
    [switch]$ReturnFinalUrlOnly
  )
  $currentUri = New-Object System.Uri($Url)
  $initialHost = $currentUri.Authority
  $maxRedirects = 5

  for ($hop = 0; $hop -le $maxRedirects; $hop++) {
    $req = [System.Net.HttpWebRequest]::Create($currentUri)
    $req.Method = "GET"
    $req.AllowAutoRedirect = $false
    $req.UserAgent = "NovelForge-Updater"
    $req.Accept = $Accept
    if ($Token -and $currentUri.Authority -eq $initialHost) {
      $req.Headers["Authorization"] = "Bearer $Token"
    }

    $resp = $null
    try {
      $resp = [System.Net.HttpWebResponse]$req.GetResponse()
    } catch [System.Net.WebException] {
      if ($_.Exception.Response) {
        $resp = [System.Net.HttpWebResponse]$_.Exception.Response
      } else {
        throw
      }
    }

    try {
      $code = [int]$resp.StatusCode
      if ($code -in 301, 302, 303, 307, 308) {
        $location = $resp.Headers["Location"]
        if (-not $location) {
          throw "Redirect ($code) missing Location header for $currentUri"
        }
        $currentUri = New-Object System.Uri($currentUri, $location)
        continue
      }

      if ($code -lt 200 -or $code -ge 300) {
        throw "HTTP $code while requesting $currentUri"
      }

      if ($ReturnFinalUrlOnly) {
        return $currentUri.AbsoluteUri
      }

      $stream = $resp.GetResponseStream()
      if ($OutFile) {
        $fs = [System.IO.File]::Create($OutFile)
        try {
          $stream.CopyTo($fs)
        } finally {
          $fs.Dispose()
          $stream.Dispose()
        }
        return $OutFile
      }

      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)
      try {
        return $reader.ReadToEnd()
      } finally {
        $reader.Dispose()
        $stream.Dispose()
      }
    } finally {
      if ($resp) { $resp.Dispose() }
    }
  }

  throw "Too many redirects while requesting $Url"
}

function Read-LocalVersion {
  param([string]$InstallDir)
  $manifestFile = Join-Path $InstallDir "manifest.json"
  $manifestText = [System.IO.File]::ReadAllText($manifestFile, [System.Text.Encoding]::UTF8)
  $manifest = $manifestText | ConvertFrom-Json
  if ($manifest.version_name) {
    return Strip-VPrefix ([string]$manifest.version_name).Trim()
  }
  return Strip-VPrefix ([string]$manifest.version).Trim()
}

function Remove-EmptyParentDirs {
  param([string]$RootDir, [string]$StartDir)
  $rootFull = [System.IO.Path]::GetFullPath($RootDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar)
  $curr = [System.IO.Path]::GetFullPath($StartDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar)
  while ($curr.Length -gt $rootFull.Length -and $curr.StartsWith($rootFull + [System.IO.Path]::DirectorySeparatorChar)) {
    if ((Get-ChildItem -LiteralPath $curr -Force | Measure-Object).Count -eq 0) {
      Remove-Item -LiteralPath $curr -Force
      $curr = [System.IO.Path]::GetDirectoryName($curr)
    } else {
      break
    }
  }
}

$tempDir = $null
try {
  $installDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  if (-not (Test-Path -LiteralPath (Join-Path $installDir "manifest.json") -PathType Leaf)) {
    throw "manifest.json not found in $installDir. Run this script from the extracted NovelForge folder."
  }

  $repo = if ($env:NOVELFORGE_REPO) { $env:NOVELFORGE_REPO } else { "ngcsontrh/novel-forge" }
  $githubBase = if ($env:NOVELFORGE_GITHUB_BASE) { $env:NOVELFORGE_GITHUB_BASE.TrimEnd("/") } else { "https://github.com" }
  $apiBase = if ($env:NOVELFORGE_API_BASE) { $env:NOVELFORGE_API_BASE.TrimEnd("/") } else { "https://api.github.com" }
  $token = if ($env:GITHUB_TOKEN) { $env:GITHUB_TOKEN } else { "" }

  $localVersion = Read-LocalVersion $installDir
  if (-not $localVersion) {
    throw "Could not determine local version from manifest.json."
  }

  $tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("novelforge-update-" + [System.Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

  $latestTag = ""
  $sumsUrl = ""
  $zipUrl = ""
  $useApi = $false

  if ($token) {
    $jsonText = Invoke-HttpFollowRedirect -Url "$apiBase/repos/$repo/releases/latest" -Accept "application/vnd.github+json" -Token $token
    $release = $jsonText | ConvertFrom-Json
    $latestTag = ([string]$release.tag_name).Trim()
    foreach ($asset in $release.assets) {
      if ($asset.name -eq "SHA256SUMS.txt") { $sumsUrl = [string]$asset.url }
      if ($asset.name -eq "novelforge.zip") { $zipUrl = [string]$asset.url }
    }
    $useApi = $true
  } else {
    $effectiveUrl = Invoke-HttpFollowRedirect -Url "$githubBase/$repo/releases/latest" -ReturnFinalUrlOnly
    $cleanUrl = $effectiveUrl.Split("?")[0].Split("#")[0].TrimEnd("/")
    $marker = "/releases/tag/"
    $idx = $cleanUrl.LastIndexOf($marker)
    if ($idx -lt 0) {
      throw "Could not parse release tag from URL: $effectiveUrl"
    }
    $latestTag = $cleanUrl.Substring($idx + $marker.Length)
    $sumsUrl = "$githubBase/$repo/releases/download/$latestTag/SHA256SUMS.txt"
    $zipUrl = "$githubBase/$repo/releases/download/$latestTag/novelforge.zip"
  }

  if (-not $latestTag -or -not $sumsUrl -or -not $zipUrl) {
    throw "Latest release ($latestTag) is missing expected assets (novelforge.zip and SHA256SUMS.txt)."
  }

  $latestVersion = Strip-VPrefix $latestTag
  $cmp = Compare-SemVer $latestVersion $localVersion

  Write-Host "Local version : $localVersion"
  Write-Host "Latest version: $latestVersion ($latestTag)"

  if ($cmp -lt 0) {
    Write-Host "Local version ($localVersion) is newer than latest release ($latestVersion). No update needed."
    if ($PauseOnExit) { Read-Host "Press Enter to close" }
    exit 0
  }

  $remoteSumsRaw = Join-Path $tempDir "remote.SHA256SUMS.txt"
  $assetAccept = if ($useApi) { "application/octet-stream" } else { "*/*" }
  $assetToken = if ($useApi) { $token } else { "" }

  $remoteSumsData = $null
  $expectedSet = $null
  $updateReason = ""

  if ($cmp -gt 0) {
    $updateReason = "new version available ($localVersion -> $latestVersion)"
  } else {
    Invoke-HttpFollowRedirect -Url $sumsUrl -Accept $assetAccept -Token $assetToken -OutFile $remoteSumsRaw | Out-Null
    $remoteSumsData = Read-Checksums $remoteSumsRaw
    $expectedSet = New-PathSet $remoteSumsData.Entries

    $filesMatch = Test-DirectoryChecksums -BaseDir $installDir -Entries $remoteSumsData.Entries -Quiet
    $hasExtraAssets = Test-HasExtraAssetFiles -RootDir $installDir -ExpectedSet $expectedSet
    if ($filesMatch -and -not $hasExtraAssets) {
      Write-Host "Already up to date (version $localVersion, SHA256SUMS.txt and all files match)."
      if ($PauseOnExit) { Read-Host "Press Enter to close" }
      exit 0
    }

    $updateReason = "local files differ from SHA256SUMS.txt in GitHub release $latestTag"
  }

  Write-Host "Update required: $updateReason."
  if ($CheckOnly) {
    Write-Host "Check-only mode enabled; no files were modified."
    if ($PauseOnExit) { Read-Host "Press Enter to close" }
    exit 0
  }

  if (-not $remoteSumsData) {
    Invoke-HttpFollowRedirect -Url $sumsUrl -Accept $assetAccept -Token $assetToken -OutFile $remoteSumsRaw | Out-Null
    $remoteSumsData = Read-Checksums $remoteSumsRaw
    $expectedSet = New-PathSet $remoteSumsData.Entries
  }

  $zipPath = Join-Path $tempDir "novelforge.zip"
  $stagingDir = Join-Path $tempDir "staging"
  New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null

  Write-Host "Downloading novelforge.zip..."
  Invoke-HttpFollowRedirect -Url $zipUrl -Accept $assetAccept -Token $assetToken -OutFile $zipPath | Out-Null

  if ($remoteSumsData.ZipSha) {
    $actualZipSha = Get-FileSha256Hex $zipPath
    if ($actualZipSha -ne $remoteSumsData.ZipSha) {
      throw "Downloaded novelforge.zip failed SHA-256 verification (expected $($remoteSumsData.ZipSha), got $actualZipSha). Local files were not modified."
    }
  }

  Write-Host "Extracting and verifying checksums..."
  $stagingFull = [System.IO.Path]::GetFullPath($stagingDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
  $zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    foreach ($entry in $zip.Entries) {
      if ($entry.FullName.EndsWith("/")) { continue }
      $destPath = [System.IO.Path]::GetFullPath((Join-Path $stagingDir $entry.FullName))
      if (-not $destPath.StartsWith($stagingFull)) {
        throw "Unsafe path in archive: $($entry.FullName)"
      }
      $destParent = [System.IO.Path]::GetDirectoryName($destPath)
      if (-not (Test-Path -LiteralPath $destParent)) {
        New-Item -ItemType Directory -Path $destParent -Force | Out-Null
      }
      [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destPath, $true)
    }
  } finally {
    $zip.Dispose()
  }

  $sourceRoot = $null
  if (Test-Path -LiteralPath (Join-Path $stagingDir "novelforge\manifest.json") -PathType Leaf) {
    $sourceRoot = Join-Path $stagingDir "novelforge"
  } elseif (Test-Path -LiteralPath (Join-Path $stagingDir "manifest.json") -PathType Leaf) {
    $sourceRoot = $stagingDir
  } else {
    throw "Downloaded archive does not contain manifest.json."
  }

  if (-not (Test-DirectoryChecksums -BaseDir $sourceRoot -Entries $remoteSumsData.Entries)) {
    throw "Extracted files failed SHA-256 verification. Local files were not modified."
  }

  $localSumsPath = Join-Path $installDir "SHA256SUMS.txt"
  $oldSumsData = $null
  if (Test-Path -LiteralPath $localSumsPath -PathType Leaf) {
    try {
      $oldSumsData = Read-Checksums $localSumsPath
    } catch {
      $oldSumsData = $null
    }
  }

  Write-Host "Installing files into $installDir..."
  foreach ($entry in $remoteSumsData.Entries) {
    $relNative = $entry.Path.Replace("/", [System.IO.Path]::DirectorySeparatorChar)
    $srcFile = Join-Path $sourceRoot $relNative
    $dstFile = Join-Path $installDir $relNative
    $dstDir = [System.IO.Path]::GetDirectoryName($dstFile)
    if (-not (Test-Path -LiteralPath $dstDir)) {
      New-Item -ItemType Directory -Path $dstDir -Force | Out-Null
    }
    $tmpFile = "$dstFile.novelforge.tmp"
    Copy-Item -LiteralPath $srcFile -Destination $tmpFile -Force
    Move-Item -LiteralPath $tmpFile -Destination $dstFile -Force
  }

  if ($oldSumsData) {
    foreach ($oldEntry in $oldSumsData.Entries) {
      if (-not $expectedSet.Contains($oldEntry.Path)) {
        $oldNative = $oldEntry.Path.Replace("/", [System.IO.Path]::DirectorySeparatorChar)
        $oldTarget = Join-Path $installDir $oldNative
        if (Test-Path -LiteralPath $oldTarget -PathType Leaf) {
          Remove-Item -LiteralPath $oldTarget -Force
          Remove-EmptyParentDirs -RootDir $installDir -StartDir ([System.IO.Path]::GetDirectoryName($oldTarget))
        }
      }
    }
  }

  Remove-ExtraAssetFiles -RootDir $installDir -ExpectedSet $expectedSet

  $tmpSums = "$localSumsPath.novelforge.tmp"
  Copy-Item -LiteralPath $remoteSumsRaw -Destination $tmpSums -Force
  Move-Item -LiteralPath $tmpSums -Destination $localSumsPath -Force

  Write-Host "Updated NovelForge to $latestVersion successfully."
  Write-Host "Open chrome://extensions and click Reload on NovelForge to apply the update."
  if ($PauseOnExit) { Read-Host "Press Enter to close" }
} catch {
  Stop-WithError $_.Exception.Message
} finally {
  if ($tempDir -and (Test-Path -LiteralPath $tempDir)) {
    Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
