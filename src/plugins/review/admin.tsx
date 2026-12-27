import type {
  ContentEditorPanelContext,
  ContentEditorPanelExtension,
} from '@emdash-cms/admin';
import { type MouseEvent, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Finding, LintRequest, LintResponse } from './lint.worker';
import { findInEditor } from './locate';
import { type Block, blockText } from './portable-text';

interface Result {
  blocks: Block[];
  findings: Finding[];
}

const CONTEXT_LENGTH = 12;

let worker: Worker | undefined;
let lastId = 0;

/** The worker is kept because loading the dictionary is the slow part. */
function lint(blocks: Block[]): Promise<Finding[]> {
  worker ??= new Worker(new URL('./lint.worker.ts', import.meta.url), {
    type: 'module',
  });
  const current = worker;
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    // The panel can be remounted during a run, so replies to other runs can arrive here.
    const handleMessage = ({ data }: MessageEvent<LintResponse>) => {
      if (data.id !== id) return;
      stopListening();
      if ('error' in data) fail(data.error);
      else resolve(data.findings);
    };
    const handleError = (event: ErrorEvent) => {
      stopListening();
      fail(event.message);
    };
    // A failed dictionary load is remembered by the worker, so a retry needs a new one.
    const fail = (message: string) => {
      current.terminate();
      if (worker === current) worker = undefined;
      reject(new Error(message));
    };
    const stopListening = () => {
      current.removeEventListener('message', handleMessage);
      current.removeEventListener('error', handleError);
    };
    current.addEventListener('message', handleMessage);
    current.addEventListener('error', handleError);
    current.postMessage({ id, blocks } satisfies LintRequest);
  });
}

function ReviewPanel({ editorDraft }: ContentEditorPanelContext) {
  const [result, setResult] = useState<Result>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const readBlocks = () => (editorDraft?.get().fields.content ?? []) as Block[];

  const handleLint = async () => {
    setRunning(true);
    setError('');
    try {
      const blocks = readBlocks();
      setResult({ blocks, findings: await lint(blocks) });
    } catch (cause) {
      console.error(cause);
      setResult(undefined);
      setError('校正できませんでした。もう一度お試しください。');
    } finally {
      setRunning(false);
    }
  };

  const handleSelect = (
    event: MouseEvent<HTMLButtonElement>,
    { blocks }: Result,
    { blockKey, start, end }: Finding,
  ) => {
    const editor = document.querySelector<HTMLElement>('.ProseMirror');
    const current = readBlocks();
    const range =
      editor &&
      textOf(current, blockKey) === textOf(blocks, blockKey) &&
      findInEditor(editor, current, blockKey, start, end);
    if (!range) {
      setError('該当箇所が変わっています。もう一度校正してください。');
      return;
    }
    setError('');
    // On narrow screens the settings are a drawer that covers the editor, and Escape closes it.
    // Closing returns focus to the drawer's toggle, so it has to finish before the selection is made.
    const { currentTarget } = event;
    if (currentTarget.closest('[data-mobile="true"]')) {
      flushSync(() => {
        currentTarget.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
      });
    }
    editor.focus({ preventScroll: true });
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    range.startContainer.parentElement?.scrollIntoView({ block: 'center' });
  };

  return (
    <div className="space-y-3 text-sm">
      <button
        type="button"
        className="w-full rounded-lg border px-3 py-2 font-medium disabled:opacity-50"
        disabled={running || !editorDraft}
        onClick={handleLint}
      >
        {running ? '校正しています…' : '校正する'}
      </button>
      <p role="status" className="text-kumo-subtle">
        {error ||
          (result &&
            (result.findings.length > 0
              ? `${result.findings.length}件の指摘があります`
              : '指摘はありません'))}
      </p>
      {result && (
        <ul className="space-y-2">
          {result.findings.map((finding, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: findings are replaced as a whole and can be identical
            <li key={index}>
              <button
                type="button"
                className="w-full rounded-lg border px-3 py-2 text-start"
                onClick={(event) => handleSelect(event, result, finding)}
              >
                <Excerpt blocks={result.blocks} finding={finding} />
                <span className="block whitespace-pre-line text-kumo-subtle">
                  {finding.message}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function textOf(blocks: Block[], key: string): string | undefined {
  const block = blocks.find(({ _key }) => _key === key);
  return block && blockText(block);
}

function Excerpt({ blocks, finding }: { blocks: Block[]; finding: Finding }) {
  const text = textOf(blocks, finding.blockKey) ?? '';
  const { start, end } = finding;
  return (
    <span className="block">
      {start > CONTEXT_LENGTH && '…'}
      {text.slice(Math.max(0, start - CONTEXT_LENGTH), start)}
      <strong className="underline">{text.slice(start, end)}</strong>
      {text.slice(end, end + CONTEXT_LENGTH)}
      {text.length > end + CONTEXT_LENGTH && '…'}
    </span>
  );
}

export const contentEditorPanels = [
  {
    id: 'review',
    title: '校正',
    component: ReviewPanel,
    collections: ['posts'],
  },
] satisfies readonly ContentEditorPanelExtension[];
