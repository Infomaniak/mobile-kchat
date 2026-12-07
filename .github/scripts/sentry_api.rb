# frozen_string_literal: true

require 'json'
require 'net/http'

require_relative 'sentry_refs'

# Sentry publish at release time (fail-open, create-or-verify release).
# Commit-based resolution: "fixes <REF>" refs live in the commit messages
# themselves (convention: see sentry_refs.rb), so the hook only publishes the
# commit list of the range; Sentry parses the refs server-side. No issue GET
# or PUT anywhere (the org token used in CI cannot read or write issues).
SENTRY_URL = (ENV['SENTRY_URL'] || "https://#{SentryRefs::SENTRY_HOST}").to_s.sub(%r{/+\z}, '')
SENTRY_ORG = ENV['SENTRY_ORG'] || 'sentry'
SENTRY_PROJECT = ENV['SENTRY_PROJECT'] || 'mobile'
SENTRY_RELEASE_PREFIX = ENV['SENTRY_RELEASE_PREFIX'] || 'kChat'
SENTRY_REPOSITORY = ENV['SENTRY_REPOSITORY'] || "kChat / #{SENTRY_PROJECT}"
SENTRY_AUTH_TOKEN = ENV['SENTRY_AUTH_TOKEN']

# Raw GET/POST/PUT against the Sentry API. Returns [code, parsed body or nil].
# Raises on network errors; the caller rescues.
def sentry_api(method, path, body = nil)
  uri = URI.parse("#{SENTRY_URL}/api/0#{path}")
  request_class = { get: Net::HTTP::Get, post: Net::HTTP::Post, put: Net::HTTP::Put }.fetch(method)
  request = request_class.new(uri.request_uri)
  request['Authorization'] = "Bearer #{SENTRY_AUTH_TOKEN}"
  request['Content-Type'] = 'application/json'
  request.body = JSON.dump(body) if body

  response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https', open_timeout: 10, read_timeout: 30) do |http|
    http.request(request)
  end
  parsed = begin
    JSON.parse(response.body)
  rescue StandardError
    nil
  end
  [response.code.to_i, parsed]
end

def sentry_configured?
  host = begin
    URI.parse(SENTRY_URL).host
  rescue StandardError
    nil
  end
  !host.to_s.empty? && !SENTRY_AUTH_TOKEN.to_s.empty?
end

# Pure (testable): refs of one commit. {"id" => sha, "message" => text}.
# Own prefix = the repo's Sentry project (desktop).
def aggregate_commit_refs(commit, own_prefix: SENTRY_PROJECT.upcase)
  refs = SentryRefs.extract(commit['message'].to_s, own_prefix: own_prefix)
  {
    issue_ids: refs[:sentry_issue_ids],
    short_ids: refs[:own_short_ids],
    cross_short_ids: refs[:cross_short_ids],
    redmine_ids: refs[:redmine_ids],
    placeholders: refs[:placeholders],
  }
end

# Pure (testable): payload for the release PUT. Message and timestamp are
# REQUIRED: resolution runs at commit-creation time from the STORED message
# (resolved_in_commit post-save hook) and Sentry sorts/truncates by timestamp;
# a commit published message-less resolves nothing (payload validated 200 on
# 2026-12-02, message + dateCreated confirmed stored). All range commits.
# commits: [{"id", "timestamp", "message"}] (git log order, oldest first).
def sentry_commits_payload(commits)
  (commits || []).map do |c|
    { 'id' => c['id'], 'message' => c['message'], 'timestamp' => c['timestamp'], 'repository' => SENTRY_REPOSITORY }
  end
end

# create-or-verify: release:sentry finalizes in parallel, order not guaranteed.
def sentry_ensure_release(release_name)
  code, _body = sentry_api(:get, "/organizations/#{SENTRY_ORG}/releases/#{URI.encode_www_form_component(release_name)}/")
  return true if code == 200

  if code == 404
    ccode, cbody = sentry_api(
      :post,
      "/organizations/#{SENTRY_ORG}/releases/",
      { 'version' => release_name, 'projects' => [SENTRY_PROJECT] }
    )
    if ccode == 201
      return true
    end
    # create-or-verify race: already created meanwhile = success.
    if [400, 409].include?(ccode)
      vcode, _vbody = sentry_api(:get, "/organizations/#{SENTRY_ORG}/releases/#{URI.encode_www_form_component(release_name)}/")
      return true if vcode == 200
    end
    raise "POST release #{release_name} => HTTP #{ccode} #{(cbody || {}).to_s[0, 200]}"
  end
  raise "GET release #{release_name} => HTTP #{code}"
end

# Publishes the range commits on the release. Raises on API error; the caller
# rescues (fail-open, the release continues). Idempotent.
def sentry_publish_commits(release_name, commits)
  sentry_ensure_release(release_name)
  code, body = sentry_api(
    :put,
    "/organizations/#{SENTRY_ORG}/releases/#{URI.encode_www_form_component(release_name)}/",
    { 'commits' => sentry_commits_payload(commits) }
  )
  raise "PUT commits #{release_name} => HTTP #{code} #{(body || {}).to_s[0, 200]}" unless code == 200

  commits.length
end

# Pure (testable): report lines for the merged refs of the range.
def commit_ref_report(merged, release)
  report = []
  merged[:cross_short_ids].each do |c|
    report << "[sentry-hook] WARN cross-project #{c}: will be resolved in #{release} (the server-side shortid lookup is org-scoped)"
  end
  merged[:issue_ids].each do |i|
    report << "[sentry-hook] WARN numeric issue ref #{i} (Fixes <URL>): the server-side parser matches short IDs only; use fixes <SHORTID> in the MR title"
  end
  merged[:placeholders].each do |p|
    report << "[sentry-hook] WARN placeholder #{p} left in a commit message"
  end
  report
end

# Entry point: publishes the range commits (refs are parsed server-side from
# the stored messages, so the payload carries them).
# Accepted tradeoffs (dev-bot review 2026-12-02, verified against Sentry
# source): ignored/archived issues are force-resolved (no triage protection
# without the issue-read scope this hook dropped),
# GroupResolution.update_or_create re-points an existing resolution to the
# newer release, and find_referenced_groups is org-scoped (cross-project refs
# ARE resolved in this project's release).
def process_sentry_for_release(tag, commits, release_name: nil)
  report = []
  unless sentry_configured?
    report << '[sentry-hook] SKIP: SENTRY_URL/SENTRY_AUTH_TOKEN not configured'
    return report
  end

  release = release_name || "#{SENTRY_RELEASE_PREFIX}@#{tag}"
  refs = (commits || []).flat_map { |c| aggregate_commit_refs(c) }
  merged = { short_ids: [], issue_ids: [], cross_short_ids: [], redmine_ids: [], placeholders: [] }
  refs.each do |r|
    %i[short_ids issue_ids cross_short_ids redmine_ids placeholders].each do |key|
      r[key].each { |v| merged[key] << v unless merged[key].include?(v) }
    end
  end

  report.concat(commit_ref_report(merged, release))
  merged[:redmine_ids].each do |r|
    report << "[sentry-hook] #{r}: bookkept by the Redmine leg of this hook"
  end

  n = sentry_publish_commits(release, commits || [])
  report << "[sentry-hook] #{release}: #{n} commit(s) published (refs parsed server-side from the stored messages)"
  report
end
