import { expect, test } from '@playwright/test';

const block = (key: string, text: string, extra = {}) => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: `${key}-0`, text, marks: [] }],
  ...extra,
});

const CONTENT = [
  block('a', '校正のテスト', { style: 'h2' }),
  block('b', '同じ文で食べれるようになりました。'),
  { _type: 'codeFile', _key: 'c', language: 'plaintext', code: '見れる' },
  block('d', '', {
    listItem: 'bullet',
    level: 1,
    children: [
      { _type: 'span', _key: 'd-0', text: '高速', marks: ['strong'] },
      { _type: 'span', _key: 'd-1', text: ': すぐ終わる', marks: [] },
    ],
  }),
  block('e', '同じ文で食べれるようになりました。'),
  block('g', '次のコマンドを実行します:'),
  { _type: 'code', _key: 'h', language: 'bash', code: 'ls' },
  block('f', '最後の段落です。'),
];

const selection = () => {
  const range = getSelection()?.getRangeAt(0);
  const paragraph = range?.startContainer.parentElement?.closest('p');
  const same = [...document.querySelectorAll('.ProseMirror p')].filter(
    (p) => p.textContent === paragraph?.textContent,
  );
  return {
    text: String(getSelection()),
    ordinal: paragraph ? same.indexOf(paragraph) : -1,
    focused: document.activeElement?.classList.contains('ProseMirror'),
  };
};

for (const { name, viewport } of [
  { name: '横向き', viewport: { width: 1180, height: 820 } },
  { name: '縦向き', viewport: { width: 820, height: 1180 } },
]) {
  test(`校正パネルが未保存の本文を検査し、指摘の位置へ移動する（iPad ${name}）`, async ({
    page,
    baseURL,
  }) => {
    test.slow();
    await page.setViewportSize(viewport);
    await page.goto('/_emdash/api/setup/dev-bypass?content=0');
    const response = await page.request.post('/_emdash/api/content/posts', {
      headers: { origin: baseURL ?? '', 'X-EmDash-Request': '1' },
      data: {
        slug: `e2e-review-${crypto.randomUUID()}`,
        data: { title: 'E2E校正テスト', content: CONTENT },
      },
    });
    const { item } = (await response.json()).data;
    await page.addLocatorHandler(
      page.getByRole('button', { name: 'Get Started' }),
      (button) => button.click(),
    );
    await page.goto(`/_emdash/admin/content/posts/${item.id}`);

    const openSettings = async () => {
      if (viewport.width < 1024) {
        await page.getByRole('button', { name: 'Show settings' }).click();
      }
    };
    const editor = page.locator('.ProseMirror');
    const findings = page
      .locator('[data-settings-section="plugin:review:review"]')
      .getByRole('listitem');

    await editor.getByText('最後の段落です。').click();
    await page.keyboard.press('End');
    await page.keyboard.type('Javascriptを書きます。');
    await openSettings();
    await page.getByRole('button', { name: '校正する' }).click();
    await expect(findings.filter({ hasText: 'JavaScript' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(findings.filter({ hasText: '高速' })).not.toHaveCount(0);
    await expect(
      findings.filter({ hasText: '次のコマンドを実行します' }),
    ).not.toHaveCount(0);
    await expect(findings.filter({ hasText: 'ら抜き言葉' })).toHaveCount(2);

    await findings
      .filter({ hasText: 'JavaScript' })
      .getByRole('button')
      .click();
    expect((await page.evaluate(selection)).text).toBe('Javascript');

    await openSettings();
    const tapSecond = () =>
      findings
        .filter({ hasText: 'ら抜き言葉' })
        .nth(1)
        .getByRole('button')
        .click();
    await tapSecond();
    const second = await page.evaluate(selection);
    expect(second.ordinal).toBe(1);
    expect(second.focused).toBe(true);

    await editor.getByText('同じ文で').first().click();
    await page.keyboard.type('追記');
    await openSettings();
    await tapSecond();
    expect(await page.evaluate(selection)).toEqual({
      text: 'れ',
      ordinal: 0,
      focused: true,
    });

    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('追記');
    await openSettings();
    await tapSecond();
    await expect(
      page.getByText('該当箇所が変わっています。もう一度校正してください。'),
    ).toBeVisible();
  });
}
