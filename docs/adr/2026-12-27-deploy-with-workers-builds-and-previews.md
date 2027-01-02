# Deploy with Workers Builds and Worker Previews

## Status

accepted

## Context

[EmDash と Cloudflare Workers への移行](2026-12-27-migrate-to-emdash-and-cloudflare.md)の後、本番へのデプロイは手元で `pnpm run deploy` を実行する手作業だった。

- マージしてもデプロイを忘れると、main と本番がずれる
- Vercel にあった PR ごとのプレビューがなくなり、見た目の変更や依存の更新をマージ前に確かめられない

プレビューには、本番のデータを守る制約がある。EmDash は最初のリクエストで D1 のマイグレーションを実行する。EmDash を更新する PR のプレビューが本番の D1 につながっていると、マージ前に本番のスキーマが変わる。

## Decision

**Workers Builds** で main を本番へデプロイし、ほかのブランチには **Worker Previews** でプレビューを作る。

- プレビューは専用の D1、R2、KV を使う。`cloudflare.config.ts` の `isPreview` で切り替え、全ブランチで共有する
- 本番の Durable Object を指す `EMDASH_ROOMS` と、プレビューで使えないトリガー（ルートと cron）は、プレビューの設定から外す
- プレビューの記事は `pnpm preview:sync` で本番からコピーする。対象は公開済みの記事と、すべてのタグ・画像で、下書きは含めない。プレビューの管理画面にログインできるよう、ユーザーの ID・メールアドレス・名前・権限もコピーし、EmDash を設定済みにする
- プレビューは Cloudflare Access で保護し、本番の管理画面と同じ Google ログインを求める。本番の公開ページには影響しない

### Considered Options

**1. Workers Builds + Worker Previews（採用）**

- Cloudflare の API トークンを GitHub に置かずに済む
- プレビューの URL を PR に自動でコメントする
- ビルドの設定がダッシュボードにあり、リポジトリだけでは再現できない

**2. GitHub Actions から `cf` でデプロイする**

- 設定がすべてリポジトリに残り、CI の成功をデプロイの条件にできる
- API トークンの管理と、プレビューの URL をコメントする処理が必要になる

**3. 手動デプロイを続ける**

- 設定は不要だが、デプロイ忘れとプレビューがない問題が残る

## Consequences

**より容易になったこと:**

- マージだけで本番に反映される
- PR ごとに、本番に近い環境で表示を確かめられる

**より困難になったこと:**

- main の CI が失敗しても、ビルドが通ればデプロイされる。PR の段階で CI を確かめる必要がある
- プレビュー用の D1 は全ブランチで共有する。EmDash を更新する PR がスキーマを変えると、ほかのプレビューにも影響する
- プレビューの記事は自動では更新されず、必要なときに `pnpm preview:sync` を実行する
