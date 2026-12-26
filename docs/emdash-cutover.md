# thinceller.net を EmDash に切り替える手順

`thinceller.net` の向き先を Vercel（Next.js）から Cloudflare Workers（EmDash）へ変える手順。Phase 5 で [URL の一覧](emdash-cutover-urls.txt)とともに削除する。

## 仕組み

`emdash/cloudflare.config.ts` の `domains` に `thinceller.net` を足してデプロイすると、Cloudflare が既存の A レコードを Worker 向けのレコードに置き換え、証明書も発行する。

- **ターミナル以外（CI やエージェント）から実行した場合、確認なしで置き換わる。**
- `domains` から外してデプロイすると、逆にレコードが消えてサイトが表示されなくなる。切り替え後は、古い設定のブランチからデプロイしない。

切り替え前の DNS:

| 種別 | 名前           | 値           | プロキシ | TTL  |
| ---- | -------------- | ------------ | -------- | ---- |
| A    | thinceller.net | 216.198.79.1 | なし     | 自動 |

ほかのレコード（`blog`、`kohenana`、TXT など）は変更しない。

## 切り替え前

- [ ] `emdash/` の変更が `main` にマージされ、CI が通っている
- [ ] `emdash/scripts/import-posts.mts` を再実行し、`INCOMPLETE` が出ずに終わる
- [ ] [URL の一覧](emdash-cutover-urls.txt)がすべて `new.thinceller.net` で 200 を返す
- [ ] D1 の復元ポイントを記録する

URL の一覧は切り替え前の Vercel から取得したもの。切り替え後のサイトマップは EmDash が作るため、取り込み漏れの確認には使えない。

## 切り替え

1. ゾーン `thinceller.net` の Always Use HTTPS を有効にする。現在は無効で、http から https への転送は Vercel が行っている。影響するのはプロキシ中の `blog` と `new` だけで、どちらも https で使っている。
2. `cloudflare.config.ts` の `domains` を `['thinceller.net', 'new.thinceller.net']` にする。
3. `emdash/` で `pnpm deploy` を実行する。
4. 確認が済んだら、2 の変更をすぐにコミットして `main` にマージする。それまで別のデプロイをしない。

DNS の古い値が残っている間は、これまでどおり Vercel が応答する。Vercel のプロジェクトとドメイン設定は残しておく。

## 切り替え後の確認

- [ ] `https://thinceller.net/` の応答ヘッダーに `cf-ray` があり、`x-vercel-id` がない
- [ ] `http://thinceller.net/` が https に転送される
- [ ] URL の一覧がすべて 200 を返す
- [ ] `/`、`/about`、`/opengraph-image` の応答に `strict-transport-security` がある
- [ ] `https://thinceller.net/_emdash/admin` が Access のログインに転送され、ログインできる
- [ ] ログインしていない状態で、記事内の画像が表示される
- [ ] 記事を編集して公開すると、公開ページに反映される
- [ ] Web Analytics にアクセスが記録される
- [ ] EmDash の「設定 > 一般」のサイト URL が `https://thinceller.net` になっている

## 切り戻し

直前のデプロイだけに問題がある場合は、DNS を変えずに Worker を前のバージョンへ戻す。

Vercel へ戻す場合は、ビルドに依存しないようダッシュボードで行う。1 と 2 の間は名前解決ができないため、続けて行う。

1. Workers & Pages > `thinceller-net-emdash` > Settings > Domains & Routes で `thinceller.net` を外す。
2. DNS > Records で A レコード `thinceller.net` → `216.198.79.1`（プロキシなし）を作る。
3. `https://thinceller.net/` の応答ヘッダーに `x-vercel-id` があることを確認する。
4. `domains` から `thinceller.net` を外してコミットする。

戻す前に、Vercel の証明書が有効なことを次のコマンドで確かめる。切り替え後は Vercel が証明書を更新できず、期限が切れると戻せなくなる。

```bash
curl -svo /dev/null --resolve thinceller.net:443:216.198.79.1 https://thinceller.net/ 2>&1 | grep 'expire date'
```

切り戻しても、切り替え後に EmDash で書いた記事は Vercel 側には表示されない。
