import { useState } from 'react';

import { createPane, createSplit, InputWindow, InputWindowProvider, PanelLayout, Popover, PopoverProvider, ScreenHeader, useMobileDevice } from '../src';

import { ActionsPanel } from './ActionsPanel';
import style from './App.module.scss';
import { FeedbackPanel } from './FeedbackPanel';
import { HierarchyPanel } from './HierarchyPanel';
import { IconsPanel } from './IconsPanel';
import { InputsPanel } from './InputsPanel';

import type { LayoutNode } from '../src';

const panels = [
	{ id: 'inputs', title: 'Inputs', content: <InputsPanel /> },
	{ id: 'hierarchy', title: 'Hierarchy', content: <HierarchyPanel /> },
	{ id: 'actions', title: 'Actions', content: <ActionsPanel /> },
	{ id: 'feedback', title: 'Feedback', content: <FeedbackPanel /> },
	{ id: 'icons', title: 'Icons', content: <IconsPanel /> },
];

// ロゴに続けて置くパンくず。このページはデモ1枚だけなので1階層
const breadcrumbs = [ { label: 'Demo' } ];

// PC の初期配置。タブの並べ替えをすぐ試せるよう、左の pane には2枚のタブを入れておく
const initialLayoutPC = (): LayoutNode => createSplit( 'horizontal', [
	{ ratio: 1 / 3, node: createPane( [ 'inputs', 'actions' ] ) },
	{ ratio: 1 / 3, node: createPane( [ 'hierarchy' ] ) },
	{ ratio: 1 / 3, node: createPane( [ 'feedback', 'icons' ] ) },
] );

// SP の初期配置。3列は SP の幅に収まらないので、縦に積む
const initialLayoutSP = (): LayoutNode => createSplit( 'vertical', [
	{ ratio: 0.5, node: createPane( [ 'inputs', 'actions' ] ) },
	{ ratio: 0.5, node: createPane( [ 'hierarchy', 'feedback', 'icons' ] ) },
] );

// uipower の部品を一画面に並べるデモページ。部品はすべて公開 API（src/index.ts）から読み、利用側と同じ使い方をする
export const App = () => {

	const isMobile = useMobileDevice();

	// PC と SP で別の木を持つ。画面幅をまたいだときに、片方で組み替えた配置を他方へ持ち込まないため
	const [ layoutPC, setLayoutPC ] = useState( initialLayoutPC );
	const [ layoutSP, setLayoutSP ] = useState( initialLayoutSP );

	let layout = layoutPC;
	let setLayout = setLayoutPC;

	if ( isMobile ) {

		layout = layoutSP;
		setLayout = setLayoutSP;

	}

	return (
		<PopoverProvider>
			<InputWindowProvider>
				<div className={style.page}>
					<ScreenHeader logo={<h1 className={style.title}>uipower</h1>} breadcrumbs={breadcrumbs} />
					<main className={style.main}>
						<PanelLayout layout={layout} onLayoutChange={setLayout} panels={panels} />
					</main>
				</div>
				<InputWindow />
				<Popover />
			</InputWindowProvider>
		</PopoverProvider>
	);

};
