import { Block, InputSelect, Label } from 'uipower';

import { RENDERER_TYPES, type RendererType } from '../../../../lib/RendererType';
import { useOREngine } from '../../../OREngine/hooks/useOREngine';
import { useOREditor } from '../../hooks/useOREditor';
import { SerializeFieldView } from '../SerializableField/components/SerializeFieldView';
import { Value } from '../SerializableField/components/Value';
import { useFieldDragEdit } from '../SerializableField/hooks/useFieldDragEdit';
import { useSerializableField } from '../SerializableField/hooks/useSerializableProps';

import style from './index.module.scss';

// シーンの出力の解像度（engine の resolution/*）。SerializeFieldView に engine を渡すとシーン全体を serialize し直すので、2つだけを見る。
// 書き込みは EditorAPI を通るので、シーンの編集として undo・未保存の判定・保存に乗る
const ResolutionField = ( props: { path: string } ) => {

	const { editor } = useOREditor();
	const [ value ] = useSerializableField<number>( editor.engine, props.path );
	const fieldEdit = useFieldDragEdit( editor.engine, props.path );

	return <Label title={props.path.split( "/" ).pop()}>
		<Value value={value} {...editor.engine.getFieldOpt( props.path )} {...fieldEdit} />
	</Label>;

};

export const RendererSettings = () => {

	const { editor } = useOREditor();
	const { rendererType, canChangeRendererType, changeRendererType } = useOREngine();

	const renderer = editor.engine.renderer;

	return <div className={style.renderer}>
		<div className={style.renderer_inner}>
			<Block label="Renderer" accordion>
				<Label title="type">
					<InputSelect value={rendererType} selectList={RENDERER_TYPES} disabled={! canChangeRendererType} onChange={( value ) => {

						changeRendererType( value as RendererType );

					}} />
				</Label>
			</Block>
			<Block label="Resolution" accordion>
				<ResolutionField path="resolution/width" />
				<ResolutionField path="resolution/height" />
			</Block>
			<Block label="Pipeline" accordion>
				<SerializeFieldView target={renderer} filter="pipeline" />
			</Block>
			<Block label="Sky" accordion>
				<SerializeFieldView target={renderer} filter="sky" />
			</Block>
		</div>
	</div>;

};
