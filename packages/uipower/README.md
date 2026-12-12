# uipower

エディタを組むための React の UI 部品とデザイントークン。依存は `react` / `react-dom` だけ。

OREngine のエディタから切り出したライブラリで、今は private リポジトリにあり npm には公開していない。

## 使い方

```tsx
import 'uipower/styles/style.scss';
import { useState } from 'react';
import { Block, Button, InputNumber, InputWindow, InputWindowProvider, Panel, Popover, PopoverProvider } from 'uipower';

export const App = () => {

	const [ value, setValue ] = useState( 0 );

	return (
		<PopoverProvider>
			<InputWindowProvider>
				<Panel>
					<Block label="Transform">
						<InputNumber value={value} onChange={setValue} step={0.1} />
						<Button onClick={() => setValue( 0 )}>Reset</Button>
					</Block>
				</Panel>
				<InputWindow />
				<Popover />
			</InputWindowProvider>
		</PopoverProvider>
	);

};
```

- `package.json` の `exports` はビルド済みの `dist` ではなく `src` のソースを指している。利用側は TypeScript と `*.module.scss`（sass）をビルドできる環境（Vite など）で読む
- `uipower/styles/style.scss` はアプリの入口で1回だけ読む。トークン（CSS 変数 `--or-*`）と、ページ全体へのスタイル（後述）が入っている
- `InputNumber` / `InputText` / `Vector` は `InputWindowProvider` の中、`Popover` を開く部品は `PopoverProvider` の中に置く（無いと例外になる）。`<InputWindow />` / `<Popover />` は各 Provider の中に1つずつ置く。SP の入力窓とメニュー類はそこに描かれる

## 部品

| 分類 | 部品 |
|---|---|
| 入力 | `InputNumber` / `InputText` / `InputSearch`（打つたびに一覧を絞る検索欄） / `InputSelect` / `InputSlider` / `InputCheckBox` / `InputColor` / `Vector` / `SegmentedControl` / `RadioList`（説明の付いた選択肢から 1 つ選ぶ） / `Button` / `Chip` / `Pagination` / `Scrubber` / `DropZone` |
| レイアウト | `Panel` / `PanelContainer` / `PanelLayout` / `LayoutSplit` / `Block` / `Label` / `GroupLabel`（開閉しない小見出し） / `ScreenHeader` / `Toolbar` / `ToolGroup` / `ToolButton` / `ToolSeparator` |
| リスト | `ListItem` / `Menu` / `Tree` / `Table` / `Thumbnail` / `ThumbnailGrid` / `Badge` |
| 状態の表示 | `ProgressBar`（進み具合の棒） / `Skeleton`（読み込み中の枠） / `EmptyState`（空・読み込めなかったときの表示） |
| 表示面 | `Viewport`（拡大縮小・移動できる canvas と、重ねる枠 `OverlayBox`・折れ線と多角形 `OverlayPath`・掴んで動かせる点 `OverlayPoint`） / `ClipTimeline`（区間の帯を並べるタイムライン。トラックの名前の列と、動かせない帯・長さを変えられない帯の指定を持つ） |
| 重なるもの | `Modal` / `Dialog`（確認・処理中・完了・失敗の決まった形の窓） / `Tooltip` / `Popover` / `InputWindow` |
| アイコン | `ArrowIcon` / `PlusIcon` / `CrossIcon` / `InfoIcon` など（`*Icon`） |
| フック | `usePopover` / `useInputWindow` / `useAnchoredPosition` / `useMobileDevice` |
| ポインタ | `trackPointerDrag`（ドラッグの移動量の追跡と Pointer Lock） |
| 木の組み替え | `moveTreeNodes`（`Tree` の `onMove` を受けて新しい木を返す） |
| 並べ替え | `moveListItems`（`ThumbnailGrid` の `onMove` を受けて新しい並びを返す） |

部品を一画面に並べたデモページ（`demo/`）と、見た目・状態ごとの例を並べた Storybook がある。どちらも main への push で GitHub Pages に置かれる（デモはルート、Storybook は `/storybook/`）。ローカルでは `npm run demo:dev` / `npm run storybook:dev` で見られる。

## タブを動かせるレイアウト（PanelLayout）

`PanelLayout` は、タブの付いたパネルを木（split と pane）のとおりに並べる。マウス・ペンでタブをドラッグすると、同じヘッダー内での並べ替え・別の pane への移動・コンテンツの端に落としての分割ができる。タッチではタブを動かさない（タブヘッダーの横スクロールと取り合うため）。

木の持ち主は利用側。`createSplit` / `createPane` で初期の木を作り、`onLayoutChange` で受け取った新しい木を state に入れる。木は JSON にできるので、そのまま保存して読み戻せる。

```tsx
import { useState } from 'react';
import { createPane, createSplit, PanelLayout } from 'uipower';

const panels = [
	{ id: 'hierarchy', title: 'Hierarchy', content: <HierarchyPanel /> },
	{ id: 'property', title: 'Property', content: <PropertyPanel /> },
	{ id: 'timeline', title: 'Timeline', content: <TimelinePanel /> },
];

export const Editor = () => {

	const [ layout, setLayout ] = useState( () => createSplit( 'vertical', [
		{ ratio: 0.7, node: createPane( [ 'hierarchy', 'property' ] ) },
		{ ratio: 0.3, node: createPane( [ 'timeline' ] ) },
	] ) );

	return <PanelLayout layout={layout} onLayoutChange={setLayout} panels={panels} />;

};
```

