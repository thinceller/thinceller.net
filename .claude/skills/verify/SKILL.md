---
name: verify
description: プロジェクトの品質チェック（lint、format、typecheck、build）をまとめて実行する。コード変更後や完了確認時に使用。
---

# Verify

コード変更後の品質チェックを一括実行します。

## 手順

以下のコマンドを順番に実行してください：

```bash
pnpm lint
pnpm format
pnpm typecheck
pnpm build
```

## 注意事項

- すべてのチェックが通るまで問題を修正してください。
