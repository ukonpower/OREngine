import * as MXP from 'maxpower';

/*-------------------------------
	Table
-------------------------------*/

// パスの表示の情報。名前・まとまり・既定値のキーはエディタだけが使うので、レンダラーのフィールドには持たせない
// （持たせると player に文字列が入る）。表に無いパスもフォルダの名前のまま Other に出す
type PassInfo = {
	label: string;
	group: string;
	// Profiler のパスの名前の最初の区切り（bloom/blur/0/h → bloom）。WebGL と WebGPU で共通
	timings: string[];
	// 値の名前 → 表示名と既定値のキー
	params: { [ key: string ]: { label: string, config: keyof MXP.PipelineConfig, fallback?: MXP.SerializeFieldValue } };
};

const PASS_INFO = new Map<string, PassInfo>( [
	[ 'ssao', { label: 'SSAO', group: 'Lighting', timings: [ 'ssao', 'ssaoBlur' ], params: {} } ],
	[ 'ssr', { label: 'SSR', group: 'Lighting', timings: [ 'ssr', 'ssrTemporal' ], params: {} } ],
	[ 'lightShaft', { label: 'Light shaft', group: 'Lighting', timings: [ 'lightShaft' ], params: {} } ],
	// luminance は自動露出の測光（縮小）のパス
	[ 'exposure', { label: 'Exposure', group: 'Camera', timings: [ 'exposure', 'luminance' ], params: {
		ev: { label: 'EV', config: 'exposure' },
		auto: { label: 'Auto', config: 'autoExposure' },
		speedUp: { label: 'Speed up', config: 'autoExposureSpeedUp' },
		speedDown: { label: 'Speed down', config: 'autoExposureSpeedDown' },
		min: { label: 'Min', config: 'autoExposureMin' },
		max: { label: 'Max', config: 'autoExposureMax' },
	} } ],
	[ 'dof', { label: 'Depth of field', group: 'Camera', timings: [ 'dof' ], params: {} } ],
	[ 'motionBlur', { label: 'Motion blur', group: 'Camera', timings: [ 'motionBlur', 'motionBlurTile', 'motionBlurNeighbor' ], params: { power: { label: 'Power', config: 'motionBlurPower' } } } ],
	[ 'bloom', { label: 'Bloom', group: 'Image', timings: [ 'bloom' ], params: { threshold: { label: 'Threshold', config: 'bloomThreshold' }, brightness: { label: 'Brightness', config: 'bloomBrightness' } } } ],
	// トーンマップは色の仕上げの段（collection）の中で掛かるので、単独の時間は無い
	[ 'toneMap', { label: 'Tone map', group: 'Image', timings: [], params: { type: { label: 'Type', config: 'toneMapType' } } } ],
	// 既定値は PipelineConfig の既定に無く、レンダラーのフィールドが `?? 1` / `?? false` で決めている
	[ 'superSampling', { label: 'Super sampling', group: 'Quality', timings: [], params: { scale: { label: 'Scale', config: 'superSampling', fallback: 1 }, exportOnly: { label: 'Export only', config: 'superSamplingExportOnly', fallback: false } } } ],
] );

const GROUP_ORDER = [ 'Lighting', 'Camera', 'Image', 'Quality', 'Other' ];

/*-------------------------------
	View
-------------------------------*/

// 値の1行。パイプライン以外（Sky など）の値も同じ形で出す
export type FieldRowData = {
	path: string;
	label: string;
	value: MXP.SerializeFieldValue;
	opt: MXP.SerializableFieldOpt | undefined;
	// 既定値が分からない（表に無い）値は undefined。戻すボタンも出さない
	defaultValue: MXP.SerializeFieldValue | undefined;
	modified: boolean;
};

export type PipelinePass = {
	key: string;
	label: string;
	// enabled を持たないパス（露出・スーパーサンプリング）は null
	enabled: boolean | null;
	enabledPath: string;
	enabledModified: boolean;
	rows: FieldRowData[];
	// 閉じているときに見出しに出す値の要約
	summary: string;
	// Profiler が動いていないとき・測れないパスは null
	ms: number | null;
};

export type PipelineGroup = {
	name: string;
	passes: PipelinePass[];
	ms: number | null;
};

export type PipelineFilter = {
	// 名前で絞る（大文字小文字を区別しない）。空なら絞らない
	query: string;
	// 既定値から変えたものだけを出す
	modifiedOnly: boolean;
};

// 数値は書き込みのたびに丸めの誤差が乗るので、表示の桁より細かい差は同じとみなす
const isSameValue = ( a: MXP.SerializeFieldValue, b: MXP.SerializeFieldValue ) => {

	if ( typeof a === 'number' && typeof b === 'number' ) return Math.abs( a - b ) < 1e-6;

	return a === b;

};

