# frozen_string_literal: true

require 'json'
require 'net/http'
require 'open3'
require 'time'

require_relative 'sentry_refs'
require_relative 'sentry_api'

# Sentry + Redmine resolution at mobile release time (GitHub Actions).
# Commit-based: "fixes <REF>" lives in the commit messages, the hook computes
# the tag range locally (no GitLab API at all: hosted runners cannot reach
# gitlab.infomaniak.ch) and publishes the commits to Sentry. Mobile has NO
# native set-commits step in its release workflows, so this PUT is the only
# path that associates commits (and therefore resolves issues) on mobile.
# Fail-open everywhere; Redmine on store tag only; iOS tags not wired (v1).

# Single source of truth lives in SentryRefs (extraction and writes aligned).
REDMINE_DOMAIN = SentryRefs::REDMINE_DOMAIN
REDMINE_API_KEY = ENV['REDMINE_API_KEY']
TAG = ENV['GITHUB_REF_NAME'].to_s
SENTRY_RELEASE_BUNDLE_ID = 'com.infomaniak.chat'

RC_TAG = /\A(\d+)\.(\d+)\.(\d+)-rc\.(\d+)\.android\z/
STORE_TAG = /\A(\d+)\.(\d+)\.(\d+)\.android\z/

# Pure (testable): [:rc|:store, major, minor, patch, candidate?] or nil.
def parse_mobile_tag(tag)
  if (m = RC_TAG.match(tag))
    [:rc] + m.captures.map(&:to_i)
  elsif (m = STORE_TAG.match(tag))
    [:store] + m.captures.map(&:to_i)
  end
end

# compute-android-version formula: major + %02d minor + %03d patch + %03d candidate.
def android_version_code(major, minor, patch, candidate)
  format('%d%02d%03d%03d', major, minor, patch, candidate)
end

# Store candidate = last rc/beta + 1 (same rule as compute-android-version).
def store_candidate(last_prerelease_candidate)
  (last_prerelease_candidate || 0) + 1
end

# Last prerelease (rc/beta) candidate of the version, from local tags.
def last_prerelease_candidate(major, minor, patch)
  tags = `git tag --list '#{major}.#{minor}.#{patch}-*.*.android'`.split("\n")
  tags.filter_map { |t| t.match(/\A\d+\.\d+\.\d+-(?:rc|beta)\.(\d+)\.android\z/)&.captures&.first&.to_i }.max
end

# Previous Android tag (rc or store, same string family), for the range.
# Numeric sort by segments (lexicographic sorts rc.10 before rc.9).
# all_tags injectable to test without touching repo tags.
def previous_android_tag(tag, all_tags = nil)
  tags = (all_tags || `git tag --list '*.android'`.split("\n"))
  tags.sort_by! { |t| t.scan(/\d+/).map(&:to_i) }
  idx = tags.rindex(tag)
  return nil if idx.nil? || idx.zero?

  tags[idx - 1]
end

def commits_between(from_sha, to_sha)
  # %cI = committer date (ISO 8601): sent as the commit timestamp, Sentry uses
  # it for its newest-first sort/cap and last_commit_id.
  output = `git log --format='%H%x1f%cI%x1f%B%x1e' #{from_sha}..#{to_sha}`
  raise "git log #{from_sha}..#{to_sha} failed (#{$?&.exitstatus})" unless $?&.success?

  parse_commit_blocks(output)
end

# Pure (testable): parse the git log stream into commit hashes.
# \x1e (record sep) and \x1f (field sep) as ESCAPES in source, never raw
# bytes: raw control chars are invisible in diffs and die in copy-paste.
def parse_commit_blocks(output)
  output.split("\x1e").map(&:strip).reject(&:empty?).map do |block|
    id, timestamp, message = block.split("\x1f", 3)
    { 'id' => id.to_s.strip, 'timestamp' => timestamp.to_s, 'message' => message.to_s }
  end.reverse
end

# --- Redmine (store tag only) ------------------------------------------------

def redmine_request(issue_id, body)
  uri = URI.parse("https://#{REDMINE_DOMAIN}/issues/#{issue_id}.json")
  request = Net::HTTP::Put.new(uri)
  request.content_type = 'application/json'
  request['X-Redmine-API-Key'] = REDMINE_API_KEY
  request.body = JSON.dump({ 'issue' => body })

  response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https', open_timeout: 10, read_timeout: 30) do |http|
    http.request(request)
  end
  raise "Redmine PUT issue #{issue_id} => HTTP #{response.code}" unless response.is_a?(Net::HTTPSuccess)
