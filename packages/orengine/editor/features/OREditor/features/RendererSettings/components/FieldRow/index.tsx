import * as MXP from 'maxpower';
import { Label, ResetIcon, SegmentedControl, type SegmentedControlOption } from 'uipower';

import { useOREditor } from '../../../../hooks/useOREditor';
import { KeyFrameIndicator } from '../../../KeyFrame/components/KeyFrameIndicator';
import { SharedCurveLabel } from '../../../KeyFrame/components/SharedCurveLabel';
import { useKeyFrameField } from '../../../KeyFrame/hooks/useKeyFrameField';
import { Value } from '../../../SerializableField/components/Value';
import { useFieldDragEdit } from '../../../SerializableField/hooks/useFieldDragEdit';
import { formatFieldValue, type FieldRowData } from '../../lib/rendererFields';

import style from './index.module.scss';

import type { ReactNode } from 'react';

// 横並びのボタンにする選択肢の数の上限。これより多いと狭いパネルで文字が切れる
const MAX_SEGMENTS = 4;

// 少ない選択肢は select をやめて横並びのボタンにし、開かずに候補が見えるようにする。
// 刻み 1 で範囲の狭い数値（スーパーサンプリングの倍率など）も同じ扱いにする
const segmentOptions = ( value: MXP.SerializeFieldValue, opt: MXP.SerializableFieldOpt | undefined ): SegmentedControlOption<string>[] | null => {

	const format = opt && opt.format;

	if ( format && format.type === 'select' ) {

		const list = typeof format.list === 'function' ? format.list() : format.list;

		if ( list.length > MAX_SEGMENTS ) return null;

		return list.map( item => {

			if ( typeof item === 'object' ) return { value: String( item.value ), label: item.label };

			return { value: item, label: item };

		} );

	}

	if ( typeof value === 'number' && opt && opt.step === 1 && opt.min !== undefined && opt.max !== undefined && opt.max - opt.min < MAX_SEGMENTS ) {

		const options: SegmentedControlOption<string>[] = [];

		for ( let i = opt.min; i <= opt.max; i ++ ) options.push( { value: String( i ), label: String( i ) } );

		return options;

	}

	return null;

};

// Renderer パネルの値の1行。右寄せの見出し・値・右端の印（キーの状態か、既定値へ戻すボタン）を並べる
export const FieldRow = ( props: { row: FieldRowData } ) => {

	const { editor, engine } = useOREditor();
	const renderer = engine.renderer;
	const { row } = props;

	const fieldEdit = useFieldDragEdit( renderer, row.path );
	const keyFrame = useKeyFrameField( renderer, row.path );

	let valueElm = null;

	const segments = segmentOptions( row.value, row.opt );

	if ( segments ) {

		// SegmentedControl は親いっぱいに伸びるので、行の高さの枠に入れる
		valueElm = <div className={style.segments}>
			<SegmentedControl options={segments} value={String( row.value )} onChange={( v ) => {

				let next: MXP.SerializeFieldValue = v;

				if ( typeof row.value === 'number' ) next = Number( v );

				editor.api.setField( renderer, row.path, next );

			}} />
		</div>;

	} else {

		valueElm = <Value value={row.value} {...row.opt} {...fieldEdit} />;

	}

	// キーを打った値はキーの状態を、既定値から変えた値は戻すボタンを出す。キーの状態が先なのは、戻しても次のフレームでカーブの値に戻るため
	let decorator = null;

	if ( keyFrame.state ) {

		decorator = <KeyFrameIndicator state={keyFrame.state} />;

	} else if ( row.modified && row.defaultValue !== undefined ) {

		const defaultValue = row.defaultValue;
		const title = `Reset to ${ formatFieldValue( defaultValue ) }`;

		decorator = <button type="button" className={style.reset} title={title} aria-label={title} onClick={() => editor.api.setField( renderer, row.path, defaultValue )}>
			<ResetIcon size={11} />
		</button>;

	}

	let sharedLabel = null;

	if ( keyFrame.shared.length > 0 ) {

		sharedLabel = <SharedCurveLabel curves={keyFrame.shared} />;

	}

	let title: ReactNode = <>{row.label}{sharedLabel}</>;

	// 関数の値はボタンの文字が名前を兼ねるので、見出しを重ねて出さない
	if ( typeof row.value === 'function' ) title = null;

	return <div className={style.row} data-modified={row.modified} {...keyFrame.rowProps}>
		<Label title={title} split decorator={decorator}>
			{valueElm}
		</Label>
	</div>;

};