// 見出しの要約に出す値の書き方
export const formatFieldValue = ( value: MXP.SerializeFieldValue ) => {

	if ( typeof value === 'number' ) return String( Number( value.toFixed( 3 ) ) );

	if ( typeof value === 'boolean' ) return value ? 'on' : 'off';

	return String( value );

};

const matches = ( query: string, ...names: string[] ) => {

	return names.some( name => name.toLowerCase().includes( query ) );

};

// パスの時間の合計。Profiler が動いていなければ null、動いていて該当するパスが描かれていなければ 0
const passTime = ( timings: string[], times: Map<string, number> | null ) => {

	if ( times === null || timings.length === 0 ) return null;

	let sum = 0;

	for ( const name of timings ) {

		sum += times.get( name ) || 0;

	}

	return sum;

};

// レンダラーの pipeline フォルダを、まとまりごとのパスと行に組み直す。絞り込みで残らないパス・まとまりは入れない
export const buildPipelineView = ( pipeline: MXP.SerializeFieldDirectory | undefined, filter: PipelineFilter, times: Map<string, number> | null ): PipelineGroup[] => {

	if ( ! pipeline || pipeline.type !== 'folder' ) return [];

	const defaults = MXP.createDefaultPipelineConfig();
	const query = filter.query.trim().toLowerCase();
	const groups = new Map<string, PipelineGroup>();

	for ( const passKey of Object.keys( pipeline.childs ) ) {

		const dir = pipeline.childs[ passKey ];

		if ( dir.type !== 'folder' ) continue;

		const info = PASS_INFO.get( passKey );
		const label = info ? info.label : passKey;
		const groupName = info ? info.group : 'Other';

		let enabled: boolean | null = null;
		let enabledModified = false;

		const enabledField = dir.childs.enabled;

		if ( enabledField && enabledField.type === 'value' ) {

			enabled = enabledField.value === true;

			const enabledDefault = defaults[ passKey as keyof MXP.PipelineConfig ];

			if ( typeof enabledDefault === 'boolean' ) enabledModified = enabled !== enabledDefault;

		}

		const allRows: FieldRowData[] = [];

		for ( const key of Object.keys( dir.childs ) ) {

			const field = dir.childs[ key ];

			if ( key === 'enabled' || field.type !== 'value' ) continue;

			const param = info && info.params[ key ];
			const defaultValue = param ? defaults[ param.config ] ?? param.fallback : undefined;

			allRows.push( {
				path: `pipeline/${ passKey }/${ key }`,
				label: param ? param.label : key,
				value: field.value,
				opt: field.opt,
				defaultValue,
				modified: defaultValue !== undefined && ! isSameValue( field.value, defaultValue ),
			} );

		}

		// パスの名前に当たれば値は全部、当たらなければ名前の当たった値だけを残す
		let rows = allRows;

		if ( query !== '' && ! matches( query, label, passKey ) ) {

			rows = allRows.filter( row => matches( query, row.label, row.path ) );

			if ( rows.length === 0 ) continue;

		}

		if ( filter.modifiedOnly ) {

			rows = rows.filter( row => row.modified );

			if ( rows.length === 0 && ! enabledModified ) continue;

		}

		const pass: PipelinePass = {
			key: passKey,
			label,
			enabled,
			enabledPath: `pipeline/${ passKey }/enabled`,
			enabledModified,
			rows,
			summary: allRows.map( row => formatFieldValue( row.value ) ).join( ' · ' ),
			ms: null,
		};

		// 切っているパスは描かれないので時間を出さず、まとまりの合計にも数えない
		if ( enabled !== false ) pass.ms = passTime( info ? info.timings : [], times );

		let group = groups.get( groupName );

		if ( ! group ) {

			group = { name: groupName, passes: [], ms: null };
			groups.set( groupName, group );

		}

		group.passes.push( pass );

		if ( pass.ms !== null ) group.ms = ( group.ms ?? 0 ) + pass.ms;

	}

	const result: PipelineGroup[] = [];

	for ( const name of GROUP_ORDER ) {

		const group = groups.get( name );

		if ( group ) result.push( group );

	}

	return result;

};

// フォルダの値をそのまま行にする（既定値は分からないので比べない）。Sky のように表を持たないフォルダに使う
export const buildFolderRows = ( folder: MXP.SerializeFieldDirectory | undefined, basePath: string ): FieldRowData[] => {

	if ( ! folder || folder.type !== 'folder' ) return [];

	const rows: FieldRowData[] = [];

	for ( const key of Object.keys( folder.childs ) ) {

		const field = folder.childs[ key ];

		if ( field.type !== 'value' ) continue;

		rows.push( {
			path: `${ basePath }/${ key }`,
			label: field.opt?.label ?? key,
			value: field.value,
			opt: field.opt,
			defaultValue: undefined,
			modified: false,
		} );

	}

	return rows;

};
