import { useCallback, useEffect, useState } from "react";

import * as MXP from 'maxpower';
import { OREngineProjectData } from "orengine";
import { Engine } from "orengine";

import { OREditor, type FieldUIDefinition, type PanelDefinition, type SceneSelection } from "../../../features/OREditor";
import { OREngineProvider } from "../../../features/OREngine/providers/OREngineProvider";
import { AGENT_SCENE_PARAM } from "../../../lib/AgentBridge/Protocol";

import "uipower/styles/style.scss";
import "../../../styles/fonts.css";
import "../../../styles/tokens.scss";

export interface EditorPageProps {
	projectName?: string;
	sceneData?: OREngineProjectData;
	editorData?: MXP.SerializeField;
	initResourceInstances: ( engine: Engine ) => void;
	panels?: PanelDefinition[];
	fieldUIs?: FieldUIDefinition[];
	onBeforeSave?: () => void;
}

// 最後に開いていたシーン名は editor.local.json に持つ（dev サーバーの /editor が editor.json と重ねて返す）。
// 書くのは /editor/scene だけで、エディタの状態の保存（POST /editor）はサーバーがこのキーを残す
const EDITOR_SCENE_KEY = 'scene';

const fetchJson = async <T, >( url: string ): Promise<T | null> => {

	try {

		const res = await fetch( url );

		if ( ! res.ok ) return null;

		return await res.json() as T;

	} catch {

		return null;

	}

};

const postJson = ( url: string, body: unknown, keepalive = false ) => {

	return fetch( url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify( body ),
		keepalive,
	} );

};

// 新規シーンの初期内容。renderer / timeline は省略するとエンジンの既定値になる
const emptySceneData = ( name: string ): OREngineProjectData => ( {
	name,
	scene: { name: 'Root', uuid: '0' },
} );

