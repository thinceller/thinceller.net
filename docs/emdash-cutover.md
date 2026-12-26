# thinceller.net を EmDash に切り替える手順

`thinceller.net` の向き先を Vercel（Next.js）から Cloudflare Workers（EmDash）へ変える手順。Phase 5 で [URL の一覧](emdash-cutover-urls.txt)とともに削除する。

## 仕組み

A レコード `thinceller.net` を残したままプロキシをオンにし、`emdash/cloudflare.config.ts` の `triggers.fetch`（Workers Route `thinceller.net/*`）で Worker に渡す。

- `domains` に `thinceller.net` を足す方法は使えない。既存の A レコードがあるため、エラー 100117 でデプロイに失敗する。
- A レコードの値は Vercel の IP アドレスのまま。ルートが外れると、アクセスは Vercel に流れる。**切り替え後は、`triggers.fetch` のない古い設定からデプロイしない。**
- Phase 5 で Vercel を撤去する前に、A レコードを消して `domains` へ移すか、値をダミーの `192.0.2.1` に変える。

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
2. `cloudflare.config.ts` の `triggers` に `triggers.fetch({ pattern: 'thinceller.net/*', zone: 'thinceller.net' })` を足し、`emdash/` で `pnpm run deploy` を実行する。ルートはプロキシがオフのままでも登録でき（2026-12-27 に確認）、その間、本番は変わらない。
3. Cloudflare に直接つなぎ、切り替え後の表示を確かめる。

   ```bash
   curl -sI --resolve "thinceller.net:443:$(dig +short new.thinceller.net A | head -1)" https://thinceller.net/
   ```

   200 で `cf-ray` があり、`x-vercel-id` がなければよい。

4. DNS > Records で A レコード `thinceller.net` のプロキシをオンにする。
5. 2 の変更をすぐにコミットして `main` にマージする。それまで別のデプロイをしない。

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
- [ ] EmDash のステージング設定（`site:staging`）がオフになっている。初期値はオンで、`EmDashHead` を使うと `noindex` が付く。現在のテンプレートは使っていないため影響はない

## 切り戻し

直前のデプロイだけに問題がある場合は、DNS を変えずに Worker を前のバージョンへ戻す。

Vercel へ戻す場合は、ダッシュボードの DNS > Records で A レコード `thinceller.net` のプロキシをオフにする。ルートと Worker はそのままでよい。DNS の反映に数分かかる。`https://thinceller.net/` の応答ヘッダーに `x-vercel-id` があれば完了。

戻す前に、Vercel の証明書が有効なことを次のコマンドで確かめる。切り替え後は Vercel が証明書を更新できず、期限が切れると戻せなくなる。

```bash
curl -svo /dev/null --resolve thinceller.net:443:216.198.79.1 https://thinceller.net/ 2>&1 | grep 'expire date'
```

切り戻しても、切り替え後に EmDash で書いた記事は Vercel 側には表示されない。
