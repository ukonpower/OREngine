import { ReactNode, useEffect, useRef } from "react";

import * as MXP from "maxpower";
import { OREngineProjectData } from "orengine";

import { attachAgentBridge, installEditorDataAutoSave, installUnsavedGuard, type AgentSceneControl, type EditorDataSaver } from "../../../lib";
import { OREditorContext } from "../contexts/OREditorContext";
import { useOREditorContext } from "../hooks/useOREditorContext";

import type { FieldUIDefinition } from "../lib/fieldUI";

// 戻り値の Promise はファイルへの書き込みの完了。シーン CLI（AgentBridge）が保存の完了を待つのに使う
export type OREditorSaveCallback = ( projectData: OREngineProjectData, editorData: MXP.SerializeField ) => Promise<void> | void;

// プロジェクト内のシーン一覧と、開いているシーンの切替・新規作成・削除。
// ファイルの実体はページ側（EditorPage）が持つので、エディタ UI はこの窓口だけを見る。
// シーン CLI（AgentBridge）も同じ窓口を使うので、型の定義は lib 側に置いている
export type SceneSelection = AgentSceneControl;

// Editor インスタンスを生成し、保存コールバックと初期化を紐付けて配下ツリーへ提供する
export const OREditorProvider: React.FC<{ children?: ReactNode, projectName?: string, onSave?: OREditorSaveCallback, onSaveEditorData?: EditorDataSaver, editorData?: MXP.SerializeField, scenes?: SceneSelection, fieldUIs?: FieldUIDefinition[] }> = ( props ) => {

	const editorContext = useOREditorContext( props.projectName );

	// 直近の保存の完了。editor.save() は save イベントを出すだけなので、完了は onSave の戻り値から拾っておく
	const lastSaveRef = useRef<Promise<void>>( Promise.resolve() );

	useEffect( () => {

		if ( ! editorContext.editor || ! props.onSave ) return;

		const onSave = props.onSave;

		const listener = ( projectData: OREngineProjectData, editorData: MXP.SerializeField ) => {

			lastSaveRef.current = Promise.resolve( onSave( projectData, editorData ) );

		};

		editorContext.editor.on( "save", listener );

		return () => {

			editorContext.editor.off( "save", listener );

		};

	}, [ editorContext.editor, props.onSave ] );

	// AgentBridge はシーンのファイルを知らないので、コマンド実行時に最新の一覧・操作を読ませる
	const scenesRef = useRef<SceneSelection | null>( null );
	const scenes = props.scenes ?? null;

	useEffect( () => {

		scenesRef.current = scenes;

	}, [ scenes ] );

	useEffect( () => {

		return attachAgentBridge( {
			editor: editorContext.editor,
			getScenes: () => scenesRef.current,
			waitForSave: () => lastSaveRef.current,
		} );

	}, [ editorContext.editor ] );

	// 保存先のあるページだけ確認を出す。保存できないページ（EditorPageStatic）で確認しても、変更を残す手段が無いため。
	// onSave は毎レンダー作り直されることがあるので、有無だけを見る
	const canSave = props.onSave !== undefined;

	useEffect( () => {

		if ( ! canSave ) return;

		return installUnsavedGuard( editorContext.editor );

	}, [ editorContext.editor, canSave ] );

	// エディタの状態は Ctrl+S を待たずに保存する。onSaveEditorData は毎レンダー作り直されることがあるので、最新を ref から呼ぶ
	const saveEditorDataRef = useRef( props.onSaveEditorData );
	saveEditorDataRef.current = props.onSaveEditorData;
	const canSaveEditorData = props.onSaveEditorData !== undefined;

	useEffect( () => {

		if ( ! canSaveEditorData ) return;

		return installEditorDataAutoSave( editorContext.editor, ( editorData, opt ) => saveEditorDataRef.current?.( editorData, opt ) );

	}, [ editorContext.editor, canSaveEditorData ] );

	useEffect( () => {

		if ( ! editorContext.editor ) return;

		editorContext.editor.bootstrap( props.editorData );

	}, [ props.editorData, editorContext.editor ] );

	return <OREditorContext.Provider value={{ ...editorContext, scenes: props.scenes, fieldUIs: props.fieldUIs }}>{props.children}</OREditorContext.Provider>;

};