end

def handle_store_redmine(commits, version)
  # No partial delivery guard here: it needs the GitLab API, unreachable from
  # hosted runners (Net::OpenTimeout, proven 24/11). Degraded to the
  # historical behavior: status 3 + comment, no cross-repo check.
  issue_ids = commits.flat_map { |c| SentryRefs.extract(c['message'].to_s)[:redmine_ids] }.uniq
  return false if issue_ids.empty?

  failed = false
  issue_ids.each do |issue_id|
    # Fail-open per ticket: a transient Redmine error must not abort the
    # remaining tickets of the batch.
    redmine_request(issue_id, { 'notes' => "fix released in stable version #{version}", 'private_notes' => false })
    redmine_request(issue_id, { 'status_id' => 3 })
    puts "mobile-resolve: Redmine ##{issue_id}: comment + status 3 (#{version})"
  rescue StandardError => e
    puts "mobile-resolve: WARNING Redmine ##{issue_id} not processed (fail-open): #{e.message}"
    failed = true
    next
  end
  failed
end

# Sentry leg, contained: a Sentry outage becomes a WARN line instead of an
# abort, so the Redmine leg below still runs (pinnable via stubs in tests).
def sentry_leg_report(tag, commits, release_name:)
  process_sentry_for_release(tag, commits, release_name: release_name)
rescue StandardError => e
  ["[mobile-resolve] WARN sentry publish failed (fail-open): #{e.class}: #{e.message}"]
end

# --- Main --------------------------------------------------------------------

# Returns true on warning. A WARN result only surfaces as a GitHub warning
# annotation in the workflow log; no kChat alert is wired.
def run
  kind = parse_mobile_tag(TAG)
  if kind.nil?
    puts "mobile-resolve: SKIP tag #{TAG.inspect} (non-Android; iOS not wired in v1, see MR description)"
    return false
  end
  unless sentry_configured?
    puts 'mobile-resolve: SKIP: SENTRY_URL/SENTRY_AUTH_TOKEN not configured'
    return true
  end

  major, minor, patch = kind[1, 3]
  candidate = kind[0] == :rc ? kind[4] : store_candidate(last_prerelease_candidate(major, minor, patch))
  version_code = android_version_code(major, minor, patch, candidate)
  version_name = "#{major}.#{minor}.#{patch}"
  release_name = "#{SENTRY_RELEASE_BUNDLE_ID}@#{version_name}+#{version_code}"
  puts "mobile-resolve: tag=#{TAG} release=#{release_name}"

  from_tag = previous_android_tag(TAG)
  commits = []
  if from_tag
    from_sha = Open3.capture2('git', 'rev-list', '-1', from_tag).first.to_s.strip
    to_sha = Open3.capture2('git', 'rev-list', '-1', TAG).first.to_s.strip
    commits = commits_between(from_sha, to_sha) if !from_sha.empty? && !to_sha.empty?
  else
    puts 'mobile-resolve: SKIP range (first Android tag of the chain)'
  end
  puts "mobile-resolve: #{commits.length} commits in range #{from_tag}..#{TAG}" if from_tag

  # Contained: a Sentry outage (GET/POST/PUT failing) must not skip the
  # Redmine leg below (fail-open per leg; the WARN keeps the signal).
  report = sentry_leg_report(TAG, commits, release_name: release_name)
  report.each { |line| puts line }
  warned = report.any? { |line| line.include?('WARN') }

  if kind[0] == :store
    if REDMINE_API_KEY.to_s.empty?
      puts 'mobile-resolve: WARNING REDMINE_API_KEY missing, store Redmine bookkeeping skipped'
      warned = true
    else
      warned = true if handle_store_redmine(commits, version_name)
    end
  end
  warned
rescue StandardError => e
  puts "mobile-resolve: WARNING phase aborted (fail-open, the release continues): #{e.class}: #{e.message}"
  true
end

if $PROGRAM_NAME == __FILE__
  warned = run
  puts "SENTRY_RESOLVE_RESULT: #{warned ? 'WARN' : 'OK'}"
  exit 0
end