- pane の `tabs` には `panels` の `id` を入れる。`panels` に無い id のタブは描かない
- `panels` の各要素に `header` を渡すと、そのパネルが前に出ている間だけタブ列の右端に出す（件数やボタンなど、タブ名を兼ねる見出しへの補足）
- `onTabContextMenu`（タブの右クリック）・`onTabLongPress`（タッチでのタブの長押し。押した位置を渡す）・`onAddClick`（渡すと各 pane のタブ列の最後に「+」を出す）は pane の id を添えて呼ぶ。iOS は長押しで contextmenu を出さないので、タッチでもタブのメニューを開くなら `onTabContextMenu` と `onTabLongPress` の両方から同じメニューを開く（Android の長押しは `onTabLongPress` だけが呼ばれる）。閉じる・戻すなどの木の組み替えは利用側で行い、`onLayoutChange` と同じく新しい木を state に入れる
- 木を組み替える関数（`moveTab` / `splitPane` / `selectTab` / `setRatios` / `collectPanes` / `findPane`）も公開している。どれも元の木を書き換えずに新しい木を返し、何も変わらないときは元の木をそのまま返す

## トークン

色・文字サイズ・余白・角丸・寸法・重なり順は、すべて `src/styles/_tokens.scss` の CSS 変数 `--or-*` で決めている。各部品は `var(--or-*)` で参照するので、利用側で同じ変数を上書きすれば見た目が変わる。

色は「何に塗るか」×「どれだけ目立たせるか」で選ぶ。

| 何に塗るか | トークン（目立つ順） |
|---|---|
| 前景（文字・アイコン・つまみなど地の上に乗るもの） | `--or-fg-strong` / `--or-fg-default` / `--or-fg-subtle` / `--or-fg-disabled` |
| 面（奥行き、手前から奥へ） | `--or-surface-raised` / `--or-surface-panel` / `--or-surface-sunken`、浮いて出る面は `--or-surface-overlay` |
| 反応（操作に応じて変わる面） | `--or-hover` / `--or-selected` / `--or-focus` |
| 強調（色ではなく明るさで目立たせる印） | `--or-accent`、その地の上の文字は `--or-accent-ink`、その地のホバーは `--or-accent-hover` |
| 作業の状態（色は状態にだけ使う） | `--or-status-waiting` / `--or-status-running` / `--or-status-new`、危険は `--or-accent-danger` |

それぞれの段をどこに使うかは `_tokens.scss` の注釈に書いている。

書体は `--or-font-family`（欧文 Inter・和文 Noto Sans JP）と `--or-font-family-mono`（JetBrains Mono）。フォントの実体は uipower に含めないので、そろえたい利用側が読む（fontsource なら `@fontsource-variable/inter`・`noto-sans-jp`・`jetbrains-mono`）。読まなければ OS の書体になる。

ページ全体へのスタイルを当てずにトークンだけを使うときは、`src/styles/_tokens.scss` だけを読む（scss から `@use '<uipower へのパス>/src/styles/tokens'`）。

寸法は、タブの高さ `--or-tab-height`・画面の上の帯の高さ `--or-screen-header-height`・一覧の行の高さ `--or-list-row-height`・道具の列の高さ `--or-tool-height` などを置いている。

SP（幅 900px 以下）では、寸法のトークンが指で触れる大きさへ切り替わる。scss から使う場合は、`@use '<uipower へのパス>/src/styles' as *` で、`sp` / `pc` のメディアクエリと `input-frame` の mixin が使える。

## ページ全体へのスタイル

`style.scss` は、トークンのほかに次のスタイルをページ全体へ当てる。uipower を既存のページへ組み込むと、そのページの見た目も変わる。

- `*` の margin を 0、`box-sizing: border-box`、`user-select: none`、スクロールバーの見た目
- `html` / `body` の背景色・文字色・文字サイズ・フォント
- `button` のリセット、`input` / `select` のフォーカス枠
- タッチでタブを長押ししている間だけ、ページ全体の文字を選べなくする（`<html>` に `data-or-touch-hold` を付ける。iOS が長押しで近くの文字を選び始めるのを止めるため）

## 開発

```bash
npm install
npm run storybook:dev   # Storybook（http://localhost:6016）
npm run demo:dev        # デモページ（demo/）
npm run pages:build     # Pages に置くもの一式を site/ に出す（デモ + site/storybook）
npm run test            # lib/ の単体テスト（Vitest）
npm run check           # lint + 型チェック + scss のコンパイル検証 + 単体テスト
npm run build           # ライブラリビルド（dist/uipower.js・dist/uipower.css）
npm run vrt             # Storybook をビルドしてスクリーンショットを基準画像と比べる
npm run vrt:update      # 基準画像（tests/vrt/__screenshots__）を更新する
```

- `npm run build` は、パスエイリアスや sass の loadPaths 無しでビルドが通るか（利用側がソースをそのまま読めるか）の検証を兼ねている
- VRT の基準画像は macOS のローカルで撮ったもの。CI では走らせていない

構成とコーディングのルールは `CLAUDE.md` にある。

## 依存のルール

- `src` の本体から import してよいのは `react` / `react-dom` と相対パスだけ（ESLint の `no-restricted-imports` で守る）
- アプリ側の関心事（OREngine ならキーフレーム・シーン・コンポーネントなど）は uipower に入れず、利用側に置く
