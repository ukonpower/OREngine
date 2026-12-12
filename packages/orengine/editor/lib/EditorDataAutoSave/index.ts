import * as MXP from 'maxpower';

import { AGENT_HEADLESS_PARAM } from '../AgentBridge/Protocol';

import type { Editor } from '../Editor';

// keepalive はページを閉じる間際の書き込み。ページが消えても fetch を最後まで送らせるため
export type EditorDataSaver = ( editorData: MXP.SerializeField, opt: { keepalive: boolean } ) => void;

// 書き出しを比べる間隔（ms）。オービット中のカメラのように変わり続けるものは、この間隔で書く
const CHECK_INTERVAL = 1000;

// エディタの状態（パネルの配置・選択・ビューポートのカメラなど）が変わったら保存する。戻り値で外す。
// 変更の通知が出ないもの（オービット中のカメラ）もあるので、書き出しを定期的に前回と比べる
export const installEditorDataAutoSave = ( editor: Editor, save: EditorDataSaver ) => {

	// headless は本人のタブより古い状態のまま開いていることがあり、書くと本人の配置を上書きするため
	if ( new URLSearchParams( location.search ).has( AGENT_HEADLESS_PARAM ) ) {

		return () => {};

	}

	// 最初の比較は基準を取るだけにする（開いた直後に読み込んだ内容を書き戻さないため）
	let last: string | null = null;

	const check = ( keepalive: boolean ) => {

		const data = editor.exportEditor();
		const json = JSON.stringify( data );

		if ( last !== null && json !== last ) {

			save( data, { keepalive } );

		}

		last = json;

	};

	const timer = window.setInterval( () => check( false ), CHECK_INTERVAL );

	// 間隔の途中でタブを閉じても、最後の変更を落とさない
	const onPageHide = () => check( true );

	window.addEventListener( 'pagehide', onPageHide );

	return () => {

		window.clearInterval( timer );
		window.removeEventListener( 'pagehide', onPageHide );

	};

};
