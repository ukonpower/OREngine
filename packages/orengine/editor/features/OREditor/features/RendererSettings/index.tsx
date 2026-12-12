import { useState } from 'react';

import { Block, Chip, GroupLabel, InputSearch, InputSelect, Label, MinusIcon, SegmentedControl, ToolButton } from 'uipower';

import { RENDERER_TYPES, type RendererType } from '../../../../lib/RendererType';
import { useOREngine } from '../../../OREngine/hooks/useOREngine';
import { useOREditor } from '../../hooks/useOREditor';
import { Value } from '../SerializableField/components/Value';
import { useFieldDragEdit } from '../SerializableField/hooks/useFieldDragEdit';
import { useSerializableField } from '../SerializableField/hooks/useSerializableProps';
import { useWatchSerializable } from '../SerializableField/hooks/useWatchSerializable';

import { FieldRow } from './components/FieldRow';
import { usePassTimes } from './hooks/usePassTimes';
import style from './index.module.scss';
import { buildFolderRows, buildPipelineView } from './lib/rendererFields';


// 出力の解像度の候補。横長・正方形・縦長・4K
const RESOLUTION_PRESETS: [ number, number ][] = [[ 1920, 1080 ], [ 1080, 1080 ], [ 1080, 1920 ], [ 3840, 2160 ]];

// 見出しの右に出す時間の書き方
const formatMs = ( ms: number | null ) => {

	if ( ms === null ) return undefined;

	return ms.toFixed( 2 );

};

// 名前のどれかに絞り込みの文字が含まれるか
const matchesQuery = ( query: string, names: string[] ) => {

	const q = query.trim().toLowerCase();

	if ( q === '' ) return true;

	return names.some( name => name.toLowerCase().includes( q ) );

};

// シーンの出力の解像度（engine の resolution/*）の入力欄1つ。SerializeFieldView に engine を渡すとシーン全体を serialize し直すので、この値だけを見る。
// 書き込みは EditorAPI を通るので、シーンの編集として undo・未保存の判定・保存に乗る
const ResolutionInput = ( props: { path: string } ) => {

	const { editor } = useOREditor();
	const [ value ] = useSerializableField<number>( editor.engine, props.path );
	const fieldEdit = useFieldDragEdit( editor.engine, props.path );

	return <Value value={value} {...editor.engine.getFieldOpt( props.path )} {...fieldEdit} />;

};

