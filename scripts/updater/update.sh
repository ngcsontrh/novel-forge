#!/usr/bin/env bash
set -euo pipefail

# Self-updater for NovelForge unpacked Chrome extension releases.
# Compares local manifest.json version against GitHub's latest release tag, and
# when versions match, verifies local files against SHA256SUMS.txt before
# downloading novelforge.zip.
# Compatible with Bash 3.2+ (macOS and Linux).

main() {
  local check_only=0
  local arg
  for arg in "$@"; do
    case "$arg" in
      --check)
        check_only=1
        ;;
      -h|--help)
        echo "Usage: ./update.sh [--check]"
        echo "  --check  Check for updates without modifying local files."
        return 0
        ;;
      *)
        die "Unknown option: $arg (use --help for usage)"
        ;;
    esac
  done

  local repo="${NOVELFORGE_REPO:-ngcsontrh/novel-forge}"
  local github_base="${NOVELFORGE_GITHUB_BASE:-https://github.com}"
  local api_base="${NOVELFORGE_API_BASE:-https://api.github.com}"
  github_base="${github_base%/}"
  api_base="${api_base%/}"

  local install_dir
  install_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"

  if [[ ! -f "${install_dir}/manifest.json" ]]; then
    die "manifest.json not found in ${install_dir}. Run this script from the extracted NovelForge folder."
  fi

  command -v curl >/dev/null 2>&1 || die "curl is required but not installed."
  detect_sha256_tool

  local local_version
  local_version="$(read_local_version "$install_dir")"
  if [[ -z "$local_version" ]]; then
    die "Could not determine local version from manifest.json."
  fi

  TEMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/novelforge-update.XXXXXX")"
  trap cleanup EXIT

  local latest_tag=""
  local latest_version=""
  local remote_sums_url=""
  local remote_zip_url=""
  local use_api_asset=0

  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    local api_json="${TEMP_DIR}/latest-release.json"
    curl -fsSL \
      -H "Authorization: Bearer ${GITHUB_TOKEN}" \
      -H "Accept: application/vnd.github+json" \
      -H "User-Agent: NovelForge-Updater" \
      "${api_base}/repos/${repo}/releases/latest" \
      -o "$api_json" || die "Failed to fetch latest release from GitHub API."

    local parsed
    parsed="$(parse_release_api_json "$api_json")"
    latest_tag="$(printf '%s\n' "$parsed" | sed -n '1p')"
    remote_sums_url="$(printf '%s\n' "$parsed" | sed -n '2p')"
    remote_zip_url="$(printf '%s\n' "$parsed" | sed -n '3p')"
    use_api_asset=1
  else
    local effective_url
    effective_url="$(curl -fsSL -o /dev/null -w '%{url_effective}' \
      -H "User-Agent: NovelForge-Updater" \
      "${github_base}/${repo}/releases/latest")" || die "Failed to resolve latest release URL."

    latest_tag="$(extract_tag_from_url "$effective_url")"
    if [[ -z "$latest_tag" ]]; then
      die "Could not parse release tag from URL: ${effective_url}"
    fi
    remote_sums_url="${github_base}/${repo}/releases/download/${latest_tag}/SHA256SUMS.txt"
    remote_zip_url="${github_base}/${repo}/releases/download/${latest_tag}/novelforge.zip"
  fi

  if [[ -z "$latest_tag" || -z "$remote_sums_url" || -z "$remote_zip_url" ]]; then
    die "Latest release (${latest_tag:-unknown}) is missing expected assets (novelforge.zip and SHA256SUMS.txt)."
  fi

  latest_version="$(strip_v_prefix "$latest_tag")"
  local cmp_result
  cmp_result="$(compare_semver "$latest_version" "$local_version")"

  echo "Local version : ${local_version}"
  echo "Latest version: ${latest_version} (${latest_tag})"

  if [[ "$cmp_result" -lt 0 ]]; then
    echo "Local version (${local_version}) is newer than latest release (${latest_version}). No update needed."
    return 0
  fi

  local remote_sums_raw="${TEMP_DIR}/remote.SHA256SUMS.raw"
  local remote_files="${TEMP_DIR}/remote.files.txt"
  local remote_zip_sha=""
  local update_reason=""

  if [[ "$cmp_result" -gt 0 ]]; then
    update_reason="new version available (${local_version} -> ${latest_version})"
  else
    download_asset "$remote_sums_url" "$remote_sums_raw" "$use_api_asset"
    parse_checksums_file "$remote_sums_raw" "$remote_files"
    remote_zip_sha="$PARSED_ZIP_SHA"

    if verify_dir_against_checksums "$install_dir" "$remote_files" 1 && ! has_extra_asset_files "$install_dir" "$remote_files"; then
      echo "Already up to date (version ${local_version}, SHA256SUMS.txt and all files match)."
      return 0
    fi

    update_reason="local files differ from SHA256SUMS.txt in GitHub release ${latest_tag}"
  fi

  echo "Update required: ${update_reason}."
  if [[ "$check_only" -eq 1 ]]; then
    echo "Check-only mode enabled; no files were modified."
    return 0
  fi

  if [[ "$cmp_result" -gt 0 ]]; then
    download_asset "$remote_sums_url" "$remote_sums_raw" "$use_api_asset"
    parse_checksums_file "$remote_sums_raw" "$remote_files"
    remote_zip_sha="$PARSED_ZIP_SHA"
  fi

  local zip_path="${TEMP_DIR}/novelforge.zip"
  local staging_dir="${TEMP_DIR}/staging"
  mkdir -p "$staging_dir"

  echo "Downloading novelforge.zip..."
  download_asset "$remote_zip_url" "$zip_path" "$use_api_asset"

  if [[ -n "$remote_zip_sha" ]]; then
    local actual_zip_sha
    actual_zip_sha="$(compute_sha256 "$zip_path")"
    if [[ "$actual_zip_sha" != "$remote_zip_sha" ]]; then
      die "Downloaded novelforge.zip failed SHA-256 verification (expected ${remote_zip_sha}, got ${actual_zip_sha}). Local files were not modified."
    fi
  fi

  echo "Extracting and verifying checksums..."
  extract_zip "$zip_path" "$staging_dir"

  local source_root=""
  if [[ -f "${staging_dir}/novelforge/manifest.json" ]]; then
    source_root="${staging_dir}/novelforge"
  elif [[ -f "${staging_dir}/manifest.json" ]]; then
    source_root="$staging_dir"
  else
    die "Downloaded archive does not contain manifest.json."
  fi

  if ! verify_dir_against_checksums "$source_root" "$remote_files" 0; then
    die "Extracted files failed SHA-256 verification. Local files were not modified."
  fi

  local old_files="${TEMP_DIR}/local.files.txt"
  local has_old_files=0
  if [[ -f "${install_dir}/SHA256SUMS.txt" ]]; then
    if parse_checksums_file "${install_dir}/SHA256SUMS.txt" "$old_files" 2>/dev/null; then
      has_old_files=1
    fi
  fi

  echo "Installing files into ${install_dir}..."
  local line expected_hash rel_path src_file dst_file dst_dir tmp_file
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    expected_hash="${line%% *}"
    rel_path="${line#"$expected_hash"  }"
    src_file="${source_root}/${rel_path}"
    dst_file="${install_dir}/${rel_path}"
    dst_dir="$(dirname "$dst_file")"
    mkdir -p "$dst_dir"
    tmp_file="${dst_file}.novelforge.tmp.$$"
    cp "$src_file" "$tmp_file"
    if [[ "$rel_path" == "update.sh" || -x "$src_file" ]]; then
      chmod 755 "$tmp_file"
    else
      chmod 644 "$tmp_file"
    fi
    mv -f "$tmp_file" "$dst_file"
  done < "$remote_files"

  if [[ "$has_old_files" -eq 1 ]]; then
    local old_line old_hash old_rel old_target
    while IFS= read -r old_line || [[ -n "$old_line" ]]; do
      [[ -z "$old_line" ]] && continue
      old_hash="${old_line%% *}"
      old_rel="${old_line#"$old_hash"  }"
      if ! path_in_checksums "$old_rel" "$remote_files"; then
        old_target="${install_dir}/${old_rel}"
        if [[ -f "$old_target" || -L "$old_target" ]]; then
          rm -f "$old_target"
          prune_empty_parents "$install_dir" "$(dirname "$old_target")"
        fi
      fi
    done < "$old_files"
  fi

  remove_extra_asset_files "$install_dir" "$remote_files"

  # Write SHA256SUMS.txt last so removed non-assets files can be cleaned on next update.
  local tmp_sums="${install_dir}/SHA256SUMS.txt.novelforge.tmp.$$"
  cp "$remote_sums_raw" "$tmp_sums"
  chmod 644 "$tmp_sums"
  mv -f "$tmp_sums" "${install_dir}/SHA256SUMS.txt"

  echo "Updated NovelForge to ${latest_version} successfully."
  echo "Open chrome://extensions and click Reload on NovelForge to apply the update."
}

