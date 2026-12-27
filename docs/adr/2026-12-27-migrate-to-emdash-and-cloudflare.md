# Migrate to EmDash and Cloudflare Workers

## Status

accepted

## Context

記事は Notion で書き、GitHub Actions で毎日 MDX に変換し、Next.js + Vercel で配信していた。この構成には次の課題があった。

- Notion は iPad での書き心地が合わず、書くために開く気になりにくい
- 公開までに「Notion → 同期 PR → マージ → デプロイ」の手順がかかる
- Next.js を学ぶという当初の目的は、ほかの場で足りている
- DNS は Cloudflare、配信は Vercel と、インフラが分かれている

MDX を前提とした次の決定は、この移行で不要になる。

- [フロントマターの日付フィールドの統一](2026-01-09-unify-frontmatter-date-field.md): フロントマターがなくなり、公開日は EmDash が管理する
- [Mermaid のクライアントサイド描画](2026-02-15-mermaid-client-side-rendering.md): 使っている記事がなく、移植しない

## Decision

Astro ベースの CMS である **EmDash** に移行し、**Cloudflare Workers + D1 + R2** で配信する。

- 記事は EmDash の管理画面で書き、D1 に保存する。Markdown のバックアップはリポジトリに置かない
- 管理画面のログインは Cloudflare Access に任せる
- Worker は D1 と同じ大阪（`aws:ap-northeast-3`）で動かす。1 ページの表示で D1 と何度も通信するため
- 公開ページは Workers Cache に保存し、記事の更新時にタグで消す
- URL、見た目、見出しのアンカー、構造化データは以前のサイトから変えない
- ファイル名付きのコードは専用ブロックで表す。標準のコードブロックは、管理画面で保存するとファイル名が消えるため
- Callout、Mermaid、ツイートの埋め込みは、既存の記事で使っていないため移植しない（[#1492](https://github.com/thinceller/thinceller.net/issues/1492)）

移行時は `thinceller.net` を Custom Domain ではなく、Workers Route とプロキシ中の A レコードで Worker につないだ（下の追記で変更済み）。既存の A レコードがあると Custom Domain を登録できず（エラー 100117）、レコードを消すとサイトが止まる時間ができるため。

**2026-12-27 追記:** `thinceller.net` も Custom Domain に変更した。Vercel がなくなり、A レコードはダミーになっていたため。`cf deploy` では既存の A レコードを置き換えられず、同じエラー 100117 で失敗したので、API で A レコードを消した直後に Custom Domain を登録し、表示を確認してから Route を消した。移行の確認に使った `new.thinceller.net` は廃止した。

### Considered Options

**1. EmDash + Cloudflare（採用）**

- iPad Safari で日本語の書き心地を試し、問題がないことを確かめてから移行を決めた

**2. Next.js を残し、CMS だけを替える**

- 変更は小さいが、同期の仕組みと分かれたインフラが残る

**3. 現状を維持する**

- 書き心地の不満が解消しない

## Consequences

**より容易になったこと:**

- 管理画面で公開すると、PR やデプロイなしでサイトに反映される
- DNS、配信、データ、アクセス制御を Cloudflare にまとめられた

**より困難になったこと:**

- 記事の変更履歴が git に残らない。データの復元は D1 の Time Travel に頼る
- 記事を CI の textlint で検査できない
- EmDash への依存が大きく、更新時に管理画面とデータへの影響を確かめる必要がある
- Worker か D1 が止まると、キャッシュにないページは表示できない