export const RendererSettings = () => {

	const { editor, engine } = useOREditor();
	const { rendererType, canChangeRendererType, changeRendererType } = useOREngine();

	const renderer = engine.renderer;

	// レンダラーのどのフィールドが変わっても描き直す（パスの見出しの要約・既定値との比較が値から決まるため）
	useWatchSerializable( renderer );

	const [ resolutionWidth ] = useSerializableField<number>( engine, 'resolution/width' );
	const [ resolutionHeight ] = useSerializableField<number>( engine, 'resolution/height' );

	const [ query, setQuery ] = useState( '' );
	const [ modifiedOnly, setModifiedOnly ] = useState( false );
	// 使う側が開閉を変えた見出しだけを持つ。無いものは既定の開き方にする
	const [ openState, setOpenState ] = useState<{ [ id: string ]: boolean }>( {} );

	const times = usePassTimes();

	const directory = renderer.serializeToDirectory();
	const groups = buildPipelineView( directory.childs.pipeline, { query, modifiedOnly }, times );

	// 絞り込んでいる間は、残った項目が見えるように全部開く
	const filtering = query.trim() !== '' || modifiedOnly;

	const isOpen = ( id: string, defaultOpen: boolean ) => {

		if ( filtering ) return true;

		return openState[ id ] ?? defaultOpen;

	};

	const onOpenChange = ( id: string ) => ( open: boolean ) => {

		setOpenState( prev => ( { ...prev, [ id ]: open } ) );

	};

	const passes = groups.flatMap( group => group.passes );

	const collapseAll = () => {

		const next: { [ id: string ]: boolean } = { renderer: false, sky: false };

		for ( const pass of passes ) next[ 'pass/' + pass.key ] = false;

		setOpenState( next );

	};

	const setEnabled = ( path: string ) => ( enabled: boolean ) => {

		editor.api.setField( renderer, path, enabled );

	};

	/*-------------------------------
		Renderer
	-------------------------------*/

	let rendererBlock = null;

	if ( ! modifiedOnly && matchesQuery( query, [ 'renderer', 'type', 'resolution', 'width', 'height' ] ) ) {

		let typeElm = null;

		if ( canChangeRendererType ) {

			const options = RENDERER_TYPES.map( type => ( { value: type, label: type } ) );

			typeElm = <div className={style.segments}>
				<SegmentedControl options={options} value={rendererType} onChange={( value ) => changeRendererType( value as RendererType )} />
			</div>;

		} else {

			typeElm = <InputSelect value={rendererType} selectList={RENDERER_TYPES} disabled />;

		}

		const presets = RESOLUTION_PRESETS.map( ( [ width, height ] ) => {

			const onClick = () => {

				editor.api.setField( engine, 'resolution/width', width );
				editor.api.setField( engine, 'resolution/height', height );

			};

			return <Chip key={`${ width }x${ height }`} active={width === resolutionWidth && height === resolutionHeight} onClick={onClick}>{width}×{height}</Chip>;

		} );

		rendererBlock = <Block label="Renderer" accordion open={isOpen( 'renderer', true )} onOpenChange={onOpenChange( 'renderer' )} summary={`${ rendererType } · ${ resolutionWidth }×${ resolutionHeight }`}>
			<Label title="Type" split decorator={null}>{typeElm}</Label>
			<Label title="Resolution" split decorator={null}>
				<div className={style.resolution}>
					<ResolutionInput path="resolution/width" />
					<span className={style.resolution_by}>×</span>
					<ResolutionInput path="resolution/height" />
				</div>
			</Label>
			<div className={style.chips}>{presets}</div>
		</Block>;

	}

	/*-------------------------------
		Pipeline
	-------------------------------*/

	let pipelineBlock = null;

	if ( groups.length > 0 ) {

		const switchable = passes.filter( pass => pass.enabled !== null );
		const enabledCount = switchable.filter( pass => pass.enabled ).length;

		let totalMs: number | null = null;

		for ( const group of groups ) {

			if ( group.ms !== null ) totalMs = ( totalMs ?? 0 ) + group.ms;

		}

		// 開閉に関係なく全パスのオン・オフが見え、押して見比べられる列
		const chips = switchable.map( pass => (
			<Chip key={pass.key} pressed={pass.enabled === true} onClick={() => setEnabled( pass.enabledPath )( ! pass.enabled )}>{pass.label}</Chip>
		) );

		const groupElms = groups.map( group => {

			const passElms = group.passes.map( pass => {

				const rows = pass.rows.map( row => <FieldRow key={row.path} row={row} /> );

				return <Block key={pass.key} label={pass.label} accordion noMargin
					enabled={pass.enabled ?? undefined}
					onEnabledChange={setEnabled( pass.enabledPath )}
					summary={pass.summary}
					end={formatMs( pass.ms )}
					open={isOpen( 'pass/' + pass.key, pass.enabled !== false )}
					onOpenChange={onOpenChange( 'pass/' + pass.key )}
				>
					{rows}
				</Block>;

			} );

			let groupMs: string | undefined = undefined;

			if ( group.ms !== null ) groupMs = `${ formatMs( group.ms ) } ms`;

			return <div key={group.name}>
				<GroupLabel label={group.name} end={groupMs} />
				{passElms}
			</div>;

		} );

		let summary = `${ enabledCount } / ${ switchable.length } on`;

		if ( totalMs !== null ) summary += ` · ${ formatMs( totalMs ) } ms`;

		pipelineBlock = <Block label="Pipeline" accordion open={isOpen( 'pipeline', true )} onOpenChange={onOpenChange( 'pipeline' )} summary={summary}>
			<div className={style.chips}>{chips}</div>
			{groupElms}
		</Block>;

	}

	/*-------------------------------
		Sky
	-------------------------------*/

	let skyBlock = null;

	const skyDir = directory.childs.sky;

	if ( skyDir && skyDir.type === 'folder' && ! modifiedOnly && matchesQuery( query, [ 'sky', ...Object.keys( skyDir.childs ) ] ) ) {

		const rows = buildFolderRows( skyDir, 'sky' ).map( row => <FieldRow key={row.path} row={row} /> );

		skyBlock = <Block label="Sky" accordion open={isOpen( 'sky', true )} onOpenChange={onOpenChange( 'sky' )}>
			{rows}
		</Block>;

	}

	let emptyElm = null;

	if ( rendererBlock === null && pipelineBlock === null && skyBlock === null ) {

		emptyElm = <p className={style.empty}>No matching properties</p>;

	}

	return <div className={style.renderer}>
		<div className={style.renderer_inner}>
			<div className={style.toolbar}>
				<div className={style.toolbar_search}><InputSearch value={query} onChange={setQuery} placeholder="Filter" /></div>
				<Chip pressed={modifiedOnly} onClick={() => setModifiedOnly( ! modifiedOnly )}>Modified</Chip>
				<ToolButton icon={<MinusIcon size={12} />} title="Collapse all" onClick={collapseAll} />
			</div>
			{rendererBlock}
			{pipelineBlock}
			{skyBlock}
			{emptyElm}
		</div>
	</div>;

};