TEMP_DIR=""
SHA256_CMD=""
PARSED_ZIP_SHA=""

cleanup() {
  if [[ -n "$TEMP_DIR" && -d "$TEMP_DIR" ]]; then
    rm -rf "$TEMP_DIR"
  fi
}

die() {
  echo "Error: $*" >&2
  exit 1
}

detect_sha256_tool() {
  if command -v sha256sum >/dev/null 2>&1; then
    SHA256_CMD="sha256sum"
  elif command -v shasum >/dev/null 2>&1; then
    SHA256_CMD="shasum -a 256"
  else
    die "Neither sha256sum nor shasum is available."
  fi
}

compute_sha256() {
  local file_path="$1"
  local output
  if [[ "$SHA256_CMD" == "sha256sum" ]]; then
    output="$(sha256sum "$file_path")"
  else
    output="$(shasum -a 256 "$file_path")"
  fi
  printf '%s' "${output%% *}" | tr '[:upper:]' '[:lower:]'
}

strip_v_prefix() {
  local value="$1"
  value="${value#v}"
  value="${value#V}"
  printf '%s' "$value"
}

trim_whitespace() {
  local value="$1"
  value="$(printf '%s' "$value" | tr -d '\r\n')"
  value="${value#"${value%%[![:space:]]*}"}"
  value="${value%"${value##*[![:space:]]}"}"
  printf '%s' "$value"
}

read_local_version() {
  local dir="$1"
  local manifest_path="${dir}/manifest.json"
  local ver=""
  if command -v python3 >/dev/null 2>&1; then
    ver="$(python3 -c '
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)
val = data.get("version_name") or data.get("version") or ""
print(str(val).strip())
' "$manifest_path" 2>/dev/null || true)"
  elif command -v node >/dev/null 2>&1; then
    ver="$(node -e '
const fs = require("node:fs");
const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
process.stdout.write(String(data.version_name || data.version || "").trim());
' "$manifest_path" 2>/dev/null || true)"
  else
    ver="$(sed -n 's/.*"version_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$manifest_path" | head -n 1)"
    if [[ -z "$ver" ]]; then
      ver="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$manifest_path" | head -n 1)"
    fi
  fi
  strip_v_prefix "$(trim_whitespace "$ver")"
}