export const EditorPage = ( props: EditorPageProps ) => {

	const projectName = props.projectName ?? 'DefaultProject';
	const apiBase = `/api/projects/${projectName}`;

	const [ projectData, setProjectData ] = useState<OREngineProjectData | undefined>( props.sceneData );
	const [ editorData, setEditorData ] = useState<MXP.SerializeField | undefined>( props.editorData );
	const [ sceneNames, setSceneNames ] = useState<string[]>( [] );
	const [ sceneName, setSceneName ] = useState<string | null>( null );

	// シーンの操作は失敗したら投げる（シーン CLI が理由をそのまま返すため）。
	// remember なら、最後に開いたシーンとして editor.local.json の scene だけを書く（シーンファイルは保存し直さない）。
	// 起動時に開くとき（URL で指定されたシーン・前回のシーン）は書かない（scene-shots が開き直しても本人の「最後に開いたシーン」を変えない）
	const openScene = useCallback( async ( name: string, remember: boolean ) => {

		const data = await fetchJson<OREngineProjectData>( `${apiBase}/scenes/${name}` );

		if ( ! data ) {

			throw new Error( `シーンを読み込めません: ${name}` );

		}

		setSceneName( name );
		setProjectData( data );

		if ( ! remember ) return;

		const res = await postJson( `${apiBase}/editor/scene`, { scene: name } );

		if ( ! res.ok ) {

			throw new Error( `開いたシーンを editor.local.json に書けません: ${name}（HTTP ${res.status}）` );

		}

	}, [ apiBase ] );

	const selectScene = useCallback( ( name: string ) => openScene( name, true ), [ openScene ] );

	// 起動時: URL でシーンを指定されていればそれを開く。無ければ editor.json に残っている前回のシーン名を優先し、無ければ一覧の先頭を開く
	useEffect( () => {

		if ( props.sceneData ) return;

		( async () => {

			const [ editor, names ] = await Promise.all( [
				fetchJson<MXP.SerializeField>( `${apiBase}/editor` ),
				fetchJson<string[]>( `${apiBase}/scenes` ),
			] );

			if ( editor ) {

				setEditorData( editor );

			}

			const list = names ?? [];
			setSceneNames( list );

			if ( list.length === 0 ) return;

			let initial = list[ 0 ];
			const last = editor ? editor[ EDITOR_SCENE_KEY ] : undefined;
			const requested = new URLSearchParams( location.search ).get( AGENT_SCENE_PARAM );

			if ( requested !== null ) {

				// 別のシーンを開くと、指定したシーンを開いたつもりの呼び出し側（scene-shots）が取り違えるので、何も開かない
				if ( ! list.includes( requested ) ) {

					console.error( `URL で指定されたシーンがありません: ${requested}` );
					return;

				}

				initial = requested;

			} else if ( typeof last === 'string' && list.includes( last ) ) {

				initial = last;

			}

			await openScene( initial, false );

		} )();

	}, [ props.sceneData, apiBase, openScene ] );

	// どのシーンを開いているかブラウザのタブで分かるようにする
	useEffect( () => {

		if ( sceneName ) {

			document.title = `${sceneName} | OREngine`;

		}

	}, [ sceneName ] );

	// ファイルを作るだけで開かない（開くのは呼び出し側）。from を渡すとそのシーンのファイルを複製する
	const createScene = useCallback( async ( name: string, from?: string ) => {

		let data = emptySceneData( name );

		if ( from !== undefined ) {

			const source = await fetchJson<OREngineProjectData>( `${apiBase}/scenes/${from}` );

			if ( ! source ) {

				throw new Error( `複製元のシーンを読み込めません: ${from}` );

			}

			// uuid は振り直さない。シーンは1つずつ読み込まれ、uuid で他のシーンを引く仕組みも無いので重複しても衝突しない
			data = { ...source, name };

		}

		const res = await postJson( `${apiBase}/scenes/${name}`, data );

		if ( ! res.ok ) {

			throw new Error( `シーンを作成できません: ${name}（HTTP ${res.status}）` );

		}

		const names = await fetchJson<string[]>( `${apiBase}/scenes` );

		if ( names ) {

			setSceneNames( names );

		}

	}, [ apiBase ] );

	const deleteScene = useCallback( async ( name: string ) => {

		const res = await fetch( `${apiBase}/scenes/${name}`, { method: "DELETE" } );

		if ( ! res.ok ) {

			throw new Error( `シーンを削除できません: ${name}（HTTP ${res.status}）` );

		}

		const names = await fetchJson<string[]>( `${apiBase}/scenes` ) ?? [];
		setSceneNames( names );

		// 開いているシーンを消したときは、残っているシーンへ移る
		if ( name === sceneName && names.length > 0 ) {

			await openScene( names[ 0 ], true );

		}

	}, [ apiBase, sceneName, openScene ] );

	// エディタの状態（パネルの配置・選択・カメラなど）は変わるたびに書く。失敗しても操作は止めず、ログに残すだけにする
	const saveEditorData = useCallback( ( data: MXP.SerializeField, opt: { keepalive: boolean } ) => {

		postJson( `${apiBase}/editor`, data, opt.keepalive ).then( ( res ) => {

			if ( ! res.ok ) console.error( `エディタの状態を保存できません（HTTP ${res.status}）` );

		} ).catch( ( e ) => console.error( 'エディタの状態を保存できません', e ) );

	}, [ apiBase ] );

	const scenes: SceneSelection = {
		names: sceneNames,
		current: sceneName,
		onSelect: selectScene,
		onCreate: createScene,
		onDelete: deleteScene,
	};

	return (
		<OREngineProvider project={projectData} onProjectChange={setProjectData} onEngineInit={( engine ) => {

			props.initResourceInstances( engine );

		}} >
			<OREditor editorData={editorData} projectName={projectName} panels={props.panels} fieldUIs={props.fieldUIs} scenes={scenes} onSaveEditorData={saveEditorData} onSave={async ( savedScene, savedEditor ) => {

				props.onBeforeSave?.();

				const posts = [ postJson( `${apiBase}/editor`, savedEditor ) ];

				if ( sceneName ) {

					posts.push( postJson( `${apiBase}/scenes/${sceneName}`, savedScene ) );

				}

				// シーン CLI（AgentBridge）がファイルへの書き込みの完了を待つので、失敗は例外にして伝える
				for ( const res of await Promise.all( posts ) ) {

					if ( ! res.ok ) {

						throw new Error( `保存に失敗しました（POST ${new URL( res.url ).pathname}: HTTP ${res.status}）` );

					}

				}

			}} />
		</OREngineProvider>
	);

};
