import { defineFieldUIs, type FieldUIProps } from 'orengine/react';
import { Button } from 'uipower';

import { FieldCube } from '.';

// speed を 0.5 / 1 / 2 のボタンで選ぶフィールド UI
const SpeedButtons = ( { value, setValue }: FieldUIProps<number> ) => (
	<div>
		{[ 0.5, 1, 2 ].map( ( speed ) => (
			<Button key={speed} active={speed === value} onClick={() => setValue( speed )}>{speed}</Button>
		) )}
	</div>
);

export const fieldUIs = defineFieldUIs( FieldCube, {
	speed: SpeedButtons,
} );