extract_tag_from_url() {
  local url="$1"
  local cleaned="${url%%\?*}"
  cleaned="${cleaned%%#*}"
  cleaned="${cleaned%/}"
  case "$cleaned" in
    */releases/tag/*)
      printf '%s' "${cleaned##*/releases/tag/}"
      ;;
    *)
      printf ''
      ;;
  esac
}

parse_release_api_json() {
  local json_file="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)
tag = str(data.get("tag_name") or "").strip()
assets = {str(a.get("name")): str(a.get("url") or "") for a in data.get("assets", [])}
sums_url = assets.get("SHA256SUMS.txt", "")
zip_url = assets.get("novelforge.zip", "")
print(tag)
print(sums_url)
print(zip_url)
' "$json_file" || die "Failed to parse GitHub API release JSON."
  elif command -v node >/dev/null 2>&1; then
    node -e '
const fs = require("node:fs");
const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const tag = String(data.tag_name || "").trim();
const assets = Array.isArray(data.assets) ? data.assets : [];
const findUrl = (name) => {
  const hit = assets.find((a) => a && a.name === name);
  return hit && hit.url ? String(hit.url) : "";
};
console.log(tag);
console.log(findUrl("SHA256SUMS.txt"));
console.log(findUrl("novelforge.zip"));
' "$json_file" || die "Failed to parse GitHub API release JSON."
  else
    die "python3 or node is required to parse GitHub API responses when GITHUB_TOKEN is set."
  fi
}

