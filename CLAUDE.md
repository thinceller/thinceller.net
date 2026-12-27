# CLAUDE.md

EmDash（Astro ベースの CMS）で動く個人ブログ。Cloudflare Workers・D1・R2 にデプロイする。ページ構成・スキーマ・キャッシュ・スタイルの規約は AGENTS.md にある。

@AGENTS.md

## 開発環境

- Nix Flakes + direnv で Node.js / pnpm を管理（`flake.nix`）
- パッケージマネージャー: pnpm

## コマンド

```bash
pnpm dev          # 開発サーバー（http://localhost:4321）
pnpm build        # プロダクションビルド
pnpm lint         # Biome lint
pnpm format       # Biome format
pnpm typecheck    # 型チェック
pnpm test:e2e     # Playwright E2E テスト（開発サーバーに対して実行）
pnpm run deploy   # 本番（thinceller.net）へデプロイ
```

コード変更後は必ず実行: `pnpm lint && pnpm format && pnpm typecheck && pnpm build`

デプロイは手動で、CI からは行わない。`pnpm deploy` は pnpm の組み込みコマンドなので、必ず `pnpm run deploy` を使う。ステージング環境はなく、`new.thinceller.net` も本番と同じ Worker を指す。

## コードスタイル

Biome使用（ESLint/Prettier不使用）:

- JS引用符: シングルクォート / JSX引用符: ダブルクォート
- 行幅80文字、インデント2スペース、末尾カンマ・セミコロン常時

## ブログ記事

記事はリポジトリにはなく、EmDash の管理画面（`/_emdash/admin`）で書いて D1 に保存する。

## Git規約

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`
- スコープ付き: `feat(blog):`, `fix(deps):`
