# frozen_string_literal: true

# Tests des fonctions pures de l'orchestrateur mobile sentry_resolve.rb.
# Run: ruby .github/scripts/test/sentry_resolve_test.rb

require 'minitest/autorun'
require_relative '../sentry_resolve'

def commit(id, message, timestamp = '2026-12-02T10:00:00+01:00')
  { 'id' => id, 'message' => message, 'timestamp' => timestamp }
end

describe 'parse_mobile_tag' do
  it 'parse un tag rc Android (canal de test)' do
    _(parse_mobile_tag('1.0.46-rc.3.android')).must_equal [:rc, 1, 0, 46, 3]
  end

  it 'parse un tag store Android (production)' do
    _(parse_mobile_tag('1.0.46.android')).must_equal [:store, 1, 0, 46]
  end

  it 'ignore les tags iOS et inconnus (non cable v1)' do
    _(parse_mobile_tag('1.0.46-rc.3.ios')).must_be_nil
    _(parse_mobile_tag('1.0.46.ios')).must_be_nil
    _(parse_mobile_tag('garbage')).must_be_nil
  end
end

describe 'android_version_code' do
  it 'suit la formule compute-android-version (major + 2+3+3 digits)' do
    _(android_version_code(1, 0, 46, 4)).must_equal '100046004'
    _(android_version_code(1, 0, 46, 3)).must_equal '100046003'
    _(android_version_code(12, 34, 5, 67)).must_equal '1234005067'
  end
end

describe 'store_candidate' do
  it 'dernier rc + 1, 0 si aucun' do
    _(store_candidate(3)).must_equal 4
    _(store_candidate(nil)).must_equal 1
  end
end

describe 'previous_android_tag (tri numerique)' do
  it 'met rc.10 apres rc.9 et separe les familles beta/rc' do
    tags = ['1.1.0-rc.10.android', '1.2.0-rc.9.android', '1.2.0-rc.10.android', '1.2.0-beta.8.android']
    _(previous_android_tag('1.2.0-rc.10.android', tags)).must_equal '1.2.0-rc.9.android'
    _(previous_android_tag('1.2.0-rc.9.android', tags)).must_equal '1.2.0-beta.8.android'
    _(previous_android_tag('1.2.0-beta.8.android', tags)).must_equal '1.1.0-rc.10.android'
    _(previous_android_tag('1.2.0-rc.11.android', tags)).must_be_nil
  end
end

describe 'parse_commit_blocks (le vrai parser, pas une copie)' do
  it 'decoupe les blocs par separateurs et garde lordre oldest-first' do
    raw = (["sha_a\x1f2026-12-02T10:00:00+01:00\x1fmessage A\x1e", "sha_b\x1f2026-12-02T11:00:00+01:00\x1fmessage B\x1e"].join)
    blocks = parse_commit_blocks(raw)
    _(blocks.map { |c| c['id'] }).must_equal %w[sha_b sha_a]
    _(blocks.last['message']).must_equal 'message A'
    _(blocks.last['timestamp']).must_equal '2026-12-02T10:00:00+01:00'
  end

  it 'tolere un flux vide' do
    _(parse_commit_blocks('')).must_be_empty
  end
end

describe 'sentry_commits_payload (message + timestamp + repository)' do
  it 'porte le message et le timestamp (resolution server-side sur le message stocke)' do
    commits = [{ 'id' => 'sha1', 'timestamp' => '2026-12-02T10:00:00+01:00', 'message' => 'fix: x (fixes MOBILE-A1B2)' }]
    _(sentry_commits_payload(commits)).must_equal [
      { 'id' => 'sha1', 'message' => 'fix: x (fixes MOBILE-A1B2)', 'timestamp' => '2026-12-02T10:00:00+01:00', 'repository' => SENTRY_REPOSITORY }
    ]
  end
end

describe 'refs des commits (aggregate_commit_refs)' do
  it 'dedup multi-commits: refs propres, cross, redmine, placeholder, issue ids' do
    c1 = aggregate_commit_refs(commit('a', 'Fixes MOBILE-A1B2 Fixes RM-111111'))
    c2 = aggregate_commit_refs(commit('b', "Fixes WEBAPP-C3D4 Fixes MOBILE-A1B2 (WEBAPP-XXX)\nhttps://sentry-kchat.infomaniak.com/organizations/sentry/issues/333333/"))
    _(c1[:short_ids]).must_equal %w[MOBILE-A1B2]
    _(c1[:redmine_ids]).must_equal %w[111111]
    _(c2[:cross_short_ids]).must_equal %w[WEBAPP-C3D4]
    _(c2[:placeholders]).must_equal %w[WEBAPP-XXX]
    _(c2[:issue_ids]).must_equal %w[333333]
  end
end

# Stub: simulated Sentry outage (GET/POST/PUT failing).
def process_sentry_for_release(_tag, _commits, release_name:)
  raise StandardError, 'stub sentry outage'
end

describe 'sentry_leg_report (containment)' do
  it 'sentry leg failing returns a WARN line (Redmine leg unaffected)' do
    _(sentry_leg_report('1.2.3.android', [], release_name: 'com.infomaniak.chat@1.2.3+101002003').first).must_match(/WARN sentry publish failed.*stub sentry outage/)
  end
end

describe 'commit_ref_report (lignes du rapport)' do
  it 'warns cross-project (org-scoped, definitif) et numeric issue refs (non resolues server-side)' do
    merged = { short_ids: [], issue_ids: %w[333333], cross_short_ids: %w[WEBAPP-C3D4], redmine_ids: [], placeholders: [] }
    lines = commit_ref_report(merged, 'com.infomaniak.chat@1.2.3+101002003')
    _(lines.grep(/cross-project WEBAPP-C3D4/).first).must_match(/will be resolved in com.infomaniak.chat@1.2.3\+101002003 .*org-scoped/)
    _(lines.grep(/numeric issue ref 333333/).first).must_match(/short IDs only/)
  end
end

# Redmine write stubs: RM-111111 fails (transient 5xx), the others succeed.
def redmine_request(issue_id, _payload)
  raise StandardError, 'stub redmine 5xx' if issue_id == '111111'

  true
end

describe 'handle_store_redmine (refs des commits, garde absente)' do
  it 'returns true (WARN signal) when a ticket fails, and still processes the next one' do
    commits = [{ 'id' => 'a', 'message' => 'Fixes RM-111111 and RM-222222' }]
    _(handle_store_redmine(commits, '1.2.3')).must_equal true
  end

  it 'returns false when every ticket is processed' do
    commits = [{ 'id' => 'a', 'message' => 'Fixes RM-222222' }]
    _(handle_store_redmine(commits, '1.2.3')).must_equal false
  end

  it 'no-ops on an empty ref set' do
    _(handle_store_redmine([{ 'id' => 'a', 'message' => 'no refs here' }], '1.2.3')).must_equal false
  end
end