download_asset() {
  local url="$1"
  local output_path="$2"
  local use_api="$3"

  if [[ "$use_api" -eq 1 && -n "${GITHUB_TOKEN:-}" ]]; then
    curl -fsSL \
      -H "Authorization: Bearer ${GITHUB_TOKEN}" \
      -H "Accept: application/octet-stream" \
      -H "User-Agent: NovelForge-Updater" \
      "$url" -o "$output_path" || die "Failed to download ${url}"
  else
    curl -fsSL \
      -H "User-Agent: NovelForge-Updater" \
      "$url" -o "$output_path" || die "Failed to download ${url}"
  fi
}

extract_zip() {
  local zip_path="$1"
  local dest_dir="$2"

  if command -v unzip >/dev/null 2>&1; then
    unzip -q -o "$zip_path" -d "$dest_dir" || die "Failed to extract ${zip_path}."
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import os, sys, zipfile
zip_path, dest_dir = sys.argv[1], os.path.abspath(sys.argv[2])
with zipfile.ZipFile(zip_path, "r") as zf:
    for info in zf.infolist():
        target = os.path.abspath(os.path.join(dest_dir, info.filename))
        if target != dest_dir and not target.startswith(dest_dir + os.sep):
            raise SystemExit(f"Unsafe path in archive: {info.filename}")
    zf.extractall(dest_dir)
' "$zip_path" "$dest_dir" || die "Failed to extract ${zip_path}."
  else
    die "unzip or python3 is required to extract release archives."
  fi
}

is_safe_relative_path() {
  local rel="$1"
  [[ -n "$rel" ]] || return 1
  [[ "$rel" != /* ]] || return 1
  [[ "$rel" != *\\* ]] || return 1
  [[ "$rel" != "." && "$rel" != ".." ]] || return 1
  [[ "$rel" != "SHA256SUMS.txt" ]] || return 1
  [[ "$rel" != *//* ]] || return 1
  [[ "$rel" != */ ]] || return 1

  local rest="$rel"
  local seg
  while :; do
    if [[ "$rest" == */* ]]; then
      seg="${rest%%/*}"
      rest="${rest#*/}"
    else
      seg="$rest"
      rest=""
    fi
    if [[ -z "$seg" || "$seg" == "." || "$seg" == ".." ]]; then
      return 1
    fi
    [[ -n "$rest" ]] || break
  done
  return 0
}

parse_checksums_file() {
  local input_file="$1"
  local output_files="$2"
  local unsorted="${output_files}.unsorted"
  : > "$unsorted"
  PARSED_ZIP_SHA=""

  local count=0
  local pattern='^([0-9a-fA-F]{64}) [ *](.+)$'
  local line hash raw_path rel
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" ]] && continue
    if [[ ! "$line" =~ $pattern ]]; then
      rm -f "$unsorted"
      die "Invalid line in SHA256SUMS.txt: ${line}"
    fi
    hash="$(printf '%s' "${BASH_REMATCH[1]}" | tr '[:upper:]' '[:lower:]')"
    raw_path="${BASH_REMATCH[2]}"
    raw_path="${raw_path#./}"

    if [[ "$raw_path" == "novelforge.zip" ]]; then
      PARSED_ZIP_SHA="$hash"
      continue
    fi

    if [[ "$raw_path" == novelforge/* ]]; then
      rel="${raw_path#novelforge/}"
    else
      rel="$raw_path"
    fi

    if ! is_safe_relative_path "$rel"; then
      rm -f "$unsorted"
      die "Unsafe or invalid path in SHA256SUMS.txt: ${raw_path}"
    fi

    printf '%s  %s\n' "$hash" "$rel" >> "$unsorted"
    count=$((count + 1))
  done < "$input_file"

  if [[ "$count" -eq 0 ]]; then
    rm -f "$unsorted"
    die "SHA256SUMS.txt does not contain any file entries."
  fi

  LC_ALL=C sort "$unsorted" > "$output_files"
  rm -f "$unsorted"
}

verify_dir_against_checksums() {
  local target_dir="$1"
  local sums_file="$2"
  local quiet="$3"
  local ok=1
  local line expected_hash rel_path file_path actual_hash

  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    expected_hash="${line%% *}"
    rel_path="${line#"$expected_hash"  }"
    file_path="${target_dir}/${rel_path}"
    if [[ ! -f "$file_path" ]]; then
      if [[ "$quiet" -eq 0 ]]; then
        echo "Missing file: ${rel_path}" >&2
      fi
      ok=0
      continue
    fi
    actual_hash="$(compute_sha256 "$file_path")"
    if [[ "$actual_hash" != "$expected_hash" ]]; then
      if [[ "$quiet" -eq 0 ]]; then
        echo "Checksum mismatch for ${rel_path}: expected ${expected_hash}, got ${actual_hash}" >&2
      fi
      ok=0
    fi
  done < "$sums_file"

  [[ "$ok" -eq 1 ]]
}

path_in_checksums() {
  local needle="$1"
  local sums_file="$2"
  local line hash rel
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    hash="${line%% *}"
    rel="${line#"$hash"  }"
    if [[ "$rel" == "$needle" ]]; then
      return 0
    fi
  done < "$sums_file"
  return 1
}

has_extra_asset_files() {
  local root_dir="$1"
  local sums_file="$2"
  local assets_dir="${root_dir}/assets"
  [[ -d "$assets_dir" ]] || return 1

  local found_extra=1
  local full_path rel_path
  while IFS= read -r full_path; do
    [[ -z "$full_path" ]] && continue
    rel_path="${full_path#"${root_dir}/"}"
    if ! path_in_checksums "$rel_path" "$sums_file"; then
      found_extra=0
      break
    fi
  done < <(find "$assets_dir" -type f)
  return "$found_extra"
}

remove_extra_asset_files() {
  local root_dir="$1"
  local sums_file="$2"
  local assets_dir="${root_dir}/assets"
  [[ -d "$assets_dir" ]] || return 0

  local full_path rel_path
  while IFS= read -r full_path; do
    [[ -z "$full_path" ]] && continue
    rel_path="${full_path#"${root_dir}/"}"
    if ! path_in_checksums "$rel_path" "$sums_file"; then
      rm -f "$full_path"
      prune_empty_parents "$root_dir" "$(dirname "$full_path")"
    fi
  done < <(find "$assets_dir" -type f)
}

prune_empty_parents() {
  local root_dir="$1"
  local current_dir="$2"
  while [[ "$current_dir" != "$root_dir" && "$current_dir" == "${root_dir}/"* ]]; do
    if rmdir "$current_dir" 2>/dev/null; then
      current_dir="$(dirname "$current_dir")"
    else
      break
    fi
  done
}

strip_leading_zeros() {
  local n="$1"
  while [[ "${#n}" -gt 1 && "$n" == 0* ]]; do
    n="${n#0}"
  done
  printf '%s' "$n"
}

compare_uint() {
  local a b
  a="$(strip_leading_zeros "$1")"
  b="$(strip_leading_zeros "$2")"
  if [[ "$a" == "$b" ]]; then
    printf '0'
  elif [[ "${#a}" -gt "${#b}" ]]; then
    printf '1'
  elif [[ "${#a}" -lt "${#b}" ]]; then
    printf '%s' '-1'
  elif LC_ALL=C expr "$a" \> "$b" >/dev/null 2>&1; then
    printf '1'
  else
    printf '%s' '-1'
  fi
}

compare_ascii() {
  local a="$1"
  local b="$2"
  if [[ "$a" == "$b" ]]; then
    printf '0'
  elif LC_ALL=C expr "x$a" \> "x$b" >/dev/null 2>&1; then
    printf '1'
  else
    printf '%s' '-1'
  fi
}

compare_semver() {
  local a b
  a="$(strip_v_prefix "$1")"
  b="$(strip_v_prefix "$2")"
  a="${a%%+*}"
  b="${b%%+*}"

  local core_a="$a" pre_a=""
  if [[ "$a" == *-* ]]; then
    core_a="${a%%-*}"
    pre_a="${a#*-}"
  fi
  local core_b="$b" pre_b=""
  if [[ "$b" == *-* ]]; then
    core_b="${b%%-*}"
    pre_b="${b#*-}"
  fi

  local OLD_IFS="$IFS"
  IFS='.'
  # shellcheck disable=SC2206
  local parts_a=($core_a)
  # shellcheck disable=SC2206
  local parts_b=($core_b)
  IFS="$OLD_IFS"

  local max_len="${#parts_a[@]}"
  if [[ "${#parts_b[@]}" -gt "$max_len" ]]; then
    max_len="${#parts_b[@]}"
  fi

  local i=0 seg_a seg_b c
  while [[ "$i" -lt "$max_len" ]]; do
    seg_a="${parts_a[$i]:-0}"
    seg_b="${parts_b[$i]:-0}"
    if [[ ! "$seg_a" =~ ^[0-9]+$ || ! "$seg_b" =~ ^[0-9]+$ ]]; then
      die "Invalid version core segment while comparing '${1}' and '${2}'."
    fi
    c="$(compare_uint "$seg_a" "$seg_b")"
    if [[ "$c" -ne 0 ]]; then
      printf '%s' "$c"
      return 0
    fi
    i=$((i + 1))
  done

  if [[ -z "$pre_a" && -z "$pre_b" ]]; then
    printf '0'
    return 0
  elif [[ -n "$pre_a" && -z "$pre_b" ]]; then
    printf '%s' '-1'
    return 0
  elif [[ -z "$pre_a" && -n "$pre_b" ]]; then
    printf '1'
    return 0
  fi

  IFS='.'
  # shellcheck disable=SC2206
  local ids_a=($pre_a)
  # shellcheck disable=SC2206
  local ids_b=($pre_b)
  IFS="$OLD_IFS"

  local min_len="${#ids_a[@]}"
  if [[ "${#ids_b[@]}" -lt "$min_len" ]]; then
    min_len="${#ids_b[@]}"
  fi

  local id_a id_b num_a num_b
  i=0
  while [[ "$i" -lt "$min_len" ]]; do
    id_a="${ids_a[$i]}"
    id_b="${ids_b[$i]}"
    if [[ "$id_a" != "$id_b" ]]; then
      num_a=0; num_b=0
      [[ "$id_a" =~ ^[0-9]+$ ]] && num_a=1
      [[ "$id_b" =~ ^[0-9]+$ ]] && num_b=1
      if [[ "$num_a" -eq 1 && "$num_b" -eq 1 ]]; then
        compare_uint "$id_a" "$id_b"
        return 0
      elif [[ "$num_a" -eq 1 ]]; then
        printf '%s' '-1'
        return 0
      elif [[ "$num_b" -eq 1 ]]; then
        printf '1'
        return 0
      else
        compare_ascii "$id_a" "$id_b"
        return 0
      fi
    fi
    i=$((i + 1))
  done

  if [[ "${#ids_a[@]}" -lt "${#ids_b[@]}" ]]; then
    printf '%s' '-1'
  elif [[ "${#ids_a[@]}" -gt "${#ids_b[@]}" ]]; then
    printf '1'
  else
    printf '0'
  fi
}

main "$@"
